// The animal as something that moves: a body that is dragged about by eight arms. Every arm is a chain of points
// with weight. It reaches for a hold of its own, takes it, is pulled long, lets go and unrolls towards the next one.
import {feel, hit, lean, near} from '../world/solid.js'
import {random} from '../film.js'

export const ARMS = 8, JOINTS = 24, LENGTH = .74, GRIP = 11
const SEG = LENGTH / (JOINTS - 1), TAU = Math.PI * 2
export const thick = s => .0345 * Math.pow(Math.max(0, 1 - s), .86) + .0021
const {sin, cos, hypot, max, min, abs, exp, sqrt} = Math
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x) }

export function createSim() {
  const P = new Float64Array(ARMS * JOINTS * 3), Q = new Float64Array(P.length), U = new Float64Array(P.length), hold = new Float32Array(ARMS * JOINTS)
  const arms = Array.from({length: ARMS}, (_, k) => ({k, a: (k + .5) * TAU / ARMS, grip: [0, 0, 0], from: [0, 0, 0], to: [0, 0, 0], n: [0, 1, 0], swing: 0, last: 0, curl: k % 2 ? 1 : -1, curlTo: k % 2 ? 1 : -1, roll: 0, reach: 1, at: GRIP, point: null, fix: null, free: 0, seed: k * 1.7}))
  const me = {
    P, Q, U, hold, arms, time: 0,
    b: [0, 0, 0], n: [0, 1, 0], f: [0, 0, 1], r: [1, 0, 0], v: [0, 0, 0], speed: 0, flat: 0, wall: 0, shy: null, height: .055,
    m: [0, 0, 0], mv: [0, 0, 0], breath: 0, puff: 0, wet: 1, water: 0, look: null, blink: 0, hole: null, stepped: 0, droop: 1, lie: null, swim: 0, jet: 0, air: 0, splat: 0, furl: 0
  }
  const norm = a => { const l = hypot(a[0], a[1], a[2]) || 1; a[0] /= l; a[1] /= l; a[2] /= l; return a }
  function square() { // f stays on the surface, r completes the frame
    const {n, f, r} = me, d = n[0] * f[0] + n[1] * f[1] + n[2] * f[2]; f[0] -= n[0] * d; f[1] -= n[1] * d; f[2] -= n[2] * d; if (hypot(...f) < .05) { f[0] = n[1]; f[1] = n[2]; f[2] = n[0]; const e = n[0] * f[0] + n[1] * f[1] + n[2] * f[2]; f[0] -= n[0] * e; f[1] -= n[1] * e; f[2] -= n[2] * e } norm(f)
    r[0] = f[1] * n[2] - f[2] * n[1]; r[1] = f[2] * n[0] - f[0] * n[2]; r[2] = f[0] * n[1] - f[1] * n[0]
  }
  const out = [0, 0, 0], spot = [0, 0, 0]
  function outward(arm) { const {f, r} = me, c = cos(arm.a), s = sin(arm.a); out[0] = f[0] * c + r[0] * s; out[1] = f[1] * c + r[1] * s; out[2] = f[2] * c + r[2] * s; return out }
  function onto(p, lift) { for (let i = 0; i < 5; i++) { const h = near(p[0], p[1], p[2]), e = h.d - lift; if (abs(e) < .0005 || h.d > 1e6) break; p[0] -= h.x * e; p[1] -= h.y * e; p[2] -= h.z * e } return p }
  // Where this arm would like to hold on now.
  function home(arm, lead) {
    outward(arm); let l = LENGTH * GRIP / (JOINTS - 1) * (.84 + .1 * sin(arm.seed * 3.1 + me.time * .11)) * (1 - me.flat * .32) * arm.reach, w = .16 * sin(arm.seed * 2.3 + me.time * .17); const {b, n, v, f, r} = me
    // On the move the arms go where the body goes: those in front reach further, those at the sides swing forward.
    const go = min(1, me.speed * 2.2), along = me.speed > .02 ? (out[0] * v[0] + out[1] * v[1] + out[2] * v[2]) / me.speed : 0; if (go > .05) { const k = .62 * go * (1 - along * along * .5) / me.speed; for (let c = 0; c < 3; c++) out[c] += v[c] * k; norm(out) } l *= 1 + go * (.34 * max(0, along) - .22 * max(0, -along))
    const ox = out[0] + (f[1] * n[2] - f[2] * n[1]) * w, oy = out[1] + (f[2] * n[0] - f[0] * n[2]) * w, oz = out[2] + (f[0] * n[1] - f[1] * n[0]) * w
    spot[0] = b[0] + ox * l + v[0] * lead + n[0] * .03; spot[1] = b[1] + oy * l + v[1] * lead + n[1] * .03; spot[2] = b[2] + oz * l + v[2] * lead + n[2] * .03
    return onto(spot, thick(GRIP / (JOINTS - 1)) * .7)
  }
  function place(x, y, z, fx, fy, fz) {
    me.b = [x, y, z]; me.f = [fx, fy, fz]; me.v = [0, 0, 0]; const h = feel(x, y, z); me.n = [h.x, h.y, h.z]; square(); onto(me.b, me.height)
    for (const a of arms) {
      outward(a); const o = [...out], g = home(a, 0); a.grip = [...g]; a.at = fit(g); a.swing = 0; a.last = random() * .3; a.point = null; a.fix = null; a.free = 0
      for (let i = 0; i < JOINTS; i++) { const s = i / a.at, j = (a.k * JOINTS + i) * 3, q = [0, 1, 2].map(c => i <= a.at ? me.b[c] + o[c] * .045 * (1 - s) + (g[c] - me.b[c]) * s + me.n[c] * .03 * sin(s * Math.PI) : g[c] + o[c] * SEG * (i - a.at) + me.n[c] * .01); onto(q, max(.004, near(...q).d)); for (let c = 0; c < 3; c++) { P[j + c] = Q[j + c] = q[c]; U[j + c] = me.n[c] } }
    }
    rest(); for (let c = 0; c < 3; c++) { me.m[c] = target[c]; me.mv[c] = 0 }
  }
  // The point of the arm that lies on the hold when the arm is laid out without slack.
  const fit = g => clamp(Math.round((hypot(g[0] - me.b[0], g[1] - me.b[1], g[2] - me.b[2]) * 1.05 - .042) / SEG), 5, JOINTS - 7)
  const target = [0, 0, 0]
  function rest() { // where the mantle wants to hang
    const {b, n, f} = me, back = .205 - me.flat * .005, up = (me.water > .5 ? .125 : .070) * (1 - me.flat * .60) + .02 * me.puff
    for (let c = 0; c < 3; c++) target[c] = b[c] - f[c] * back + n[c] * up
    if (me.swim) for (let c = 0; c < 3; c++) target[c] = b[c] + n[c] * .34
    if (me.lie) for (let c = 0; c < 3; c++) target[c] = b[c] + me.lie[c]
    target[1] -= .045 * me.droop * (1 - me.water)
    me.hole?.mantle?.(target)
  }

  // want: direction on the surface times speed in m/s. turn: where to face, or null.
  function step(dt, want, face = null) {
    me.time += dt; if (!me.hole) me.furl = max(0, me.furl - dt * 1.6); const {b, n, f, v} = me, soft = 1 - exp(-dt * 7)
    if (!me.air) for (let c = 0; c < 3; c++) v[c] += (want[c] - v[c]) * soft; me.splat = max(0, me.splat - dt * 1.7)
    // The pull comes in strokes, arm after arm, not like a wheel.
    me.speed = hypot(...v); const surge = 1 + .28 * sin(me.time * 7.5) * min(1, me.speed * 4)
    if (me.swim) { // free in the water: the mantle leads, the arms follow
      for (let c = 0; c < 3; c++) b[c] += v[c] * dt * (.75 + .5 * me.jet)
      if (me.speed > .02) { const k = 1 - exp(-dt * 2.6); for (let c = 0; c < 3; c++) n[c] += (v[c] / me.speed - n[c]) * k; norm(n) }
    } else if (me.air) { // falling: soft, spread, bottom first
      v[1] -= 8.6 * dt; for (let c = 0; c < 3; c++) b[c] += v[c] * dt; n[1] += dt * 7; norm(n); const h = near(b[0], b[1], b[2]); if (h.d < me.height * .7 && v[1] < 0) { me.air = 0; me.splat = 1; v[0] *= .3; v[2] *= .3; v[1] = 0; me.mv[1] -= 1.6; for (const a of arms) { a.free = 0; const t = home(a, 0); a.at = fit(t); a.from = [0, 1, 2].map(c => P[(a.k * JOINTS + a.at) * 3 + c]); a.to = [...t]; a.swing = .45 } }
    } else if (!me.hole) {
      for (let c = 0; c < 3; c++) b[c] += v[c] * dt * surge
      const l = feel(b[0], b[1], b[2], .055), k = 1 - exp(-dt * 8); n[0] += (l.x - n[0]) * k; n[1] += (l.y - n[1]) * k; n[2] += (l.z - n[2]) * k; norm(n)
      const tall = me.height * (1 - .42 * me.flat) * (1 - .6 * me.splat * me.splat) * (1 + .12 * sin(me.time * 7.5 + 1) * min(1, me.speed * 4)), e = near(b[0], b[1], b[2]).d - tall, q = e < 0 ? 1 - exp(-dt * 30) : 1 - exp(-dt * 10); b[0] -= hit.x * e * q; b[1] -= hit.y * e * q; b[2] -= hit.z * e * q
      const d = v[0] * n[0] + v[1] * n[1] + v[2] * n[2]; v[0] -= n[0] * d; v[1] -= n[1] * d; v[2] -= n[2] * d
    }
    const to = me.swim || me.hole || me.air ? null : face || (me.speed > .04 ? v : null); if (to) { const k = (1 - exp(-dt * 3.2)) / (hypot(...to) || 1); for (let c = 0; c < 3; c++) f[c] += to[c] * k } square()

    me.wall += ((me.swim || me.air || me.hole ? 0 : smooth(.75, .3, abs(n[1])) * (1 - me.flat)) - me.wall) * soft
    // The mantle is a bag of water on a neck: a spring with little damping.
    rest(); const drift = me.swim ? .92 * (.75 + .5 * me.jet) : 0, K = me.hole ? 420 : 210, D = me.hole ? 24 : 9.5; for (let c = 0; c < 3; c++) { me.mv[c] += ((target[c] - me.m[c]) * K - (me.mv[c] - drift * v[c]) * D) * dt; me.m[c] += me.mv[c] * dt }
    { const h = near(me.m[0], me.m[1], me.m[2]), room = .062 - .02 * me.flat; if (h.d < room && h.d > -.05 && !me.hole) { const e = room - h.d; me.m[0] += h.x * e * .3; me.m[1] += h.y * e * .3; me.m[2] += h.z * e * .3 } }
    me.breath += dt * (1.9 + me.speed * 5 + me.puff * 4)

    let swinging = 0; for (const a of arms) if (a.swing > 0) swinging++
    const most = me.speed > .15 ? 3 : 2
    for (const a of arms) {
      outward(a); if (me.swim) { const w = .02 + .15 * (1 - me.jet); for (let c = 0; c < 3; c++) out[c] = out[c] * w - n[c] * (1 - w * .55); norm(out) } me.hole?.out?.(a, out)
      const ox = out[0], oy = out[1], oz = out[2], o = a.k * JOINTS * 3; a.last += dt
      if (a.free > 0 || a.point || me.swim || me.hole || me.air) { a.swing = 0 }
      else if (a.fix) { a.swing = 0; for (let c = 0; c < 3; c++) a.grip[c] += (a.fix[c] - a.grip[c]) * min(1, dt * 5); const at = fit(a.grip); if (at !== a.at && (a.last > .25)) { a.at += Math.sign(at - a.at); a.last = 0 } }
      else if (a.swing > 0) {
        a.at = fit(a.to); const pace = dt / (.42 - min(.2, me.speed * .28)); a.swing += pace
        if (a.swing < .72) { const g = home(a, .22); for (let c = 0; c < 3; c++) a.to[c] += (g[c] - a.to[c]) * min(1, dt * 14) }
        if (a.swing >= 1) { a.swing = 0; a.last = 0; a.grip = [...a.to]; me.stepped++ }
      } else {
        const gx = a.grip[0], gy = a.grip[1], gz = a.grip[2], pull = hypot(gx - b[0], gy - b[1], gz - b[2]), g = home(a, .05), off = hypot(g[0] - gx, g[1] - gy, g[2] - gz), left = arms[(a.k + 7) % 8].swing, right = arms[(a.k + 1) % 8].swing
        const need = off / .13 + (pull > .43 ? 1.2 : 0) + (pull < .15 ? 1.4 : 0) + a.last * .012
        if ((need > 1 && swinging < most && !left && !right) || pull > .52) { a.swing = .001; a.from = [gx, gy, gz]; const t = home(a, .22); a.to = [...t]; swinging++; if (random() < .2) a.curlTo *= -1 }
      }
      a.curl += (a.curlTo * (.75 + .35 * sin(me.time * .4 + a.seed * 5)) - a.curl) * dt * 1.6
      const lift = a.swing > 0 ? sin(a.swing * Math.PI) : 0, ease = smooth(0, .92, a.swing); a.roll += (lift - a.roll) * min(1, dt * 12)

      // Weight, drag and what the muscles want.
      const wall = me.swim || me.air || me.hole ? 0 : 1 - min(1, abs(n[1])), heavy = 9.81 * (1 - me.water * .96) * dt * dt * .55 * (1 - .75 * wall), keep = me.water > .5 ? .982 : .972
      for (let i = 0; i < JOINTS; i++) {
        const j = o + i * 3, h = hold[a.k * JOINTS + i], k = keep * (1 - .55 * h)
        for (let c = 0; c < 3; c++) { const x = P[j + c], d = (x - Q[j + c]) * k; Q[j + c] = x; P[j + c] = x + d }
        P[j + 1] -= heavy * (1 - h)
      }
      const n0 = n[0], n1 = n[1], n2 = n[2]
      // The root comes out of the body in its own direction, a little raised.
      for (let i = 0; i < 4; i++) { const j = o + i * 3, l = .042 + SEG * i * .93, up = -.012 + [.0, .010, .010, .006][i] * (1 - me.flat * .8) + lift * i * .008, w = i < 2 ? 1 : i === 2 ? .35 : .1; P[j] += (b[0] + ox * l + n0 * up - P[j]) * w; P[j + 1] += (b[1] + oy * l + n1 * up - P[j + 1]) * w; P[j + 2] += (b[2] + oz * l + n2 * up - P[j + 2]) * w }
      // The hold, or the way to the next one.
      const g = o + a.at * 3
      if (a.point) { // an arm that has something else in mind: reach for a point with the last third
        const j = o + (JOINTS - (a.pull ? 3 : 5)) * 3, w = a.pull || .05; for (let c = 0; c < 3; c++) P[j + c] += (a.point[c] - P[j + c]) * w
      } else if (me.hole) me.hole.pull(a, P, o, dt)
      else if (a.free <= 0 && !me.swim && !me.air) {
        if (a.swing > 0) { const w = .22; for (let c = 0; c < 3; c++) { const x = a.from[c] + (a.to[c] - a.from[c]) * ease + n[c] * lift * .016; P[g + c] += (x - P[g + c]) * w }
          // The rest of the arm is thrown ahead and unrolls.
          const hx = a.to[0] - b[0], hy = a.to[1] - b[1], hz = a.to[2] - b[2], hl = hypot(hx, hy, hz) || 1, q = .035 * smooth(.25, .7, a.swing); for (let i = a.at + 1; i < JOINTS; i++) { const j = o + i * 3, y = (i - a.at) * SEG * .92 / hl, z = lift * .008 * (i - a.at); P[j] += (P[g] + hx * y + n[0] * z - P[j]) * q; P[j + 1] += (P[g + 1] + hy * y + n[1] * z - P[j + 1]) * q; P[j + 2] += (P[g + 2] + hz * y + n[2] * z - P[j + 2]) * q } }
        else for (let c = 0; c < 3; c++) P[g + c] += (a.grip[c] - P[g + c]) * .5
      }
      // Bending: each piece carries on in the direction of the one before it, turned by what the arm feels like curling.
      for (let i = 2; i < JOINTS - 1; i++) {
        const j = o + i * 3, s = i / (JOINTS - 1), u = j, ax = U[u], ay = U[u + 1], az = U[u + 2]; let tx = P[j] - P[j - 3], ty = P[j + 1] - P[j - 2], tz = P[j + 2] - P[j - 1]; const l = hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l
        const tip = smooth(.5, 1, s), bend = a.curl * tip * (.50 + .10 * a.roll) + (me.swim ? .17 : .1) * sin(me.time * (me.swim ? 3.2 : 1.3) + a.seed * (me.swim ? .5 : 4) - s * 7) * (.3 + tip) * (1 - .7 * me.flat)
        // turned about the surface's own direction, so curls lie flat; while reaching the tip rolls inward instead
        let sx = ty * az - tz * ay, sy = tz * ax - tx * az, sz = tx * ay - ty * ax; const c = cos(bend), q = sin(bend), up = -.08 * a.roll * tip + (a.point ? .1 * tip : 0)
        const dx = tx * c + sx * q + ax * up, dy = ty * c + sy * q + ay * up, dz = tz * c + sz * q + az * up, m = SEG / (hypot(dx, dy, dz) || 1), w = .05 + .1 * tip
        P[j + 3] += (P[j] + dx * m - P[j + 3]) * w; P[j + 4] += (P[j + 1] + dy * m - P[j + 4]) * w; P[j + 5] += (P[j + 2] + dz * m - P[j + 5]) * w
      }
      // It is thick flesh and does not fold flat like paper: points a hand apart along the arm keep some distance. Only the thin tip may curl tight.
      if (!me.hole && !a.point && !me.swim) for (let i = 3; i < JOINTS - 7; i++) {
        const j = o + i * 3, q = j + 15, dx = P[q] - P[j], dy = P[q + 1] - P[j + 1], dz = P[q + 2] - P[j + 2], l = hypot(dx, dy, dz) || 1e-6, least = SEG * 5 * (.80 - .45 * smooth(.35, .85, i / (JOINTS - 1))); if (l > least) continue
        const e = (least - l) / l * .16; if (i > 3) { P[j] -= dx * e; P[j + 1] -= dy * e; P[j + 2] -= dz * e } P[q] += dx * e; P[q + 1] += dy * e; P[q + 2] += dz * e
      }
      // Skin on things: stay out of them, and stick to them.
      for (let i = 2; i < JOINTS; i++) {
        const j = o + i * 3, s = i / (JOINTS - 1), r = thick(s) * .74, id = a.k * JOINTS + i
        if (me.hole && me.hole.pass(P, j)) { hold[id] *= .9; U[j] += (n0 - U[j]) * .05; U[j + 1] += (n1 - U[j + 1]) * .05; U[j + 2] += (n2 - U[j + 2]) * .05; continue }
        const h = near(P[j], P[j + 1], P[j + 2]), e = r - h.d, k = U.length && dt * 9; const close = smooth(.16, .03, h.d)
        U[j] += ((h.x * close + n0 * (1 - close)) - U[j]) * k; U[j + 1] += ((h.y * close + n1 * (1 - close)) - U[j + 1]) * k; U[j + 2] += ((h.z * close + n2 * (1 - close)) - U[j + 2]) * k
        if (me.shy && i > 3) { const [sx, sy, sz, sr] = me.shy, dx = P[j] - sx, dy = P[j + 1] - sy, dz = P[j + 2] - sz, l = hypot(dx, dy, dz) || 1; if (l < sr) { const q = (sr - l) / l * .30; P[j] += dx * q; P[j + 1] += dy * q * .4; P[j + 2] += dz * q } }
        if (e > 0) { P[j] += h.x * e; P[j + 1] += h.y * e; P[j + 2] += h.z * e }
        const may = a.free > 0 || me.swim || me.air ? 0 : a.pull ? smooth(.2, .05, s) : a.swing > 0 ? smooth(.12, .02, s) + smooth(.75, 1, a.swing) * .6 : 1, grab = (h.d < r + .012 ? 1 : 0) * may * smooth(.08, .2, s)
        if (h.d < .10 + .08 * wall && may > 0 && e < 0) { const w = (.15 + .20 * wall) * may; P[j] += h.x * e * w; P[j + 1] += h.y * e * w; P[j + 2] += h.z * e * w }
        hold[id] += (grab - hold[id]) * min(1, dt * (grab > hold[id] ? 16 : 24))
      }
      // Length: gives a little, more where it is pulled.
      for (let it = 0; it < 5; it++) for (let i = 0; i < JOINTS - 1; i++) {
        const j = o + i * 3; let dx = P[j + 3] - P[j], dy = P[j + 4] - P[j + 1], dz = P[j + 5] - P[j + 2]; const l = hypot(dx, dy, dz) || 1e-6, e = l > SEG ? (l - SEG) * .55 : (l - SEG) * .4, wa = i < 2 ? 0 : i === a.at && !a.swing && !a.point ? .15 : .5, wb = i < 1 ? 0 : i + 1 === a.at && !a.swing && !a.point ? .15 : .5, k = e / l / max(.5, wa + wb)
        dx *= k; dy *= k; dz *= k; P[j] += dx * wa; P[j + 1] += dy * wa; P[j + 2] += dz * wa; P[j + 3] -= dx * wb; P[j + 4] -= dy * wb; P[j + 5] -= dz * wb
      }
      U[o] = U[o + 3] = n0; U[o + 1] = U[o + 4] = n1; U[o + 2] = U[o + 5] = n2
    }
  }
  return Object.assign(me, {step, place, square, onto})
}
