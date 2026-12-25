// Turns a formula for "how far is it to the surface" into a mesh. Clothes, faces and hands are easier to say than to build.
import * as T from 'three'
const {sqrt, max, min, abs, hypot} = Math
export const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25 }, smax = (a, b, k) => -smin(-a, -b, k)
export const ball = (p, x, y, z, r) => hypot(p[0] - x, p[1] - y, p[2] - z) - r
export const egg = (p, x, y, z, a, b, c) => { const u = p[0] - x, v = p[1] - y, w = p[2] - z, k = hypot(u / a, v / b, w / c), l = hypot(u / a / a, v / b / b, w / c / c); return l < 1e-9 ? -min(a, b, c) : k * (k - 1) / l }
// From A to B with a thickness at each end.
export const limb = (p, A, B, r1, r2) => { const x = B[0] - A[0], y = B[1] - A[1], z = B[2] - A[2], u = p[0] - A[0], v = p[1] - A[1], w = p[2] - A[2], t = max(0, min(1, (u * x + v * y + w * z) / (x * x + y * y + z * z))); return hypot(u - x * t, v - y * t, w - z * t) - r1 - (r2 - r1) * t }
export const boxy = (p, x, y, z, a, b, c, r) => { const u = abs(p[0] - x) - a + r, v = abs(p[1] - y) - b + r, w = abs(p[2] - z) - c + r; return hypot(max(u, 0), max(v, 0), max(w, 0)) + min(max(u, v, w), 0) - r }
export function shape(f, lo, hi, h) {
  const n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / h) + 1), [nx, ny, nz] = n, F = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1), at = (x, y, z) => x + nx * (y + ny * z), q = [0, 0, 0], B = 6
  const d = (x, y, z) => { q[0] = lo[0] + x * h; q[1] = lo[1] + y * h; q[2] = lo[2] + z * h; return f(q) }
  for (let z = 0; z < nz; z += B) for (let y = 0; y < ny; y += B) for (let x = 0; x < nx; x += B) { // only look closely where the surface can be
    const c = d(x + B / 2, y + B / 2, z + B / 2), far = abs(c) > B * h * 1.25; for (let k = z; k < min(nz, z + B); k++) for (let j = y; j < min(ny, y + B); j++) for (let i = x; i < min(nx, x + B); i++) F[at(i, j, k)] = far ? c : d(i, j, k)
  }
  const pos = [], idx = [], step = [1, nx, nx * ny]
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    const o = at(x, y, z); let s = 0; for (let c = 0; c < 8; c++) if (F[o + (c & 1) + (c >> 1 & 1) * step[1] + (c >> 2) * step[2]] < 0) s++; if (!s || s === 8) continue
    let X = 0, Y = 0, Z = 0, m = 0; for (let c = 0; c < 8; c++) for (let a = 0; a < 3; a++) if (!(c >> a & 1)) { const e = c | 1 << a, u = F[o + (c & 1) + (c >> 1 & 1) * step[1] + (c >> 2) * step[2]], v = F[o + (e & 1) + (e >> 1 & 1) * step[1] + (e >> 2) * step[2]]; if (u < 0 !== v < 0) { const t = u / (u - v); X += (c & 1) + (a === 0 ? t : 0); Y += (c >> 1 & 1) + (a === 1 ? t : 0); Z += (c >> 2) + (a === 2 ? t : 0); m++ } }
    id[o] = pos.length / 3; pos.push(lo[0] + (x + X / m) * h, lo[1] + (y + Y / m) * h, lo[2] + (z + Z / m) * h)
  }
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) { const o = at(x, y, z), i0 = F[o] < 0; for (let a = 0; a < 3; a++) { if (F[o + step[a]] < 0 === i0) continue; const u = step[(a + 1) % 3], v = step[(a + 2) % 3], A = id[o], C = id[o - u], D = id[o - u - v], E = id[o - v]; if (A < 0 || C < 0 || D < 0 || E < 0) continue; i0 ? idx.push(A, C, D, A, D, E) : idx.push(A, D, C, A, E, D) } }
  const P = new Float32Array(pos), N = new Float32Array(P.length), e = h * .35; let tight = 1
  for (let pass = 0; pass < 2; pass++, tight = 0) for (let i = 0; i < P.length; i += 3) { let x = 0, y = 0, z = 0; for (const [a, b, c] of [[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]]) { q[0] = P[i] + a * e; q[1] = P[i + 1] + b * e; q[2] = P[i + 2] + c * e; const v = f(q); x += a * v; y += b * v; z += c * v } const l = hypot(x, y, z) || 1; x /= l; y /= l; z /= l; N[i] = x; N[i + 1] = y; N[i + 2] = z; if (tight) { q[0] = P[i]; q[1] = P[i + 1]; q[2] = P[i + 2]; const v = max(-h, min(h, f(q))); P[i] -= x * v; P[i + 1] -= y * v; P[i + 2] -= z * v } }
  // How deep in a crease a point lies: how much closer the surface is than it would be over open ground.
  const K = new Float32Array(P.length / 3); for (let i = 0; i < K.length; i++) { let k = 0; for (const [r, w] of [[h * 1.3, .5], [h * 3.2, .5]]) { q[0] = P[i * 3] + N[i * 3] * r; q[1] = P[i * 3 + 1] + N[i * 3 + 1] * r; q[2] = P[i * 3 + 2] + N[i * 3 + 2] * r; k += w * max(0, 1 - f(q) / r) } K[i] = min(1, k * 1.7) }
  const g = new T.BufferGeometry(); g.setAttribute('crease', new T.BufferAttribute(K, 1)); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(idx); return g
}
// A skin over moving bones. parts: [bone number, distance function]; every point follows the bones it is close to.
export function dress(g, bones, parts, soft = .02) {
  const p = g.attributes.position, n = p.count, I = new Uint16Array(n * 4), W = new Float32Array(n * 4), q = [0, 0, 0]
  for (let i = 0; i < n; i++) { q[0] = p.getX(i); q[1] = p.getY(i); q[2] = p.getZ(i); const d = bones.map(() => 9); for (const [b, f] of parts) d[b] = min(d[b], f(q)); const least = min(...d), w = d.map((v, b) => [Math.exp(-(v - least) / soft), b]).sort((a, b) => b[0] - a[0]).slice(0, 4), sum = w.reduce((s, x) => s + x[0], 0); w.forEach(([v, b], j) => { I[i * 4 + j] = b; W[i * 4 + j] = v / sum }) }
  g.setAttribute('skinIndex', new T.BufferAttribute(I, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(W, 4)); g.setAttribute('rest', p.clone()); return g
}
