// How the player's own forelegs move while they have nothing to push: they walk, step round, reach out in a jump and climb.
// Metres, in the cat's own frame: x to its right, y up from what it stands on, z ahead of its eyes.
import {clamp, damp, lerp, ss} from './util.js'

import {createFeet, phases} from './footfalls.js'
import {createClimb} from './climb.js'
export {STEP, phases, stride} from './footfalls.js'
export {HELD, RUNG, rung} from './climb.js'

// The wrist of a paw that pushes: hardly bent, so that the paw goes on where the leg points and its toes and their pads touch the
// thing. Bent any further it stands up like a hand that says stop. It whacks by throwing the toes down and inwards. `w` is the game's paw, `ball` a bauble, which hangs higher and is pushed from below.
export function press(w, ball, dt) {
  const thrown = w.swipe > 0 ? 1 - w.swipe : w.hold ? 0 : 1
  const to = (k, v) => { w[k] = damp(w[k], v, 24, dt) }
  const curl = w.curl || 0, pressure = w.pressure || 0
  const bend = w.hold ? (ball ? .30 : .55) * w.out : w.swipe > 0 ? .55 - 1.25 * thrown : 0
  to('bend', bend - .58 * curl - .09 * pressure)
  to('roll', w.hold ? (ball ? .10 : .05) + .25 * curl : .60 * ss(0, .5, thrown))
  to('open', ((w.hold ? .45 : .17) - .26 * curl + .14 * pressure) * w.out)
  to('flat', w.hold && !ball ? 1 : 0)
}

export function createGait() {
  const feet = createFeet(), climb = createClimb()
  const G = {walk: 0, fly: 0, hang: 0, sway: 0, dip: 0, faced: null}
  G.live = (g, dt) => {
    const to = (k, on, rate) => { G[k] = damp(G[k], on, rate, dt) }
    feet.live(g, dt)
    climb.live(g, dt)
    to('walk', g.mode === 'walk' ? ss(.04, .35, g.pace || 0) : 0, 12)
    to('fly', g.mode === 'air' ? 1 : 0, g.mode === 'walk' ? 30 : 14)
    to('hang', g.mode === 'tree' ? 1 : 0, 12)
    G.faced ??= [g.yaw, g.yaw]
    for (const i of [0, 1]) {
      const d = g.yaw - G.faced[i]
      G.faced[i] += Math.atan2(Math.sin(d), Math.cos(d)) * (1 - Math.exp(-dt * 22))
    }
    // The shoulders carry the stride. The head follows them only a little.
    const beat = phases(g.step, g.leg)[0] * Math.PI * 2
    const support = climb.paw(g, 1).grip - climb.paw(g, 0).grip
    to('sway', -.005 * G.walk * Math.sin(beat) + .006 * support * G.hang, 23)
    to('dip', -.0038 * G.walk * Math.sin(beat * 2) - .004 * Math.abs(support) * G.hang, 26)
  }
  G.paw = (g, i) => {
    const s = i ? 1 : -1, p = feet.paw(g, i), C = climb.paw(g, i)
    const falls = ss(.8, -.8, g.v.y)
    // Reach on the way down, then let the forelegs take the landing in
    // quick succession. A branch catch keeps the wrists high instead.
    const left = g.air?.time - g.air?.at
    const land = g.mode === 'walk' ? 1 : !g.air?.t?.tree && Number.isFinite(left)
      ? ss(.13 + s * .012, .002, left) * falls : 0
    const ground = (1 - G.fly * (1 - land)) * (1 - G.hang)
    const mix = (walk, jump, tree) => lerp(lerp(walk, jump, G.fly), tree, G.hang)
    const load = ss(.015, 0, p.up)
    const tuck = ss(.24, .74, G.fly) * (1 - land)
    const reach = clamp((p.z - .12) / .12, -1, 1)
    const forward = mix(.025 * reach * G.walk, .022 * falls, .018 * (1 - C.grip))
    const sag = mix(.55 + .94 * p.curl + .34 * (1 - reach), .72, .65 + .95 * C.grip)
    const y = .014 + p.up
    const flat = Math.atan2(.10 - y, Math.max(.04, p.z + .06 - forward))
    return {
      yaw: g.yaw, forward, sag, load, climb: C, hang: G.hang,
      x: mix(lerp(p.x, s * .040, tuck), s * lerp(.050, .040, land), C.x),
      y: mix(lerp(y, .014, tuck), lerp(lerp(.105, .084, falls) + s * .005, .014, land), C.y),
      z: mix(lerp(p.z, .15, tuck), lerp(lerp(.17, .249, falls) - s * .012, .15, land), C.z),
      bend: mix(flat - .78 * p.curl, lerp(-.18, .28, falls), C.bend),
      curl: p.curl * (1 - G.fly),
      splay: mix(-.068 * p.curl, lerp(.025, .18, falls) * (1 - land), C.splay),
      claws: mix(0, (g.air?.t?.tree ? .76 : .24) * falls * (1 - land), C.claws),
      roll: mix(.014 + .22 * p.curl, .12, C.roll),
      ground, up: p.up
    }
  }
  return G
}
