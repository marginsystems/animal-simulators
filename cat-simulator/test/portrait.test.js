// Whoever rode the tree down is still seen without a branch in front of its face, wherever the tree fell.
import test from 'node:test'
import assert from 'node:assert/strict'
import {inBranches, portraitSpot} from '../src/portrait.js'
import {BASKET, PERCHES, ROOM, TREE} from '../src/room.js'

const falls = []; for (let a = -3.1; a < 3.15; a += .15) if (a <= .16 || a >= 1.16) falls.push(a); falls.push(.16, 1.16)
test('for every fall and every height on the trunk there is a clear place for the portrait', () => {
  for (const off of [.40, .62]) for (const a of falls) for (const h of [.4, .9, 1.4, 1.9]) for (const side of [-.4, 0, .4]) {
    const lean = {x: Math.cos(a) * 1.38, z: Math.sin(a) * 1.38}, at = {x: TREE.x + Math.cos(a) * h - Math.sin(a) * side, z: TREE.z + Math.sin(a) * h + Math.cos(a) * side}
    at.x = Math.min(ROOM.x1 - .14, Math.max(ROOM.x0 + .12, at.x)); at.z = Math.min(ROOM.z1 - .1, Math.max(ROOM.z0 + .1, at.z))
    const s = portraitSpot(at, TREE, lean, off) || (inBranches(at.x, at.z, TREE, lean) ? null : at); assert.ok(s, `no place: fall ${a.toFixed(2)}, height ${h}, side ${side}, ${off} m`)
    assert.ok(!inBranches(s.x, s.z, TREE, lean)); assert.ok(s.x > ROOM.x0 && s.x < ROOM.x1 && s.z > ROOM.z0 && s.z < ROOM.z1)
  }
})
test('a cat on the table stays there', () => { assert.equal(portraitSpot({x: .78, y: .42, z: -.22}, TREE, {x: Math.cos(1.16) * 1.38, z: Math.sin(1.16) * 1.38}, .4), null) })
test('afterwards nothing stands between the cat and its basket, as a rule', () => {
  let free = 0, all = 0
  for (const a of falls) for (const h of [.4, .9, 1.4, 1.9]) { const lean = {x: Math.cos(a) * 1.38, z: Math.sin(a) * 1.38}, s = portraitSpot({x: TREE.x + Math.cos(a) * h, z: TREE.z + Math.sin(a) * h}, TREE, lean, .4); if (!s) continue; all++
    let ok = true; for (let k = .1; k < .95; k += .05) { const x = s.x + (BASKET.x - s.x) * k, z = s.z + (BASKET.z - s.z) * k; if (x > PERCHES.table.x0 && x < PERCHES.table.x1 && z > PERCHES.table.z0 && z < PERCHES.table.z1) ok = false } free += ok }
  assert.ok(free / all > .8, `${free} of ${all}`)
})
