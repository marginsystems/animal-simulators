// Climbing distances in metres, with +z ahead as in gait.js. A left and a right
// reach advance the cat by one bough. The same motion runs backwards on descent.
import {Euler} from 'three'
import {V, clamp, lerp, ss} from './util.js'

export const RUNG = .12, HELD = {y: .148, z: .174}
export const THICK = .0085, SOLE = .0135
// The paw lies on the near side of the top of a bough, its toes up and over it, so that the cat sees them and not the back of its wrist.
export const TILT = .50
const UP = Math.cos(TILT), NEAR = Math.sin(TILT)
export const climbRadius = h => clamp(.27 * (2.35 - h) / 1.4, .1, .3)
export const branchLine = x => V(x, .018 * Math.sin(x * 7) - .22 * x * x, .03 * Math.sin(x * 5 + 1) - .025)

// The visible wood and the soles use the same curved centreline, taper and
// alternating rotation. The two contact points are also knots of the tube.
const branches = new Map()
export function branch(k) {
  if (!branches.has(k)) {
    const rotation = new Euler(0, (k % 2 ? Math.PI : 0) + .14 * Math.sin(k * 1.9), .05 * Math.sin(k * 3.1))
    const h = k * RUNG, height = h + HELD.y + (k === 1 ? .025 : 0)
    const pads = [-1, 1].map(s => {
      const p = branchLine(s * (k % 2 ? -.05 : .05)).applyEuler(rotation)
      return {x: p.x, y: height + p.y - (THICK + SOLE) * (1 - UP), z: HELD.z - p.z - .004 - (THICK + SOLE) * NEAR}
    })
    branches.set(k, {pads, height, rotation, radius: climbRadius(h)})
  }
  return branches.get(k)
}

// Two short periods with both paws bearing weight. Ascent takes the paw
// back towards the chest, up past the next branch, then down onto its bark.
export function rung(h, i) {
  const k = Math.floor(h / RUNG), f = h / RUNG - k
  const t = clamp((f - .035 - .5 * i) / .43, 0, 1)
  const reach = ss(.03, .83, t)
  return {
    k, reach, up: (reach - f) * RUNG,
    off: ss(0, .38, t) * ss(1, .72, t),
    lift: .014 * ss(0, .46, t) * ss(1, .78, t),
    grip: 1 - ss(0, .23, t) * ss(1, .78, t)
  }
}

const rest = h => Math.round(h * 2 / RUNG) * RUNG / 2
export function createClimb() {
  let last = null, cursor = 0
  return {
    live(g, dt) {
      if (g.mode !== 'tree') { last = null; return }
      const h = g.h || 0
      // Start with both paws on wood. When movement stops partway through
      // a reach, finish that reach or return to the nearer hold. Limit speed
      // on restarts too so a full transfer always gets at least 100 ms.
      if (last === null || Math.abs(h - last) > RUNG) { cursor = rest(h); last = h; return }
      // A stop can leave the grip just ahead of the body. Let the body
      // catch up on restart instead of unhooking that same paw a second time.
      const goal = h === last ? rest(h) : h > last ? Math.max(cursor, h) : Math.min(cursor, h)
      const step = dt * .5
      cursor += clamp(goal - cursor, -step, step)
      last = h
    },
    paw(g, i) {
      const h = g.h || 0
      const {k, reach, lift, off, grip} = rung(last === null ? rest(h) : cursor, i)
      const a = branch(k), b = branch(k + 1), from = a.pads[i], to = b.pads[i]
      const x = lerp(from.x, to.x, reach) + (i ? 1 : -1) * .013 * off
      const y = lerp(from.y, to.y, reach) - h + lift
      const z = lerp(from.z, to.z, reach) - .048 * off
      // Foreleg pitch changes as the body pulls up. The wrist makes up for it.
      const pitch = Math.atan2(y - .10, z + .06)
      return {
        x, y, z, off, grip, branch: reach < .5 ? k : k + 1, radius: lerp(a.radius, b.radius, reach),
        bend: TILT - pitch + .24 * off,
        splay: .11 + .09 * off, claws: .66 - .28 * off, roll: .065 + .16 * off
      }
    }
  }
}
