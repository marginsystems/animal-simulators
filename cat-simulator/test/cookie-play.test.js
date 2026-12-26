import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame} from '../src/game.js'
import {cookieRay} from '../src/touch.js'
import {RIM} from '../src/plate.js'
import {V} from '../src/util.js'
import {room} from './table.js'

const dt = 1 / 120
const distance = (p, q) => Math.hypot(p.x - q.x, p.z - q.z)

function setup(x = .69, z = .14) {
  const {props, tree} = room()
  const on = {sound() {}, paid: assert.fail, falls: assert.fail}
  const g = createGame({tree, props, on})
  g.reset()
  g.screen = 'play'
  g.p.set(x, .42, z)
  g.simulate(dt)
  const plate = props.list.find(it => it.id === 'cookies')
  const cookies = props.cookies
  function look(it) {
    const p = it.body.p.clone()
    if (it.cookie) p.y += .005
    else {
      p.lerp(g.eye.clone().setY(p.y), RIM / distance(p, g.eye))
      p.y -= .0045
    }
    g.yaw = Math.atan2(g.eye.x - p.x, g.eye.z - p.z)
    g.pitch = Math.atan2(p.y - g.eye.y, distance(p, g.eye))
    g.simulate(dt)
  }
  function swipe(it, ticks) {
    look(it)
    g.press('paw')
    assert.equal(g.paw.target?.id, it.id)
    let touches = 0, hits = 0, transferred = 0
    for (let j = 0; j < ticks + 310; j++) {
      if (j === ticks) g.press('paw', false)
      g.simulate(dt)
      if (g.paw.touching) {
        touches++
        if (g.paw.swing?.struck) hits++
      }
      if (!touches) {
        assert.ok(plate.body.p.equals(plate.home))
        for (const c of cookies) assert.ok(c.body.p.equals(c.home))
      }
      if (it.cookie) for (const c of cookies) {
        if (c === it || c.home.y !== it.home.y) continue
        transferred = Math.max(transferred, distance(c.body.p, c.home))
      }
    }
    assert.equal(hits, 1)
    assert.equal(g.score, 0)
    assert.equal(g.watch, null)
    assert.deepEqual(g.bill, [])
    return transferred
  }
  return {g, plate, cookies, swipe, look}
}

test('aim picks the exposed biscuit, or the rim, and an intervening glass blocks the pick', () => {
  const {g, plate, cookies, look} = setup()
  for (const it of [...cookies, plate]) {
    look(it)
    assert.equal(g.choose()?.id, it.id)
  }
  const top = cookies[4], b = top.body
  assert.ok(cookieRay(b, b.p.clone().add(V(0, .1, 0)), V(0, -1, 0)) < .1)
  assert.equal(cookieRay(b, b.p.clone().add(V(.035, .1, 0)), V(0, -1, 0)), Infinity)
  look(top)
  const milk = g.obstacles.find(it => it.id === 'milk')
  milk.body.p.lerpVectors(b.p, g.eye, .3)
  assert.equal(g.choose()?.id, 'milk')
})

test('a swat into the lower layer moves its neighbour while the plate stays put', () => {
  const {cookies, plate, swipe} = setup()
  const push = swipe(cookies[3], 120)
  assert.ok(push > .015)
  assert.ok(distance(plate.body.p, plate.home) < .002)
})

test('the top cookie clears the rim under a firm swat and returns on restart', () => {
  const {g, cookies, plate, swipe} = setup(.53, .045)
  const top = cookies[4]
  swipe(top, 120)
  assert.ok(distance(top.body.p, plate.body.p) > RIM + top.body.shape.r)
  assert.ok(Math.abs(top.body.p.y - .425) < .001)
  assert.ok(!plate.broken && !plate.counted)
  g.reset()
  for (const it of cookies) {
    assert.ok(it.body.p.equals(it.home) && !it.body.awake && it.object.visible)
    assert.ok(!it.body.v.lengthSq() && !it.body.w.lengthSq())
  }
})

test('a short rim tap keeps the stack on board, a longer push spills part of it', () => {
  for (const ticks of [8, 218]) {
    const {cookies, plate, swipe} = setup(.24, .152)
    swipe(plate, ticks)
    const loose = cookies.filter(it => distance(it.body.p, plate.body.p) > RIM + it.body.shape.r)
    assert.ok(!plate.broken && plate.body.p.y > .42)
    if (ticks === 8) {
      assert.equal(loose.length, 0)
      assert.ok(distance(plate.body.p, plate.home) > .005)
    } else {
      assert.ok(loose.length > 0 && loose.length < cookies.length)
      for (const it of loose) assert.ok(Math.abs(it.body.p.y - .425) < .001)
    }
  }
})
