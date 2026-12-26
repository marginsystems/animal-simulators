// The inside of the tapered tumbler in props.js, in metres from its centre.
// Leave a tenth of a millimetre between the liquid and the clear wall.
import * as T from 'three'
import {V, clamp, cut, paint} from './util.js'

const BASE = .0082 - .0625, LIP = .0625, DEPTH = LIP - BASE
const R0 = .0311, R1 = .0344, DR = R1 - R0
// Volume up to fraction t of the depth, omitting the common factor pi * DEPTH.
const volume = t => t * (R0 * R0 + t * DR * (R0 + t * DR / 3))
const FULL = volume(1), START = volume((.085 - .0625 - BASE) / DEPTH)
// Kilograms, using the same starting volume as the drawn liquid.
export const milkMass = START * Math.PI * DEPTH * 1030
export const glassMass = .16
const unit = t => clamp(t, 0, 1)

// Volume below a plane with unit normal (across, up) at signed distance h.
// Count whole discs analytically. Only the band cut by the surface needs
// sampling, even when the glass is nearly upright.
function below(up, across, h) {
  if (up < 0) return FULL - below(-up, across, -h)
  const high = BASE * up + R0 * across, low = BASE * up - R0 * across
  const whole = unit((h - high) / (DEPTH * up + DR * across))
  const slope = DEPTH * up - DR * across
  let from = whole, to = 1
  if (slope > 0) to = unit((h - low) / slope)
  else if (slope < 0) from = Math.max(from, unit((h - low) / slope))
  else if (h <= low) return 0
  if (to <= from || across < 1e-8) return volume(whole)
  const step = (to - from) / 16
  let v = volume(whole)
  for (let i = 0; i < 16; i++) {
    const t = from + (i + .5) * step, r = R0 + DR * t
    const x = clamp((h - (BASE + DEPTH * t) * up) / (r * across), -1, 1)
    v += step * r * r * (Math.acos(-x) + x * Math.sqrt(1 - x * x)) / Math.PI
  }
  return v
}

function surface(n, level) {
  const u = n.y, a = Math.hypot(n.x, n.z)
  let lo = Math.min(BASE * u - a * R0, LIP * u - a * R1)
  let hi = Math.max(BASE * u + a * R0, LIP * u + a * R1)
  for (let i = 0; i < 15; i++) {
    const h = (lo + hi) / 2
    if (below(u, a, h) < level * START) lo = h
    else hi = h
  }
  return (lo + hi) / 2
}

// One reusable mesh, with the same vertex colours and surface attributes as
// the other props. Each clipped face leaves one edge of the free surface.
export function milkGeometry() {
  const g = new T.BufferGeometry()
  const vertices = 3 * (8 * cut(48, 8) + 16)
  for (const name of ['position', 'normal']) {
    g.setAttribute(name, new T.BufferAttribute(new Float32Array(3 * vertices), 3).setUsage(T.DynamicDrawUsage))
  }
  g.boundingSphere = new T.Sphere(V(), .073)
  return paint(g, new T.Color(1.7, 1.58, 1.34), .24)
}

