import test from 'node:test'
import assert from 'node:assert/strict'
import {fur, newWrist, twin, wristed} from '../src/fur.js'
import {V, dice} from '../src/util.js'

test('claw roots spread with the toes through the smooth part of the bend', () => {
  const wrist = newWrist()
  wrist.bend.value = -.65
  wrist.splay.value = .4
  for (const [z, spread] of [[-1, 0], [-.6, 0], [.05, .15625], [.7, .5], [1.35, .84375], [2, 1], [2.2, 1]]) {
    for (const x of [-1.1, .41]) {
      const root = wristed(V(x, .1, z), wrist, 1.7)
      assert.ok(Math.abs(root.x - x * (1 + .4 * spread)) < 1e-6)
    }
  }
})

test('a paw has toes in every view, unless a view says otherwise', () => {
  assert.ok(newWrist().lines.value > .5)
})

test('a tuft follows the same roots across shuffles, both paws and reduced shadow detail', () => {
  const fill = hair => {
    for (let i = 0; i < 16; i++) hair(V(i / 8, .3, 1), V(0, 1, 0), V(0, 0, 1), .4, .02)
  }
  const paw = seed => fur(20, fill, dice(seed), {paw: true})
  const shades = mesh => {
    const {root, tuft} = mesh.geometry.attributes
    assert.equal(tuft.count, 16)
    return Array.from({length: 16}, (_, i) => [root.getX(i), tuft.getX(i)]).sort(([x], [y]) => x - y)
  }
  const coat = paw(1), other = twin(coat, newWrist()), marks = shades(coat)
  assert.ok(new Set(marks.map(([, shade]) => shade)).size > 1)
  assert.deepEqual(shades(paw(12)), marks)
  coat.userData.thin(.5)
  other.onBeforeShadow()
  assert.ok(other.geometry.instanceCount < 8)
  other.onAfterShadow()
  assert.equal(coat.geometry.instanceCount, 8)
  assert.deepEqual(shades(other), marks)
})
