import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createAudio} from '../src/audio.js'
import {windowSky} from '../src/night.js'
import {beanAt, padMaps} from '../src/paws.js'
import {createPlayer} from '../src/player.js'
import {createProps} from '../src/props.js'
import {mesh} from '../src/sdf.js'
import {createTree} from '../src/tree.js'

const makeFakeAudioContext = () => {
  const created = []
  class FakeParam {
    constructor(v = 0) { this.value = v; this.calls = [] }
    setValueAtTime(v, t) { this.value = v; this.calls.push(['set', v, t]) }
    linearRampToValueAtTime(v, t) { this.value = v; this.calls.push(['lin', v, t]) }
    exponentialRampToValueAtTime(v, t) { this.value = v; this.calls.push(['exp', v, t]) }
    setTargetAtTime(v, t, tc) { this.value = v; this.calls.push(['target', v, t, tc]) }
  }
  class FakeNode {
    connect(target) { return target }
    start() {}
    stop() {}
  }
  class FakeAudioContext {
    constructor() {
      this.sampleRate = 48000
      this.currentTime = 1
      this.state = 'suspended'
      this.destination = new FakeNode()
      this.listeners = new Map()
      this.resumes = 0
      this.suspends = 0
      this.buffers = []
      created.push(this)
    }
    createGain() { return Object.assign(new FakeNode(), {gain: new FakeParam(1)}) }
    createDynamicsCompressor() { return Object.assign(new FakeNode(), {threshold: new FakeParam(0), ratio: new FakeParam(1)}) }
    createBiquadFilter() { return Object.assign(new FakeNode(), {type: 'lowpass', frequency: new FakeParam(1000), Q: new FakeParam(1)}) }
    createOscillator() { return Object.assign(new FakeNode(), {type: 'sine', frequency: new FakeParam(440)}) }
    createConvolver() { return Object.assign(new FakeNode(), {buffer: null}) }
    createBufferSource() { return Object.assign(new FakeNode(), {buffer: null, loop: false}) }
    createBuffer(channels, length, sampleRate) {
      const data = Array.from({length: channels}, () => new Float32Array(length))
      const buf = {channels, length, sampleRate, getChannelData: i => data[i]}
      this.buffers.push(buf)
      return buf
    }
    addEventListener(name, fn) { (this.listeners.get(name) ?? this.listeners.set(name, []).get(name)).push(fn) }
    emit(name) { for (const fn of this.listeners.get(name) ?? []) fn() }
    resume() { this.resumes++; this.state = 'running'; this.emit('statechange'); return Promise.resolve() }
    suspend() { this.suspends++; this.state = 'suspended'; this.emit('statechange'); return Promise.resolve() }
  }
  return {FakeAudioContext, created}
}

test('padMaps memoizes textures, uses RGFormat roughness in .g, and assigns per-geometry UVs', () => {
  const g1 = mesh(beanAt, [-1.8, -1.6, -1.8], [1.8, 0, 2.3], .16)
  const g2 = mesh(beanAt, [-1.8, -1.6, -1.8], [1.8, 0, 2.3], .16)
  const m1 = padMaps(g1)
  const m2 = padMaps(g2)
  assert.equal(m1.map, m2.map)
  assert.equal(m1.normalMap, m2.normalMap)
  assert.equal(m1.roughnessMap, m2.roughnessMap)
  assert.equal(m1.roughnessMap.format, T.RGFormat)
  assert.equal(m1.roughnessMap.image.data.length, 1024 * 1024 * 2)
  let nonZeroG = 0
  for (let i = 1; i < m1.roughnessMap.image.data.length; i += 2 * 113) if (m1.roughnessMap.image.data[i] > 0) nonZeroG++
  assert.ok(nonZeroG > 100)
  assert.ok(g1.attributes.uv && g2.attributes.uv)
  assert.notEqual(g1.attributes.uv, g2.attributes.uv)
  assert.equal(g2.attributes.uv.count, g2.attributes.position.count)
})

test('undercoat roughnessMap uses RGFormat with clamped .g channel', async () => {
  const scene = new T.Scene(), renderer = {capabilities: {getMaxAnisotropy: () => 16}}
  const player = await createPlayer(scene, renderer, true, () => {})
  const skin = player.cat.getObjectByName('Mantle')
  const rough = skin.material.roughnessMap
  assert.equal(rough.format, T.RGFormat)
  assert.equal(rough.image.data.length, 1024 * 1024 * 2)
  let minG = 255, maxG = 0
  for (let i = 1; i < rough.image.data.length; i += 2) {
    const v = rough.image.data[i]
    if (v < minG) minG = v
    if (v > maxG) maxG = v
  }
  assert.ok(minG >= 100 && maxG <= 255 && maxG > minG)
})

test('windowSky closes ImageBitmap on upload and reloads cleanly after context restore', async () => {
  const origFetch = globalThis.fetch, origCreateImageBitmap = globalThis.createImageBitmap
  let fetches = 0
  const bitmaps = []
  globalThis.fetch = async () => { fetches++; return {blob: async () => ({})} }
  globalThis.createImageBitmap = async () => {
    const bm = {width: 4096, height: 2048, closed: false, close() { this.closed = true }}
    bitmaps.push(bm)
    return bm
  }
  try {
    const sky = windowSky()
    const first = await sky.photograph
    assert.ok(first)
    assert.equal(bitmaps.length, 1)
    assert.equal(bitmaps[0].closed, false)
    sky.hang(first)
    assert.equal(sky.night.material.uniforms.photo.value, 1)
    assert.equal(sky.night.material.uniforms.panorama.value, first)
    first.onUpdate()
    assert.equal(bitmaps[0].closed, true)
    assert.equal(first.onUpdate, null)

    const reloadPromise = sky.reload()
    assert.equal(sky.night.material.uniforms.photo.value, 0)
    const second = await reloadPromise
    assert.ok(second && second !== first)
    assert.equal(fetches, 2)
    assert.equal(sky.night.material.uniforms.photo.value, 1)
    assert.equal(sky.night.material.uniforms.panorama.value, second)
    second.onUpdate()
    assert.equal(bitmaps[1].closed, true)
  } finally {
    globalThis.fetch = origFetch
    globalThis.createImageBitmap = origCreateImageBitmap
  }
})

