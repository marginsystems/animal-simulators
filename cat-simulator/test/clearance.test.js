import test from 'node:test'
import assert from 'node:assert/strict'
import {Group, Mesh, Quaternion} from 'three'
import {separate, supportPaw} from '../src/clearance.js'
import {fitForeleg, section} from '../src/foreleg.js'
import {newWrist} from '../src/fur.js'
import {soleBend} from '../src/legs.js'
import {PERCHES} from '../src/room.js'
import {V} from '../src/util.js'

const table = PERCHES.table
const item = (id, shape, p) => ({id, body: {shape, p, q: new Quaternion()}})
const plate = item('cookies', {kind: 'can', r: .075, top: .088, h: .045}, V(.40, .4428, .11))

test('the plate flares past its base, with cookies rising above the rim', () => {
  const n = V()
  const gap = separate(V(.496, .437, .11), .0225, plate, n)
  assert.ok(Math.abs(gap - .015) < .00001)
  assert.ok(n.x > .99)
  assert.ok(separate(V(.4, .459, .11), .01, plate, n) > .02)
  assert.ok(separate(V(.487, .468, .11), .01, plate, n) < 0)
  const foot = V(.496, .432, .11)
  supportPaw(foot, table.y, [plate], V(.53, table.y, .1), table)
  assert.ok(separate(foot, .0225, plate, n) < 0)
  const clear = foot.clone()
  supportPaw(foot, table.y, [plate], V(.53, table.y, .1), table)
  assert.ok(foot.distanceTo(clear) < 1e-6)
})

test('a rotated remote, laptop screen and tipped glass use the body frame', () => {
  const remote = item('remote', {kind: 'box', w: .048, h: .018, d: .17}, V(.84, .429, .14))
  const laptop = item('laptop', {kind: 'box', w: .31, h: .02, d: .215}, V(1.02, .43, -.2))
  const glass = item('milk', {kind: 'can', r: .033, h: .125, top: .037}, V(.225, .4825, -.17))
  for (const [o, pt, axis, rad] of [
    [remote, V(.034, 0, .065), V(0, 1, 0), 1.2],
    [laptop, V(.13, .108, -.13), V(0, 1, 0), -.5],
    [glass, V(.05, .048, 0), V(0, 0, 1), 1.14]
  ]) {
    const n = V()
    pt.applyQuaternion(o.body.q.setFromAxisAngle(axis, rad)).add(o.body.p)
    const depth = separate(pt, .022, o, n)
    assert.ok(depth > 0 && depth < .022)
    assert.ok(Math.abs(n.length() - 1) < .0001)
    assert.ok(Math.abs(separate(pt.addScaledVector(n, depth), .022, o, n)) < .00001)
  }
})

test('a bent foreleg clears the stack with the toes beyond it, for either side', () => {
  for (const side of [1, -1]) {
    const paw = new Group(), wrist = newWrist()
    paw.add(new Mesh())
    Object.assign(paw.userData, {wrist, unsheathe() {}})
    const from = V(.563, .51, .11 + side * .022)
    const to = V(.278, .432, .11 + side * .018)
    const size = .0105
    wrist.bend.value = soleBend(from, to, size)
    wrist.bow.value = .35 * side
    wrist.sag.value = 1.4
    const settings = {size, roll: -.014 * side, casts: false}
    function deepest() {
      const point = V(), normal = V()
      let depth = -1
      for (let i = 0; i <= 170; i++) {
        const radius = section(paw, -i / 10, point)
        depth = Math.max(depth, separate(point, radius, plate, normal))
      }
      return depth
    }
    fitForeleg(paw, from, to, settings, [], null, 1, table.y)
    assert.ok(deepest() > .01)
    fitForeleg(paw, from, to, settings, [plate], null, 1, table.y)
    assert.ok(deepest() < .001, 'edge penetration ' + deepest())
    assert.ok(to.y < .437, 'foot planted')
  }
})
