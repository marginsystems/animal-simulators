import {PERCHES, SOLID} from './room.js'

// SOLID describes the platforms. Low paths also meet the turned legs,
// the rails just below the top, and the pedestal of the round table.
export const catSolids = [...SOLID]
const {table, side} = PERCHES
for (const rail of [table.z0 + .06, table.z1 - .06]) {
  catSolids.push([table.x0 + .05, table.x1 - .05, table.y - .095, table.y - .035, rail - .01, rail + .01])
}
for (const z of [table.z0 + .07, table.z1 - .07]) {
  for (const x of [table.x0 + .07, table.x1 - .07]) {
    catSolids.push([x - .028, x + .028, 0, .39, z - .028, z + .028])
  }
}
const x = (side.x0 + side.x1) / 2, z = (side.z0 + side.z1) / 2
for (const [r, bottom, top] of [[.16, 0, .06], [.04, .06, .5], [.09, .5, .555]]) {
  catSolids.push([x - r, x + r, bottom, top, z - r, z + r])
}
