// Shapes written as distance functions, turned into a mesh when the page opens (surface nets).
import * as T from 'three'
const {max, min, abs, sqrt, hypot} = Math
export const ball = (x, y, z, r) => hypot(x, y, z) - r
export function egg(x, y, z, a, b, c) { const k = sqrt((x / a) ** 2 + (y / b) ** 2 + (z / c) ** 2), g = sqrt((x / (a * a)) ** 2 + (y / (b * b)) ** 2 + (z / (c * c)) ** 2); return g < 1e-9 ? -min(a, b, c) : k * (k - 1) / g }
// A limb: from a to b, thick ra at one end and rb at the other.
export function limb(x, y, z, ax, ay, az, bx, by, bz, ra, rb) { const dx = bx - ax, dy = by - ay, dz = bz - az, t = max(0, min(1, ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz))); return hypot(x - ax - dx * t, y - ay - dy * t, z - az - dz * t) - ra - (rb - ra) * t }
export const melt = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25 }
export const carve = (a, b, k) => { const h = max(k - abs(-b - a), 0) / k; return max(a, -b) + h * h * k * .25 }

export function mesh(f, lo, hi, step) {
  const n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / step) + 1), [X, Y, Z] = n, val = new Float32Array(X * Y * Z).fill(9), B = 5, id = (i, j, k) => i + X * (j + Y * k)
  // Only the blocks the surface can pass through are worked out finely.
  const half = B * step / 2, far = half * 1.9
  for (let k = 0; k < Z; k += B) for (let j = 0; j < Y; j += B) for (let i = 0; i < X; i += B) {
    const d = f(lo[0] + i * step + half, lo[1] + j * step + half, lo[2] + k * step + half), skip = abs(d) > far
    for (let c = k; c < min(k + B, Z); c++) for (let b = j; b < min(j + B, Y); b++) for (let a = i; a < min(i + B, X); a++) val[id(a, b, c)] = skip ? d : f(lo[0] + a * step, lo[1] + b * step, lo[2] + c * step)
  }
  const spot = new Int32Array(X * Y * Z).fill(-1), pos = [], idx = []
  for (let k = 0; k < Z - 1; k++) for (let j = 0; j < Y - 1; j++) for (let i = 0; i < X - 1; i++) {
    let mask = 0, sx = 0, sy = 0, sz = 0, c = 0; const v = [], o = id(i, j, k)
    const near = val[o]; if (near > step * 6 || near < -step * 6) continue
    for (let m = 0; m < 8; m++) { v[m] = val[o + (m & 1) + X * ((m >> 1 & 1) + Y * (m >> 2))]; if (v[m] < 0) mask |= 1 << m }
    if (!mask || mask === 255) continue
    for (let m = 0; m < 8; m++) for (const b of [1, 2, 4]) if (!(m & b) && (mask >> m & 1) !== (mask >> (m | b) & 1)) { const t = v[m] / (v[m] - v[m | b]); sx += (m & 1) + (b === 1 ? t : 0); sy += (m >> 1 & 1) + (b === 2 ? t : 0); sz += (m >> 2) + (b === 4 ? t : 0); c++ }
    spot[o] = pos.length / 3; pos.push(lo[0] + (i + sx / c) * step, lo[1] + (j + sy / c) * step, lo[2] + (k + sz / c) * step)
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d) }
  for (let k = 1; k < Z - 1; k++) for (let j = 1; j < Y - 1; j++) for (let i = 1; i < X - 1; i++) {
    const o = id(i, j, k), s = val[o] < 0
    if (s !== val[o + 1] < 0) quad(spot[o - X - X * Y], spot[o - X * Y], spot[o], spot[o - X], !s)
    if (s !== val[o + X] < 0) quad(spot[o - 1 - X * Y], spot[o - 1], spot[o], spot[o - X * Y], !s)
    if (s !== val[o + X * Y] < 0) quad(spot[o - 1 - X], spot[o - X], spot[o], spot[o - 1], !s)
  }
  const nor = new Float32Array(pos.length), e = step * .5
  for (let i = 0; i < pos.length; i += 3) { const x = pos[i], y = pos[i + 1], z = pos[i + 2], a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = hypot(a, b, c) || 1; nor[i] = a / l; nor[i + 1] = b / l; nor[i + 2] = c / l; const d = f(x, y, z); if (abs(d) < step) { pos[i] -= nor[i] * d; pos[i + 1] -= nor[i + 1] * d; pos[i + 2] -= nor[i + 2] * d } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setIndex(idx); return g
}
// Points spread evenly over a mesh: calls back with place and normal. `want` may thin them out, 0 to 1.
export function scatter(g, count, random, each, want = null) {
  const p = g.attributes.position.array, n = g.attributes.normal.array, ix = g.index.array, F = ix.length / 3, sum = new Float32Array(F); let all = 0
  for (let i = 0; i < F; i++) {
    const a = ix[i * 3] * 3, b = ix[i * 3 + 1] * 3, c = ix[i * 3 + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2]
    all += hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) * (want ? want((p[a] + p[b] + p[c]) / 3, (p[a + 1] + p[b + 1] + p[c + 1]) / 3, (p[a + 2] + p[b + 2] + p[c + 2]) / 3) : 1); sum[i] = all
  }
  const P = new T.Vector3(), N = new T.Vector3(); let f = 0
  for (let i = 0; i < count; i++) {
    const at = (i + random()) / count * all; while (f < F - 1 && sum[f] < at) f++
    let u = random(), v = random(); if (u + v > 1) { u = 1 - u; v = 1 - v } const w = 1 - u - v, a = ix[f * 3] * 3, b = ix[f * 3 + 1] * 3, c = ix[f * 3 + 2] * 3
    P.set(p[a] * w + p[b] * u + p[c] * v, p[a + 1] * w + p[b + 1] * u + p[c + 1] * v, p[a + 2] * w + p[b + 2] * u + p[c + 2] * v); N.set(n[a] * w + n[b] * u + n[c] * v, n[a + 1] * w + n[b + 1] * u + n[c + 1] * v, n[a + 2] * w + n[b + 2] * u + n[c + 2] * v).normalize(); each(P, N, i)
  }
}