function clipper(g) {
  const sides = cut(48, 8), bottom = [], top = [], faces = []
  for (let i = 0; i < sides; i++) {
    const a = i * 2 * Math.PI / sides, x = Math.sin(a), z = Math.cos(a)
    bottom.push(V(x * R0, BASE, z * R0))
    top.push(V(x * R1, LIP, z * R1))
  }
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides
    faces.push([bottom[i], bottom[j], top[j], top[i]])
  }
  faces.push(bottom.reverse(), top)
  const {position, normal} = g.attributes
  const up = V(0, 1, 0), down = V(0, -1, 0), wall = V(), centre = V()
  const edges = Array.from({length: 2 * faces.length}, () => V()), polygon = []
  const a = V(), b = V(), na = V(), nb = V()
  let count
  function vertex(p, n) {
    position.setXYZ(count, p.x, p.y, p.z)
    if (!n) n = wall.set(p.x, -Math.hypot(p.x, p.z) * DR / DEPTH, p.z).normalize()
    normal.setXYZ(count++, n.x, n.y, n.z)
  }
  return (n, h) => {
    count = 0
    let ends = 0
    centre.set(0, 0, 0)
    for (const face of faces) {
      const flat = face === bottom ? down : face === top ? up : null
      let p = face.at(-1), d = p.dot(n) - h, crossed = false
      polygon.length = 0
      for (const q of face) {
        const e = q.dot(n) - h
        if ((d <= 0) !== (e <= 0)) {
          const hit = edges[ends + (e > 0 ? 1 : 0)].lerpVectors(p, q, d / (d - e))
          polygon.push(hit)
          centre.add(hit)
          crossed = true
        }
        if (e <= 0) polygon.push(q)
        p = q
        d = e
      }
      if (crossed) ends += 2
      for (let j = 2; j < polygon.length; j++) {
        vertex(polygon[0], flat)
        vertex(polygon[j - 1], flat)
        vertex(polygon[j], flat)
      }
    }
    // A narrow meniscus turns the highlight up against the wall.
    if (ends) centre.divideScalar(ends)
    for (let i = 0; i < ends; i += 2) {
      const p = edges[i], q = edges[i + 1]
      a.lerpVectors(p, centre, .034)
      b.lerpVectors(q, centre, .034)
      na.subVectors(centre, p).setLength(.34).add(n).normalize()
      nb.subVectors(centre, q).setLength(.34).add(n).normalize()
      vertex(centre, n); vertex(a, n); vertex(b, n)
      vertex(a, n); vertex(p, na); vertex(q, nb)
      vertex(q, nb); vertex(b, n); vertex(a, n)
    }
    g.setDrawRange(0, count)
    position.needsUpdate = normal.needsUpdate = true
  }
}

export function createMilk(geometry = milkGeometry()) {
  const update = clipper(geometry), inverse = new T.Quaternion()
  const tilt = V(), rate = V(), previous = V(), motion = V(), axis = V(), low = V()
  const normal = V(), drawn = V(), rim = V(), velocity = V()
  let level, shown
  function reset() {
    level = 1
    shown = -1
    normal.set(0, 1, 0)
    for (const v of [tilt, rate, previous, rim, velocity]) v.set(0, 0, 0)
  }
  function step(body, dt) {
    if (!level || !dt) return 0
    // Lateral velocity changes at the liquid surface excite a damped wave.
    // Only the small residual slope rotates with the wave. Gravity stays fixed.
    axis.set(0, 1, 0).applyQuaternion(body.q)
    motion.crossVectors(body.w, axis).multiplyScalar(.024).add(body.v)
    rate.x += 16 * (motion.x - previous.x)
    rate.z += 16 * (motion.z - previous.z)
    previous.copy(motion)
    rate.addScaledVector(tilt, -22 * 22 * dt).multiplyScalar(Math.exp(-10 * dt)).clampLength(0, 2.8)
    tilt.addScaledVector(rate, dt).clampLength(0, .14)
    normal.copy(tilt).setY(1).normalize().applyQuaternion(inverse.copy(body.q).conjugate())

    const across = Math.hypot(normal.x, normal.z)
    // Once even the low wall slopes down to the opening, nothing is trapped.
    const capacity = DEPTH * normal.y <= DR * across ? 0 :
      below(normal.y, across, LIP * normal.y - R1 * across) / START
    const excess = level - capacity
    if (excess <= 0) return 0
    const out = Math.min(excess, dt * 4.2 * Math.sqrt(excess))
    level -= out
    // In a full inversion the whole mouth is low. Move smoothly to its centre.
    low.set(-normal.x, 0, -normal.z).multiplyScalar(1 / Math.max(.42, across)).applyQuaternion(body.q)
    rim.copy(axis).multiplyScalar(LIP).addScaledVector(low, R1)
    velocity.crossVectors(body.w, rim).multiplyScalar(.72).add(body.v)
    velocity.addScaledVector(axis, .18 + .44 * Math.sqrt(excess)).addScaledVector(low, .16)
    rim.add(body.p)
    return out
  }
  function draw() {
    if (shown === level && normal.distanceToSquared(drawn) < 1e-9) return
    if (level) update(normal, surface(normal, level))
    else geometry.setDrawRange(0, 0)
    shown = level
    drawn.copy(normal)
  }
  function empty() {
    const left = level
    level = 0
    return left
  }
  reset()
  return {geometry, reset, step, draw, empty, rim, velocity, get level() { return level }}
}
