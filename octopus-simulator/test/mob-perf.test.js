import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createAudio} from '../src/audio.js'
import {hdrSamples} from '../src/lens.js'
import {createOctopus} from '../src/octopus/octopus.js'
import {createTiles} from '../src/octopus/tiles.js'
import {createTrail} from '../src/world/trail.js'
import {createWitness} from '../src/witness.js'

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
  assert.equal(hdrSamples(makeFormats([4], [4]), 2), 0)
})

test('createTiles redraw re-renders existing cells and cloud targets in place without replacing texture handles', () => {
  const renders = []
  let current = null
  const renderer = {
    getRenderTarget: () => current,
    setRenderTarget: t => { current = t },
    render: (scene, cam) => { renders.push({target: current, scene, cam}) }
  }
  const tiles = createTiles(renderer)
  assert.equal(renders.length, 2)
  const cellsTex = tiles.cells
  const cloudTex = tiles.cloud
  const firstTargets = [renders[0].target, renders[1].target]

  tiles.redraw()
  assert.equal(renders.length, 4)
  assert.equal(tiles.cells, cellsTex)
  assert.equal(tiles.cloud, cloudTex)
  assert.equal(renders[2].target, firstTargets[0])
  assert.equal(renders[3].target, firstTargets[1])
})

test('createTrail allocates single-channel RedFormat target without depth buffer', () => {
  const hall = {trail: {value: null}}
  let active = null
  const renderer = {
    autoClear: true,
    getRenderTarget: () => active,
    setRenderTarget: t => { active = t },
    setClearColor() {},
    clear() {},
    render() {}
  }
  const trail = createTrail(renderer, hall)
  let captured = null
  renderer.setRenderTarget = t => { if (t) captured = t; active = t }
  trail.clear()
  assert.ok(captured)
  assert.equal(captured.texture.format, T.RedFormat)
  assert.equal(captured.depthBuffer, false)
  assert.equal(hall.trail.value, captured.texture)
})

test('createWitness scalar half-float L*a*b* matches float32 reference implementation', () => {
  const W = 144, H = 80
  const toHalf = T.DataUtils.toHalfFloat, fromHalf = T.DataUtils.fromHalfFloat
  const buildFrame = fill => {
    const buf = new Uint16Array(W * H * 4)
    for (let i = 0; i < W * H; i++) {
      const [r, g, b, a] = fill(i)
      buf[i * 4] = toHalf(r); buf[i * 4 + 1] = toHalf(g); buf[i * 4 + 2] = toHalf(b); buf[i * 4 + 3] = toHalf(a)
    }
    return buf
  }
  const referenceCompare = ([seen, bare, mask]) => {
    const f = t => t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116
    const lab = (r, g, b) => {
      const x = f((.4124 * r + .3576 * g + .1805 * b) / .9505), y = f(.2126 * r + .7152 * g + .0722 * b), z = f((.0193 * r + .1192 * g + .9505 * b) / 1.089)
      return [116 * y - 16, 500 * (x - y), 200 * (y - z)]
    }
    const tone = (v, k) => { v *= k; return v / (1 + v) * 1.25 }
    const val = (b, i) => { const v = fromHalf(b[i]); return Number.isFinite(v) ? Math.max(0, v) : 0 }
    let sum = 0, n = 0
    for (let i = 0; i < W * H; i++) {
      const j = i * 4
      if (val(mask, j + 3) > .5) { sum += .2126 * val(bare, j) + .7152 * val(bare, j + 1) + .0722 * val(bare, j + 2); n++ }
    }
    if (n < 12) return 1
    const k = .30 / Math.max(.012, sum / n); let off = 0
    for (let i = 0; i < W * H; i++) {
      const j = i * 4
      if (val(mask, j + 3) <= .5) continue
      const a = lab(tone(val(seen, j), k), tone(val(seen, j + 1), k), tone(val(seen, j + 2), k))
      const b = lab(tone(val(bare, j), k), tone(val(bare, j + 1), k), tone(val(bare, j + 2), k))
      off += Math.min(1, Math.max(0, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) - 4) / 52)
    }
    return 1 - off / n
  }

  let frames = []
  let active = null
  const renderer = {
    shadowMap: {autoUpdate: true},
    getRenderTarget: () => active,
    setRenderTarget: t => { active = t },
    setClearColor() {},
    clear() {},
    render() {},
    readRenderTargetPixels(target, x, y, w, h, out) {
      const idx = targets.indexOf(target)
      out.set(frames[idx])
    }
  }
  const targets = []
  const origSet = renderer.setRenderTarget
  renderer.setRenderTarget = t => { if (t && !targets.includes(t)) targets.push(t); origSet(t) }
  const scene = new T.Scene()
  const pet = {root: new T.Group(), sim: {b: [0, .1, -3]}}
  const witness = createWitness(renderer, scene, pet)

  // Identical seen and bare -> score = 1
  const bare = buildFrame(i => [(i % 13) / 20, ((i * 3) % 17) / 25, ((i * 7) % 19) / 30, 1])
  const mask = buildFrame(i => [0, 0, 0, i < 400 ? 1 : 0])
  frames = [bare, bare, mask]
  assert.equal(witness.look(new T.Vector3(0, 1.6, 0)), 1)

  // Diverged seen vs bare -> exact match with reference
  const seen = buildFrame(i => [((i * 5) % 19) / 12, ((i * 2) % 11) / 20, ((i * 11) % 23) / 15, 1])
  frames = [seen, bare, mask]
  const got = witness.look(new T.Vector3(0, 1.6, 0))
  const expected = referenceCompare(frames)
  assert.ok(got < 1 && got > 0)
  assert.ok(Math.abs(got - expected) < 1e-12, `got ${got}, expected ${expected}`)

  // Sparse mask (< 12 pixels) -> 1
  const sparseMask = buildFrame(i => [0, 0, 0, i < 5 ? 1 : 0])
  frames = [seen, bare, sparseMask]
  assert.equal(witness.look(new T.Vector3(0, 1.6, 0)), 1)
})

