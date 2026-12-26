import assert from 'node:assert/strict'
import test from 'node:test'
import {Body} from '../src/bodies.js'
import {separate} from '../src/clearance.js'
import {beginReach, newPaw, reach, release, swat} from '../src/stroke.js'
import {contact} from '../src/touch.js'
import {V} from '../src/util.js'

const dt = 1 / 120, n = V(), radius = .0225
function prop(id, shape, x, z, yaw = 0) {
  const body = new Body(shape)
  body.p.set(x, .42 + shape.h / 2, z)
  body.q.setFromAxisAngle(V(0, 1, 0), yaw)
  return {id, body, reach: Math.max(shape.r ?? shape.w / 2, shape.h / 2)}
}
const glass = (x, z) => prop('milk', {kind: 'can', r: .033, h: .125, top: .037}, x, z)
const plate = () => prop('cookies', {kind: 'can', r: .075, h: .045, top: .088}, .40, .11)

function table(target, ...others) {
  const g = {obstacles: [target, ...others], paw: newPaw(), mode: 'walk', perch: 'table',
    eye: V(.4, .67, .21), lean: 0, yaw: 0, facing: d => d.set(0, -.43, -1).normalize()}
  beginReach(g, target)
  return g
}
function clear(g) {
  const p = g.paw.at
  assert.ok(p.y >= .437 - 1e-6, 'the paw clears the table, even on the downswing')
  for (const it of g.obstacles) {
    if (it.broken || it === g.paw.target && !g.paw.swing?.struck) continue
    assert.ok(separate(p, radius, it, n) < 1e-5, 'the paw clears ' + it.id)
  }
}
function hold(g) {
  for (let i = 0; i < 80; i++) {
    g.paw.t += dt
    reach(g, dt)
    clear(g)
  }
}
function flick(g) {
  const hits = []
  release(g)
  clear(g)
  while (g.paw.swing) {
    g.paw.touching = false // same one-tick impact flag as game.pawStep
    swat(g, dt, (it, hit) => {
      if (hit) assert.ok(hit.center.distanceTo(g.paw.at) < .00001)
      hits.push(it)
    })
    if (!g.paw.touching) clear(g)
  }
  return hits
}

test('the left paw clears the cookies before pressing and flicking the glass', () => {
  const milk = glass(.225, -.17), cookies = plate(), g = table(milk, cookies)
  assert.equal(g.paw.side, -1)
  assert.ok(separate(V(.341, .475, .076), radius, cookies, n) > .01, 'resting pose would clip the stack')
  clear(g)
  hold(g)
  assert.ok(g.paw.touching)
  const hit = contact(milk, g.eye, g.yaw, -1)
  assert.ok(g.paw.at.distanceTo(hit.center) <= .00201, 'only the soft toe pressure is allowed')
  assert.deepEqual(flick(g), [milk])
})

test('a thin tilted screen stops both a single tap and a long push at its near face', () => {
  for (const push of [false, true]) {
    const milk = glass(.37, -.25)
    const screen = prop('screen', {kind: 'box', w: .34, h: .26, d: .005}, .40, -.04, .30)
    const g = table(milk, screen)
    if (push) {
      hold(g)
      assert.ok(!g.paw.touching && !g.paw.creep && g.paw.at.z > -.04)
    }
    assert.deepEqual(flick(g), [null])
  }
})

test('a barrier moved behind the toes stops pressure immediately and a broken one releases it', () => {
  const milk = glass(.37, -.25), g = table(milk)
  hold(g)
  assert.ok(g.paw.touching)
  const wall = prop('screen', {kind: 'box', w: .34, h: .26, d: .005}, .40, -.04)
  g.obstacles.push(wall)
  assert.equal(reach(g, dt), null)
  assert.ok(!g.paw.touching)
  wall.broken = true
  assert.ok(reach(g, dt))
})

test('an unobstructed tap on a low remote lands once and clears its buttons on recovery', () => {
  const remote = prop('remote', {kind: 'box', w: .048, h: .018, d: .17}, .43, -.12, 1.2)
  assert.deepEqual(flick(table(remote)), [remote])
})
