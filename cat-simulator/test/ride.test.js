// The fall of the tree is filmed from the floor in front of it, with the cat on top. For every direction there has to be a place to stand.
import test from 'node:test'
import assert from 'node:assert/strict'
import {rideSpot} from '../src/ride.js'
import {ROOM, SOLID, TREE} from '../src/room.js'

test('for every direction of the fall the camera stands in the room and in no furniture', () => {
  for (let a = 0; a < 6.28; a += .1) {
    const s = rideSpot(TREE, {x: Math.cos(a), z: Math.sin(a)}, [{x: -.6, z: -1, r: .15}]), where = `direction ${a.toFixed(1)}: ${JSON.stringify(s)}`
    assert.ok([s.x, s.y, s.z].every(Number.isFinite), where); assert.ok(s.x > ROOM.x0 + .1 && s.x < ROOM.x1 - .1 && s.z > ROOM.z0 + .1 && s.z < ROOM.z1 - .1, where)
    assert.ok(!SOLID.some(b => s.x > b[0] && s.x < b[1] && s.y > b[2] && s.y < b[3] && s.z > b[4] && s.z < b[5]), where); assert.ok(Math.hypot(s.x - TREE.x, s.z - TREE.z) > .8, where)
  }
})
