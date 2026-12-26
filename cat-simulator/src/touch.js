// The same solids and centre of rotation as Body. Distances are in metres.
// A round toe envelope keeps the target continuous as it crosses a box edge.
import {Quaternion, Vector3} from 'three'
import {clamp, ss} from './util.js'
import {separate} from './clearance.js'

// The longest toes end 2.17 model units ahead of the palm. At the
// reaching scale that is 25.2 mm, plus a little compressible fur.
export const TOE_REACH = .0265

// Intersect the sight line with both the radial and axial intervals.
// This selects the exposed part of a lower cookie, even after a flip.
const origin = new Vector3(), ray = new Vector3(), inv = new Quaternion()
export function cookieRay(body, eye, direction) {
  inv.copy(body.q).conjugate()
  origin.subVectors(eye, body.p).applyQuaternion(inv)
  ray.copy(direction).applyQuaternion(inv)
  const half = body.shape.h / 2
  let enter = 0, leave = Infinity
  if (Math.abs(ray.y) < 1e-8) {
    if (Math.abs(origin.y) > half) return Infinity
  } else {
    const a = (-half - origin.y) / ray.y, b = (half - origin.y) / ray.y
    enter = Math.max(0, Math.min(a, b))
    leave = Math.max(a, b)
  }
  const a = ray.x ** 2 + ray.z ** 2, b = ray.x * origin.x + ray.z * origin.z
  const c = origin.x ** 2 + origin.z ** 2 - body.shape.r ** 2
  if (a < 1e-12) return c <= 0 && enter <= leave ? enter : Infinity
  const root = b * b - a * c
  if (root < 0) return Infinity
  enter = Math.max(enter, (-b - Math.sqrt(root)) / a)
  return enter <= Math.min(leave, (-b + Math.sqrt(root)) / a) ? enter : Infinity
}

// Reject a cookie behind a glass or the far side of a tipped plate.
// The distance to the surface is a safe step along the pick ray.
export function cookieVisible(eye, direction, distance, obstacles) {
  for (const it of obstacles) {
    if (it.broken || it.cookie || !it.body.table) continue
    if (it.body.p.distanceTo(eye) > distance + it.body.bound) continue
    for (let t = 0; t < distance; ) {
      origin.copy(eye).addScaledVector(direction, t)
      const step = -separate(origin, 0, it, ray)
      if (step < .0001) return false
      t += step
    }
  }
  return true
}

// Nearest point in a solid of revolution. Project onto the inclined side in
// a radial cross section, including the two end discs and their rims.
function can(p, shape, out) {
  const {r, h, top = r} = shape, half = h / 2, rho = Math.hypot(p.x, p.z)
  const y = clamp(p.y, -half, half), change = top - r
  if (rho <= r + change * (y / h + .5)) return out.set(p.x, y, p.z)
  const t = clamp(((rho - r) * change + (p.y + half) * h) / (change * change + h * h), 0, 1)
  const k = (r + t * change) / rho
  return out.set(p.x * k, t * h - half, p.z * k)
}

// Store the sight line to the centre at pickup. The player can steer the
// paw with the reticle, but neither the head lean nor the object's own
// translation should make a low push creep up the side of a moving glass.
export function pawAim(it, eye, yaw, pitch, sight) {
  if (!it || !Number.isFinite(pitch) || !(it.cookie || ['milk', 'cookies', 'globe'].includes(it.id))) return null
  const {p, shape} = it.body
  const d = sight || new Vector3().subVectors(p, eye)
  const range = Math.hypot(d.x, d.z)
  const relative = Math.atan2(-d.x, -d.z) - yaw
  const angle = Math.atan2(Math.sin(relative), Math.cos(relative))
  const across = range * Math.tan(clamp(angle, -1, 1))
  const radius = shape.top ?? shape.r
  const half = shape.h / 2
  const lift = it.cookie ? half : it.id === 'cookies' ? .018 - half :
    clamp(Math.hypot(range, across) * Math.tan(pitch) - d.y, .021 - half, half - .012)
  return {sight: d, lift, offset: clamp(across / radius, -.73, .73)}
}

