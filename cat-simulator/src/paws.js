// Local centimetres, with the toes pointing along +Z and the sole towards -Y.
// The outer pair sits lower and further back. Keep this arc common to the
// silhouette, digital pads, guard hairs and the pockets the claws emerge from.
import * as T from 'three'
import {egg, limb, melt} from './sdf.js'
import {dice, noise3, ss} from './util.js'

export const LEG = 17
export const TOES = [-1.14, -.415, .415, 1.14].map(x => Math.abs(x) < 1
  ? {x, y: -.145, z: 1.08, w: .539, h: .86, l: .965}
  : {x, y: -.265, z: .615, w: .525, h: .735, l: .905})

// Partings follow the space between knuckles. Narrow at the front, they
// soften into the longer hairs on the back of the foot.
export function gaps(x, y, z) {
  const X = Math.abs(x), side = Math.abs(X - .69 - .084 * z)
  const middle = ss(.166, .018, X) * ss(.14, 1.42, z)
  const outer = ss(.16, .02, side) * ss(-.22, .98, z)
  return Math.max(middle, outer) * ss(-.92, -.52, y)
}

export function pawAt(x, y, z) {
  let d = limb(x, y, z, 0, .35, -LEG, 0, .3, -12.5, 1.9, 1.56)
  d = melt(d, limb(x, y, z, 0, .3, -12.5, 0, .2, -7, 1.56, 1.22), 1.2)
  d = melt(d, limb(x, y, z, 0, .2, -7, 0, .09, -2.45, 1.22, 1.055), .8)
  if (z < -4) return d
  // A narrow wrist opens into an arched palm. The dome ends behind the
  // knuckles, so the four short toes stay joined without filling their clefts.
  d = melt(d, egg(x, y + .015, z + .47, 1.475, 1.025, 1.76), .84)
  let toes = 9
  for (const t of TOES) {
    const dz = z - t.z
    toes = melt(toes, egg(x - t.x + t.x * dz * .065, y - t.y + dz * .095, dz, t.w, t.h, t.l), .155)
  }
  d = melt(d, toes, .34)
  // A flatter underside where the toes come to rest on the table.
  return Math.max(d + .058 * gaps(x, y, z) * ss(.02, .47, y), -1.025 - y)
}

export function beanAt(x, y, z) {
  // Two scallops towards the toes and three lobes at the heel.
  const X = Math.abs(x)
  let d = melt(egg(X - .285, y + .963, z + .384, .38, .302, .477),
    egg(X - .627, y + .902, z + .918, .407, .335, .444), .26)
  d = melt(d, egg(x, y + .956, z + .886, .426, .35, .537), .18)
  for (const t of TOES) {
    const dz = z - t.z - .008
    d = Math.min(d, egg(x - t.x + .23 * t.x * dz, y + .88 - .09 * dz, dz, .335, .318, .47))
  }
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
