// Going through a hole. The arms go first and take hold on the other side, then the body is drawn after them.
// Whatever is inside the hole at any moment is pressed down to its width; nothing else about the animal changes.
import {JOINTS, LENGTH, thick} from './sim.js'
const {hypot, max, min, sin, cos, exp, pow, PI} = Math, SEG = LENGTH / (JOINTS - 1), smooth = (a, b, x) => { x = max(0, min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x) }
// c: middle of the hole, axis: the way through, r: how wide, side: a direction along the wall on the far side
export function createPour(sim, {c, axis, r = .03, seconds = 2.8, far = .055, dive = false, fan = false, after = null}) {
  const from = [...sim.b], n0 = [...sim.n], f0 = [...sim.f], order = [0, 7, 1, 6, 2, 5, 3, 4], A = [0, 0, 0]
  for (const a of sim.arms) { a.swing = 0; a.grip = [0, 1, 2].map(i => sim.P[(a.k * JOINTS + a.at) * 3 + i]) }
  const ways = sim.arms.map(a => { const s = [0, 1, 2].map(i => sim.f[i] * cos(a.a) + sim.r[i] * sin(a.a)), d = s[0] * axis[0] + s[1] * axis[1] + s[2] * axis[2]; for (let i = 0; i < 3; i++) s[i] -= axis[i] * d; const l = hypot(...s) || 1; return s.map(x => x / l) }), ways2 = ways.map(w => [w[1] * axis[2] - w[2] * axis[1], w[2] * axis[0] - w[0] * axis[2], w[0] * axis[1] - w[1] * axis[0]])
  const hole = {
    t: 0, done: false, r, c, axis, dive,
    step(dt) {
      const t = hole.t = min(1, hole.t + dt / seconds), b = sim.b; sim.furl = smooth(.05, .25, t); hole.long = dive ? smooth(.2, .36, t) : 0; if (dive) sim.puff = smooth(.30, .40, t) * (1 - smooth(.74, .80, t)) * (1.1 + .7 * sin((t - .38) * 47 + 2))
      // Up to the hole, then through it in two slow pushes.
      const go = dive ? smooth(.13, .33, t) : smooth(0, .22, t), x = dive ? -.05 + .06 * smooth(.28, .40, t) + .43 * max(0, min(1, (t - .38) / .40)) + .022 * sin((t - .38) * 47) * (t > .38 && t < .78 ? 1 : 0) + .90 * pow(max(0, (t - .73) / .27), 1.3) : -.05 + .43 * smooth(.20, .90, t) - .24 * smooth(.88, 1, t), wob = sin(sim.time * 9) * .003 * (t > .2 && t < .9 ? 1 : 0)
      for (let i = 0; i < 3; i++) b[i] = (c[i] + axis[i] * (x + wob)) * go + from[i] * (1 - go)
      // It comes out bottom first and rights itself on the far side.
      const turn = dive ? 0 : smooth(.84, 1, t), s = sin(turn * PI), k = cos(turn * PI); if (turn > 0) hole.f1 ??= [...sim.f]; const f1 = hole.f1 || f0; for (let i = 0; i < 3; i++) sim.n[i] = (n0[i] * (1 - go) - axis[i] * go) * (turn > 0 ? k : 1) + f1[i] * s * (turn > 0 ? 1 : 0)
      const l = hypot(...sim.n); for (let i = 0; i < 3; i++) sim.n[i] /= l
      if (turn > 0) for (let i = 0; i < 3; i++) sim.f[i] = f1[i] * k + axis[i] * s
      sim.square(); sim.v = [0, 0, 0]
      if (t >= 1) { hole.done = true; sim.hole = null; for (const a of sim.arms) { a.grip = [0, 1, 2].map(i => sim.P[(a.k * JOINTS + a.at) * 3 + i]); a.last = .2 } after?.() }
    },
    // Points of an arm on their way: along the line to the hole, and from there spread over the far side.
    pull(a, P, o, dt) {
      if (dive) { // body first: the arms run in after it from all sides
        const b = sim.b, full = max(0, (b[0] - c[0]) * axis[0] + (b[1] - c[1]) * axis[1] + (b[2] - c[2]) * axis[2]), turn0 = order.indexOf(a.k), begins = turn0 === 7 ? .900 : .590 + .030 * (turn0 - 2), goal = .05 + .08 * smooth(.40, .66, hole.t) + LENGTH * 1.1 * pow(max(0, min(1, (hole.t - begins) / (turn0 === 7 ? .068 : .10))), 1.7), deep = a.k === 0 || a.k === 7 ? full : min(max(full, .001), goal), sunk = max(goal, deep), bye = turn0 === 7 ? smooth(.70, .78, hole.t) * (1 - smooth(.910, .945, hole.t)) : 0, w = .02 + .3 * smooth(.18, .40, hole.t), lag = .035 * sin(a.k * 2.4 + hole.t * 9)
        if (a.k === 0 || a.k === 7) { // two arms go in first and feel what is there
          const D = max(.001, hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2])), e = smooth(0, .13, hole.t) * .22, side = ways2[a.k], bow = (a.k ? -1 : 1) * .035
          for (let i = 2; i < JOINTS; i++) { const l = i * SEG, j = o + i * 3, u = min(1, l / D), in0 = max(0, l - D), up = (.030 + .035 * sin(u * PI)) * (in0 > 0 ? max(0, 1 - in0 / .05) : 1) * (deep > .01 ? .4 : 1); for (let m = 0; m < 3; m++) { const x = in0 <= 0 ? b[m] + (c[m] - b[m]) * u + side[m] * bow * sin(u * PI) - axis[m] * up : c[m] + axis[m] * (in0 - up) + side[m] * bow * .3; P[j + m] += (x - P[j + m]) * e } }
          return
        }
        for (let i = 2; i < JOINTS; i++) { const l = i * SEG * (1 - .1 * smooth(.2, .8, hole.t)) + .03, j = o + i * 3, y = l - sunk + lag * min(1, l * 3) * (1 - smooth(.75, .95, sunk / LENGTH)); if (hole.t < .26 && i > a.at) continue; for (let m = 0; m < 3; m++) { const x = y <= 0 ? b[m] + (c[m] - b[m]) * min(1, sunk > full ? l / sunk : l / max(full, .001) + (1 - deep / max(full, .001))) : c[m] + ways[a.k][m] * y * (1 + 0) + ways2[a.k][m] * (.075 * sin(y * 12 - hole.t * 34 + a.k * 1.7) * min(1, y * 4) + .16 * y * y * sin(a.k * 2.1 + hole.t * 11) * (1 + 2 * y)) - axis[m] * (thick(i / (JOINTS - 1)) * .75 + .02 * max(0, 1 - y * 12)); P[j + m] += (x + (bye && y > .12 ? bye * (-axis[m] * (.95 * (y - .12) - 1.05 * (y - .12) * (y - .12) * (y - .12) * 2.2) + ways[a.k][m] * (-.62 + .9 * (y - .12)) * (y - .12) + ways2[a.k][m] * .55 * (y - .12) * sin(hole.t * 112) + ways2[a.k][m] * .055 * sin(y * 13 - hole.t * 70) * min(1, (y - .12) * 6)) : 0) - P[j + m]) * w } }
        return
      }
      const start = .06 + order.indexOf(a.k) * .045, w = smooth(start, start + .16, hole.t), b = sim.b; if (w <= 0) { const g = o + a.at * 3; for (let i = 0; i < 3; i++) P[g + i] += (a.grip[i] - P[g + i]) * .4; return }
      const d = hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]), side = (b[0] - c[0]) * axis[0] + (b[1] - c[1]) * axis[1] + (b[2] - c[2]) * axis[2], through = side > 0 ? 0 : d; dirOf(a, A)
      const reach = LENGTH * smooth(start, start + .30, hole.t), out0 = side > .01 ? min(1, (side - .01) / .05) : 0
      for (let i = 2; i < JOINTS; i++) {
        const l = i * SEG, j = o + i * 3; let e = l - through - (LENGTH - reach) * .0; if (l > d + reach) continue
        const q = e <= 0 ? l / max(d, .001) : 1, y = max(0, e), lift = .02 + thick(i / (JOINTS - 1)) * .8 + .035 * sin(min(1, y / .3) * PI), curl = y * .9 * (a.k % 2 ? 1 : -1)
        // The four in the middle do not go back to the wall: they reach into the room, feel about and hang down a little.
        const ahead = fan && a.k > 1 && a.k < 6 ? smooth([.10, .0, .05, .14][a.k - 2], [.24, .10, .17, .28][a.k - 2], side) : 0, u = a.k - 3.5, feel = sin(sim.time * 2.6 + a.k * 1.9)
        for (let m = 0; m < 3; m++) { const s0 = side > 0 ? b[m] : c[m], x = e <= 0 ? b[m] + (c[m] - b[m]) * q : s0 * (1) + A[m] * y * (1 - .25 * curl * curl * .3) + axis[m] * (lift - max(0, side) * out0 * smooth(.0, .40, y) - .05 * out0 * sin(min(1, y / .24) * PI)), z = b[m] + axis[m] * (y * (.80 - .52 * y) + .02) + (m === 1 ? (u * -.16 + .05 * feel) * y + (.18 - .16 * a.k * .3) * y - 1.55 * y * y + .70 * y * y * y * (1 + feel * .4) : m === 2 ? (u * .46 - .12) * y + .22 * y * y * sin(a.k * 2.2 + sim.time * 1.7) : 0); P[j + m] += (x + (z - x) * ahead * (e > 0 || side > 0 ? 1 : 0) - P[j + m]) * .16 * w }
      }
    },
    // The sac stays up behind the hole until it is its turn, so one can watch it go.
    // In line with the hole, so that all of it goes through the middle and nothing through the wall.
    mantle: target => { const k = dive ? smooth(.26, .40, hole.t) : smooth(.08, .24, hole.t) * (1 - smooth(.86, .97, hole.t)), b = sim.b, sway = .02 * sin(hole.t * 23); for (let i = 0; i < 3; i++) target[i] += (b[i] - axis[i] * .30 + (i === 0 && dive ? sway : 0) - target[i]) * k },
    out(a, out) { if (dive) { const t = .85 * smooth(.2, .4, hole.t); for (let i = 0; i < 3; i++) out[i] = out[i] * (1 - t) - axis[i] * t; const l = hypot(...out); for (let i = 0; i < 3; i++) out[i] /= l; return } const t = smooth(.0, .22, hole.t) * (1 - .85 * smooth(.28, .48, hole.t)) * (1 - smooth(.86, .98, hole.t)); for (let i = 0; i < 3; i++) out[i] = out[i] * (1 - t * .8) + axis[i] * t; const l = hypot(...out); for (let i = 0; i < 3; i++) out[i] /= l },
    pass(P, j) { const x = P[j] - c[0], y = P[j + 1] - c[1], z = P[j + 2] - c[2], d = x * axis[0] + y * axis[1] + z * axis[2], q = hypot(x - axis[0] * d, y - axis[1] * d, z - axis[2] * d); return q < .11 && d > (dive ? -.03 : -.45) && d < (dive ? 1.4 : .12) },
    shape(pos, count, info, line, rows, arms) {
      const pull = dive ? smooth(.30, .44, hole.t) * (1 - .55 * smooth(.48, .60, hole.t)) : 0, wideR = dive ? .74 - .24 * smooth(.34, .46, hole.t) : .74, t2 = hole.t * 7; const gone = dive ? 0 : smooth(.30, .86, hole.t), righted = dive ? 1 : smooth(.86, .97, hole.t), small = 1.04 - .40 * gone, big = .60 + .44 * gone
      for (let i = 0; i < count; i++) {
        if (!dive && info[i * 4 + 1] < .02) { // it is a bag of water: what has come out is missing inside
          const j = i * 3, x = pos[j] - c[0], y = pos[j + 1] - c[1], z = pos[j + 2] - c[2], d = x * axis[0] + y * axis[1] + z * axis[2]; if (d > -.5 && d < .5) { const f = (d < 0 ? small : big) * (1 - righted) + righted, e = f - 1; pos[j] += (x - axis[0] * d) * e; pos[j + 1] += (y - axis[1] * d) * e; pos[j + 2] += (z - axis[2] * d) * e }
        }
        if (pull > .01 && info[i * 4 + 1] < .06) { // drawn into the hole the skin of the sac lies in folds, deeper and closer together towards the rim
          const j = i * 3, x = pos[j] - c[0], y = pos[j + 1] - c[1], z = pos[j + 2] - c[2], up = -(x * axis[0] + y * axis[1] + z * axis[2]); if (up > -.01 && up < .34) {
            const a = Math.atan2(z, x), near1 = exp(-up / .13), f = 1 + pull * (.19 * near1 * (sin(a * 8 + .8 * sin(up * 9 + t2 * 4)) + .4 * sin(a * 13 + 1 - up * 6)) + .022 * exp(-((up - .16) ** 2) / .008) * sin(up * 70 + 2 * sin(a * 2 + 1) - t2 * 9)); pos[j] = c[0] + x * f; pos[j + 2] = c[2] + z * f
          }
        }
        const j = i * 3, x = pos[j] - c[0], y = pos[j + 1] - c[1], z = pos[j + 2] - c[2]; let d = x * axis[0] + y * axis[1] + z * axis[2]; if (d > .16 || d < -.16) continue
        const px = x - axis[0] * d, py = y - axis[1] * d, pz = z - axis[2] * d, q = hypot(px, py, pz); if (q > .17) continue
        // An arm beside the hole lies on the floor with its underside too: first up, then what is left is narrowed.
        if (dive && info[i * 4 + 1] > .06 && d > -.006 && d < .09 && q > r * .96) d += (-.006 - .02 * min(1, (q - r * .96) / .05) - d) * smooth(.09, .06, d) * smooth(r * .96, r * 1.15, q) * smooth(.06, .12, info[i * 4 + 1])
        const s = info[i * 4 + 1], beside = dive && d < 0 ? smooth(.08, .16, s) : 0, R = r * .86 + (wideR + 5 * beside) * pow(max(0, Math.abs(d) - .012 * (1 - beside)), 1.04), soft = q / pow(1 + pow(q / R, 5), .2), w = s > .1 && d > 0 ? 1 - smooth(.05, .12, q) : 1 - smooth(.15, .17, q), k = q > 1e-6 ? 1 + (soft / q - 1) * w : 1
        // What has not reached the hole yet cannot be under the floor.
        if (s < .1 && d < -.012 && d > -.13) { const z = 1 + .20 * exp(-((d + .055) ** 2) / .0011); pos[j] = c[0] + axis[0] * d + px * k * z; pos[j + 1] = c[1] + axis[1] * d + py * k * z; pos[j + 2] = c[2] + axis[2] * d + pz * k * z; continue }
        const q2 = q * k; if (dive && s > .06 && d > -.006 && d < .07 && q2 > r * .96 && q2 < .15) d += (-.006 - .02 * min(1, (q2 - r * .96) / .05) - d) * smooth(.07, .045, d) * smooth(.15, .11, q2)
        pos[j] = c[0] + axis[0] * d + px * k; pos[j + 1] = c[1] + axis[1] * d + py * k; pos[j + 2] = c[2] + axis[2] * d + pz * k
      }
    }
  }
  const dirOf = (a, A) => { // spread around the hole on the far side
    const u = Math.abs(axis[1]) > .5 ? [1, 0, 0] : [0, 1, 0], d = u[0] * axis[0] + u[1] * axis[1] + u[2] * axis[2]; const p = [u[0] - axis[0] * d, u[1] - axis[1] * d, u[2] - axis[2] * d], q = [axis[1] * p[2] - axis[2] * p[1], axis[2] * p[0] - axis[0] * p[2], axis[0] * p[1] - axis[1] * p[0]], g = fan ? .45 - 3.9 * (a.k + .5) / 8 : order.indexOf(a.k) * PI / 4 + .4; for (let i = 0; i < 3; i++) A[i] = p[i] * cos(g) + q[i] * sin(g); return A
  }
  sim.hole = hole; return hole
}
