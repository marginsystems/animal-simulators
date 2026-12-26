import test from 'node:test'
import assert from 'node:assert/strict'
import {Body} from '../src/bodies.js'
import {contact, TOE_REACH} from '../src/touch.js'
import {TOES} from '../src/paws.js'
import {V} from '../src/util.js'

function prop(shape, y = .42) {
  const body = new Body(shape)
  body.p.set(.225, y + (shape.h / 2 || shape.r), -.17)
  return {body}
}

function touch(it, eye, side = 1) {
  const {point, center, normal, dir} = contact(it, eye, .71, side)
  assert.ok(Math.abs(normal.length() - 1) < 1e-8)
  assert.ok(Math.abs(dir.length() - 1) < 1e-8 && dir.y === 0)
  assert.ok(center.clone().addScaledVector(normal, -TOE_REACH).distanceTo(point) < 1e-8)
  return {point, center, normal, dir}
}

test('the contact patch allows one millimetre of pressure before the toes reach the surface', () => {
  const tip = .0116 * Math.max(...TOES.map(toe => toe.z + toe.l))
  assert.ok(TOE_REACH - tip >= .001 && TOE_REACH - tip < .002)
})

test('a push meets the lip of the plate or the cookies on top', () => {
  const it = {...prop({kind: 'can', r: .075, top: .088, h: .045}), id: 'cookies'}
  const {p} = it.body
  const edge = touch(it, p.clone().add(V(.24, .22, 0))).point.sub(p)
  assert.ok(Math.abs(Math.hypot(edge.x, edge.z) - .0885) < .00001)
  const above = touch(it, p.clone().add(V(0, .22, 0))).point
  assert.ok(Math.abs(above.y - .476) < .00001)
})

test('either paw can press the sloping wall of the milk glass', () => {
  const it = prop({kind: 'can', r: .033, h: .125, top: .037})
  const eye = V(.52, .67, .04)
  for (const side of [-1, 1]) {
    const {point, normal, dir} = touch(it, eye, side)
    const at = point.sub(it.body.p)
    assert.ok(Math.abs(Math.hypot(at.x, at.z) - (.035 + at.y * .004 / .125)) < 1e-7)
    assert.ok(normal.y < 0 && normal.dot(dir) < -.95)
    assert.ok((at.z * dir.x - at.x * dir.z) * side > 0)
  }
})

test('a tipped mug can be touched on its end disc or along the rim', () => {
  const it = prop({kind: 'can', r: .036, top: .038, h: .09})
  const {p, q} = it.body
  q.setFromAxisAngle(V(0, 0, 1), Math.PI / 2)
  for (const side of [-1, 1]) {
    const {point, normal} = touch(it, p.clone().add(V(side * .25, 0, 0)))
    assert.ok(Math.abs(point.x - p.x - .045 * side) < 1e-7)
    assert.ok(normal.x * side > .999)
  }
  const {point} = touch(it, p.clone().add(V(-.25, 0, .25)), -1)
  assert.ok(Math.abs(point.x - p.x + .045) < 1e-7)
  assert.ok(Math.abs(Math.hypot(point.y - p.y, point.z - p.z) - .038) < 1e-7)
})

test('the live remote rotation sets the edge, with clearance over the table', () => {
  const it = prop({kind: 'box', w: .048, h: .018, d: .17})
  const {p, q} = it.body
  q.setFromAxisAngle(V(0, 1, 0), 1.2)
  const eye = V(.28, .23, .08).applyQuaternion(q).add(p)
  const {point, center, normal} = touch(it, eye)
  const at = point.sub(p).applyQuaternion(q.clone().invert())
  assert.ok(Math.abs(at.x - .024) < 1e-7 && Math.abs(at.z) < .085)
  assert.ok(normal.dot(V(1, 0, 0).applyQuaternion(q)) > .999)
  assert.ok(center.y >= .436)
})

test('the paw moves continuously around a gift corner and clears its lid from directly above', () => {
  const it = prop({kind: 'box', w: .26, h: .22, d: .26}, 0), {p} = it.body
  let previous
  for (let n = -30; n <= 30; n++) {
    const {center} = touch(it, p.clone().add(V(.3, .12, .3 + n * .002)))
    if (previous) assert.ok(center.distanceTo(previous) < .002)
    previous = center
  }
  const {point, normal} = touch(it, p.clone().add(V(0, .35, 0)))
  assert.ok(Math.abs(point.y - .22) < 1e-7 && normal.y > .999)
})

test('the paw scoops below a hanging bauble and meets a loose one from the side', () => {
  const it = {...prop({kind: 'ball', r: .036}, 1.2), bauble: true, r: .027}
  const eye = V(.5, 1.12, .09)
  const {point, normal} = touch(it, eye)
  assert.ok(Math.abs(point.distanceTo(it.body.p) - .027) < 1e-7 && normal.y < -.3)
  it.loose = true
  assert.equal(touch(it, eye).normal.y, 0)
})
