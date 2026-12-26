// How the player's own forelegs move while they have nothing to push: they walk, step round, reach out in a jump and climb.
// Metres, in the cat's own frame: x to its right, y up from what it stands on, z ahead of its eyes.
import {clamp, damp, lerp, ss} from './util.js'

import {createFeet, phases} from './footfalls.js'
import {forepaw} from './jump.js'
import {createClimb} from './climb.js'
export {STEP, phases, stride} from './footfalls.js'
export {HELD, RUNG, rung} from './climb.js'
// How far a lifted paw folds under its wrist. A real one folds further, but from above that is a stump.
export const FOLD = .40

// The wrist of a paw that pushes: hardly bent, so that the paw goes on where the leg points and its toes and their pads touch the
// thing. Bent any further it stands up like a hand that says stop. It whacks by throwing the toes down and inwards. `w` is the game's paw, `ball` a bauble, which hangs higher and is pushed from below.
export function press(w, ball, dt) {
  const thrown = w.swipe > 0 ? 1 - w.swipe : w.hold ? 0 : 1
  const to = (k, v) => { w[k] = damp(w[k], v, 24, dt) }
  const curl = w.curl || 0, pressure = w.pressure || 0
  const bend = w.hold ? (ball ? .20 : .24) * w.out : w.swipe > 0 ? .24 - .64 * thrown : 0
  to('bend', bend - .58 * curl - .09 * pressure)
  to('roll', w.hold ? (ball ? .10 : .05) + .25 * curl : .60 * ss(0, .5, thrown))
  to('open', ((w.hold ? .30 : .15) - .26 * curl + .14 * pressure) * w.out)
  to('flat', w.hold && !ball ? 1 : 0)
  to('claws', w.swipe > 0 ? .86 * ss(.04, .50, w.swipe) : ball ? .46 * pressure : 0)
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
    // Reach the grip before the catch. The camera uses this same blend
    // when looking down between the forelegs.
    if (g.air?.t?.tree) G.hang = ss(.137, .005, g.air.time - g.air.at)
    else to('hang', g.mode === 'tree' ? 1 : 0, 16)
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
    const p = feet.paw(g, i)
    const C = climb.paw(g.air?.t?.tree ? {h: g.air.to.y} : g, i)
    const crouch = g.crouch || 0
    const stretch = clamp((p.z - .12) / .12, -1, 1)
    const lift = g.launch ? ss(i === g.launch.lead ? .64 : .76, 1, g.launch.at / g.launch.time) : 0
    const landing = g.mode === 'walk' && g.landing
    const follow = landing && i !== landing.lead ? ss(.032, 0, landing.at) : 0
    const brace = landing ? ss(.16, 0, landing.at) : 0
    const up = p.up + .015 * follow + .009 * lift
    const curl = p.curl + .18 * lift
    const y = .014 + up
    const forward = .025 * stretch * G.walk + .027 * brace - .022 * crouch * (g.launch ? 1 : -.45)
    const walk = {
      x: p.x, y, z: p.z, up, forward, curl,
      bend: Math.atan2(.10 - y, Math.max(.04, p.z + .06 - forward)) - FOLD * curl,
      sag: .55 + .94 * curl + .34 * (1 - stretch) + .87 * crouch - .13 * brace,
      splay: -.068 * curl + .16 * brace + .079 * crouch,
      claws: 0, roll: .014 + .22 * curl,
      ground: 1, load: ss(.015, 0, up) * (1 - lift) *
        (landing ? ss(i === landing.lead ? 0 : .022, .051, landing.at) : 1)
    }
    const f = g.mode === 'air' && g.air ? forepaw(g, i, walk) : walk
    if (G.hang > .00001) {
      for (const k of ['x', 'y', 'z', 'bend', 'splay', 'claws', 'roll']) f[k] = lerp(f[k], C[k], G.hang)
      f.sag = lerp(f.sag, .65 + .95 * C.grip + .35 * crouch, G.hang)
      f.forward = lerp(f.forward, .018 * (1 - C.grip), G.hang)
      f.ground *= 1 - G.hang
      f.curl *= 1 - G.hang
    }
    return {...f, yaw: g.yaw, climb: C, hang: G.hang}
  }
  return G
}
