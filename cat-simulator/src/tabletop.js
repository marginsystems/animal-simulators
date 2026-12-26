// A rigid dish or glass can have many points on the wood at once.
// Resolve their normal and friction impulses together, so the centre of
// pressure moves to the downhill edge as the glass starts to rock.
import {Quaternion} from 'three'
import {PERCHES} from './room.js'
import {separate} from './clearance.js'
import {V, ss} from './util.js'

const table = PERCHES.table, up = V(0, 1, 0), right = V(1, 0, 0), back = V(0, 0, 1)
const q = new Quaternion(), r = V(), velocity = V(), impulse = V()
const contacts = []

// The pads drive the point they touch. An off-centre hit spends more of
// the paw's momentum turning the dish, and a departing rim can outrun it.
export function drivePaw(body, hit, paw, dt) {
  const {dir, point} = hit
  r.subVectors(point, body.p)
  const speed = velocity.crossVectors(body.w, r).add(body.v).dot(dir)
  const inverse = body.inverseMass(r, dir)
  let j
  if (dt) {
    // Holding the button ramps up a force-limited push. Take up the
    // resistance of the wood progressively as the pads load.
    const effort = ss(.15, 1.8, paw.creep)
    const drive = (.032 + .13 * effort) * (.3 + .7 * paw.pressure) * Math.min(1, .5 * body.im)
    const drag = body.grip * 9.81 * dt / body.im * ss(0, .1, paw.creep)
    j = Math.min((.35 + (1.35 + 5.8 * effort) * paw.pressure) * dt, (drive - speed) / inverse + drag)
  } else {
    // Release is one collision with a moving paw (effective mass 200 g).
    // A level swipe transfers no artificial upward kick.
    // With a paw braced on the broad rim a long stroke can pull the
    // dish out from under the load. Short taps still just nudge it.
    const follow = body.dish ? 2.05 * ss(1, 1.8, paw.t) : .12 * ss(1, 2, paw.t)
    const approach = .65 + .87 * ss(.06, 1, paw.t) + follow
    j = (approach - speed) / (5 + inverse)
  }
  if (j <= 0) return 0
  body.hit(point, j * dir.x, 0, j * dir.z)
  return j
}

function support(body, offset, dt, count) {
  const gap = body.p.y + offset.y - table.y
  const speed = body.v.y + body.w.z * offset.x - body.w.x * offset.z
  if (gap > .00005 && gap + speed * dt > 0) return count
  const c = contacts[count++] ??= {offset: V()}
  c.offset.copy(offset)
  c.speed = speed
  c.target = Math.max(-gap * (gap < 0 ? .2 : 1) / dt, speed < -.18 ? -speed * body.bounce : 0)
  c.normal = 1 / body.inverseMass(offset, up)
  c.lateral = 2 / (body.inverseMass(offset, right) + body.inverseMass(offset, back))
  c.x = c.y = c.z = 0
  return count
}

const overWood = (x, z) => x >= table.x0 && x <= table.x1 && z >= table.z0 && z <= table.z1
const face = V(), edge = V()

function collect(body, dt) {
  let count = 0
  const {p, bound} = body
  const nearEdge = Math.min(p.x - table.x0, table.x1 - p.x, p.z - table.z0, table.z1 - p.z) < bound
  for (const point of body.points) {
    r.copy(point).applyQuaternion(body.q)
    const inside = !nearEdge || overWood(p.x + r.x, p.z + r.z)
    if (inside) count = support(body, r, dt, count)
    // Clip the flat footprint at the actual table edge. Without this,
    // a laptop pitches as soon as its last row of samples loses support.
    if (!nearEdge || point.y !== -body.shape.h / 2) continue
    face.set(0, point.y, 0).applyQuaternion(body.q)
    if (inside === overWood(p.x + face.x, p.z + face.z)) continue
    const from = inside ? r : face, to = inside ? face : r
    let k = 1
    for (const dim of ['x', 'z']) {
      const end = p[dim] + to[dim]
      const cut = dim === 'x' ? Math.max(table.x0, Math.min(table.x1, end)) : Math.max(table.z0, Math.min(table.z1, end))
      if (end !== cut) k = Math.min(k, 1 + (cut - end) / (to[dim] - from[dim]))
    }
    count = support(body, edge.lerpVectors(from, to, k), dt, count)
  }
  return count
}

