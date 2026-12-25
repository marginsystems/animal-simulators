// How the player's own forelegs move while they have nothing to push: they walk, step round, reach out in a jump and climb.
// Metres, in the cat's own frame: x to its right, y up from what it stands on, z ahead of its eyes.
import {clamp, damp, lerp, ss} from './util.js'

export const STEP = .22 // walked from one paw coming down to the other
export const RUNG = .10, HELD = {y: .118, z: .152} // in the tree: from one bough to the next, and where the paws hold it, from the feet and ahead of the eyes
const DOWN = .58, FRONT = .24, BACK = FRONT - DOWN * 2 * STEP, MID = (FRONT + BACK) / 2, REST = .15, SOLE = .015, SHOULDER = .10, TWIST = .26, TURN = .15
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a))
// One foreleg in its stride, from 0 when it comes down to 1. A paw that is down stays where it is, and the cat walks over it.
export function stride(phase) {
  const t = phase - Math.floor(phase); if (t < DOWN) return {ahead: FRONT - t * 2 * STEP, up: 0, curl: 0}
  const u = (t - DOWN) / (1 - DOWN); return {ahead: lerp(BACK, FRONT, ss(0, 1, u)), up: .046 * Math.sin(Math.PI * u), curl: Math.sin(Math.PI * Math.sqrt(u))}
}
// Climbing, a paw holds its bough while the cat rises past it, and then takes the next one: first the left, then the right.
export function rung(h, i) { const f = h / RUNG - Math.floor(h / RUNG), t = clamp((f - (i ? .55 : .10)) / .38, 0, 1); return {up: (ss(0, 1, t) - f) * RUNG, off: Math.sin(Math.PI * t)} }
// The wrist of a paw that pushes: hardly bent, so that the paw goes on where the leg points and its toes and their pads touch the
// thing. Bent any further it stands up like a hand that says stop. It whacks by throwing the toes down and inwards. `w` is the game's paw, `ball` a bauble, which hangs higher and is pushed from below.
export function press(w, ball, dt) {
  const thrown = w.swipe > 0 ? 1 - w.swipe : w.hold ? 0 : 1, to = (k, v) => { w[k] = damp(w[k], v, 24, dt) }
  to('bend', w.hold ? (ball ? .30 : .55) * w.out : w.swipe > 0 ? .55 - 1.25 * thrown : 0); to('roll', w.hold ? ball ? .10 : .05 : .60 * ss(0, .5, thrown)); to('open', (w.hold ? .45 : .17) * w.out); to('flat', w.hold && !ball ? 1 : 0)
}
// Where both are, when `left` metres are missing to the next touch and foreleg `leg` was the last to come down.
export const phases = (left, leg) => { const s = clamp(1 - left / STEP, 0, 1) / 2; return leg ? [.5 + s, s] : [s, .5 + s] }

export function createGait() {
  // `faced` is the way the cat looked when it put that paw down, `round` how much of a step to the side is left.
  const G = {walk: 0, fly: 0, hang: 0, right: 0, ahead: 1, faced: null, round: [0, 0]}
  G.live = (g, dt) => {
    const v = Math.hypot(g.v.x, g.v.z), cy = Math.cos(g.yaw), sy = Math.sin(g.yaw), to = (k, on, rate) => { G[k] = damp(G[k], on, rate, dt) }
    to('walk', g.mode === 'walk' ? ss(.04, .35, g.pace || 0) : 0, 12); to('fly', g.mode === 'air' ? 1 : 0, 14); to('hang', g.mode === 'tree' ? 1 : 0, 10)
    if (g.mode === 'walk' && v > .03) { G.right = (g.v.x * cy - g.v.z * sy) / v; G.ahead = -(g.v.x * sy + g.v.z * cy) / v }
    // Turning on the spot, the paws stay down until the twist is too much, and then step round one after the other.
    const F = G.faced ??= [g.yaw, g.yaw], free = g.mode !== 'walk' || G.walk > .3
    for (const i of [0, 1]) {
      let d = wrap(g.yaw - F[i]); if (Math.abs(d) > .6) { F[i] += d - Math.sign(d) * .6; d = Math.sign(d) * .6 }
      if (!free && !(G.round[i] > 0) && !(G.round[1 - i] > 0) && Math.abs(d) > TWIST && Math.abs(d) >= Math.abs(wrap(g.yaw - F[1 - i])) - 1e-9) G.round[i] = 1
      if (G.round[i] > 0 || free) { F[i] += d * (1 - Math.exp(-dt * 22)); G.round[i] = Math.max(0, G.round[i] - dt / TURN) }
    }
  }
  // Foreleg 0 is the left one, 1 the right one. `ground` is how much it stands on something.
  G.paw = (g, i) => {
    const s = i ? 1 : -1, P = stride(phases(g.step, g.leg)[i]), off = (P.ahead - MID) * G.walk, ground = (1 - G.fly) * (1 - G.hang), mix = (a, b, c) => lerp(lerp(a, b, G.fly), c, G.hang)
    const side = Math.sin(Math.PI * G.round[i]) * (1 - G.walk), up = P.up * G.walk + .022 * side, y = SOLE + up, z = lerp(REST, MID, G.walk) + off * G.ahead, flat = Math.atan2(SHOULDER - y, Math.max(.03, z + .06)) // the sole lies flat, whatever the leg does
    const falls = ss(.8, -.8, g.v.y), R = rung(g.h || 0, i)
    return {
      yaw: G.faced ? G.faced[i] : g.yaw,
      x: mix(s * .040 + off * G.right, s * .046, s * .046), y: mix(y, lerp(.10, .085, falls) + s * .005, HELD.y + R.up + .012 * R.off), z: mix(z, lerp(.20, .255, falls) - s * .010, HELD.z - .020 * R.off),
      bend: mix(flat - .62 * P.curl * G.walk - .22 * side, lerp(-.06, .32, falls), -.12 + .4 * R.off), splay: mix(0, lerp(.08, .24, falls), .42), claws: mix(0, .5 * falls, .9), roll: lerp(.16, .06, ground),
      ground, up
    }
  }
  return G
}
