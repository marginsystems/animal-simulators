// Local centimetres, with the toes pointing along +Z and the sole towards -Y.
// The outer pair sits lower and further back. Keep this arc common to the
// silhouette, digital pads, guard hairs and the pockets the claws emerge from.
import * as T from 'three'
import {carve, egg, limb, melt} from './sdf.js'
import {dice, noise3, ss} from './util.js'

export const LEG = 17
// Four toes of one size on an arc. With small ones between two big ones it is a
// mitten. Made separate, they are fingers, and the paw is a hand.
export const TOES = [-1.13, -.43, .43, 1.13].map(x => Math.abs(x) < 1
  ? {x, y: -.17, z: 1.25, w: .61, h: .77, l: .92}
  : {x, y: -.24, z: .68, w: .52, h: .71, l: .92})

// The toes part low on the front, and only there. A parting that runs up over the
// paw turns it into a fist. The lines a cat sees from above are drawn in fur.js.
export function gaps(x, y, z) {
  const X = Math.abs(x), side = Math.abs(X - .82 - .045 * (z - 1)), low = ss(-.06, -.42, y) * ss(-.92, -.56, y)
  return Math.max(ss(.17, .03, X) * ss(1.1, 1.8, z), ss(.17, .03, side) * ss(.8, 1.4, z)) * low
}

// Where the fur is shorter, so that the outline has four toes from above as well.
export function notch(x, y, z) {
  const X = Math.abs(x), side = Math.abs(X - .82 - .045 * (z - 1))
  return Math.max(ss(.24, .04, X) * ss(1.45, 1.95, z), ss(.24, .04, side) * ss(1.05, 1.55, z)) * ss(.62, .30, y)
}

// A foreleg that points along +z, sole down, shaped after photographs of standing
// cats. The leg is an even column, and the paw on it is only a quarter wider: one
// round dome with a steep front.
export function pawAt(x, y, z) {
  // One smooth column. Pieces melted together swell where they meet, and a knob behind the wrist looks like the end of a sleeve.
  // Narrow at the wrist, and from there it swells into a forearm.
  const a = Math.min(-2.7, Math.max(-LEG, z)), up = Math.min(.32, .1 + .022 * (-2.7 - a))
  let d = Math.hypot(x, y - up, z - a) - .99 - .64 * ss(-3.9, -13, a)
  if (z < -5) return d
  d = melt(d, egg(x, y + .02, z + .42, 1.47, 1.05, 1.92), 1.1)
  let toes = 9
  // Low down four toes, above them one dome.
  const one = .20 + .42 * ss(-.36, .16, y)
  for (const t of TOES) toes = melt(toes, egg(x - t.x, y - t.y, z - t.z, t.w, t.h, t.l), one)
  d = melt(d, toes, .46)
  const X = Math.abs(x)
  d = carve(d, limb(x, y, z, 0, -.64, 2.30, 0, -.26, 2.34, .12, .03), .18)
  d = carve(d, limb(X, y, z, .84, -.66, 1.98, .83, -.28, 2.02, .12, .03), .18)
  // A flatter underside where the toes come to rest on the table.
  return Math.max(d, -1.025 - y)
}

// Small, and sunk into the fur between the toes. Pads that stand out look like beads.
export function beanAt(x, y, z) {
  let d = egg(x, y + .89, z + .20, .80, .35, .62)
  d = melt(d, egg(Math.abs(x) - .70, y + .87, z + .64, .50, .33, .50), .22)
  d = melt(d, egg(x, y + .87, z + .82, .48, .33, .46), .18)
  for (const t of TOES) d = Math.min(d, egg(x - t.x * .97, y + .70, z - t.z - t.l + .98, .41, .35, .53))
  return d
}

// One shared, seeded skin for all four feet. Larger patches of pigment and
// finer grain come from different scales. Relief and gloss follow that grain.
let sharedPadMaps = null
export function padMaps(geometry) {
  const p = geometry.attributes.position, uv = new Float32Array(p.count * 2)
  for (let i = 0; i < p.count; i++) {
    uv[2 * i] = .5 + p.getX(i) / 3.6
    uv[2 * i + 1] = .5 + p.getZ(i) / 3.6
  }
  geometry.setAttribute('uv', new T.BufferAttribute(uv, 2))
  if (sharedPadMaps) return {map: sharedPadMaps.map, normalMap: sharedPadMaps.normalMap, roughnessMap: sharedPadMaps.roughnessMap}
  const size = 1024, pixels = size * size, random = dice(134)
  const color = new Uint8Array(pixels * 4), normal = new Uint8Array(pixels * 4)
  const rough = new Uint8Array(pixels * 2), relief = new Float32Array(pixels)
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
    rough[i * 2 + 1] = 112 + 54 * grain + 22 * patch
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
  const texture = (bytes, space = T.NoColorSpace, format = T.RGBAFormat) => {
    const t = new T.DataTexture(bytes, size, size, format)
    t.colorSpace = space
    t.generateMipmaps = true
    t.minFilter = T.LinearMipmapLinearFilter
    t.magFilter = T.LinearFilter
    t.anisotropy = 16
    t.needsUpdate = true
    return t
  }
  sharedPadMaps = {map: texture(color, T.SRGBColorSpace), normalMap: texture(normal), roughnessMap: texture(rough, T.NoColorSpace, T.RGFormat)}
  return {map: sharedPadMaps.map, normalMap: sharedPadMaps.normalMap, roughnessMap: sharedPadMaps.roughnessMap}
}

// A compressed, curved sheath of keratin. Its spine rises out of the fur
// before curling down. Cross sections turn with the spine all the way to the tip.
export function clawGeometry() {
  const curve = new T.CubicBezierCurve3(new T.Vector3(), new T.Vector3(0, .235, .46),
    new T.Vector3(0, .10, .93), new T.Vector3(0, -.48, 1.135))
  const g = new T.TubeGeometry(curve, 18, 1, 12, false), p = g.attributes.position
  const colors = [], center = new T.Vector3(), quick = new T.Color('#e4c6b2'), ivory = new T.Color('#fff8ea')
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
