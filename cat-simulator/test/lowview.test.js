// When something bursts beside the table, the camera on the floor has a clear view of it: no leg, no present in between.
import test from 'node:test'
import assert from 'node:assert/strict'
import {LEGS, lowSpot} from '../src/lowview.js'
import {PERCHES, ROOM, TREE} from '../src/room.js'

const {table: t} = PERCHES, all = []
for (const off of [.05, .12, .2]) for (let k = 0; k <= 20; k++) { const x = t.x0 + (t.x1 - t.x0) * k / 20, z = t.z0 + (t.z1 - t.z0) * k / 20; all.push([x, t.z0 - off], [x, t.z1 + off], [t.x0 - off, z], [t.x1 + off, z]) }

test('the camera finds a clear view of whatever falls off the table', () => {
  for (const far of [.31, .40, .50]) { const bad = all.filter(([x, z]) => !lowSpot({x, z}, TREE, far)?.clear); assert.ok(bad.length <= all.length * .04, `${bad.length} of ${all.length} places without a clear view from ${far} m: ${JSON.stringify(bad.slice(0, 5))}`) }
})
test('it keeps out of the legs and of the presents', () => {
  const round = [{x: -.2, z: -.75, r: .14}]
  for (const [x, z] of all) { const p = lowSpot({x, z}, TREE, .4, round); if (!p) continue; for (const [lx, lz] of LEGS) assert.ok(Math.hypot(p.x - lx, p.z - lz) > .08); assert.ok(Math.hypot(p.x + .2, p.z + .75) > .19) }
})
test('beside the mantelpiece it stands between the thing and the fire, inside the room', () => {
  const {mantel: m} = PERCHES
  for (let z = m.z0 + .1; z < m.z1; z += .1) for (const off of [.08, .2, .35]) { const p = lowSpot({x: m.x0 - off, z}, TREE, .45); assert.ok(p?.clear, `no clear view at ${m.x0 - off} ${z}`); assert.ok(p.x < ROOM.x1 - .1 && p.y > .1 && p.y < .2) }
})
