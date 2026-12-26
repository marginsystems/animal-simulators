// Local centimetres, with the toes pointing along +Z and the sole towards -Y.
// The outer pair sits lower and further back. Keep this arc common to the
// silhouette, digital pads, guard hairs and the pockets the claws emerge from.
import * as T from 'three'
import {carve, egg, limb, melt} from './sdf.js'
import {dice, noise3, ss} from './util.js'

export const LEG = 17
// Four toes of one size on an arc. With small ones between two big ones it is a
// mitten. Made separate, they are fingers, and the paw is a hand.
export const TOES = [-1.10, -.39, .39, 1.10].map(x => Math.abs(x) < 1
  ? {x, y: -.17, z: 1.17, w: .53, h: .76, l: .92}
  : {x, y: -.22, z: .82, w: .52, h: .72, l: .90})

// Partings follow the space between knuckles. Narrow at the front, they
// soften into the longer hairs on the back of the foot.
export function gaps(x, y, z) {
  const X = Math.abs(x), side = Math.abs(X - .745 - .045 * (z - 1))
  const middle = ss(.18, .04, X) * ss(-.20, .90, z)
  const outer = ss(.18, .04, side) * ss(-.50, .55, z)
  return Math.max(middle, outer) * ss(-.92, -.52, y)
}

// A foreleg that points along +z, sole down, shaped after photographs of standing
// cats. The leg is an even column, and the paw on it is only a quarter wider: one
// round dome with a steep front.
export function pawAt(x, y, z) {
  let d = limb(x, y, z, 0, .32, -LEG, 0, .27, -12.5, 1.78, 1.43)
  d = melt(d, limb(x, y, z, 0, .27, -12.5, 0, .2, -7.2, 1.43, 1.16), 1.2)
  d = melt(d, limb(x, y, z, 0, .2, -7.2, 0, .1, -2.7, 1.16, 1.05), 1)
  if (z < -5) return d
  d = melt(d, egg(x, y + .02, z + .32, 1.51, 1.05, 2.0), 1.1)
  let toes = 9
  for (const t of TOES) toes = melt(toes, egg(x - t.x, y - t.y, z - t.z, t.w, t.h, t.l), .12)
  d = melt(d, toes, .34)
  // The grooves run back a third of the paw and rise out of it. One that ends inside digs a pit there.
  d = carve(d, limb(x, y, z, 0, .05, 2.30, 0, 1.09, .06, .16, .055), .20)
  d = carve(d, limb(Math.abs(x), y, z, .79, -.04, 2.05, .68, 1.00, -.16, .16, .055), .20)
  // A flatter underside where the toes come to rest on the table.
  return Math.max(d, -1.025 - y)
}

// Small, and sunk into the fur between the toes. Pads that stand out look like beads.
export function beanAt(x, y, z) {
  let d = egg(x, y + .89, z + .46, .64, .35, .54)
  d = melt(d, egg(Math.abs(x) - .60, y + .87, z + .86, .42, .33, .44), .22)
  d = melt(d, egg(x, y + .87, z + 1.0, .42, .33, .42), .18)
  for (const t of TOES) d = Math.min(d, egg(x - t.x * .97, y + .70, z - t.z - t.l + 1.08, .37, .35, .50))
  return d
}

// One shared, seeded skin for all four feet. Larger patches of pigment and
// finer grain come from different scales. Relief and gloss follow that grain.
export function padMaps(geometry) {
  const p = geometry.attributes.position, uv = new Float32Array(p.count * 2)
  for (let i = 0; i < p.count; i++) {
    uv[2 * i] = .5 + p.getX(i) / 3.6
    uv[2 * i + 1] = .5 + p.getZ(i) / 3.6
  }
  geometry.setAttribute('uv', new T.BufferAttribute(uv, 2))
  const size = 1024, pixels = size * size, random = dice(134)
  const color = new Uint8Array(pixels * 4), normal = new Uint8Array(pixels * 4)
  const rough = new Uint8Array(pixels * 4), relief = new Float32Array(pixels)
  for (let i = 0; i < pixels; i++) {
    const u = i % size / size, v = Math.floor(i / size) / size
    const patch = noise3(u * 12, v * 12, 3)
    const grain = noise3(u * 145, v * 145, 5) * .78 + random() * .22
    relief[i] = grain
    const j = i * 4, base = 220 + 18 * grain + 17 * patch
    color[j] = base
    color[j + 1] = base - 20 * (1 - patch)
    color[j + 2] = base - 14 * (1 - patch)
    color[j + 3] = 255
    rough[j + 1] = 112 + 54 * grain + 22 * patch
    rough[j + 3] = 255
  }
  for (let i = 0; i < pixels; i++) {
    const dx = relief[Math.max(i - 1, 0)] - relief[Math.min(i + 1, pixels - 1)]
    const dy = relief[Math.max(i - size, 0)] - relief[Math.min(i + size, pixels - 1)]
    const k = 127 / Math.sqrt(1 + dx * dx + dy * dy)
    normal[4 * i] = 128 + k * dx
    normal[4 * i + 1] = 128 + k * dy
    normal[4 * i + 2] = 128 + k
    normal[4 * i + 3] = 255
  }
  const texture = (bytes, space = T.NoColorSpace) => {
    const t = new T.DataTexture(bytes, size, size)
    t.colorSpace = space
    t.generateMipmaps = true
    t.minFilter = T.LinearMipmapLinearFilter
    t.magFilter = T.LinearFilter
    t.anisotropy = 16
    t.needsUpdate = true
    return t
  }
  return {map: texture(color, T.SRGBColorSpace), normalMap: texture(normal), roughnessMap: texture(rough)}
}

// A compressed, curved sheath of keratin. Its spine rises out of the fur
// before curling down. Cross sections turn with the spine all the way to the tip.
export function clawGeometry() {
  const curve = new T.CubicBezierCurve3(new T.Vector3(), new T.Vector3(0, .235, .46),
    new T.Vector3(0, .10, .93), new T.Vector3(0, -.48, 1.135))
  const g = new T.TubeGeometry(curve, 18, 1, 12, false), p = g.attributes.position
  const colors = [], center = new T.Vector3(), quick = new T.Color('#d6a387'), ivory = new T.Color('#fff6de')
  for (let i = 0; i < p.count; i++) {
    const t = Math.floor(i / 13) / 18, radius = .004 + .149 * (1 - t) ** 1.07
    curve.getPointAt(t, center)
    p.setXYZ(i, p.getX(i) * radius * .66, center.y + (p.getY(i) - center.y) * radius, center.z + (p.getZ(i) - center.z) * radius)
    colors.push(...quick.clone().lerp(ivory, ss(.02, .7, t)).toArray())
  }
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.computeVertexNormals()
  return g
}