function onCookie(it, dir, target, obstacles) {
  const {p, q, shape} = it.body
  const normal = new Vector3(0, 1, 0).applyQuaternion(q)
  if (normal.y < 0) normal.negate()
  if (normal.y < .6) return null
  const offset = new Vector3(-dir.z, 0, dir.x).multiplyScalar((target?.offset || 0) * shape.r * .84)
  offset.addScaledVector(dir, -.004)
  // Lower the pad onto exposed crumb. Move the contact patch away
  // from an overhanging neighbour, staying inside the target's cap.
  const point = p.clone().addScaledVector(normal, shape.h / 2)
  const center = point.clone().addScaledVector(normal, TOE_REACH)
  const away = new Vector3()
  for (const other of obstacles || []) {
    if (!other.cookie || other === it || other.broken) continue
    away.subVectors(center, other.body.p).add(offset)
    const height = away.dot(normal) - shape.h / 2
    if (height >= TOE_REACH || height < 0) continue
    away.addScaledVector(normal, -away.dot(normal))
    const shift = shape.r + Math.sqrt(TOE_REACH ** 2 - height ** 2) - away.length()
    if (shift > 0) offset.addScaledVector(away.normalize(), shift + .001)
  }
  offset.addScaledVector(normal, -normal.dot(offset)).clampLength(0, shape.r * .81)
  return {point: point.add(offset), center: center.add(offset), normal, dir}
}

export function contact(it, eye, yaw, side, target = null, obstacles) {
  const {p, q, shape} = it.body
  const dir = new Vector3(p.x - eye.x, 0, p.z - eye.z), distance = dir.length()
  if (distance < 1e-7) dir.set(-Math.sin(yaw), 0, -Math.cos(yaw))
  else dir.divideScalar(distance)
  if (it.cookie) {
    const hit = onCookie(it, dir, target, obstacles)
    if (hit) return hit
  }

  // A little to the left or right of centre, using the actual line of push.
  const slant = target ? target.offset / Math.sqrt(1 - target.offset ** 2) :
    side * (shape.kind === 'ball' ? .32 : shape.kind === 'can' ? .21 : 0)
  const near = new Vector3(-dir.x - slant * dir.z, 0, -dir.z + slant * dir.x).normalize()
  if (shape.kind === 'ball') {
    const r = it.r ?? shape.r
    if (it.bauble && !it.loose) near.y = -.40
    else near.y = Math.max(0, (.017 - r) / (r + TOE_REACH))
    const normal = near.normalize(), point = p.clone().addScaledVector(normal, r)
    return {point, center: point.clone().addScaledVector(normal, TOE_REACH), dir, normal}
  }

  const box = shape.kind === 'box', half = shape.h / 2
  const top = shape.top ?? shape.r
  const size = box ? new Vector3(shape.w / 2, half, shape.d / 2) : null
  const low = box ? size.clone().negate() : null
  const extent = box ? size.length() : Math.hypot(Math.max(shape.r, top), half)
  // Aim just above the middle. Even the low remote leaves room for the
  // paw underneath. Looking straight down, approach from above the object.
  const lift = target?.lift ?? Math.max(.017 - half, Math.min(.032, .30 * half))
  const aim = new Vector3(0, lift, 0)
  if (target) {
    // The pads grip a glancing edge, but some of the stroke slips
    // towards its normal. Retain the remaining moment about the centre.
    dir.lerp(near.clone().negate(), .28).normalize()
    const up = new Vector3(0, 1, 0).applyQuaternion(q)
    if (up.y > .6) {
      aim.copy(up).multiplyScalar(lift)
      near.addScaledVector(up, -near.dot(up)).normalize()
    } else {
      // On its side the reachable height is set by the glass diameter.
      // A second push can roll it along the wood without aiming below it.
      aim.y = clamp(lift, -.012, .012)
    }
  }
  if (eye.y > p.y + half && !(target && it.id === 'cookies')) {
    near.lerp(eye.clone().sub(p).normalize(), ss(1.25 * extent, .35 * extent, distance))
  }
  near.normalize()

  // Approach the inflated shape from the outside. The last exterior
  // sample gives a surface normal even when the toes meet a corner.
  const center = new Vector3(), point = new Vector3()
  let lo = 0, hi = extent + Math.abs(lift) + TOE_REACH
  // Use the flared lip and shallow well, as for the walking paw.
  if (it.id === 'cookies') {
    const normal = new Vector3()
    aim.add(p)
    for (let i = 0; i < 16; i++) {
      const t = (lo + hi) * .5
      center.copy(aim).addScaledVector(near, t)
      if (separate(center, TOE_REACH, it, normal) > 0) lo = t
      else hi = t
    }
    point.copy(center).addScaledVector(normal, -TOE_REACH)
    return {point, center, normal, dir}
  }
  const inverse = q.clone().invert()
  near.applyQuaternion(inverse)
  aim.applyQuaternion(inverse)
  for (let i = 0; i < 16; i++) {
    const t = (lo + hi) * .5
    center.copy(aim).addScaledVector(near, t)
    if (box) point.copy(center).clamp(low, size)
    else can(center, shape, point)
    if (center.distanceToSquared(point) > TOE_REACH * TOE_REACH) hi = t
    else lo = t
  }
  const normal = center.clone().sub(point).normalize().applyQuaternion(q)
  point.applyQuaternion(q).add(p)
  center.copy(point).addScaledVector(normal, TOE_REACH)
  return {point, center, dir, normal}
}
