import test from 'node:test'
import assert from 'node:assert/strict'
import {Group, NoColorSpace, SRGBColorSpace, Vector3} from 'three'
import {createAudio} from '../src/audio.js'
import {flex} from '../src/legs.js'
import {newWrist} from '../src/fur.js'
import {TOES, beanAt, clawGeometry, gaps, padMaps, pawAt} from '../src/paws.js'
import {mesh} from '../src/sdf.js'

test('muted launch never creates an audio context on a gesture or a sound cue', () => {
  const audio = createAudio(true)
  audio.wake()
  audio.play('pad', 1)
  assert.equal(audio.on, false)
})

test('four toe pads overlap the flesh but protrude beyond the underside', () => {
  for (const {x, z, l} of TOES) {
    const pad = z + l - 1.08
    assert.ok(beanAt(x, -.9, pad) < 0 && pawAt(x, -.9, pad) < 0)
    assert.ok(beanAt(x, -1.04, pad) < 0 && pawAt(x, -1.04, pad) > 0)
    assert.equal(gaps(x, 0, z), 0)
  }
  assert.ok(beanAt(0, -.9, 1.08) > 0)
})

test('from in front a paw is one dome, and its toes part only low down', () => {
  const front = (x, y) => { let z = 3; while (pawAt(x, y, z) > 0) z -= .005; return z }
  const depth = y => front(.43, y) - front(0, y)
  assert.ok(depth(-.5) > .16, 'low down there is a gap between two toes: ' + depth(-.5))
  assert.ok(depth(.2) < .10, 'higher up there is none: ' + depth(.2))
  assert.ok(front(.43, -.17) > front(1.13, -.17) + .3, 'the two in the middle reach further')
  assert.equal(gaps(0, .1, 2), 0)
})

test('the wrist is the narrowest place, and from there the arm widens to the elbow', () => {
  const half = z => { let x = 0; while (pawAt(x, .1, z) < 0) x += .005; return x }
  const paw = half(0), wrist = half(-4), arm = half(-12.5)
  assert.ok(wrist < .72 * paw, `wrist ${wrist}, paw ${paw}`)
  assert.ok(arm > 1.4 * wrist, `arm ${arm}, wrist ${wrist}`)
})

test('the large pad sits right under the toes', () => {
  let gap = 0
  for (let z = -.2; z < 1.2; z += .005) if (beanAt(.43, -1, z) > 0) gap += .005
  assert.ok(gap > .05 && gap < .7, 'fur between the pads: ' + gap)
})

test('pads have linear relief and varied roughness under the sRGB tint', () => {
  const g = mesh(beanAt, [-1.8, -1.6, -1.8], [1.8, 0, 2.3], .09)
  const {map, normalMap, roughnessMap} = padMaps(g)
  for (const m of [map, normalMap, roughnessMap]) {
    assert.equal(m.image.width, 1024)
    assert.equal(m.image.height, 1024)
    assert.equal(m.colorSpace, m === map ? SRGBColorSpace : NoColorSpace)
    assert.ok(m.generateMipmaps && m.anisotropy === 16)
    const samples = new Set()
    for (let i = 1; i < m.image.data.length; i += 4 * 237) samples.add(m.image.data[i])
    assert.ok(samples.size > 12)
  }
  assert.equal(g.attributes.uv.count, g.attributes.position.count)
})

test('toe fan and pad compression release when weight comes off the paw', () => {
  const wrist = newWrist(), pads = new Group(), p = {userData: {wrist, pads}}
  for (const bend of [0, .4, 1.2]) {
    flex(p, bend, .06, 0, 1)
    assert.ok(wrist.splay.value > .06)
    const local = pads.position.clone().applyAxisAngle(new Vector3(1, 0, 0), bend)
    assert.ok(Math.abs(local.z) < 1e-7 && local.y > .2)
    flex(p, bend, .06)
    assert.equal(wrist.splay.value, .06)
    assert.equal(pads.position.length(), 0)
  }
})

test('the claw tapers and hooks below its base', () => {
  const g = clawGeometry(), p = g.attributes.position
  const tip = new Vector3().fromBufferAttribute(p, p.count - 1)
  assert.ok(tip.z > 1 && tip.y < -.45)
  assert.ok(g.attributes.normal.array.every(Number.isFinite))
})
