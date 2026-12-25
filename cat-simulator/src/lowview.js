// Where the camera goes when something bursts on the floor: down beside it, on the side away from the tree, so that the
// lights are behind it. A place inside a piece of furniture is no place, and one with a clear view comes first.
import {PERCHES, ROOM, SOLID} from './room.js'
const {table} = PERCHES, TURNS = [0, .3, -.3, .6, -.6, .95, -.95, 1.3, -1.3]
export const LEGS = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => [(table.x0 + table.x1) / 2 + a * ((table.x1 - table.x0) / 2 - .07), (table.z0 + table.z1) / 2 + b * ((table.z1 - table.z0) / 2 - .07)])
const within = (b, x, y, z, m) => x > b[0] - m && x < b[1] + m && y > b[2] - m && y < b[3] + m && z > b[4] - m && z < b[5] + m
const hits = (x, y, z, m, round) => SOLID.some(b => within(b, x, y, z, m)) || LEGS.some(l => Math.hypot(x - l[0], z - l[1]) < .028 + m) || round.some(q => Math.hypot(x - q.x, z - q.z) < q.r + m)
export function lowSpot(at, tree, far, round = []) {
  const away = Math.atan2(at.z - tree.z, at.x - tree.x), y = far * .36; let second = null
  for (const turned of TURNS) {
    const dx = Math.cos(away + turned) * far, dz = Math.sin(away + turned) * far, x = at.x + dx, z = at.z + dz
    if (x < ROOM.x0 + .15 || x > ROOM.x1 - .15 || z < ROOM.z0 + .15 || z > ROOM.z1 - .15 || hits(x, y, z, .06, round)) continue
    if ([.2, .4, .6, .8].every(k => !hits(at.x + dx * k, .06 + (y - .06) * k, at.z + dz * k, .035, round))) return {x, y, z, clear: true}
    second ??= {x, y, z, clear: false}
  }
  return second
}
