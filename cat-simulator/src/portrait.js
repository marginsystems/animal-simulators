// When the tree is down there is a portrait of whoever did it, taken from the wreck. Somebody who rode it down sits in the
// middle of the branches, where no camera sees a face. Then the picture is taken at the nearest place with a clear view.
import {BASKET, ROOM, SOLID} from './room.js'
import {FOOT, HIGH, REST, spread} from './tree.js'
import {clamp} from './util.js'

const FLOOR = SOLID.filter(b => b[2] < 1)
const furniture = (x, z, m) => FLOOR.some(b => x > b[0] - m && x < b[1] + m && z > b[4] - m && z < b[5] + m)
// Seen from above: is this place under the fallen tree, or nearer to it than the margin?
export function inBranches(x, z, base, lean, margin = 0) {
  const l = Math.hypot(lean.x, lean.z) || 1, px = x - base.x, pz = z - base.z, along = (px * lean.x + pz * lean.z) / l / Math.sin(REST), side = Math.abs(px * lean.z - pz * lean.x) / l
  return along > -margin && along < HIGH + .2 + margin && side < spread(clamp(along, FOOT, HIGH)) * 1.1 + .08 + margin
}
// `off` is how far the camera is from the face, on the line to the middle of the wreck. Nothing comes back when the cat can stay where it is.
export function portraitSpot(at, base, lean, off, round = []) {
  const l = Math.hypot(lean.x, lean.z) || 1, mx = base.x + lean.x / l * 1.1 * Math.sin(REST), mz = base.z + lean.z / l * 1.1 * Math.sin(REST), things = [...round, {x: BASKET.x, z: BASKET.z, r: BASKET.r + .05}]
  const clear = (x, z, stays) => {
    const d = Math.hypot(mx - x, mz - z); if (d < .3) return false; const fx = (mx - x) / d, fz = (mz - z) / d
    for (const k of [0, .25, .5, .75, 1, 1.1]) if (inBranches(x + fx * off * k, z + fz * off * k, base, lean, .03)) return false
    if (stays) return true
    for (const k of [-.22, 0, off * .5, off]) { const px = x + fx * k, pz = z + fz * k; if (px < ROOM.x0 + .18 || px > ROOM.x1 - .3 || pz < ROOM.z0 + .18 || pz > ROOM.z1 - .18 || furniture(px, pz, .1) || things.some(o => Math.hypot(px - o.x, pz - o.z) < o.r + .06)) return false }
    return true
  }
  if (clear(at.x, at.z, true)) return null
  const hidden = (x, z) => { for (let k = .1; k < .95; k += .05) if (furniture(x + (BASKET.x - x) * k, z + (BASKET.z - z) * k, .04)) return 1; return 0 } // afterwards it looks at its basket, and not under a table
  let best = null, least = 1e9
  for (let x = ROOM.x0 + .2; x < ROOM.x1; x += .1) for (let z = ROOM.z0 + .2; z < ROOM.z1; z += .1) { const cost = Math.hypot(x - at.x, z - at.z) + .25 * Math.hypot(x - BASKET.x, z - BASKET.z) + .8 * hidden(x, z); if (cost < least && clear(x, z)) { least = cost; best = {x, z} } }
  return best && {...best, yaw: Math.atan2(best.x - BASKET.x, best.z - BASKET.z)}
}
