import test from 'node:test'
import assert from 'node:assert/strict'
import {MathUtils, Vector3} from 'three'
import {createRig} from '../src/player.js'
import {createStride, strideLength} from '../src/stride.js'

const step = 1 / 120, pad = .025002
const legs = ['FrontLeft', 'FrontRight', 'HindLeft', 'HindRight']
function fixture() {
  const cat = createRig(), stride = createStride(cat)
  const joint = name => cat.getObjectByName(name)
  const at = name => joint(name).getWorldPosition(new Vector3())
  const g = {p: cat.position, mode: 'walk', duck: 0, bodyYaw: 0}
  let phase = .25
  function tick(speed = 0, turn = 0) {
    g.bodyYaw += turn * step
    cat.rotation.y = g.bodyYaw + Math.PI
    g.p.x -= Math.sin(g.bodyYaw) * speed * step
    g.p.z -= Math.cos(g.bodyYaw) * speed * step
    phase = (phase + speed * step / strideLength(speed)) % 1
    joint('Pelvis').position.set(0, .22 - .078 * g.duck, -.156)
    joint('Chest').position.set(0, -.005, .312)
    stride(g, step, phase, speed, {duty: .665 - .121 * MathUtils.smoothstep(speed, .52, 1.18)})
    return legs.map(name => at(name + 'Paw'))
  }
  return {tick, g, at, local: p => cat.worldToLocal(p.clone())}
}

test('a normal walk has four evenly spaced contacts, the faster trot uses diagonal pairs', () => {
  for (const speed of [.78, 1.22]) {
    const {tick} = fixture()
    const down = p => p.y < pad + 1e-7
    let was = tick()
    const contacts = []
    for (let i = 0; i < 360; i++) {
      const now = tick(speed)
      if (i > 150) now.forEach((p, j) => {
        if (down(p) && !down(was[j])) contacts.push({i, j})
      })
      was = now
    }
    assert.ok(contacts.length >= 11)
    const cycle = strideLength(speed) / speed
    for (let n = 1; n < contacts.length; n++) {
      const {i, j} = contacts[n], previous = contacts[n - 1]
      const gap = (i - previous.i) * step / cycle
      if (speed < 1) {
        assert.ok(Math.abs(gap - .25) < .05)
        assert.equal(j, [3, 2, 0, 1][previous.j])
      } else if (previous.j < 2) {
        assert.equal(j, 3 - previous.j)
        assert.ok(gap < .07)
      } else assert.ok(gap > .43 && gap < .51)
    }
  }
})

test('a sharp pivot stays on the correct side of the spine, even while turning to jump', () => {
  for (const turn of [-5.5, 5.5]) for (const speed of [0, .2, .78]) {
    const {tick, local, g} = fixture()
    let was = tick()
    if (!speed) g.launch = {time: .16, at: 0}
    for (let i = 0; i < 240; i++) {
      const now = tick(speed, turn)
      for (const j of [0, 2]) {
        assert.ok(now[j].distanceTo(now[j + 1]) > .06)
        assert.ok(local(now[j]).x > 0 && local(now[j + 1]).x < 0)
        assert.ok([j, j + 1].some(k => now[k].distanceTo(was[k]) < 1e-7))
        for (const k of [j, j + 1]) {
          assert.ok(Math.abs(local(now[k]).z - (j ? -.148 : .167)) < .15)
        }
      }
      was = now
    }
  }
})

test('ducking under furniture folds the knees without dragging the wrists or hocks', () => {
  const {tick, at, g} = fixture()
  tick()
  for (let i = 0; i < 240; i++) {
    g.duck = Math.min(1, i / 45)
    const now = tick(.45)
    for (const [j, leg] of legs.entries()) {
      assert.ok(at(leg + 'Lower').y >= (j < 2 ? .053 : .073))
      assert.ok(at(leg + (j < 2 ? 'Wrist' : 'Hock')).y > .05)
      assert.ok(now[j].y >= pad - 1e-8)
    }
  }
})

test('hind legs trail then tuck, the leading forepaw finds the ledge before touchdown', () => {
  const {tick, g, local} = fixture()
  tick()
  const to = new Vector3(0, .42, -1)
  g.footing = (p, support = g) => {
    if (support.perch === 'table') p.z = Math.max(-1.11, p.z)
  }
  g.mode = 'air'
  g.air = {time: .5, lead: 1, support: {p: to, perch: 'table'}}
  let last
  for (let i = 0; i <= 60; i++) {
    const t = g.air.at = i * step
    g.p.set(0, .84 * t + 4.905 * t * (.5 - t), -2 * t)
    const now = tick()
    if (i === 12) assert.ok(local(now[2]).z < -.24)
    if (i === 30) assert.ok(local(now[2]).z > -.13)
    if (i === 59) assert.ok(Math.abs(now[1].z + 1.11) < .002)
    last = now
  }
  g.mode = 'walk'
  g.perch = 'table'
  g.air = null
  g.landing = {at: 0, lead: 1}
  const touch = tick()
  touch.forEach((p, j) => assert.ok(p.distanceTo(last[j]) < 1e-7))
  assert.ok(touch[1].y < touch[0].y && touch[0].y < touch[2].y)
})
