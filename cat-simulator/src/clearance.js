// All distances in metres. Sample the rigid body's local frame, including
// the rim wider than the foot of the plate and the open laptop lid.
import {Quaternion} from 'three'
import {V, clamp, ss} from './util.js'

const inverse = new Quaternion(), local = V(), extra = V(), part = V()
const lid = new Quaternion().setFromAxisAngle(V(1, 0, 0), -.32)
const unlid = lid.clone().invert()

function box(p, x, y, z, n) {
  n.set(p.x - clamp(p.x, -x, x), p.y - clamp(p.y, -y, y), p.z - clamp(p.z, -z, z))
  const l = n.length()
  if (l > 1e-10) { n.divideScalar(l); return l }
  const a = Math.abs(p.x) - x, b = Math.abs(p.y) - y, c = Math.abs(p.z) - z
  if (a >= b && a >= c) { n.set(Math.sign(p.x) || 1, 0, 0); return a }
  if (b >= c) { n.set(0, Math.sign(p.y) || 1, 0); return b }
  n.set(0, 0, Math.sign(p.z) || 1)
  return c
}

function cylinder(p, radius, low, high, n) {
  const rho = Math.hypot(p.x, p.z)
  const wall = rho - radius, cap = Math.max(p.y - high, low - p.y)
  const up = p.y - high > low - p.y ? 1 : -1
  if (rho > 1e-10) n.set(p.x / rho, 0, p.z / rho)
  else n.set(1, 0, 0)
  if (wall > 0 && cap > 0) {
    n.multiplyScalar(wall).y = up * cap
    n.normalize()
    return Math.hypot(wall, cap)
  }
  if (wall >= cap) return wall
  n.set(0, up, 0)
  return cap
}

// Signed overlap for a spherical pad or a cross-section of the foreleg.
// The normal is in world space even for a tumbling or tilted object.
export function separate(point, radius, it, normal) {
  const {p, q, shape: s} = it.body
  local.subVectors(point, p)
  if (q) local.applyQuaternion(inverse.copy(q).invert())
  let d
  if (s.kind === 'box') {
    d = box(local, s.w / 2, s.h / 2 + (it.id === 'remote' ? .003 : 0), s.d / 2, normal)
    if (it.id === 'laptop') {
      part.set(local.x, local.y - .108, local.z + .14).applyQuaternion(unlid)
      const screen = box(part, .155, .103, .005, extra)
      if (screen < d) { d = screen; normal.copy(extra).applyQuaternion(lid) }
    }
  } else if (s.kind === 'ball') {
    d = local.length() - (it.r ?? s.r)
    if (local.lengthSq() < 1e-14) normal.set(0, 1, 0)
    else normal.copy(local).normalize()
  } else if (it.id === 'cookies') {
    const base = -s.h / 2
    d = cylinder(local, .0885, base, base + .020, normal)
    const stack = cylinder(local, .064, base + .007, base + .056, extra)
    if (stack < d) { d = stack; normal.copy(extra) }
  } else {
    const r = it.id === 'globe' ? .041 : it.id === 'vase' ? .073 : Math.max(s.r, s.top ?? 0)
    d = cylinder(local, r, -s.h / 2, s.h / 2, normal)
  }
  if (q) normal.applyQuaternion(q)
  return radius - d
}

const direction = V()
const pad = .026
// Find a support for the entire pad, not just its centre. A short obstacle
// under the intended step is mounted from above. At its outer edge the
// toes slide aside first so raising a paw never drags it through the lip.
export function supportPaw(point, floor, items, stance, shelf, yaw = 0) {
  let lift = 0
  for (const it of items) {
    if (it.broken) continue
    const {p, q, shape: s} = it.body
    const half = s.h ? s.h / 2 : s.r
    if (Math.abs(p.y - half - floor) > .045 || p.distanceToSquared(point) > .16) continue
    const upright = !q || q.x * q.x + q.z * q.z < .001
    if (!upright) continue // a tipping prop is resolved in its live frame below
    local.set(point.x - p.x, 0, point.z - p.z)
    if (q) local.applyQuaternion(inverse.copy(q).invert())
    const plate = it.id === 'cookies'
    let d
    if (s.kind === 'box') d = box(local, s.w / 2, 1, s.d / 2, direction)
    else {
      const radius = plate ? .0885 : it.id === 'globe' ? .041 : it.id === 'vase' ? .073 : Math.max(s.r, s.top ?? 0)
      d = cylinder(local, radius, -1, 1, direction)
    }
    if (d >= pad) continue
    if (plate && stance) {
      // Steer outwards from the chest. A radial correction alone can
      // send both feet to the same side of the dish on a tight turn.
      const c = Math.cos(yaw), s = Math.sin(yaw)
      const side = (point.x - stance.x) * c - (point.z - stance.z) * s
      const spread = .086 * clamp(side / .04, -1, 1) * ss(pad, -.041, d)
      const dx = point.x - p.x + spread * c
      const dz = point.z - p.z - spread * s
      const dist = Math.hypot(dx, dz)
      const r = .0885 + pad
      if (dist > 1e-6) {
        const across = ss(.004, .041, dist)
        let x = dx * r / dist * across, z = dz * r / dist * across
        if (shelf) {
          const edge = clamp(p.z + z, shelf.z0 + pad, shelf.z1 - pad) - p.z
          if (Math.abs(edge) < Math.abs(z) - 1e-6) {
            z = edge
            x = Math.sign(dx || 1) * Math.sqrt(r * r - z * z)
          }
        }
        point.x = p.x + x
        point.z = p.z + z
        lift = Math.max(lift, .056 * ss(1, .74, across))
        continue
      }
    }
    const low = s.h <= .052
    // Transition onto a low control or plate only when the intended step
    // lies inside its footprint. Lift before travelling over the edge.
    const onto = low ? ss(.003, -.017, d) : 0
    const over = low ? ss(-.007, -.042, d) : 0
    const shift = (pad - d) * (1 - over)
    if (q) direction.applyQuaternion(q)
    point.x += direction.x * shift
    point.z += direction.z * shift
    if (onto) {
      const top = plate ? .020 + .036 * ss(.005, -.015, d + shift) : s.h + (it.id === 'remote' ? .003 : 0)
      lift = Math.max(lift, (top + p.y - half - floor) * onto)
    }
  }
  point.y += lift
  return lift
}
