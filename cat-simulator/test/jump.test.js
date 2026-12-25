import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame} from '../src/game.js'
import {PERCHES, TREE} from '../src/room.js'
import {V} from '../src/util.js'

// Use the player's 120 Hz step, real ledges and live gait. No renderer or
// audio device is created. The fir stays upright while the paws catch it.
function room() {
  const noop = () => {}, position = V(TREE.x, 0, TREE.z)
  const tree = {group: {position}, state: {rate: V()}, reset: noop, step: noop,
    shake: noop, push: noop, toWorld: (p, out) => out.copy(p).add(position)}
  const props = {list: [], all: [], reset: noop, step: noop}
  const g = createGame({tree, props, on: {sound: noop}})
  g.reset()
  g.screen = 'play'
  return g
}

function tick(g, frames = 1) {
  for (let n = 0; n < frames; n++) g.simulate(1 / 120)
}

function until(g, mode, observe) {
  for (let n = 0; n < 180 && g.mode !== mode; n++) {
    observe?.()
    tick(g)
  }
  assert.equal(g.mode, mode)
}

const paws = g => [0, 1].map(i => g.gait.paw(g, i))

function inRoom(g, p) {
  const c = Math.cos(g.yaw), s = Math.sin(g.yaw)
  return V(g.p.x + c * p.x - s * p.z, g.p.y + p.y, g.p.z - s * p.x - c * p.z)
}

function planted(g) {
  return paws(g).map(p => {
    assert.ok(p.ground > .95 && Math.abs(p.y - .014) < .005)
    const at = inRoom(g, p)
    g.footing(at)
    return at
  })
}

function flat() {
  const g = room()
  g.put(-.25, -.2, Math.PI)
  tick(g)
  assert.ok(!g.goal)
  return g
}

test('a hop gathers over planted forepaws before lift, ignoring repeated jump presses', () => {
  const g = flat(), start = g.p.clone(), height = g.eye.y
  g.press('jump')
  let low = height
  const pressed = g.time
  until(g, 'air', () => {
    assert.ok(g.mode === 'walk' && g.launch)
    assert.ok(g.p.distanceTo(start) < .002)
    if (g.launch.at < .6 * g.launch.time) planted(g)
    low = Math.min(low, g.eye.y)
    g.press('jump')
  })
  assert.ok(g.time - pressed >= .1 && g.time - pressed < .22)
  assert.ok(low < height - .01)
  assert.ok(!g.launch && g.v.y > 0)
  const flight = g.air
  let top = 0
  until(g, 'walk', () => {
    top = Math.max(top, g.p.y)
    g.press('jump')
    assert.equal(g.air, flight)
  })
  assert.ok(top > .08)
  tick(g, 60)
  assert.ok(g.mode === 'walk' && !g.launch, 'airborne taps never queue a second hop')
})

test('the wrists fold, toes open on the reach and the forepaws touch down in succession', () => {
  for (const lead of [0, 1]) {
    const g = flat()
    g.leg = lead
    g.press('jump')
    until(g, 'air')
    let curl = 0, splay = 0, reach = 0, before
    until(g, 'walk', () => {
      const feet = paws(g)
      before = inRoom(g, feet[lead])
      for (const p of feet) {
        if (g.v.y > 0) curl = Math.max(curl, p.curl)
        else {
          splay = Math.max(splay, p.splay)
          reach = Math.max(reach, p.z)
        }
      }
    })
    assert.ok(curl > .2, 'the toes curl on the way up')
    assert.ok(splay > .12, 'the toes spread on the way down')
    assert.ok(reach > .22, 'the forelegs extend to catch the landing')
    const feet = paws(g)
    assert.ok(feet[lead].y < .017 && feet[1 - lead].y > feet[lead].y + .001)
    const at = inRoom(g, feet[lead])
    assert.ok(Math.hypot(at.x - before.x, at.z - before.z) < .003, 'the lead pad lines up before impact')
    tick(g, 3) // After 25 ms the trailing pad is within 2 mm of the floor.
    assert.ok(paws(g)[1 - lead].y < .016)
    planted(g)
  }
})

