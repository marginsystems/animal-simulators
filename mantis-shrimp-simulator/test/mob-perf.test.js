import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import config from '../vite.config.js'
import {createAudio} from '../src/audio.js'
import {createCracks} from '../src/crack.js'
import {createGlass} from '../src/glass.js'
import {hdrSamples} from '../src/lens.js'
import {glare, slug} from '../src/prey.js'
import {createCaustics, shared} from '../src/water.js'

const makeFormats = (colour, depth) => ({
  RGBA16F: 1, DEPTH_COMPONENT24: 2, RENDERBUFFER: 3, SAMPLES: 4,
  getInternalformatParameter(target, format, key) {
    assert.equal(target, this.RENDERBUFFER)
    assert.equal(key, this.SAMPLES)
    return new Int32Array(format === this.RGBA16F ? colour : depth)
  }
})

test('hdrSamples selects highest shared MSAA count for RGBA16F and DEPTH_COMPONENT24', () => {
  assert.equal(hdrSamples(makeFormats([8, 4, 2], [4, 2]), 4), 4)
  assert.equal(hdrSamples(makeFormats([4, 2], [8, 2]), 4), 2)
  assert.equal(hdrSamples(makeFormats([4], [2]), 4), 0)
  assert.equal(hdrSamples(makeFormats([], [4]), 4), 0)
})

test('createCaustics uses RedFormat when EXT_color_buffer_float is present and falls back to RGBAFormat', () => {
  const makeRenderer = hasExt => {
    let captured = null
    return {
      getContext: () => ({getExtension: name => name === 'EXT_color_buffer_float' && hasExt ? {} : null}),
      getRenderTarget: () => null,
      setRenderTarget: t => { if (t) captured = t },
      render() {},
      get captured() { return captured }
    }
  }
  const r1 = makeRenderer(true)
  const run1 = createCaustics(r1, 64)
  run1()
  assert.equal(r1.captured.texture.format, T.RedFormat)
  assert.equal(shared.caustic.value, r1.captured.texture)

  const r2 = makeRenderer(false)
  const run2 = createCaustics(r2, 64)
  run2()
  assert.equal(r2.captured.texture.format, T.RGBAFormat)
})

test('createGlass separates walls/lines draw ranges, skips piece buffer when thin < 1, and uses forceSinglePass only on planar decals', () => {
  const main = createGlass({coarse: false, thin: 1})
  assert.equal(main.pane.material.forceSinglePass, true)
  const bruise = main.unseen[1], splinter = main.unseen[2]
  assert.equal(bruise.material.forceSinglePass, true)
  assert.equal(main.loose.material.forceSinglePass, false)
  assert.equal(splinter.material.forceSinglePass, false)

  assert.equal(main.walls.geometry.drawRange.start, 0)
  assert.equal(main.walls.geometry.drawRange.count, 6)
  assert.equal(main.lines.geometry.drawRange.start, 6)
  assert.equal(main.lines.geometry.drawRange.count, 12)
  assert.equal(main.walls.geometry.attributes.ab, main.lines.geometry.attributes.ab)
  assert.equal(main.walls.geometry.index, main.lines.geometry.index)
  assert.equal(main.pieceTex.image.width, 640)

  main.hit(0, 1, .8, 0)
  assert.ok(main.walls.geometry.instanceCount > 0)
  assert.equal(main.walls.geometry.instanceCount, main.lines.geometry.instanceCount)

  const shield = createGlass({coarse: false, thin: .32})
  assert.equal(shield.pieceTex.image.width, 1)
  assert.equal(shield.pieceTex.image.height, 1)
  shield.hit(0, .5, .6, 0)
  shield.reset()
  assert.equal(shield.walls.geometry.instanceCount, 0)
  assert.equal(shield.lines.geometry.instanceCount, 0)
})

test('createCracks lazily computes regions on demand after strikes', () => {
  let s = 123
  const rng = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  const c = createCracks({width: 7.2, height: 3.75, random: rng})
  c.strike(0, 1, .8, 0, .015)
  const r = c.regions()
  assert.equal(r.W, 640)
  assert.ok(r.label instanceof Int16Array && r.label.length === r.W * r.H)
  assert.ok(r.main && r.list.length >= 1)
})

test('glare performs one recursive updateWorldMatrix for both slug eyes', () => {
  const s = slug(1)
  assert.equal(s.userData.eyes.length, 2)
  let recursiveCalls = 0
  const orig = s.updateWorldMatrix.bind(s)
  s.updateWorldMatrix = (p, c) => { if (c) recursiveCalls++; return orig(p, c) }
  glare(s, new T.Vector3(1, .5, 2), 1.2)
  assert.equal(recursiveCalls, 1)
  for (const {ball} of s.userData.eyes) {
    assert.ok(Number.isFinite(ball.rotation.x) && Number.isFinite(ball.rotation.y))
  }
})

