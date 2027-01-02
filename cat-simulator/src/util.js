// Small helpers: numbers, noise that is the same in script and shader, and shapes put together from parts.
import * as T from 'three'
import {mergeGeometries, mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
export {mergeGeometries, mergeVertices}
export const {clamp, lerp, smoothstep, damp} = T.MathUtils
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
export const mix = (a, b, t) => a + (b - a) * t
export const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
// Seeded numbers for things that must look the same on every visit.
export function dice(seed = 1) { let s = seed * 2654435761 >>> 0 || 1; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
const h3 = (x, y, z) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647 ^ 0x5bd1e995) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296 }
export function noise3(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let a = x - i, b = y - j, c = z - k; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); c = c * c * (3 - 2 * c)
  const l = (p, q, t) => p + (q - p) * t
  return l(l(l(h3(i, j, k), h3(i + 1, j, k), a), l(h3(i, j + 1, k), h3(i + 1, j + 1, k), a), b), l(l(h3(i, j, k + 1), h3(i + 1, j, k + 1), a), l(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), a), b), c)
}
export const noiseGLSL = `
float h21(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return vn(p)*.5+vn(p*2.03+7.1)*.25+vn(p*4.1+3.7)*.125+vn(p*8.2+1.3)*.0625;}
`
// Paint a shape in one colour, so many parts can be one mesh.
export function paint(g, colour, rough = .6, metal = 0) {
  const c = new T.Color(colour), n = g.attributes.position.count, a = new Float32Array(n * 3), s = new Float32Array(n * 2)
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; s[i * 2] = rough; s[i * 2 + 1] = metal }
  g.setAttribute('color', new T.BufferAttribute(a, 3)); g.setAttribute('surface', new T.BufferAttribute(s, 2)); if (g.attributes.uv) g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g
}
export const at = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), V(1, 1, 1)))
export const join = list => mergeGeometries(list)
// How finely round things are cut. A phone gets half the corners and hair with one joint less. Set before anything is built.
export const detail = {round: 1, hair: 3, tiles: ''}
export const cut = (n, least) => Math.max(least, Math.round(n * detail.round))
export const lathe = (points, seg = 40) => new T.LatheGeometry(points.map(([r, y]) => new T.Vector2(r, y)), cut(seg, Math.min(seg, 8)))
// A box with soft edges. Light catches on them, and nothing in a room has a perfectly sharp one.
export function rbox(w, h, d, r = .01, s = 3) {
  s = cut(s, 1); r = Math.min(r, w / 2, h / 2, d / 2); const g = new T.BoxGeometry(1, 1, 1, s * 2 + 1, s * 2 + 1, s * 2 + 1), p = g.attributes.position, n = g.attributes.normal, H = [w / 2, h / 2, d / 2], q = V(), c = V(), N = s * 2 + 1
  const place = (t, half) => { const i = Math.round((t + .5) * N); return i <= s ? -half + r - r * Math.cos(0) * (1 - i / s) : half - r + r * (i - s - 1) / s }
  for (let i = 0; i < p.count; i++) {
    q.set(place(p.getX(i), H[0]), place(p.getY(i), H[1]), place(p.getZ(i), H[2])); c.set(clamp(q.x, -H[0] + r, H[0] - r), clamp(q.y, -H[1] + r, H[1] - r), clamp(q.z, -H[2] + r, H[2] - r)); q.sub(c)
    // On a flat side only one axis sticks out of the core, so this rounds edges and corners alike.
    if (q.lengthSq() < 1e-12) q.set(n.getX(i), n.getY(i), n.getZ(i)); q.normalize(); n.setXYZ(i, q.x, q.y, q.z); p.setXYZ(i, c.x + q.x * r, c.y + q.y * r, c.z + q.z * r)
  }
  return g
}
export function tube(points, r, seg = 24, sides = 8, closed = false) { return new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p => Array.isArray(p) ? V(...p) : p), closed), cut(seg, 6), r, cut(sides, 4), closed) }