test('createOctopus precomputed suckers produce finite matrices on update', () => {
  const pet = createOctopus({phone: true})
  pet.sim.place(0, .1, 0, 0, 0, -1)
  pet.sim.step(1 / 60, [0, 0, -0.3])
  pet.update(1 / 60, new T.Vector3(0, 1, 2), true, 0)
  const arr = pet.cups.instanceMatrix.array
  assert.ok(arr.length > 0)
  for (let i = 0; i < arr.length; i++) assert.ok(Number.isFinite(arr[i]))
  // Base sucker inside web (s=0.085 < 0.10) has 0 scale; mid-arm suckers have positive scale
  assert.equal(Math.hypot(arr[0], arr[1], arr[2]), 0)
  let nonZero = 0
  for (let j = 0; j < pet.cups.count; j++) {
    const o = j * 16
    if (Math.hypot(arr[o], arr[o + 1], arr[o + 2]) > 0) nonZero++
  }
  assert.ok(nonZero > pet.cups.count * .7, `expected >70% active suckers, got ${nonZero}/${pet.cups.count}`)
})

test('octopus audio supports webkitAudioContext, guards muted wake/sleep, suspends after mute, and recovers on interrupted', async () => {
  const origAC = globalThis.AudioContext, origWebkit = globalThis.webkitAudioContext, origDoc = globalThis.document, origAdd = globalThis.addEventListener
  const created = []
  class FakeParam {
    constructor(v = 0) { this.value = v }
    setValueAtTime(v) { this.value = v }
    linearRampToValueAtTime(v) { this.value = v }
    setTargetAtTime(v) { this.value = v }
  }
  class FakeNode { connect(t) { return t } start() {} stop() {} }
  class FakeWebkitAC {
    constructor() {
      this.sampleRate = 48000; this.currentTime = 1; this.state = 'suspended'; this.destination = new FakeNode()
      this.listeners = new Map(); this.resumes = 0; this.suspends = 0
      created.push(this)
    }
    createGain() { return Object.assign(new FakeNode(), {gain: new FakeParam(1)}) }
    createDynamicsCompressor() { return new FakeNode() }
    createBiquadFilter() { return Object.assign(new FakeNode(), {type: 'lowpass', frequency: new FakeParam(500), Q: new FakeParam(1)}) }
    createOscillator() { return Object.assign(new FakeNode(), {type: 'sine', frequency: new FakeParam(440), detune: new FakeParam(0)}) }
    createConvolver() { return Object.assign(new FakeNode(), {buffer: null}) }
    createBufferSource() { return Object.assign(new FakeNode(), {buffer: null, loop: false}) }
    createBuffer(ch, len, sr) { const d = Array.from({length: ch}, () => new Float32Array(len)); return {sampleRate: sr, getChannelData: i => d[i]} }
    addEventListener(n, fn) { (this.listeners.get(n) ?? this.listeners.set(n, []).get(n)).push(fn) }
    emit(n) { for (const fn of this.listeners.get(n) ?? []) fn() }
    resume() { this.resumes++; this.state = 'running'; this.emit('statechange'); return Promise.resolve() }
    suspend() { this.suspends++; this.state = 'suspended'; this.emit('statechange'); return Promise.resolve() }
  }
  const docListeners = new Map(), winListeners = new Map()
  const doc = {
    hidden: false,
    addEventListener(n, fn) { (docListeners.get(n) ?? docListeners.set(n, []).get(n)).push(fn) },
    emit(n) { for (const fn of docListeners.get(n) ?? []) fn() }
  }
  globalThis.AudioContext = undefined
  globalThis.webkitAudioContext = FakeWebkitAC
  globalThis.document = doc
  globalThis.addEventListener = (n, fn) => { (winListeners.get(n) ?? winListeners.set(n, []).get(n)).push(fn) }
  try {
    const audio = createAudio(false)
    // Start muted -> wake() must not create or resume AudioContext
    assert.equal(audio.mute(true), true)
    audio.wake()
    audio.air(1)
    assert.equal(created.length, 0)

    // Unmute -> creates via webkitAudioContext and resumes
    assert.equal(audio.mute(false), false)
    assert.equal(created.length, 1)
    const ctx = created[0]
    assert.equal(ctx.state, 'running')

    // Mute -> suspends after 220ms fade
    assert.equal(audio.mute(true), true)
    await new Promise(r => setTimeout(r, 260))
    assert.equal(ctx.state, 'suspended')
    const resumesWhileMuted = ctx.resumes
    audio.sleep(false)
    assert.equal(ctx.resumes, resumesWhileMuted)

    // Unmute -> resumes, and iOS interrupted recovers via statechange
    audio.mute(false)
    assert.equal(ctx.state, 'running')
    const resumesBefore = ctx.resumes
    ctx.state = 'interrupted'
    ctx.emit('statechange')
    assert.ok(ctx.resumes > resumesBefore)
    assert.equal(ctx.state, 'running')
  } finally {
    globalThis.AudioContext = origAC
    globalThis.webkitAudioContext = origWebkit
    globalThis.document = origDoc
    globalThis.addEventListener = origAdd
  }
})
