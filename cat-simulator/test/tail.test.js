import test from 'node:test'
import assert from 'node:assert/strict'
import {Triangle} from 'three'
import {createCat} from '../src/cat.js'
import {pose} from '../src/curl.js'
import {V} from '../src/util.js'

const cat = await createCat({phone: true}).make()

// Read the actual meshes in centimetres. The seated tube repeats the seam
// vertex, so leave it out of the average around each cross-section.
function tail(mode, time, stretch = 1) {
  cat.swish(mode, time)
  const asleep = mode === 'alibi', body = asleep ? cat.curl : cat.body
  if (asleep) {
    body.scale.set(.01, .01 * stretch, .01)
    pose(cat, {at: v => v.multiplyScalar(.01), size: .0092})
  }
  const skin = body.getObjectByName('tail skin'), coat = body.getObjectByName('tail fur')
  const points = skin.geometry.attributes.position, sides = asleep ? 8 : 12, stride = asleep ? sides : sides + 1
  skin.updateMatrix()
  const path = Array.from({length: points.count / stride}, (_, i) => {
    const p = V(), v = V()
    for (let j = 0; j < sides; j++) p.add(v.fromBufferAttribute(points, i * stride + j))
    p.multiplyScalar(1 / sides).applyMatrix4(skin.matrix)
    p.y *= stretch
    return p
  })
  return {skin, coat, path, root: path[0], tip: path.at(-1), points}
}

test('the seated tail bends beside the feet, follows through and comes to rest', () => {
  const start = tail('mug', 0), length = a => a.slice(1).reduce((s, p, i) => s + p.distanceTo(a[i]), 0)
  const rest = length(start.path)
  const early = tail('mug', .58), sweep = tail('mug', 1), hook = tail('mug', 1.62)
  assert.ok(early.path[48].x > start.path[48].x && Math.abs(early.tip.y - start.tip.y) < .05)
  assert.ok(sweep.tip.x > start.tip.x + 2 && hook.tip.x < start.tip.x - 1 && hook.tip.y > sweep.tip.y)
  for (let i = 0; i < 12.8 * 15; i++) {
    const {root, tip, path} = tail('mug', i / 15)
    assert.ok(root.distanceTo(start.root) < .0001)
    assert.ok(Math.abs(length(path) - rest) < .01)
    assert.ok(tip.x > 10.5 && tip.x < 17 && path.every(p => p.y > 1.7))
  }
  const hold = tail('mug', 4), version = hold.points.version
  assert.deepEqual(tail('mug', 4.5).path, hold.path)
  assert.equal(hold.points.version, version)
  assert.deepEqual(tail('mug', 1).path, sweep.path)
  assert.deepEqual(tail('play', 1).tip, tail('menu', 4).tip)
})

test('sleeping tail breathes at the base, stays supported at the rim and flicks only at the tip', () => {
  const rest = tail('alibi', 0), breath = tail('alibi', 1.5, 1.018)
  assert.ok(Math.abs(breath.root.y - rest.root.y * 1.018) < .001)
  assert.ok(breath.tip.distanceTo(rest.tip) < .001)
  const flick = tail('alibi', .47)
  assert.ok(flick.tip.y > rest.tip.y + .5 && flick.tip.x < rest.tip.x - .5)
  assert.ok(flick.path[26].distanceTo(rest.path[26]) < .001)
  assert.ok(tail('alibi', 2.4).tip.y > rest.tip.y + .3)
  assert.deepEqual(tail('alibi', 3).path, rest.path)
})

test('hair follows the moving skin, maintaining the original coat coordinates', () => {
  const tri = new Triangle(), p = V(), q = V()
  for (const [mode, t] of [['mug', 1.6], ['alibi', .47]]) {
    const {skin, coat, points} = tail(mode, 0), hairs = coat.geometry.attributes
    const paint = () => [skin.geometry.attributes.color, hairs.tintA, hairs.tintB].map(a => a.array.slice())
    const original = paint(), flat = hairs.lean.array.slice()
    tail(mode, t)
    assert.notDeepEqual(hairs.lean.array, flat)
    cat.dress('orange')
    assert.deepEqual(paint(), original)
    const indices = skin.geometry.index.array
    for (let i = 0; i < hairs.root.count; i += 83) {
      p.fromBufferAttribute(hairs.root, i)
      let gap = Infinity
      for (let j = 0; j < indices.length; j += 3) {
        tri.a.fromBufferAttribute(points, indices[j])
        if (tri.a.distanceToSquared(p) > 12) continue
        tri.b.fromBufferAttribute(points, indices[j + 1])
        tri.c.fromBufferAttribute(points, indices[j + 2])
        gap = Math.min(gap, tri.closestPointToPoint(p, q).distanceTo(p))
      }
      assert.ok(gap < .01, 'root within 0.1 mm of the moving tube')
    }
    tail(mode, 0)
    assert.deepEqual(hairs.lean.array, flat)
  }
})
