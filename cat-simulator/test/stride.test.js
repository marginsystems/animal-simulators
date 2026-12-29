import test from 'node:test'
import assert from 'node:assert/strict'
import {Bone, Group, Vector3} from 'three'
import {createStride, strideLength} from '../src/stride.js'

const pad = .025002
const names = ['FrontLeft', 'FrontRight', 'HindLeft', 'HindRight']
function fixture() {
  const room = new Group(), cat = new Group()
  room.add(cat)
  const joint = (parent, name) => {
    const b = new Bone()
    b.name = name
    parent.add(b)
    return b
  }
  const root = joint(cat, 'Root'), pelvis = joint(root, 'Pelvis'), chest = joint(root, 'Chest')
  for (const name of names) {
    const rear = name.startsWith('Hind')
    const upper = joint(rear ? pelvis : chest, name + 'Upper')
    const lower = joint(upper, name + 'Lower')
    const ankle = joint(lower, name + (rear ? 'Hock' : 'Wrist'))
    joint(ankle, name + 'Paw')
  }
  const g = {mode: 'walk', p: room.position, crouch: 0, yaw: 0, strideScale: 1}
  const stride = createStride(cat)
  const at = name => cat.getObjectByName(name).getWorldPosition(new Vector3())
  let phase = .25
  function step(dt, speed = 0, pose = {}) {
    room.rotation.y = g.yaw + Math.PI
    g.p.x -= Math.sin(g.yaw) * speed * dt
    g.p.z -= Math.cos(g.yaw) * speed * dt
    phase = (phase + speed * dt / strideLength(speed)) % 1
    pelvis.position.set(0, .220 - .060 * g.crouch, -.155)
    chest.position.set(0, .215 - .063 * g.crouch, .155)
    pelvis.rotation.y = .04 * Math.cos(2 * Math.PI * phase)
    chest.rotation.z = .05 * Math.sin(2 * Math.PI * phase)
    stride(g, dt, phase, speed, pose)
    return names.map(n => at(n + 'Paw'))
  }
  return {g, step, at}
}

test('all four supports stay in world space at a walk and a trot, then settle after braking', () => {
  for (const hz of [30, 60, 120]) for (const speed of [.4, 1.25]) {
    const {step, g} = fixture()
    g.p.set(.41, .76, -.18)
    g.yaw = .6
    g.strideScale = speed < 1 ? .64 : 1
    let prev = step(0)
    const held = [0, 0, 0, 0], swings = [0, 0, 0, 0]
    const down = p => Math.abs(p.y - g.p.y - pad) < 1e-8
    for (let i = 0; i < hz * 3; i++) {
      const now = step(1 / hz, speed, {lift: .048, duty: speed < 1 ? .67 : .54})
      assert.ok(now.filter(down).length >= 2)
      for (const [j, p] of now.entries()) {
        assert.ok(p.y >= g.p.y + pad - 1e-8)
        if (down(p) && down(prev[j])) {
          assert.ok(p.distanceTo(prev[j]) < 1e-7, names[j] + ' slid')
          held[j]++
        }
        if (p.y > g.p.y + pad + .021) swings[j]++
      }
      prev = now
    }
    assert.ok(held.every(n => n > hz))
    assert.ok(swings.every(n => n > 3))
    for (let n = 0; n < hz; n++) prev = step(1 / hz)
    assert.ok(prev.every(down))
    step(1 / hz, speed)
    const reset = g.p.set(1.5, 0, -2.9)
    for (const p of step(1 / hz)) assert.ok(down(p) && p.distanceTo(reset) < .25)
  }
})

test('turning moves one paw of each pair at a time and keeps the other fixed', () => {
  const {g, step} = fixture()
  let last = step(0)
  for (let i = 0; i < 300; i++) {
    g.yaw += .02
    const now = step(1 / 60)
    for (const pair of [[0, 1], [2, 3]]) {
      assert.ok(pair.some(j => now[j].distanceTo(last[j]) < 1e-8))
      assert.ok(pair.every(j => now[j].distanceTo(last[j]) < .04))
    }
    last = now
  }
})

test('hind knees fold forward of the hocks as the spine lowers and pads stay put', () => {
  const {g, step, at} = fixture()
  const initial = step(0)
  for (let i = 0; i <= 60; i++) {
    g.crouch = i / 60
    const now = step(1 / 60)
    now.forEach((p, j) => assert.ok(p.distanceTo(initial[j]) < 1e-7))
    for (const side of ['HindLeft', 'HindRight']) {
      const hock = at(side + 'Hock'), knee = at(side + 'Lower')
      assert.ok(knee.z < hock.z - .04)
      assert.ok(hock.y > .055 && knee.y > .07)
    }
  }
})

test('the launch keeps rear support, flight tucks the feet, and the front paws land first', () => {
  const {g, step} = fixture()
  const dt = 1 / 120, initial = step(0)
  for (let i = 0; i < 20; i++) {
    g.launch = {at: i * dt, time: 20 * dt}
    const now = step(dt)
    for (const j of [2, 3]) assert.ok(now[j].distanceTo(initial[j]) < 1e-7)
  }
  g.launch = null
  g.mode = 'air'
  let previous = step(dt, 0)
  for (let i = 0; i <= 48; i++) {
    g.air = {at: i * dt, time: 48 * dt}
    g.p.y = 4.905 * g.air.at * (g.air.time - g.air.at)
    g.p.z -= dt * 1.2
    const now = step(dt, 0, {tuck: .9})
    if (i === 24) assert.ok(now.every(p => p.y > g.p.y + .07))
    if (i > 0) now.forEach((p, j) => assert.ok(p.distanceTo(previous[j]) < .048))
    previous = now
  }
  g.mode = 'walk'
  g.air = null
  g.landing = {at: 0}
  const touch = step(dt)
  touch.forEach((p, j) => assert.ok(p.distanceTo(previous[j]) < 1e-6))
  assert.ok(touch[0].y < touch[2].y - .02)
  g.landing.at = .1
  for (const p of step(dt)) assert.ok(Math.abs(p.y - pad) < 1e-7)
})

test('the matching paw reaches toward the room contact while the other three stay planted', () => {
  const {step, g} = fixture()
  const rest = step(0)
  g.paw = {side: 1, out: 1, at: new Vector3(.075, .114, -.355), bend: .05}
  const hit = step(1 / 60)
  assert.ok(hit[1].distanceTo(g.paw.at) < .027)
  for (const j of [0, 2, 3]) assert.ok(hit[j].distanceTo(rest[j]) < 1e-7)
})
