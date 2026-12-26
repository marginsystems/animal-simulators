// The same solids and centre of rotation as Body. Distances are in metres.
// A round toe envelope keeps the target continuous as it crosses a box edge.
import {Vector3} from 'three'
import {clamp, ss} from './util.js'
import {separate} from './clearance.js'

// The longest toes end 2.17 model units ahead of the palm. At the
// reaching scale that is 25.2 mm, plus a little compressible fur.
export const TOE_REACH = .0265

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

export function contact(it, eye, yaw, side) {
  const {p, q, shape} = it.body
  const dir = new Vector3(p.x - eye.x, 0, p.z - eye.z), distance = dir.length()
  if (distance < 1e-7) dir.set(-Math.sin(yaw), 0, -Math.cos(yaw))
  else dir.divideScalar(distance)

  // A little to the left or right of centre, using the actual line of push.
  const slant = side * (shape.kind === 'ball' ? .32 : shape.kind === 'can' ? .21 : 0)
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
  const lift = Math.max(.017 - half, Math.min(.032, .30 * half))
  const aim = new Vector3(0, lift, 0)
  if (eye.y > p.y + half) near.lerp(eye.clone().sub(p).normalize(), ss(1.25 * extent, .35 * extent, distance))
  near.normalize()

  // Approach the inflated shape from the outside. The last exterior
  // sample gives a surface normal even when the toes meet a corner.
  const center = new Vector3(), point = new Vector3()
  let lo = 0, hi = extent + lift + TOE_REACH
  // A dish has a flared lip below a raised stack. Use the same compound
  // surface as the walking paw instead of pressing on the hidden can.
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