test('mantis audio shares noise buffer, memoizes mood, suspends after mute, and recovers on interrupted', async () => {
  const origAC = globalThis.AudioContext, origDoc = globalThis.document, origAdd = globalThis.addEventListener
  const created = []
  class FakeParam {
    constructor(v = 0) { this.value = v; this.targets = [] }
    setValueAtTime(v) { this.value = v }
    linearRampToValueAtTime(v) { this.value = v }
    exponentialRampToValueAtTime(v) { this.value = v }
    setTargetAtTime(v, t, tc) { this.value = v; this.targets.push([v, t, tc]) }
  }
  class FakeNode { connect(t) { return t } start() {} stop() {} }
  class FakeAC {
    constructor() {
      this.sampleRate = 48000; this.currentTime = 1; this.state = 'suspended'; this.destination = new FakeNode()
      this.listeners = new Map(); this.resumes = 0; this.suspends = 0; this.buffers = []; this.filters = []
      created.push(this)
    }
    createGain() { return Object.assign(new FakeNode(), {gain: new FakeParam(1)}) }
    createDynamicsCompressor() { return Object.assign(new FakeNode(), {threshold: new FakeParam(0), ratio: new FakeParam(1)}) }
    createWaveShaper() { return Object.assign(new FakeNode(), {curve: null, oversample: 'none'}) }
    createBiquadFilter() { const f = Object.assign(new FakeNode(), {type: 'lowpass', frequency: new FakeParam(1000), Q: new FakeParam(1)}); this.filters.push(f); return f }
    createOscillator() { return Object.assign(new FakeNode(), {type: 'sine', frequency: new FakeParam(440)}) }
    createConvolver() { return Object.assign(new FakeNode(), {buffer: null}) }
    createBufferSource() { return Object.assign(new FakeNode(), {buffer: null, loop: false}) }
    createBuffer(ch, len, sr) { const d = Array.from({length: ch}, () => new Float32Array(len)); const b = {ch, len, sampleRate: sr, getChannelData: i => d[i]}; this.buffers.push(b); return b }
    addEventListener(n, fn) { (this.listeners.get(n) ?? this.listeners.set(n, []).get(n)).push(fn) }
    emit(n) { for (const fn of this.listeners.get(n) ?? []) fn() }
    resume() { this.resumes++; this.state = 'running'; this.emit('statechange'); return Promise.resolve() }
    suspend() { this.suspends++; this.state = 'suspended'; this.emit('statechange'); return Promise.resolve() }
  }
  const docListeners = new Map()
  globalThis.AudioContext = FakeAC
  globalThis.document = {
    hidden: false,
    addEventListener(n, fn) { (docListeners.get(n) ?? docListeners.set(n, []).get(n)).push(fn) },
    emit(n) { for (const fn of docListeners.get(n) ?? []) fn() }
  }
  globalThis.addEventListener = () => {}
  try {
    const audio = createAudio()
    audio.wake()
    assert.equal(created.length, 1)
    const ctx = created[0]
    // 1 stereo IR buffer + 1 shared mono noise buffer (NOT 2 noise buffers)
    assert.equal(ctx.buffers.length, 2)
    assert.equal(ctx.buffers.filter(b => b.ch === 1).length, 1)

    // Repeated identical mood() calls produce zero redundant setTargetAtTime writes
    const [low, music] = ctx.filters
    for (let i = 0; i < 50; i++) audio.mood(0, false)
    assert.equal(low.frequency.targets.length, 0)
    assert.equal(music.frequency.targets.length, 0)
    audio.mood(1, false)
    assert.equal(low.frequency.targets.length, 1)
    assert.equal(music.frequency.targets.length, 1)
    for (let i = 0; i < 20; i++) audio.mood(1, false)
    assert.equal(low.frequency.targets.length, 1)
    assert.equal(music.frequency.targets.length, 1)
    audio.mood(0, true)
    assert.equal(low.frequency.targets.length, 2)
    assert.equal(music.frequency.targets.length, 2)

    // Mute fades then suspends after 220ms
    assert.equal(audio.set(false), false)
    await new Promise(r => setTimeout(r, 260))
    assert.equal(ctx.state, 'suspended')

    // Unmute resumes, and iOS interrupted recovers
    assert.equal(audio.set(true), true)
    assert.equal(ctx.state, 'running')
    const resumesBefore = ctx.resumes
    ctx.state = 'interrupted'
    ctx.emit('statechange')
    assert.ok(ctx.resumes > resumesBefore)
    assert.equal(ctx.state, 'running')

    audio.sleep(true)
  } finally {
    globalThis.AudioContext = origAC
    globalThis.document = origDoc
    globalThis.addEventListener = origAdd
  }
})

test('vite config slim plugin strips legacy .woff files while preserving .woff2', () => {
  const slim = config.plugins.find(p => p?.name === 'slim')
  assert.ok(slim)
  const bundle = {
    'assets/fraunces-latin.woff': {fileName: 'assets/fraunces-latin.woff', source: new Uint8Array([1])},
    'assets/fraunces-latin.woff2': {fileName: 'assets/fraunces-latin.woff2', source: new Uint8Array([2])},
    'assets/index.css': {fileName: 'assets/index.css', source: "@font-face{src:url(./fraunces-latin.woff2) format('woff2'), url(./fraunces-latin.woff) format('woff');}"}
  }
  slim.generateBundle({}, bundle)
  assert.equal('assets/fraunces-latin.woff' in bundle, false)
  assert.equal('assets/fraunces-latin.woff2' in bundle, true)
  assert.ok(bundle['assets/index.css'].source.includes('.woff2'))
  assert.equal(bundle['assets/index.css'].source.includes('.woff)'), false)
})
