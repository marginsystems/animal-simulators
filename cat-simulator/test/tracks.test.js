import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame} from '../src/game.js'
import {BASKET, ROOM, RUG, TREE} from '../src/room.js'
import {V} from '../src/util.js'

// Run the fixed-step simulation with the real gait, paw reach and room support.
const milk = '#f6f1e6', tea = '#b66028'
function tick(g, frames = 1) {
  for (let i = 0; i < frames; i++) g.simulate(1 / 120)
}

function room(x = 0, z = 1.02, yaw = Math.PI) {
  const noop = () => {}, pools = []
  const tree = {group: {position: V(TREE.x, 0, TREE.z)}, state: {rate: V()}, reset: noop, step: noop}
  const props = {list: [], all: [], pools, reset: () => { pools.length = 0 }, step: noop}
  const g = createGame({tree, props, on: {sound: noop}})
  g.reset()
  g.screen = 'play'
  g.put(x, z, yaw)
  tick(g)
  return {g, pools}
}

function foot(g, side) {
  const f = g.gait.paw(g, side < 0 ? 0 : 1)
  const p = V(f.x, f.y, -f.z).applyAxisAngle(V(0, 1, 0), g.bodyYaw ?? g.yaw).add(g.p)
  return {f, p}
}

// Two separate puddles, each small enough to touch just one paw.
function spill(g, pools) {
  for (const side of [-1, 1]) {
    const {p} = foot(g, side)
    pools.push({x: p.x, z: p.z, size: .05, colour: side < 0 ? milk : tea})
  }
  tick(g)
}

test('each planted paw transfers its own colour from the rug onto the boards', () => {
  // Clear the new table-leg collision volume and cover the route at walking speed.
  const {g, pools} = room(-.19, .03, 3.04)
  spill(g, pools)
  const {marks} = g.tracks
  assert.equal(marks.length, 0)
  g.press('up')
  for (let i = 0; i < 231; i++) {
    const before = marks.length
    tick(g)
    if (before === marks.length) continue
    assert.equal(marks.length, before + 1)
    const m = marks.at(-1), {f, p} = foot(g, m.side)
    assert.ok(f.load > .88 && f.up < .002)
    assert.ok(Math.hypot(m.x - p.x, m.z - p.z) < 1e-7)
    assert.equal(m.yaw, f.yaw)
    assert.equal(m.colour, m.side < 0 ? milk : tea)
    const rug = Math.abs(m.x - RUG.x) < RUG.w && Math.abs(m.z - RUG.z) < RUG.d
    assert.equal(m.y, rug ? RUG.h : 0)
    assert.notEqual(m.side, marks.at(-2)?.side)
    assert.ok(m.amount > 0 && m.amount < (marks.at(-3)?.amount ?? 1))
  }
  assert.ok(marks.length >= 6 && marks[0].y === RUG.h && marks.at(-1).y === 0)
})

test('the rug absorbs more liquid per step than the boards', () => {
  const [rug, boards] = [-.22, -1].map(x => {
    const {g, pools} = room(x, -.3)
    spill(g, pools)
    g.press('up')
    tick(g, 152)
    return g.tracks.marks
  })
  for (const side of [-1, 1]) {
    const [firstRug, nextRug] = rug.filter(m => m.side === side)
    const [firstBoard, nextBoard] = boards.filter(m => m.side === side)
    assert.equal(firstRug.amount, firstBoard.amount)
    assert.ok(nextRug.amount < nextBoard.amount)
  }
})

test('a spill stops at the rug edge, even when the paws straddle it', () => {
  const edge = RUG.x - RUG.w
  for (const sides of [[-1], [1], [-1, 1]]) {
    const {g, pools} = room(edge, 0, 0)
    // Both pads are within the uncut radius of either pool.
    for (const side of sides) pools.push({x: edge + .01 * side, z: foot(g, side).p.z,
      size: .25, colour: side < 0 ? milk : tea})
    tick(g)
    pools.length = 0
    g.press('up')
    tick(g, 96)
    const {marks} = g.tracks
    assert.deepEqual(new Set(marks.map(m => m.side)), new Set(sides))
    for (const m of marks) assert.equal(m.colour, m.side < 0 ? milk : tea)
  }
})

