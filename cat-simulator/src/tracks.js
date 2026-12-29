// Wet fur transfers liquid once, on the next weight-bearing contact.
// Use the same fixed-step gait and support corrections as the visible paws.
import {V, clamp, ss} from './util.js'
import {ROOM, RUG} from './room.js'

export const MAX_PRINTS = 32

// The centre of a spill selects one surface, even when it reaches the seam.
export function spillHeight(x, z) {
  return Math.abs(x - RUG.x) < RUG.w && Math.abs(z - RUG.z) < RUG.d ? RUG.h : 0
}

export function pawCentre(q, g, f, cy, sy, load) {
  return q.set(g.p.x + f.x * cy - f.z * sy, g.p.y + f.y - .0025 * load, g.p.z - f.x * sy - f.z * cy)
}

export function insideWalls(q) {
  q.x = clamp(q.x, ROOM.x0 + .05, ROOM.x1 - .05)
  q.z = clamp(q.z, ROOM.z0 + .05, ROOM.z1 - .05)
}

export function createTracks() {
  const marks = [], q = V()
  const feet = [-1, 1].map(side => ({side, down: false, wet: 0}))
  function step(g, pools, dt) {
    if (!pools?.some(o => o.size > 0) && !marks.length && !feet.some(f => f.wet)) return
    for (const m of marks) {
      m.age += dt
      m.amount = m.strength * ss(22, 4, m.age)
    }
    while (marks[0]?.age >= 22) marks.shift()
    const floor = g.mode === 'walk' && !g.perch && g.p.y < .01 && !g.inBasket
    const heading = g.bodyYaw ?? g.yaw, cy = Math.cos(heading), sy = Math.sin(heading)
    for (const [i, pad] of feet.entries()) {
      pad.wet = Math.max(0, pad.wet - dt * .073)
      if (!floor || g.paw.side === pad.side && g.paw.out > .02) { pad.down = false; continue }
      const f = g.gait.paw(g, i)
      if (f.up > .005 || f.ground < .95) { pad.down = false; continue }
      if (f.load < .89 || f.up > .0015) continue
      pawCentre(q, g, f, cy, sy, f.load)
      const rise = g.footing(q)
      if (rise > RUG.h + .001) { pad.down = false; continue }
      insideWalls(q)
      const {x, z} = q, y = rise > .5 * RUG.h ? RUG.h : 0
      // The pool shader's uneven rim is roughly a third of its width out
      // from the centre. Allow one toe to dip into it as it spreads.
      const pool = pools?.find(o => o.size > 0 && spillHeight(o.x, o.z) === y &&
        Math.hypot(o.x - x, o.z - z) < .34 * o.size + .012)
      if (pool) {
        pad.wet = 1
        pad.colour = pool.colour
      } else if (!pad.down && pad.wet > .10) {
        marks.push({x, y, z, yaw: heading, side: pad.side, colour: pad.colour,
          strength: pad.wet, amount: pad.wet, age: 0})
        if (marks.length > MAX_PRINTS) marks.shift()
        pad.wet *= y ? .51 : .68
      }
      pad.down = true
    }
  }
  return {step, marks}
}
