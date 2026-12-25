import test from 'node:test'
import assert from 'node:assert/strict'
import {STEP, createGait, stride} from '../src/gait.js'
import {advanceStep} from '../src/footfalls.js'
import {soleBend} from '../src/legs.js'
import {V, damp} from '../src/util.js'

function route(input) {
  const g = {mode: 'walk', p: V(), v: V(), step: STEP, leg: 0, yaw: 0}
  const gait = createGait(), dt = 1 / 120
  let previous, contacts = 0, lifts = 0
  for (let frame = 0; frame < 480; frame++) {
    const [x, z, yaw] = input(frame * dt)
    const c = Math.cos(yaw), s = Math.sin(yaw)
    g.yaw = yaw
    g.v.x = damp(g.v.x, 1.25 * (c * x - s * z), 10, dt)
    g.v.z = damp(g.v.z, -1.25 * (s * x + c * z), 10, dt)
    g.pace = g.v.length()
    advanceStep(g, g.v.x * dt, g.v.z * dt)
    g.p.addScaledVector(g.v, dt)
    gait.live(g, dt)
    const feet = [0, 1].map(i => {
      const p = gait.paw(g, i)
      const at = V(g.p.x + c * p.x - s * p.z, p.y, g.p.z - s * p.x - c * p.z)
      const old = previous?.[i]
      if (old) {
        const drift = at.distanceTo(old.at)
        assert.ok(drift < .05, 'abrupt movement at frame ' + frame)
        if (old.up === 0 && p.up === 0) {
          assert.ok(drift < 1e-8, 'planted foot moved at frame ' + frame)
          contacts++
        }
        if (!old.up && p.up) lifts++
      }
      return {at, up: p.up}
    })
    assert.ok(feet.some(p => p.up === 0))
    assert.ok(feet[0].at.distanceTo(feet[1].at) > .038)
    previous = feet
  }
  assert.ok(contacts > 350 && lifts > 4)
}

test('plants stay fixed through curved walks, slow steps, side steps and reversals', () => {
  route(t => [0, .74, 1.65 * t])
  route(() => [0, .31, 0])
  route(() => [1, 0, 0])
  route(t => [0, t % 1 < .5 ? 1 : -1, 0])
})

test('braking, short taps and pivots finish one step before lifting the other', () => {
  route(t => [0, t % 1 < .51 ? .9 : 0, 0])
  route(t => [0, t % .35 < .17 ? .7 : 0, 0])
  route(t => [0, t % 1 < .32 ? .9 : 0, t * 3.1])
})

test('the wrist folds before peak lift, opens for landing and compensates for its own curvature', () => {
  assert.ok(stride(.73).curl > .9 && stride(.96).curl === 0)
  for (const reach of [.075, .14, .26]) {
    const from = V(.04, .1, -.06), to = V(.04, .0115, reach - .06)
    const a = soleBend(from, to, .0105)
    const offset = .0105 * (5.4 * (1 - Math.cos(a)) / a + 1.5 * Math.sin(a))
    assert.ok(Math.abs(reach * Math.sin(a) - (from.y - to.y) * Math.cos(a) - offset) < .0002)
  }
})

test('creeping from rest lifts each paw before its pad cue', () => {
  for (const pace of [.08, .1, .13]) {
    const gait = createGait(), dt = 1 / 120, lifted = [false, false]
    const g = {mode: 'walk', p: V(), v: V(), step: STEP, leg: 0, yaw: 0, pace: 0}
    advanceStep(g, 0, 0)
    gait.live(g, dt)
    let heard = 0
    for (let frame = 0; frame < 480; frame++) {
      g.pace = pace
      g.p.z -= pace * dt
      const cue = advanceStep(g, 0, -pace * dt)
      gait.live(g, dt)
      for (const i of [0, 1]) if (gait.paw(g, i).up > .016) lifted[i] = true
      if (cue) {
        assert.ok(lifted[g.leg], 'cue without a swing at ' + pace)
        assert.equal(gait.paw(g, g.leg).up, 0)
        lifted[g.leg] = false
        heard++
      }
    }
    assert.ok(heard >= 2)
  }
})
