// The shape. One closed skin from the tip of the mantle over the head, down between the arms and out to every tip,
// worked out again each frame from the simulation. Between the arms it is stretched from one to the next: the web.
import * as T from 'three'
import {ARMS, JOINTS, LENGTH, thick} from './sim.js'

const {sin, cos, hypot, max, min, abs, exp, PI} = Math, TAU = PI * 2
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x) }
export const EYE = .0265

export function createFlesh({cols = 10, armRows = 60, bodyRows = 30} = {}) {
  const JOIN = 8, NECK = 5, M = cols, C = M + 1, top = bodyRows + JOIN + armRows, low = NECK + armRows, per = (top + low) * C, count = per * ARMS
  const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), old = new Float32Array(count * 3), rest = new Float32Array(count * 3), restN = new Float32Array(count * 3), info = new Float32Array(count * 4)
  const topAt = (k, i, c) => (k * per + i * C + c), lowAt = (k, i, c) => (k * per + (top + i) * C + c)
  const index = []; for (let k = 0; k < ARMS; k++) { for (let i = 0; i < top - 1; i++) for (let c = 0; c < M; c++) { const a = topAt(k, i, c), b = a + 1, d = a + C, e = d + 1; index.push(a, b, d, b, e, d) } for (let i = 0; i < low - 1; i++) for (let c = 0; c < M; c++) { const a = lowAt(k, i, c), b = a + 1, d = a + C, e = d + 1; index.push(a, d, b, b, d, e) } }
  const S = Float32Array.from({length: armRows}, (_, i) => Math.pow(i / (armRows - 1), .94)), WEB = S.map(s => Math.pow(1 - smooth(.20, .47, s), 1.5))
  // Lines through the arms: centre, along, away from the surface, sideways.
  const line = new Float64Array(ARMS * armRows * 12), mid = new Float64Array((ARMS) * armRows * 3), seam = new Float64Array(ARMS * armRows * 3), ROW = s => { let i = 0; while (i < armRows - 1 && S[i] < s) i++; return i }, I0 = ROW(.22), I1 = ROW(.47), IC = ROW(.25), rim = new Float64Array(6), CLOSE = S.map(s => .0042 * (1 - smooth(.10, .24, s))), radius = new Float32Array(ARMS * armRows)
  const eyes = [0, 1].map(() => ({at: new T.Vector3(), out: new T.Vector3(), up: new T.Vector3()}))
  const body = {spine: new Float64Array(3 * (bodyRows + 1)), head: new T.Vector3(), mantle: new T.Vector3()}

  // Muscle does not bend like a pipe: sharp corners between the points of a chain are rounded before skin goes over them.
  const R = new Float64Array(ARMS * JOINTS * 3), R2 = new Float64Array(R.length)
  function lines(P0, U, flat, wall = 0) {
    R.set(P0); for (let pass = 0; pass < 3 + Math.round(wall * 5); pass++) { R2.set(R); for (let k = 0; k < ARMS; k++) for (let i = 2; i < JOINTS - 1; i++) { const j = (k * JOINTS + i) * 3, w = i < 4 ? .22 : .42; for (let c = 0; c < 3; c++) R[j + c] = R2[j + c] * (1 - w) + (R2[j + c - 3] + R2[j + c + 3]) * .5 * w } } const P = R
    for (let k = 0; k < ARMS; k++) {
      const o = k * JOINTS * 3; let px = 0, py = 0, pz = 0
      for (let i = 0; i < armRows; i++) {
        const x = S[i] * (JOINTS - 1), a = min(JOINTS - 2, x | 0), t = x - a, i0 = o + max(0, a - 1) * 3, i1 = o + a * 3, i2 = i1 + 3, i3 = o + min(JOINTS - 1, a + 2) * 3, t2 = t * t, t3 = t2 * t, L = (k * armRows + i) * 12
        const w0 = -.5 * t3 + t2 - .5 * t, w1 = 1.5 * t3 - 2.5 * t2 + 1, w2 = -1.5 * t3 + 2 * t2 + .5 * t, w3 = .5 * t3 - .5 * t2, d0 = -1.5 * t2 + 2 * t - .5, d1 = 4.5 * t2 - 5 * t, d2 = -4.5 * t2 + 4 * t + .5, d3 = 1.5 * t2 - t
        for (let c = 0; c < 3; c++) { line[L + c] = P[i0 + c] * w0 + P[i1 + c] * w1 + P[i2 + c] * w2 + P[i3 + c] * w3; line[L + 3 + c] = P[i0 + c] * d0 + P[i1 + c] * d1 + P[i2 + c] * d2 + P[i3 + c] * d3; line[L + 6 + c] = U[i1 + c] * (1 - t) + U[i2 + c] * t }
        let tx = line[L + 3], ty = line[L + 4], tz = line[L + 5]; const l = hypot(tx, ty, tz) || 1e-6; tx /= l; ty /= l; tz /= l
        let ux = line[L + 6], uy = line[L + 7], uz = line[L + 8]; if (i) { // where the arm runs straight at what it sits on, that says nothing about which side is up: carry on as before
          const e = ux * tx + uy * ty + uz * tz; ux -= tx * e; uy -= ty * e; uz -= tz * e; const w = .5 * smooth(.15, .7, hypot(ux, uy, uz)) * (ux * px + uy * py + uz * pz < -.2 ? .25 : 1); ux = ux * w + px * (1 - w); uy = uy * w + py * (1 - w); uz = uz * w + pz * (1 - w) }
        const d = ux * tx + uy * ty + uz * tz; ux -= tx * d; uy -= ty * d; uz -= tz * d; const m = hypot(ux, uy, uz) || 1e-6; ux /= m; uy /= m; uz /= m; px = ux; py = uy; pz = uz
        line[L + 3] = tx; line[L + 4] = ty; line[L + 5] = tz; line[L + 6] = ux; line[L + 7] = uy; line[L + 8] = uz
        line[L + 9] = ty * uz - tz * uy; line[L + 10] = tz * ux - tx * uz; line[L + 11] = tx * uy - ty * ux
        // On glass an arm lies a little on its side, and one sees a row of suckers holding on along its edge.
        if (wall > .01) { const g = wall * .95 * smooth(.10, .34, S[i]) * (k % 2 ? 1 : -1), cg = cos(g), sg = sin(g); for (let c = 6; c < 9; c++) { const u = line[L + c], v = line[L + c + 3]; line[L + c] = u * cg + v * sg; line[L + c + 3] = v * cg - u * sg } }
        radius[k * armRows + i] = thick(S[i]) * clamp(Math.pow(LENGTH / (JOINTS - 1) / l, .5), .8, 1.12)
      }
    }
    for (let k = 0; k < ARMS; k++) for (let pass = 0; pass < 3; pass++) for (let i = 1, o = k * armRows; i < armRows - 1; i++) { const g = j => radius[o + j] / thick(S[j]); if (i < armRows - 2) radius[o + i] = thick(S[i]) * (g(i - 1) + 2 * g(i) + g(i + 1)) * .25 }
    for (let k = 0; k < ARMS; k++) for (let i = 0; i < armRows; i++) { // the middle between an arm and the next, hanging a little
      const a = (k * armRows + i) * 12, b = (((k + 1) % ARMS) * armRows + i) * 12, m = (k * armRows + i) * 3, sag = .034 * smooth(0, .20, S[i])
      { let l = 0; for (let c = 0; c < 3; c++) { seam[m + c] = line[a + 6 + c] + line[b + 6 + c]; l += seam[m + c] ** 2 } l = Math.sqrt(l) || 1; for (let c = 0; c < 3; c++) seam[m + c] /= l } // one direction for both sides, or the skin gapes where they meet
      for (let c = 0; c < 3; c++) mid[m + c] = (line[a + c] + line[b + c]) * .5 - (line[a + 6 + c] + line[b + 6 + c]) * .5 * sag
    }
  }

  // Rings around a bent line from the head to the end of the mantle.
  const ring = {c: [0, 0, 0], x: [0, 0, 0], y: [0, 0, 0], t: [0, 0, 0]}, bez = [0, 0, 0, 0].map(() => [0, 0, 0])
  function along(t, me) { // t: 0 at the crown, 1 at the end
    const {b, n, f, m, r} = me, u = 1 - t, [A, B, D, E] = bez, w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t], q = [3 * u * u, 6 * u * t, 3 * t * t]
    for (let c = 0; c < 3; c++) { ring.c[c] = A[c] * w[0] + B[c] * w[1] + D[c] * w[2] + E[c] * w[3]; ring.t[c] = (B[c] - A[c]) * q[0] + (D[c] - B[c]) * q[1] + (E[c] - D[c]) * q[2] }
    const l = hypot(...ring.t) || 1; for (let c = 0; c < 3; c++) ring.t[c] /= l
    // y is sideways, x the back of the animal
    let d = r[0] * ring.t[0] + r[1] * ring.t[1] + r[2] * ring.t[2]; for (let c = 0; c < 3; c++) ring.y[c] = r[c] - ring.t[c] * d; const m1 = hypot(...ring.y) || 1; for (let c = 0; c < 3; c++) ring.y[c] /= m1
    const X = ring.x, Y = ring.y, t3 = ring.t; X[0] = t3[1] * Y[2] - t3[2] * Y[1]; X[1] = t3[2] * Y[0] - t3[0] * Y[2]; X[2] = t3[0] * Y[1] - t3[1] * Y[0]
  }
  const PROFILE = [[0, .100], [.10, .090], [.2, .078], [.3, .070], [.38, .068], [.5, .078], [.64, .092], [.76, .092], [.87, .074], [.95, .046], [1, 0]]
  function girth(t) { let i = 1; while (i < PROFILE.length - 1 && PROFILE[i][0] < t) i++; const p = PROFILE, a = p[i - 1], b = p[i], x = clamp((t - a[0]) / (b[0] - a[0]), 0, 1); if (i === p.length - 1) return a[1] * Math.sqrt(max(0, 1 - x * x)) * 1; const z = p[max(0, i - 2)], w = p[min(p.length - 1, i + 1)], x2 = x * x, x3 = x2 * x, ta = (b[1] - z[1]) / (b[0] - z[0]) * (b[0] - a[0]), tb = i + 1 === p.length - 1 ? (b[1] - a[1]) : (w[1] - a[1]) / (w[0] - a[0]) * (b[0] - a[0]); return (2 * x3 - 3 * x2 + 1) * a[1] + (x3 - 2 * x2 + x) * ta + (-2 * x3 + 3 * x2) * b[1] + (x3 - x2) * tb }
  const T1 = .13, TS = Float32Array.from({length: bodyRows}, (_, i) => { const x = i / (bodyRows - 1); return 1 - (1 - T1) * x * x * 1.5 / (x + .5) }) // closer together at the round end
  function shape(me) {
    const {b, n, f, m} = me, flat = me.flat, land = (1 - (me.water ?? 1)) * (me.hole || me.air ? 0 : 1), [A, B, D, E] = bez, bx = m[0] - b[0], by = m[1] - b[1], bz = m[2] - b[2], reach = hypot(bx, by, bz) || 1, up = .092 * (1 - .5 * flat)
    for (let c = 0; c < 3; c++) { A[c] = b[c] + n[c] * .012; B[c] = b[c] + n[c] * (up + .015) + f[c] * .012; const dir = (m[c] - b[c] - n[c] * up * .75) ; D[c] = b[c] + n[c] * up * 1.12 + dir * .38; E[c] = m[c] + dir / reach * (.085 + .05 * (me.swim || 0) + .034 * (me.hole?.long || 0)) }
    const breathe = .5 - .5 * cos(me.breath), pulse = 1 + .055 * Math.pow(breathe, 1.6) * (1 + me.puff) + me.puff * .07
    for (let i = 0; i < bodyRows; i++) {
      const t = TS[i]; along(t, me); const g = girth(t), sac = smooth(.36, .6, t), wide = g * (1 + sac * (pulse - 1)) * (1 + .22 * flat * sac + .05 + .07 * sac) * (1 - .10 * (me.swim || 0) * sac) * (1 + .13 * land * sac), tall = g * (1 + sac * (pulse - 1)) * (1 - .3 * flat * sac) * (1 - .17 * land * sac)
      for (let k = 0; k < ARMS; k++) for (let c = 0; c < C; c++) {
        const a = (k + c / M) * TAU / ARMS, sag = sac * (1 - .5 * flat), x = cos(a) * tall * (cos(a) > 0 ? 1 - .12 * sag : 1 + (.10 - .30 * land) * sag) - .012 * sag, y = sin(a) * wide * (1 + .06 * sag * cos(a * 2)) * (1 + .03 * sin(a * 3 + t * 5) * sac), j = topAt(k, i, c) * 3
        pos[j] = ring.c[0] + ring.x[0] * x + ring.y[0] * y; pos[j + 1] = ring.c[1] + ring.x[1] * x + ring.y[1] * y; pos[j + 2] = ring.c[2] + ring.x[2] * x + ring.y[2] * y
      }
    }
    // Eyes sit on two hills at the sides of the head.
    along(.27, me); for (const e of [0, 1]) { const s = e ? 1 : -1, E = eyes[e]; for (let c = 0; c < 3; c++) { const o = ring.y[c] * s * .74 + ring.x[c] * .60 + ring.t[c] * .10; E.out.setComponent(c, o); E.at.setComponent(c, ring.c[c] + ring.y[c] * s * .054 + ring.x[c] * .056 + ring.t[c] * .0); E.up.setComponent(c, ring.x[c]) } E.out.normalize(); E.at.addScaledVector(E.out, .0030 - .011 * flat) }
    body.head.set(...ring.c); body.mantle.set(...m)
    for (let k = 0; k < ARMS; k++) for (let i = bodyRows >> 1; i < bodyRows; i++) for (let c = 0; c < C; c++) {
      const j = topAt(k, i, c) * 3
      for (const E of eyes) { const dx = pos[j] - E.at.x, dy = pos[j + 1] - E.at.y, dz = pos[j + 2] - E.at.z, d = hypot(dx, dy, dz), R = .072; if (d < R) { const w = 1 - (d / R) * (d / R), h = .026 * w * w * (1 - .6 * flat); pos[j] += E.out.x * h; pos[j + 1] += E.out.y * h; pos[j + 2] += E.out.z * h } }
    }
  }

  // On the way into a hole neighbours part: one is still outside while the other is a metre down. There the web lets go of both, and each arm is round by itself.
  let loose = 0; const bow = [1.75, 1.75]
  function give(k, i, furl) { if (furl < .001) return 0; const a = (k * armRows + i) * 12, b = (((k + 1) % ARMS) * armRows + i) * 12; return furl * max(smooth(.0, .10, S[i]), smooth(.03, .10, hypot(line[a] - line[b], line[a + 1] - line[b + 1], line[a + 2] - line[b + 2]))) }

  function skin(me) {
    lines(me.P, me.U, me.flat, me.wall || 0); shape(me); const furl = (me.furl || 0) * (me.hole?.dive ? 1 : .9); loose = me.hole?.dive ? furl : 0
    for (let k = 0; k < ARMS; k++) {
      const km = (k + ARMS - 1) % ARMS, flank = (i, side, q) => { const L = (k * armRows + i) * 12; return line[L + q] + line[L + 9 + q] * side * radius[k * armRows + i] * 1.06 }
      for (let i = 0; i < armRows; i++) {
        const L = (k * armRows + i) * 12, r = radius[k * armRows + i], arc = i > I0 ? min(1, (i - I0) / (I1 - I0)) : 0, ml = (km * armRows + i) * 3, mr = (k * armRows + i) * 3, s = S[i], squash = 1 - .28 * me.flat
        // Where the web hangs between two arms. Beyond the first fifth it ends in an arc: sideways out of the middle, to each arm, and out along it.
        for (let e = 0; e < 2; e++) { const side = e ? 1 : -1, near0 = ((e ? k : km) * armRows + I0) * 3, own = (e ? mr : ml), u = 1 - arc, fold = loose ? give(e ? k : km, i, furl) : furl * smooth(.0, .10, S[i]); bow[e] = 1.75 + 9 * (loose ? max(arc, fold) : arc); for (let q = 0; q < 3; q++) { const on = flank(i, side, q), at = arc >= 1 ? on : arc > 0 ? u * u * mid[near0 + q] + 2 * u * arc * flank(IC, side, q) + arc * arc * flank(I1, side, q) : mid[own + q]; rim[e * 3 + q] = at + (on - at) * fold } }
        for (let c = 0; c < C; c++) {
          const x = c / M * 2 - 1, a = x * PI / 2, ax = abs(x), sx = sin(a) * r * 1.06, ty = cos(a) * r * .98 * squash, by = -cos(a) * r * (.72 - .12 * cos(a)), w = Math.pow(ax, bow[x < 0 ? 0 : 1]), m = x < 0 ? ml : mr, e3 = x < 0 ? 0 : 3
          const jt = topAt(k, bodyRows + JOIN + i, c) * 3, jb = lowAt(k, NECK + i, c) * 3
          for (let q = 0; q < 3; q++) {
            const base = line[L + q] + line[L + 9 + q] * sx, u = line[L + 6 + q], edge = rim[e3 + q], lip = seam[m + q] * CLOSE[i]
            pos[jt + q] = (base + u * ty) * (1 - w) + (edge + lip) * w; pos[jb + q] = (base + u * by) * (1 - w) + (edge - lip) * w
          }
        }
      }
      // From the head down onto the arms.
      const L = (k * armRows) * 12
      for (let c = 0; c < C; c++) {
        const a = topAt(k, bodyRows - 1, c) * 3, a0 = topAt(k, bodyRows - 2, c) * 3, d = topAt(k, bodyRows + JOIN, c) * 3, d1 = topAt(k, bodyRows + JOIN + 2, c) * 3
        const la = hypot(pos[a] - pos[a0], pos[a + 1] - pos[a0 + 1], pos[a + 2] - pos[a0 + 2]) || 1, ld = hypot(pos[d1] - pos[d], pos[d1 + 1] - pos[d + 1], pos[d1 + 2] - pos[d + 2]) || 1, far = hypot(pos[d] - pos[a], pos[d + 1] - pos[a + 1], pos[d + 2] - pos[a + 2])
        for (let i = 0; i < JOIN; i++) { const t = (i + 1) / (JOIN + 1), t2 = t * t, t3 = t2 * t, h = 2 * t3 - 3 * t2 + 1, g = (t3 - 2 * t2 + t) * far / la, h1 = 3 * t2 - 2 * t3, g1 = (t3 - t2) * far / ld, j = topAt(k, bodyRows + i, c) * 3; for (let q = 0; q < 3; q++) pos[j + q] = pos[a + q] * h + (pos[a + q] - pos[a0 + q]) * g + pos[d + q] * h1 + (pos[d1 + q] - pos[d + q]) * g1 }
      }
      // Underneath: from the mouth outward.
      for (let i = 0; i < NECK; i++) for (let c = 0; c < C; c++) { const t = i / NECK, j = lowAt(k, i, c) * 3, d = lowAt(k, NECK, c) * 3; for (let q = 0; q < 3; q++) { const mouth = me.b[q] + me.n[q] * .016 * (1 - t) * (1 - me.flat * .5); pos[j + q] = mouth * (1 - t) + pos[d + q] * t } }
    }
    if (me.hole?.shape) { // the eyes stay with the skin they sit in
      const near = eyes.map(e => { let best = 9, at = 0; for (let k = 0; k < ARMS; k++) for (let i = bodyRows >> 1; i < bodyRows; i++) for (let c = 0; c < C; c++) { const j = topAt(k, i, c) * 3, d = hypot(pos[j] - e.at.x, pos[j + 1] - e.at.y, pos[j + 2] - e.at.z); if (d < best) { best = d; at = j } } return [at, pos[at], pos[at + 1], pos[at + 2]] })
      me.hole.shape(pos, count, info); eyes.forEach((e, i) => { const [j, x, y, z] = near[i]; e.at.x += pos[j] - x; e.at.y += pos[j + 1] - y; e.at.z += pos[j + 2] - z })
    }
    normals()
  }

  function normals() {
    const cross = (k, at, rows, sign) => {
      for (let i = 0; i < rows; i++) for (let c = 0; c < C; c++) {
        const j = at(k, i, c) * 3, u0 = at(k, i, max(0, c - 1)) * 3, u1 = at(k, i, min(M, c + 1)) * 3, v0 = at(k, max(0, i - 1), c) * 3, v1 = at(k, min(rows - 1, i + 1), c) * 3
        const ax = pos[u1] - pos[u0], ay = pos[u1 + 1] - pos[u0 + 1], az = pos[u1 + 2] - pos[u0 + 2], bx = pos[v1] - pos[v0], by = pos[v1 + 1] - pos[v0 + 1], bz = pos[v1 + 2] - pos[v0 + 2]
        const x = (ay * bz - az * by) * sign, y = (az * bx - ax * bz) * sign, z = (ax * by - ay * bx) * sign, l = hypot(x, y, z) || 1; nor[j] = x / l; nor[j + 1] = y / l; nor[j + 2] = z / l
      }
    }
    for (let k = 0; k < ARMS; k++) { cross(k, topAt, top, 1); cross(k, lowAt, low, -1) }
    const join = (a, b, w) => { // makes both see the same direction, w of the way
      for (let q = 0; q < 3; q++) { const m = (nor[a + q] + nor[b + q]) * .5; nor[a + q] += (m - nor[a + q]) * w; nor[b + q] += (m - nor[b + q]) * w }
    }
    for (let k = 0; k < ARMS; k++) {
      const n = (k + 1) % ARMS
      for (let i = 0; i < top; i++) { const w = i < bodyRows + JOIN ? 1 : i - bodyRows - JOIN <= I0 ? 1 - give(k, i - bodyRows - JOIN, loose) : 0; join(topAt(k, i, M) * 3, topAt(n, i, 0) * 3, w) }
      for (let i = 0; i < low; i++) { const w = i < NECK ? 1 : i - NECK <= I0 ? 1 - give(k, i - NECK, loose) : 0; join(lowAt(k, i, M) * 3, lowAt(n, i, 0) * 3, w) }
      for (let i = 0; i < armRows; i++) { for (const c of [0, M]) { const w = max(smooth(.10, .22, S[i]), give(c ? k : (k + ARMS - 1) % ARMS, i, loose)); if (w > 0) join(topAt(k, bodyRows + JOIN + i, c) * 3, lowAt(k, NECK + i, c) * 3, w) } }
    }
    { let x = 0, y = 0, z = 0; for (let k = 0; k < ARMS; k++) for (let c = 0; c < C; c++) { const j = topAt(k, 1, c) * 3; x += nor[j]; y += nor[j + 1]; z += nor[j + 2] } const l = hypot(x, y, z) || 1; for (let k = 0; k < ARMS; k++) for (let c = 0; c < C; c++) { const j = topAt(k, 0, c) * 3; nor[j] = x / l; nor[j + 1] = y / l; nor[j + 2] = z / l } }
    // Where the net has shrunk to nothing there is no direction to find: take the neighbour's.
    for (let j = 0; j < count * 3; j += 3) { const l = hypot(nor[j], nor[j + 1], nor[j + 2]); if (l > 1e-3) { nor[j] /= l; nor[j + 1] /= l; nor[j + 2] /= l } else { nor[j] = j ? nor[j - 3] : 0; nor[j + 1] = j ? nor[j - 2] : 1; nor[j + 2] = j ? nor[j - 1] : 0 } }
  }

  // The resting shape, arms straight out: the pattern of the skin is drawn on this one and carried along.
  const P0 = new Float64Array(ARMS * JOINTS * 3), U0 = new Float64Array(P0.length)
  for (let k = 0; k < ARMS; k++) for (let i = 0; i < JOINTS; i++) { const a = (k + .5) * TAU / ARMS, j = (k * JOINTS + i) * 3, l = .042 + i * LENGTH / (JOINTS - 1); P0[j] = -sin(a) * l; P0[j + 1] = 0; P0[j + 2] = cos(a) * l; U0[j + 1] = 1 }
  skin({P: P0, U: U0, b: [0, 0, 0], n: [0, 1, 0], f: [0, 0, 1], r: [-1, 0, 0], m: [0, .13, -.21], flat: 0, breath: 0, puff: 0}); rest.set(pos); restN.set(nor)
  { // spikes: single points of the net, spread evenly by a hash; and how far each point is from the eye
    let seed = 7; const rnd = () => { seed = seed * 16807 % 2147483647; return seed / 2147483647 }
    for (let k = 0; k < ARMS; k++) {
      for (let i = 0; i < top; i++) for (let c = 0; c < C; c++) {
        const j = topAt(k, i, c), arm = i - bodyRows - JOIN, s = arm < 0 ? 0 : S[arm], inner = c > 0 && c < M && i > 2 && (i * 3 + c * 5) % 7 === 0
        info[j * 4] = inner ? (.35 + .65 * rnd()) * (arm < 0 ? 1 : 1 - s * 1.25 > 0 ? (1 - s * 1.25) * .7 : 0) : 0; info[j * 4 + 1] = s; info[j * 4 + 2] = arm < 0 ? 0 : (1 - smooth(.55, 1, WEB[arm])) * smooth(.75, 1.15, abs(c / M * 2 - 1)) * .4
        info[j * 4 + 3] = arm < 0 ? .28 * abs(TS[min(i, bodyRows - 1)] - .27) / .77 : .12 + .88 * s
      }
      for (let i = 0; i < low; i++) for (let c = 0; c < C; c++) { const j = lowAt(k, i, c), arm = i - NECK, s = arm < 0 ? 0 : S[arm]; info[j * 4 + 1] = s; info[j * 4 + 2] = 1 - (arm < 0 ? 0 : (1 - WEB[arm]) * smooth(.75, 1.15, abs(c / M * 2 - 1)) * .4); info[j * 4 + 3] = .12 + .88 * s }
    }
  }
  const geometry = new T.BufferGeometry(), aPos = new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage), aNor = new T.BufferAttribute(nor, 3).setUsage(T.DynamicDrawUsage), aOld = new T.BufferAttribute(old, 3).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('position', aPos).setAttribute('normal', aNor).setAttribute('old', aOld).setAttribute('rest', new T.BufferAttribute(rest, 3)).setAttribute('restN', new T.BufferAttribute(restN, 3)).setAttribute('info', new T.BufferAttribute(info, 4)); geometry.setIndex(index); geometry.boundingSphere = new T.Sphere(new T.Vector3(), 1.4)
  let first = true; const drawn = new Float32Array(count * 3)
  return {
    geometry, eyes, body, line, radius, S, armRows, pos, nor, count, M, under: (k, i) => lowAt(k, NECK + i, 0) * 3,
    update(me, shown = true) { if (shown) old.set(drawn); skin(me); if (first) { old.set(pos); first = false } if (shown) drawn.set(pos); geometry.boundingSphere.center.set(...me.b); aPos.needsUpdate = aNor.needsUpdate = aOld.needsUpdate = true },
    still() { old.set(pos); drawn.set(pos); aOld.needsUpdate = true },
    keep: () => ({pos: pos.slice(), nor: nor.slice(), eyes: eyes.map(e => ({at: e.at.clone(), out: e.out.clone(), up: e.up.clone()})), centre: geometry.boundingSphere.center.clone(), line: line.slice(), radius: radius.slice()}),
    give(k) { pos.set(k.pos); nor.set(k.nor); old.set(k.pos); line.set(k.line); radius.set(k.radius); k.eyes.forEach((e, i) => { eyes[i].at.copy(e.at); eyes[i].out.copy(e.out); eyes[i].up.copy(e.up) }); geometry.boundingSphere.center.copy(k.centre); aPos.needsUpdate = aNor.needsUpdate = aOld.needsUpdate = true }
  }
}
