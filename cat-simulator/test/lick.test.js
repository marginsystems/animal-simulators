import test from 'node:test'
import assert from 'node:assert/strict'
import {Group, Raycaster, Vector3} from 'three'
import {createCat} from '../src/cat.js'
import {lids} from '../src/lids.js'
import {createLick, LICK_SPOT} from '../src/lick.js'

function muzzle() {
  const head = new Group(), pose = createLick(head)
  const group = head.getObjectByName('muzzle'), tongue = group.getObjectByName('tongue')
  const points = tongue.geometry.attributes.position
  const tip = () => new Vector3().fromBufferAttribute(points, points.count - 1)
  return {pose, group, tongue, points, tip}
}

test('the tongue curls from between the lips to the nose and only grazes its surface', async () => {
  const cat = await createCat({phone: true}).make()
  const nose = cat.head.children.find(o => o.material === cat.leather)
  const {pose, points, tip} = muzzle(), cast = new Raycaster()
  cast.ray.direction.set(0, 0, -1)
  pose(.23)
  const lip = tip()
  pose(.52)
  const high = tip()
  assert.ok(high.y - lip.y > 1.2 && high.z > lip.z)
  let penetration = -Infinity
  for (let i = 0; i < points.count; i++) {
    if (points.getY(i) < -1.72) continue
    cast.ray.origin.set(points.getX(i), points.getY(i), 7)
    const hit = cast.intersectObject(nose)[0]
    if (hit) penetration = Math.max(penetration, hit.point.z - points.getZ(i))
  }
  assert.ok(penetration > 0 && penetration < .06, 'soft contact within 0.6 mm of the nose')
  pose(1)
})

test('both grooming strokes brush the offered paw from front to back, then lift away', () => {
  const {pose, tip} = muzzle()
  for (const side of [-1, 1]) {
    const at = t => { pose(t, side, 'paw'); return tip() }
    const first = at(.40), middle = at(.51), last = at(.62)
    assert.ok(first.z > middle.z && middle.z > last.z && first.z - last.z > .48)
    assert.ok(Math.abs(middle.z - LICK_SPOT.z) < .03)
    for (const p of [first, middle, last]) {
      assert.ok(Math.abs(p.x - side * LICK_SPOT.x) < .01)
      assert.ok(p.y <= LICK_SPOT.y && p.y > LICK_SPOT.y - .09)
    }
    assert.ok(at(.70).y > LICK_SPOT.y)
  }
  pose(1)
})

test('a meow opens the jaw without protruding the tongue and interruptions leave no movement behind', () => {
  const {group, tongue, pose, tip} = muzzle()
  pose(.42)
  const before = tip()
  pose(.32, 1, 'meow')
  assert.ok(lids.jaw.value > .3 && group.visible && !tongue.visible)
  pose(0)
  assert.ok(!group.visible && lids.jaw.value === 0)
  pose(.42)
  assert.ok(tongue.visible)
  assert.deepEqual(tip(), before)
  pose(1)
  assert.ok(!group.visible && lids.jaw.value === 0)
})