test('a raised paw stays clean even when a spill reaches the other paw', () => {
  const {g, pools} = room()
  g.press('paw')
  tick(g, 60)
  const raised = g.paw.side
  assert.ok(g.paw.out > .9)
  spill(g, pools)
  pools.length = 0
  g.press('paw', false)
  tick(g, 90)
  assert.equal(g.tracks.marks.length, 0)
  g.press('up')
  tick(g, 163)
  assert.ok(g.tracks.marks.length >= 2)
  assert.ok(g.tracks.marks.every(m => m.side === -raised))
})

test('stationary paws leave no trail, wet fur dries and existing prints fade away', () => {
  const {g, pools} = room()
  spill(g, pools)
  pools.length = 0
  tick(g, 120)
  const {marks} = g.tracks
  assert.equal(marks.length, 0)
  g.press('up')
  tick(g, 72)
  g.press('up', false)
  tick(g, 120)
  const fresh = marks.map(m => m.amount)
  assert.ok(fresh.length > 1)
  tick(g, 12 * 120)
  assert.equal(marks.length, fresh.length)
  assert.ok(marks.every((m, i) => m.amount > 0 && m.amount < fresh[i]))
  g.press('up')
  tick(g, 90)
  assert.equal(marks.length, fresh.length)
  tick(g, 10 * 120)
  assert.equal(marks.length, 0)
})

test('a jump leaves two prints as the paws take weight on landing', () => {
  const {g, pools} = room()
  spill(g, pools)
  g.press('jump')
  let airborne = false
  for (let i = 0; i < 120; i++) {
    tick(g)
    if (g.mode === 'air') airborne = true
    for (const m of g.tracks.marks) if (!m.age) {
      assert.ok(airborne && g.mode === 'walk' && g.landing)
      assert.ok(foot(g, m.side).f.load > .88)
    }
  }
  const [first, second] = g.tracks.marks
  assert.equal(g.tracks.marks.length, 2)
  assert.equal(first.side, -second.side)
  assert.ok(first.age > second.age)
})

test('spills below a perch or inside the basket cannot wet the paws', () => {
  for (const basket of [false, true]) {
    const {g, pools} = room(BASKET.x, BASKET.z)
    if (!basket) { g.reset(); tick(g) }
    assert.ok(basket ? g.inBasket : g.perch)
    spill(g, pools)
    pools.length = 0
    g.put(0, 1.02, Math.PI)
    g.press('up')
    tick(g, 100)
    assert.equal(g.tracks.marks.length, 0)
  }
})

test('prints follow the supported foot around the trunk and stay inside walls', () => {
  for (const obstacle of ['tree', 'wall']) {
    const {g, pools} = obstacle === 'tree' ? room(TREE.x, TREE.z + .75, 0) : room(0, ROOM.z1 - .7)
    spill(g, pools)
    g.press('up')
    let corrected = false
    for (let i = 0; i < 120; i++) {
      tick(g)
      const m = g.tracks.marks.at(-1)
      if (!m || m.age) continue
      const {p} = foot(g, m.side)
      if (Math.hypot(p.x - m.x, p.z - m.z) > .02) corrected = true
      g.footing(p)
      assert.ok(Math.hypot(m.x - p.x, m.z - Math.min(p.z, ROOM.z1 - .05)) < 1e-7)
    }
    if (obstacle === 'tree') assert.ok(corrected)
    else {
      // The body now stops before a regular stride can put a toe outside.
      assert.ok(g.p.z > ROOM.z1-.5 && g.p.z < ROOM.z1 && g.pace < .005)
      assert.ok(g.tracks.marks.length>=2 && g.tracks.marks.every(m=>m.z<=ROOM.z1-.05))
      const reach = g.p.clone().setZ(ROOM.z1+.1)
      g.footing(reach)
      assert.ok(reach.z<=ROOM.z1-.02)
    }
  }
})

test('reset clears the trail and the liquid still on each paw', () => {
  const {g, pools} = room()
  spill(g, pools)
  g.press('up')
  tick(g, 100)
  assert.ok(g.tracks.marks.length >= 2)
  g.reset()
  assert.equal(g.tracks.marks.length, 0)
  g.put(0, 1.02, Math.PI)
  g.press('up')
  tick(g, 100)
  assert.equal(g.tracks.marks.length, 0)
})