test('createTree skips pose when stationary and tracks falling motion with a ring buffer', () => {
  const scene = new T.Scene()
  const tree = createTree(scene, {x: -1.15, z: -1.45}, {phone: true})
  let updates = 0
  const origUpdate = tree.group.updateMatrixWorld.bind(tree.group)
  tree.group.updateMatrixWorld = force => { updates++; return origUpdate(force) }
  for (let i = 0; i < 10; i++) tree.step(1 / 60)
  assert.equal(updates, 0)
  tree.set(.35, .15, .5, .2)
  updates = 0
  for (let i = 0; i < 10; i++) tree.step(1 / 60)
  assert.equal(updates, 10)
  assert.equal(tree.state.gone, true)
  tree.reset()
  updates = 0
  tree.step(1 / 60)
  assert.equal(updates, 0)
})

test('createProps keeps shards/drops visible until warmed, hides while idle, and uploads on smash or dirtyShards', () => {
  const origDocument = globalThis.document
  globalThis.document = {
    createElement() {
      const ctx = {fillStyle: '', strokeStyle: '', font: '', fillRect() {}, strokeRect() {}, fillText() {}}
      return {width: 0, height: 0, getContext: () => ctx}
    }
  }
  try {
    const scene = new T.Scene()
    const tree = createTree(scene, {x: -1.15, z: -1.45}, {phone: true})
    const props = createProps(scene, tree, {phone: true})
    const instanced = []
    props.group.traverse(o => { if (o.isInstancedMesh) instanced.push(o) })
    const shards = instanced.find(m => m.count === 260)
    const drops = instanced.find(m => m.count === 110)
    assert.ok(shards && drops)
    // Visible before warm so shader warm compiles both
    assert.equal(shards.visible, true)
    assert.equal(drops.visible, true)
    props.warmed()
    assert.equal(shards.visible, false)
    assert.equal(drops.visible, false)
    props.draw()
    const vShards0 = shards.instanceMatrix.version
    const vDrops0 = drops.instanceMatrix.version
    props.draw()
    assert.equal(shards.instanceMatrix.version, vShards0)
    assert.equal(drops.instanceMatrix.version, vDrops0)

    const milk = props.all.find(o => o.id === 'milk')
    props.smash(milk, 4, () => .5)
    assert.equal(shards.visible, true)
    assert.equal(drops.visible, true)
    props.draw()
    assert.ok(shards.instanceMatrix.version > vShards0)
    assert.ok(drops.instanceMatrix.version > vDrops0)

    const vAfterSmash = shards.instanceMatrix.version
    props.dirtyShards()
    props.draw()
    assert.ok(shards.instanceMatrix.version > vAfterSmash)
  } finally {
    globalThis.document = origDocument
  }
})

test('cat audio suspends after mute fade, cancels suspend on unmute, and recovers from iOS interrupted state', async () => {
  const origWindow = globalThis.window, origDocument = globalThis.document
  const {FakeAudioContext, created} = makeFakeAudioContext()
  const docListeners = new Map(), winListeners = new Map()
  const doc = {
    hidden: false,
    addEventListener(n, fn) { (docListeners.get(n) ?? docListeners.set(n, []).get(n)).push(fn) },
    emit(n) { for (const fn of docListeners.get(n) ?? []) fn() }
  }
  const win = {
    AudioContext: FakeAudioContext,
    addEventListener(n, fn) { (winListeners.get(n) ?? winListeners.set(n, []).get(n)).push(fn) },
    emit(n) { for (const fn of winListeners.get(n) ?? []) fn() }
  }
  globalThis.window = win
  globalThis.document = doc
  try {
    const audio = createAudio(false)
    audio.wake()
    assert.equal(created.length, 1)
    const ctx = created[0]
    assert.equal(ctx.state, 'running')

    // Mute -> fades and suspends after ~220ms
    assert.equal(audio.toggle(), false)
    assert.equal(ctx.suspends, 0)
    await new Promise(r => setTimeout(r, 260))
    assert.equal(ctx.suspends, 1)
    assert.equal(ctx.state, 'suspended')

    // Unmute -> resumes
    assert.equal(audio.toggle(), true)
    assert.equal(ctx.state, 'running')

    // Mute then unmute quickly -> suspend timer cancelled
    audio.toggle()
    await new Promise(r => setTimeout(r, 50))
    audio.toggle()
    const suspendsBefore = ctx.suspends
    await new Promise(r => setTimeout(r, 250))
    assert.equal(ctx.suspends, suspendsBefore)
    assert.equal(ctx.state, 'running')

    // iOS interrupted state triggers automatic resume
    const resumesBefore = ctx.resumes
    ctx.state = 'interrupted'
    ctx.emit('statechange')
    assert.ok(ctx.resumes > resumesBefore)
    assert.equal(ctx.state, 'running')

    // Hide suspends; show resumes
    doc.hidden = true
    doc.emit('visibilitychange')
    assert.equal(ctx.state, 'suspended')
    doc.hidden = false
    win.emit('pageshow')
    assert.equal(ctx.state, 'running')

    // Cleanup timer before exit
    audio.sleep(true)
  } finally {
    globalThis.window = origWindow
    globalThis.document = origDocument
  }
})