function constrain(body, c) {
  const arm = c.offset
  const vy = body.v.y + body.w.z * arm.x - body.w.x * arm.z
  const load = Math.max(0, c.y + (c.target - vy) * c.normal)
  if (load === 0 && c.y === 0) return
  body.impulse(arm, impulse.set(0, load - c.y, 0))
  velocity.crossVectors(body.w, arm).add(body.v)
  // Clamp the total tangential impulse to the friction cone. The same
  // contact opposes straight sliding and the arc traced by a spinning rim.
  let x = c.x - velocity.x * c.lateral, z = c.z - velocity.z * c.lateral
  const limit = load * body.grip, length = Math.hypot(x, z)
  if (length > limit) { x *= limit / length; z *= limit / length }
  body.impulse(arm, impulse.set(x - c.x, 0, z - c.z))
  c.x = x
  c.y = load
  c.z = z
}

export function tableStep(body, elapsed, land) {
  const steps = Math.max(1, Math.ceil(elapsed * 360)), dt = elapsed / steps
  if (dt <= 0) return
  let supported = false, speed = 0
  for (let i = 0; i < steps; i++) {
    body.v.y -= 9.81 * dt
    const count = collect(body, dt)
    for (let pass = 0; pass < 8; pass++) {
      // Alternate sweep order to avoid steering a centred push sideways.
      for (let j = 0; j < count; j++) constrain(body, contacts[pass % 2 ? count - 1 - j : j])
    }
    for (let j = 0; j < count; j++) {
      const c = contacts[j]
      if (c.y > 0) {
        supported = true
        speed = Math.max(speed, -c.speed)
      }
    }
    body.p.addScaledVector(body.v, dt)
    const spin = body.w.length()
    if (spin > 1e-7) body.q.premultiply(q.setFromAxisAngle(r.copy(body.w).divideScalar(spin), spin * dt)).normalize()
    const rolling = count && body.shape.kind === 'can' && Math.abs(1 - 2 * (body.q.x ** 2 + body.q.z ** 2)) < .1
    body.w.multiplyScalar(1 - (rolling ? 4 : .35) * dt)
  }
  // A glass on its side is lower than its initial centre but is still
  // supported. Start the fall clock only once it has actually left.
  body.fallT = !supported && body.p.y < body.rest - .012 ? body.fallT + elapsed : 0
  body.finishStep(elapsed, supported, speed, false, land)
}

// A sliding plate can meet the tumbler before it reaches the edge. Query
// the same rim and screen profiles that deflect the reaching paw.
const normal = V(), at = V(), axis = V(), ar = V(), br = V(), other = V()
function sample(a, b, sign, depth) {
  for (const local of a.body.points) {
    r.copy(local).applyQuaternion(a.body.q).add(a.body.p)
    let d = separate(r, 0, b, axis)
    // At a low edge the top face may be closer than the side the rim
    // entered through. Resolve the side at mid-height in that case,
    // retaining the actual height of impact for the torque.
    if (d > 0 && b.body.shape.kind === 'box' && Math.abs(axis.y) > .95 &&
        a.body.q.x ** 2 + a.body.q.z ** 2 < .002 && b.body.q.x ** 2 + b.body.q.z ** 2 < .002) {
      d = separate(other.copy(r).setY(b.body.p.y), 0, b, axis)
    }
    if (d <= depth) continue
    at.copy(r).addScaledVector(axis, d * .5)
    normal.copy(axis).multiplyScalar(sign)
    depth = d
  }
  return depth
}

export function bump(first, second) {
  const a = first.body, b = second.body
  if ((!a.awake && !b.awake) || a.p.y < table.y || b.p.y < table.y) return
  if (a.p.distanceToSquared(b.p) > (a.bound + b.bound) ** 2) return
  const depth = sample(second, first, -1, sample(first, second, 1, 0))
  if (depth <= 0) return
  ar.subVectors(at, a.p)
  br.subVectors(at, b.p)
  const closing = velocity.crossVectors(a.w, ar).add(a.v)
    .sub(other.crossVectors(b.w, br).add(b.v)).dot(normal)
  if (closing < 0) {
    const inverse = a.inverseMass(ar, normal) + b.inverseMass(br, normal)
    const bounce = closing < -.12 ? Math.min(a.bounce, b.bounce) : 0
    impulse.copy(normal).multiplyScalar(-closing * (1 + bounce) / inverse)
    a.impulse(ar, impulse)
    b.impulse(br, impulse.negate())
    a.awake = b.awake = true
  }
  // Separate without adding kinetic energy. The wood takes the load
  // instead of sinking the lower object through the table.
  const wa = normal.y < -.5 && a.touching ? 0 : a.im
  const wb = normal.y > .5 && b.touching ? 0 : b.im
  const fix = Math.max(0, depth - .0001) / (wa + wb)
  a.p.addScaledVector(normal, wa * fix)
  b.p.addScaledVector(normal, -wb * fix)
}

export function tableBumps(items) {
  for (let i = 0; i < items.length; i++) {
    if (items[i].broken) continue
    for (let j = i + 1; j < items.length; j++) {
      if (!items[j].broken) bump(items[i], items[j])
    }
  }
}
