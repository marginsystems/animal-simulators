import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createMilk} from '../src/milk.js'
import {room} from './table.js'
import {PERCHES, RUG} from '../src/room.js'
import {V, dice} from '../src/util.js'

const dt = 1 / 120
const glass = () => ({p: V(.65, .49, 0), q: new T.Quaternion(), v: V(), w: V()})
const tilt = (body, angle) => body.q.setFromAxisAngle(V(0, 0, 1), angle)

// Measure the actual rendered triangles, including the free surface.
function measure(milk, body) {
  milk.draw()
  const {position, normal} = milk.geometry.attributes
  const count = milk.geometry.drawRange.count
  assert.ok(count <= position.count)
  const a = V(), b = V(), c = V(), cross = V(), n = V()
  let volume = 0, slope = null
  for (let i = 0; i < count; i += 3) {
    a.fromBufferAttribute(position, i)
    b.fromBufferAttribute(position, i + 1)
    c.fromBufferAttribute(position, i + 2)
    volume += a.dot(cross.crossVectors(b, c)) / 6
    n.fromBufferAttribute(normal, i).applyQuaternion(body.q)
    if (n.y > .98 && n.y > (slope?.y ?? 0)) slope = n.clone()
    for (const p of [a, b, c]) {
      const h = p.y + .0625
      assert.ok(h >= .008 && h <= .12501)
      assert.ok(Math.hypot(p.x, p.z) < .03121 + (h - .008) * (.0345 - .0312) / .117)
    }
  }
  return {volume, slope}
}

test('the milk stays level inside the tapered glass and keeps its volume through a wobble', () => {
  const milk = createMilk(), body = glass()
  const start = measure(milk, body).volume
  assert.ok(start > .00023 && start < .00027)
  for (const angle of [.2, -.48, .79, .36, 0]) {
    tilt(body, angle)
    assert.equal(milk.step(body, dt), 0)
    const {volume, slope} = measure(milk, body)
    assert.ok(slope.y > .99999)
    assert.ok(Math.abs(volume / start - 1) < .002)
  }
})

test('a lateral impulse sends a small wave across the glass which settles without draining', () => {
  const milk = createMilk(), body = glass()
  body.v.x = .21
  const slopes = []
  for (let i = 0; i < 200; i++) {
    assert.equal(milk.step(body, dt), 0)
    if (i % 5 === 0) slopes.push(measure(milk, body).slope.x)
  }
  assert.ok(Math.max(...slopes) > .05 && Math.min(...slopes) < -.01)
  assert.ok(Math.abs(slopes.at(-1)) < .001)
  assert.equal(milk.level, 1)
})

test('only excess over the lower lip drains, with a decreasing fill visible even on its side', () => {
  const body = glass(), milk = createMilk()
  const start = measure(milk, body).volume
  tilt(body, 1.1)
  let poured = milk.step(body, dt)
  assert.ok(poured > 0 && poured < .05)
  const local = milk.rim.clone().sub(body.p).applyQuaternion(body.q.clone().invert())
  assert.ok(Math.abs(local.y - .0625) < .0001 && local.x < -.034)
  for (let i = 0; i < 120; i++) poured += milk.step(body, dt)
  assert.ok(poured > .1 && poured < .8)
  assert.equal(milk.step(body, dt), 0)
  for (const angle of [0, Math.PI / 2, 2, Math.PI]) {
    tilt(body, angle)
    poured += milk.step(body, dt)
    const {volume} = measure(milk, body)
    assert.ok(Math.abs(volume / start + poured - 1) < .005)
  }
  for (let i = 0; i < 120; i++) poured += milk.step(body, dt)
  assert.ok(Math.abs(poured - 1) < 1e-7)
  assert.equal(measure(milk, body).volume, 0)
  assert.equal(milk.empty(), 0)
  milk.reset()
  assert.equal(measure(milk, glass()).volume, start)
})

