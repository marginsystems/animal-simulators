import assert from 'node:assert/strict'
import test from 'node:test'
import {createGame} from '../src/game.js'
import {V} from '../src/util.js'
import {room} from './table.js'

const dt = 1 / 120
const tilt = b => V(0, 1, 0).angleTo(V(0, 1, 0).applyQuaternion(b.q))
const heading = b => V(0, 0, -1).applyQuaternion(b.q).x
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

// Aim with the normal gameplay controls. Keep a clear runway for both
// props so a tip on the wood cannot be mistaken for a fall off the edge.
function round() {
  const {tree, props} = room()
  const events = []
  const on = {sound() {}, falls() { events.push('fall') }, paid() { events.push('bill') }, fell() { events.push('land') }}
  const g = createGame({tree, props, on})
  g.reset()
  g.screen = 'play'
  const item = id => props.list.find(it => it.id === id)
  return {g, props, events, item}
}

function push(id, height, ticks, offset = 0, setup) {
  const session = round()
  const {g, item} = session, it = item(id), b = it.body
  b.p.x = .6
  b.p.z = -.13
  g.p.set(.6, .42, .17)
  setup?.(session)
  g.yaw = Math.atan2(-offset, .30)
  g.pitch = Math.atan2(height - .25, Math.hypot(.30, offset))
  g.simulate(dt)
  const start = b.p.clone()
  g.press('paw')
  assert.equal(g.paw.target, it)
  let touched = false, hits = 0, held = 0, speed = 0, lean = 0, lift = 0
  for (let i = 0; i < ticks + 330; i++) {
    if (i === ticks) {
      held = distance(start, b.p)
      g.press('paw', false)
    }
    g.simulate(dt)
    if (g.paw.touching) {
      touched = true
      if (g.paw.swing?.struck) hits++
    }
    if (!touched) assert.ok(b.p.equals(start), 'moving before the toes touch')
    speed = Math.max(speed, Math.hypot(b.v.x, b.v.z))
    lean = Math.max(lean, tilt(b))
    lift = Math.max(lift, b.p.y - start.y)
  }
  return {...session, it, b, hits, held, speed, lean, lift, travel: distance(start, b.p)}
}

test('the flat plate glides farther under a loaded paw and stops without a hop', () => {
  const tap = push('cookies', .018, 8), firm = push('cookies', .018, 120)
  assert.ok(tap.held === 0 && tap.travel > .005 && tap.travel < .025)
  assert.ok(firm.held > .005 && firm.speed > tap.speed * 1.8)
  assert.ok(firm.travel > tap.travel * 3 && firm.travel < .14)
  for (const r of [tap, firm]) {
    assert.equal(r.hits, 1)
    assert.ok(r.lift < .001 && r.lean < .02 && Math.abs(heading(r.b)) < .02)
    assert.ok(!r.b.awake && !r.it.broken && !r.events.length)
    assert.equal(r.b.v.lengthSq() + r.b.w.lengthSq(), 0)
  }
})

test('a glancing swipe spins the lip in opposite directions on either side', () => {
  const left = push('cookies', .018, 120, -.05), right = push('cookies', .018, 120, .05)
  assert.ok(heading(left.b) > .5 && heading(right.b) < -.5)
  assert.ok(left.b.p.x > .61 && right.b.p.x < .59)
  assert.ok(Math.abs(left.travel - right.travel) < .005)
  assert.ok(Math.max(left.lift, right.lift) < .001)
})

test('a high tap rocks and recovers, a low shove slides, a high shove tips and pours', () => {
  const tap = push('milk', .108, 8)
  const low = push('milk', .025, 120)
  const high = push('milk', .108, 120)
  for (const r of [tap, low, high]) {
    assert.equal(r.hits, 1)
    assert.ok(!r.b.awake && !r.it.broken && !r.g.score)
    assert.deepEqual(r.events, [])
    assert.equal(r.b.fallT, 0)
  }
  assert.ok(tap.lean > .04 && tap.lean < .25 && tap.travel < .01)
  assert.ok(low.held > .005 && low.travel > .025 && low.lean < .25)
  for (const r of [tap, low]) {
    assert.ok(tilt(r.b) < .01)
    assert.equal(r.it.level, 1)
    assert.ok(!r.props.tablePools.some(p => p.m.visible))
  }
  assert.ok(high.held > .005 && tilt(high.b) > 1.45 && tilt(high.b) < 1.62)
  assert.ok(high.it.level < .01 && high.props.tablePools.some(p => p.m.visible))
  assert.ok(!high.props.pools.some(p => p.m.visible))
})

test('a sustained rim push slips off as the glass topples and never hits its exposed base', () => {
  const r = push('milk', .108, 510)
  assert.equal(r.hits, 0)
  assert.ok(tilt(r.b) > 1.45 && !r.g.paw.hold && !r.g.paw.out)
  assert.deepEqual(r.events, [])
})

test('the emptied glass is lighter and can be pushed again without reaching below the wood', () => {
  const {g, it, b, events} = push('milk', .108, 120)
  const start = b.p.clone(), emptyMass = 1 / b.im
  assert.ok(emptyMass > .12 && emptyMass < it.mass * .5)
  const d = distance(g.p, b.p)
  g.yaw = Math.atan2(g.p.x - b.p.x, g.p.z - b.p.z)
  g.pitch = Math.atan2(.025 - .25, d)
  g.press('paw')
  let touched = false
  for (let i = 0; i < 480; i++) {
    if (i === 100) g.press('paw', false)
    g.simulate(dt)
    if (g.paw.touching) {
      touched = true
      assert.ok(g.paw.at.y >= .437 - 1e-6)
    }
  }
  assert.ok(touched && distance(start, b.p) > .025)
  assert.ok(!b.awake && tilt(b) > 1.45)
  assert.deepEqual(events, [])
  g.reset()
  assert.equal(b.im, 1 / it.mass)
  assert.equal(it.level, 1)
})

test('a sliding plate transfers momentum to neighbouring props, respecting their mass', () => {
  const shove = (id, gap) => {
    const r = push('cookies', .018, 120, 0, ({item}) => {
      const b = item(id).body
      b.p.x = .6
      b.p.z = -.13 - gap
      b.q.setFromAxisAngle(V(0, 1, 0), id === 'remote' ? Math.PI / 2 : 0)
    })
    const b = r.item(id).body
    assert.ok(!b.awake && !r.b.awake)
    const travel = -.13 - gap - b.p.z
    assert.ok(r.travel < .055 && travel > .0005)
    return travel
  }
  const glass = shove('milk', .151)
  const remote = shove('remote', .138)
  const laptop = shove('laptop', .236)
  assert.ok(remote > glass && glass > 3 * laptop)
})

test('a push off the edge still starts the fall camera, breaks the glass and bills once', () => {
  const {g, events, item} = round()
  g.pitch = -.44
  g.press('paw')
  for (let i = 0; i < 850; i++) g.simulate(dt)
  assert.deepEqual(events, ['fall', 'bill', 'land'])
  assert.ok(item('milk').broken)
  assert.equal(g.score, 85)
  g.reset()
  assert.ok(!item('milk').body.awake && !item('milk').broken)
  assert.equal(item('milk').level, 1)
  assert.equal(g.score, 0)
})