// Observe the response to impact separately from the launch crouch.
function recover(g) {
  until(g, 'walk')
  assert.ok(g.landing)
  let peak = g.crouch, frame = 0, rest
  for (let n = 1; n <= 54; n++) {
    tick(g)
    if (g.crouch > peak) { peak = g.crouch; frame = n }
    if (n < 7) continue
    const feet = planted(g)
    rest ??= feet
    feet.forEach((p, i) => assert.ok(p.distanceTo(rest[i]) < .005, 'a pad slid under load'))
  }
  assert.ok(frame > 0 && frame < 24, 'compression builds after contact')
  assert.ok(peak > .48 && g.crouch < .08)
  return peak
}

test('walking off the coffee table compresses the shoulders more than a flat hop', () => {
  const hop = flat(), drop = room()
  hop.press('jump')
  until(hop, 'air')
  const soft = recover(hop)
  drop.yaw = Math.PI
  drop.press('up')
  until(drop, 'air')
  drop.press('up', false)
  assert.ok(drop.p.y >= PERCHES.table.y - .01)
  const hard = recover(drop)
  assert.equal(hop.p.y, 0)
  assert.equal(drop.p.y, 0)
  assert.ok(hard > soft, 'the higher fall needs a deeper landing')
})

test('a jump to the table plants on its top and resets cleanly on impact', () => {
  const g = room()
  g.put(.6, 1.55, 0)
  g.pitch = .1
  tick(g)
  assert.equal(g.goal?.perch, 'table')
  const target = g.goal.at.clone()
  g.press('jump')
  g.look(0, 1.15) // Looking down at the paws cannot change the selected ledge.
  until(g, 'air')
  until(g, 'walk')
  assert.equal(g.perch, 'table')
  assert.ok(g.p.distanceTo(target) < .001)
  assert.ok(g.landing)
  tick(g, 8)
  const table = PERCHES.table
  for (const p of planted(g)) {
    assert.ok(p.x > table.x0 && p.x < table.x1 && p.z > table.z0 && p.z < table.z1)
  }
  g.reset()
  assert.ok(!g.landing && !g.launch && !g.crouch)
})

test('preparing a jump cancels a pending swat and resetting cancels the launch', () => {
  const g = flat()
  const tap = () => { g.press('paw'); g.press('paw', false) }
  tap()
  tick(g, 4)
  tap()
  assert.ok(g.paw.swing && g.paw.queued)
  g.press('jump')
  tick(g, 2)
  tap()
  tick(g, 9)
  assert.ok(g.launch && !g.paw.hold && !g.paw.swing && !g.paw.queued)
  assert.equal(g.slaps, 0)
  g.reset()
  tick(g, 60)
  assert.equal(g.mode, 'walk')
  assert.ok(!g.launch && !g.jumped && !g.crouch)
  assert.equal(g.slaps, 0)
})

test('a tree catch keeps the paws high and the cat braces before jumping down', () => {
  const g = room()
  g.put(TREE.x, TREE.z + 1.1, 0)
  g.pitch = .1
  tick(g)
  assert.ok(g.goal?.tree)
  g.press('jump')
  until(g, 'air')
  until(g, 'tree')
  assert.ok(g.landing && paws(g).every(p => p.y > .05))
  tick(g, 10)
  assert.ok(g.crouch > .2)
  g.yaw = Math.PI
  g.pitch = -.2
  tick(g, 36)
  assert.ok(paws(g).every(p => p.climb.grip === 1))
  g.press('jump')
  tick(g, 5)
  assert.ok(g.launch && g.mode === 'tree')
  until(g, 'air')
  until(g, 'walk')
  assert.ok(g.landing && !g.perch)
})

test('looking down during a tree catch eases the camera into the grip', () => {
  const g = room()
  g.put(TREE.x, TREE.z + 1.1, 0)
  tick(g)
  g.press('jump')
  until(g, 'air')
  g.look(0, .95)
  let last = 0
  until(g, 'tree', () => {
    const weight = g.gait.hang
    assert.ok(Math.abs(weight - last) < .12)
    last = weight
  })
  assert.ok(last > .96 && Math.abs(g.gait.hang - last) < .04)
})