test('milk lands where the stream crosses the table and only the remainder spills on breaking', () => {
  const {props} = room(), random = dice(17)
  const glass = props.list.find(it => it.id === 'milk')
  const {body} = glass, {tablePools, pools} = props
  const step = (frames, speed = 1) => {
    for (let i = 0; i < frames; i++) props.step(dt * speed, random, {land() {}})
    props.draw()
  }
  const amount = layer => layer.reduce((sum, o) => sum + (o.goal / .25) ** 2, 0)
  const full = glass.object.children[0].geometry.drawRange.count
  assert.ok(full > 0 && Number.isFinite(full))

  // A steady tilt below the lip, followed by a pour onto the tabletop.
  body.p.x = .68
  tilt(body, .56)
  step(60)
  assert.equal(glass.level, 1)
  tilt(body, 1.1)
  step(120)
  assert.ok(glass.level > 0 && glass.level < 1)
  assert.ok(Math.abs(glass.level + amount(tablePools) - 1) < 1e-6)
  assert.equal(amount(pools), 0)
  const wet = tablePools.find(o => o.m.visible)
  assert.ok(wet.x < body.p.x && wet.x > PERCHES.table.x0)
  assert.equal(wet.y, PERCHES.table.y)
  const shader = {...T.ShaderLib.physical, uniforms: {}}
  wet.m.material.onBeforeCompile(shader)
  const bounds = shader.uniforms.poolBounds.value
  assert.ok(Math.abs(bounds.x - bounds.z - PERCHES.table.x0) < 1e-7)
  assert.ok(Math.abs(bounds.y + bounds.w - PERCHES.table.z1) < 1e-7)

  // Moving just the mouth over the edge should wet the rug, not the table.
  props.reset()
  body.p.x = PERCHES.table.x0 + .025
  tilt(body, 1.1)
  step(8)
  assert.ok(glass.level < 1)
  assert.equal(amount(pools), 0, 'milk is still falling')
  step(112)
  assert.equal(amount(tablePools), 0)
  assert.equal(pools.find(o => o.m.visible).y, RUG.h)
  assert.ok(Math.abs(glass.level + amount(pools) - 1) < 1e-6)

  // Break partway through a slow-motion pour. The airborne portion lands later.
  props.reset()
  body.p.x = .66
  tilt(body, Math.PI / 2)
  step(52, .17)
  const inGlass = glass.level + glass.owed, landed = amount(tablePools)
  assert.ok(inGlass + landed < 1 && inGlass > 0)
  props.smash(glass, 3, random)
  assert.ok(Math.abs(amount(tablePools) - landed - inGlass) < 1e-6)
  props.smash(glass, 3, random)
  step(120)
  assert.ok(Math.abs(amount(tablePools) - 1) < 1e-6)
  assert.equal(amount(pools), 0)
  assert.equal(glass.level, 0)

  body.still = body.touching = 1
  props.reset()
  step(120)
  assert.equal(body.still + body.touching + glass.owed, 0)
  assert.equal(glass.level, 1)
  assert.equal(glass.object.children[0].geometry.drawRange.count, full)
  assert.ok([...pools, ...tablePools].every(o => !o.m.visible && !o.goal && !o.size))
})

test('a moving stream leaves a trail and smashing the empty glass adds no second spill', () => {
  const {props} = room(), random = dice(21)
  const item = props.list.find(o => o.id === 'milk')
  const {body} = item
  tilt(body, Math.PI / 2)
  body.p.set(0, .46, .35)
  body.v.z = 1.15
  const step = dt => props.step(dt, random, {land() {}})
  for (let i = 0; i < 360; i++) {
    body.p.addScaledVector(body.v, dt * .17)
    step(dt * .17)
  }
  props.draw()
  assert.equal(item.level, 0)
  assert.equal(item.object.children[0].geometry.drawRange.count, 0)
  props.smash(item, 3, random)
  for (let i = 0; i < 120; i++) step(dt)
  const trail = props.pools.filter(o => o.m.visible)
  assert.ok(trail.some(o => o.y === 0) && trail.some(o => o.y === RUG.h))
  assert.ok(Math.abs(trail.reduce((sum, o) => sum + (o.goal / .25) ** 2, 0) - 1) < 1e-6)
})
