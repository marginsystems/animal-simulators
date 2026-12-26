// Short steps and a shared contact solve keep a stack of thin discs
// supported while the plate moves, even across the transition to wood.
import {Quaternion} from 'three'
import {V} from './util.js'
import {ROOM, RUG, SOLID} from './room.js'
import {Body} from './bodies.js'
import {china, dishDistance, RIM, stripe, WELL} from './plate.js'
import {separate} from './clearance.js'

const R = .027, half = .005, up = V(0, 1, 0)
// Outward normals in a radial section of the two slopes below the lip.
const slopes = [3, 5].map(i => {
  const [r, h] = china[i], [r1, h1] = china[i + 1]
  return V(h1 - h, r - r1, 0).normalize()
})
const walls = [[V(1, 0, 0), ROOM.x0], [V(-1, 0, 0), -ROOM.x1],
  [V(0, 0, 1), ROOM.z0], [V(0, 0, -1), -ROOM.z1]]

export function makeCookies(plate) {
  const layer = WELL + half - plate.body.shape.h / 2
  return [[-.028, -.028], [.028, -.028], [-.028, .028], [.028, .028], [-.004, .003]].map(([x, z], i) => ({
    id: 'cookie' + i, name: 'Chocolate chip cookie', price: 0, cookie: true, light: true, reach: R,
    home: plate.home.clone().add(V(x, layer + (i === 4 ? half * 2 : 0), z)),
    turn: i * 1.34, body: new Body({kind: 'can', r: R, h: half * 2}, .017, {prop: 'biscuit', bounce: .21})
  }))
}

const j = V(), v = V(), other = V(), tangent = V(), cross = V()
function relative(c) {
  v.crossVectors(c.a.w, c.ra).add(c.a.v)
  if (c.b) v.sub(other.crossVectors(c.b.w, c.rb).add(c.b.v))
  return v
}
function mass(c, axis) {
  return 1 / (c.a.inverseMass(c.ra, axis) + (c.b?.im ? c.b.inverseMass(c.rb, axis) : 0))
}
function impulse(c) {
  c.a.impulse(c.ra, j)
  if (c.b?.im) c.b.impulse(c.rb, j.negate())
}
function solve(c) {
  const load = Math.max(0, c.load + (c.target - relative(c).dot(c.n)) * c.mass)
  if (!load && !c.load) return
  j.copy(c.n).multiplyScalar(load - c.load)
  impulse(c)
  c.load = load
  // Friction opposes the slip at this point, including the velocity
  // of the moving china and the spin of either biscuit.
  relative(c)
  tangent.copy(v).addScaledVector(c.n, -v.dot(c.n)).multiplyScalar(-c.drag).add(c.friction)
  tangent.clampLength(0, load * c.mu)
  j.subVectors(tangent, c.friction)
  impulse(c)
  c.friction.copy(tangent)
}

const at = V(), local = V(), n = V(), delta = V(), offset = V(), turn = new Quaternion()
export function cookieMotion(items, plate, tableware = []) {
  const pieces = items.map(it => ({it, b: it.body, axis: V(), points: it.body.points.map(() => V())}))
  // Interpolate the poses of the other props, sharing their velocities,
  // inertia and impulse methods. A separate positional correction after
  // the solve can shove a biscuit trapped by the remote through the china.
  const props = tableware.filter(it => it !== plate).map(it => {
    const body = Object.create(it.body)
    body.p = V()
    body.q = new Quaternion()
    body.source = it.body
    body.fixed = {source: it.body, v: V(), w: V(), im: 0}
    return {id: it.id, it, body, start: V(), orientation: new Quaternion()}
  })
  const tray = {p: V(), q: new Quaternion(), v: V(), w: V()}
  const start = V(), orientation = new Quaternion(), inverse = new Quaternion()
  const reaction = V()
  const contacts = []
  let count, dt, torque, removed = false, quiet = 0

  function add(a, b, point, normal, gap, mu) {
    if (gap > .00015) return
    const c = contacts[count] ??= {ra: V(), rb: V(), n: V(), friction: V()}
    c.a = a
    c.b = b
    c.ra.subVectors(point, a.p)
    if (b) c.rb.subVectors(point, b.p)
    c.n.copy(normal)
    const speed = relative(c).dot(normal)
    // A sleeping prop is supported by the table. The gravity step alone
    // adds up to 27 mm/s, so only a real approach or squeeze should wake
    // it. Give quiet contacts zero inverse mass to avoid storing impulses.
    if (b?.source && !b.source.awake) {
      if (speed < -.04 || gap < -.0006) {
        b.source.awake = true
        b.source.still = 0
      } else c.b = b.fixed
    }
    c.closing = -speed
    // Resolve overlap gradually. Resting contacts don't bounce.
    c.target = Math.max(Math.min(.32, -.22 * (gap + .00003) / dt), speed < -.24 ? -speed * a.bounce : 0)
    c.mass = mass(c, normal)
    tangent.set(Math.abs(normal.x) < .7 ? 1 : 0, Math.abs(normal.x) < .7 ? 0 : 1, 0).cross(normal).normalize()
    c.drag = .5 * (mass(c, tangent) + mass(c, cross.crossVectors(normal, tangent)))
    c.mu = mu
    c.load = 0
    c.friction.setScalar(0)
    count++
  }

  // The narrow lip can cross the middle of a flat face with every
  // biscuit spoke clear. Sweep the local arc of the lip against the
  // complete cylinder too, using the china's actual profile and pose.
  function rimContacts({it, b, axis}) {
    local.subVectors(b.p, tray.p).applyQuaternion(inverse)
    const radius = Math.hypot(local.x, local.z)
    const height = local.y + plate.body.shape.h / 2
    if (radius < china[3][0] - .028 || radius > RIM + .028 || height < -.028 || height > .048) return
    const theta = Math.atan2(local.z, local.x)
    // On each conical face, test the cylinder's exact support against
    // the tangent plane. A flat biscuit sliding under the flared china
    // can touch halfway between spokes, well below the painted stripe.
    // Refine the azimuth for a tilted disc, then check the finite dish.
    for (const slope of slopes) {
      let angle = theta
      for (let k = 0; k < 2; k++) {
        n.set(slope.x * Math.cos(angle), slope.y, slope.x * Math.sin(angle)).applyQuaternion(tray.q)
        const axial = n.dot(axis)
        offset.copy(n).addScaledVector(axis, -axial)
        if (offset.lengthSq() > 1e-12) offset.setLength(-R)
        at.copy(b.p).add(offset).addScaledVector(axis, -Math.sign(axial) * half)
        local.subVectors(at, tray.p).applyQuaternion(inverse)
        angle = Math.atan2(local.z, local.x)
      }
      const gap = dishDistance(local, plate.body.shape.h / 2, n)
      if (gap <= .00015) add(b, tray, at, n.applyQuaternion(tray.q), gap, b.grip)
    }
    if (Math.abs(radius - RIM) > .030 || Math.abs(height - .018) > .030) return
    for (let i = -6; i <= 6; i++) {
      const a = theta + i * .055, cos = Math.cos(a), sin = Math.sin(a)
      for (const [r, height] of stripe) {
        at.set(r * cos, height - plate.body.shape.h / 2, r * sin).applyQuaternion(tray.q).add(tray.p)
        const gap = -separate(at, 0, it, n)
        if (gap <= .00015) add(b, tray, at, n.negate(), gap, b.grip)
      }
    }
  }

  function propContacts({it, b, points}, prop) {
    const other = prop.body
    if (prop.it.broken || b.p.distanceToSquared(other.p) > (other.bound + .028) ** 2) return
    for (const p of points) {
      const gap = -separate(p, 0, prop, n)
      if (gap <= .00015) add(b, other, p, n, gap, .32)
    }
    for (const p of other.points) {
      at.copy(p).applyQuaternion(other.q).add(other.p)
      const gap = -separate(at, 0, it, n)
      if (gap <= .00015) add(b, other, at, n.negate(), gap, .32)
    }
  }

  function supports(piece) {
    const {b, points} = piece
    piece.axis.copy(up).applyQuaternion(b.q)
    // Use the extreme point of the cylinder against each room plane.
    // The circular edge can reach a wall between two sampled spokes.
    for (const [normal, limit] of walls) {
      if (normal.dot(b.p) - limit > .029) continue
      const axial = normal.dot(piece.axis)
      offset.copy(normal).addScaledVector(piece.axis, -axial)
      if (offset.lengthSq() > 1e-12) offset.setLength(-R)
      at.copy(b.p).add(offset).addScaledVector(piece.axis, -Math.sign(axial) * half)
      add(b, null, at, normal, normal.dot(at) - limit, .36)
    }
    const near = !plate.broken && b.p.distanceToSquared(tray.p) < .13 ** 2
    if (near) rimContacts(piece)
    for (let i = 0; i < points.length; i++) {
      const p = points[i].copy(b.points[i]).applyQuaternion(b.q).add(b.p)
      if (near) {
        local.subVectors(p, tray.p).applyQuaternion(inverse)
        const gap = dishDistance(local, plate.body.shape.h / 2, n)
        if (gap < .00016) add(b, tray, p, n.applyQuaternion(tray.q), gap, b.grip)
      }
      const rug = Math.abs(p.x - RUG.x) < RUG.w && Math.abs(p.z - RUG.z) < RUG.d
      add(b, null, p, up, p.y - (rug ? RUG.h : 0), rug ? .61 : .36)
    }
    for (const prop of props) propContacts(piece, prop)
    for (const box of SOLID) {
      if (b.p.y > box[3] + .029 || b.p.y < box[2] - .029 ||
          b.p.x < box[0] - .029 || b.p.x > box[1] + .029 ||
          b.p.z < box[4] - .029 || b.p.z > box[5] + .029) continue
      for (const p of points) {
        const x = Math.max(box[0] - p.x, p.x - box[1])
        const y = Math.max(box[2] - p.y, p.y - box[3])
        const z = Math.max(box[4] - p.z, p.z - box[5])
        const gap = Math.max(x, y, z)
        if (gap > .00015) continue
        if (gap === y) n.set(0, y === p.y - box[3] ? 1 : -1, 0)
        else if (gap === x) n.set(x === p.x - box[1] ? 1 : -1, 0, 0)
        else n.set(0, 0, z === p.z - box[5] ? 1 : -1)
        add(b, null, p, n, gap, .36)
      }
    }
  }

  function face(a, b, stacked) {
    const side = offset.subVectors(a.b.p, b.b.p).dot(b.axis) >= 0 ? 1 : -1
    for (const p of a.points) {
      offset.subVectors(p, b.b.p)
      const y = offset.dot(b.axis)
      if (Math.abs(y) > half + .00015) continue
      const r = offset.addScaledVector(b.axis, -y).length()
      if (r > R + .00015) continue
      // On two overlapping faces a witness point can cross the edge
      // while travelling tangentially. It mustn't catch on that edge
      // and turn the entire swipe into a sideways collision.
      const gap = stacked ? y * side - half : Math.max(r - R, Math.abs(y) - half)
      if (!stacked && gap === r - R) n.copy(offset).divideScalar(r)
      else n.copy(b.axis).multiplyScalar(stacked ? side : y >= 0 ? 1 : -1)
      add(a.b, b.b, p, n, gap, .31)
    }
  }

  function pair(a, b) {
    delta.subVectors(a.b.p, b.b.p)
    if (delta.lengthSq() > .056 ** 2) return
    // Analytic circular edges for two neighbours on the same layer.
    // Use both sets of face samples for a stack or a tumbling contact.
    const y = delta.dot(b.axis), aligned = Math.abs(a.axis.dot(b.axis))
    if (Math.abs(y) < .008 && aligned > .995) {
      n.copy(delta).addScaledVector(b.axis, -y)
      const r = n.length()
      if (r < 1e-6) return
      at.lerpVectors(a.b.p, b.b.p, .5)
      add(a.b, b.b, at, n.divideScalar(r), r - R * 2, .25)
    } else {
      const stacked = aligned > .98 && Math.abs(y) > .007 && delta.lengthSq() - y * y < .053 ** 2
      face(a, b, stacked)
      face(b, a, stacked)
    }
  }

  function begin() {
    start.copy(plate.body.p)
    orientation.copy(plate.body.q)
    for (const prop of props) {
      prop.start.copy(prop.body.source.p)
      prop.orientation.copy(prop.body.source.q)
    }
  }
  // The wood carries the vertical load. Transfer horizontal momentum
  // and yaw back to the moving plate, letting static friction absorb
  // small reactions when a cookie slides over a stationary dish.
  function react(elapsed) {
    const b = plate.body
    if (plate.broken) return
    reaction.y = 0
    if (b.touching || !b.awake) {
      const stick = b.grip * 9.81 * elapsed / b.im
      if (Math.hypot(b.v.x, b.v.z) < .001) reaction.setLength(Math.max(0, reaction.length() - stick))
      if (Math.abs(b.w.y) < .01) torque = Math.sign(torque) * Math.max(0, Math.abs(torque) - stick * .05)
    }
    if (reaction.lengthSq() + torque * torque < 1e-14) return
    b.v.addScaledVector(reaction, b.im)
    b.w.y += torque * b.ii.y
    b.awake = true
  }
  function step(elapsed, sound) {
    quiet = Math.max(0, quiet - elapsed)
    const dropped = !removed && plate.broken
    removed = plate.broken
    if (!elapsed) return
    const moving = props.some(p => !p.it.broken && p.body.source.awake &&
      pieces.some(c => c.b.p.distanceToSquared(p.body.source.p) < (p.body.bound + .06) ** 2))
    if (!moving && !dropped && !plate.body.awake && !pieces.some(p => p.b.awake)) return
    // Keep fast edges from crossing the thin lip between samples.
    // Use the rim's speed too, so a dish can overtake a resting cookie.
    let speed = tray.v.subVectors(plate.body.p, start).length() / elapsed + RIM * plate.body.w.length()
    if (moving) for (const {body, it} of props) {
      if (!it.broken) speed = Math.max(speed, body.v.length() + body.bound * body.w.length())
    }
    let impact = .16, surface
    for (const {b} of pieces) speed = Math.max(speed, b.v.length() + R * b.w.length())
    const steps = Math.ceil(elapsed * Math.max(360, Math.min(2160, speed / .0012)))
    dt = elapsed / steps
    tray.v.divideScalar(elapsed)
    tray.w.copy(plate.body.w)
    reaction.setScalar(0)
    torque = 0
    for (const {b} of pieces) b.supported = false
    for (let k = 0; k < steps; k++) {
      tray.p.lerpVectors(start, plate.body.p, k / steps)
      tray.q.slerpQuaternions(orientation, plate.body.q, k / steps)
      inverse.copy(tray.q).conjugate()
      for (const prop of props) {
        const b = prop.body
        b.p.lerpVectors(prop.start, b.source.p, k / steps)
        b.q.slerpQuaternions(prop.orientation, b.source.q, k / steps)
      }
      count = 0
      for (const piece of pieces) {
        piece.b.v.y -= dt * 9.81
        supports(piece)
      }
      for (let i = 1; i < pieces.length; i++) for (let h = 0; h < i; h++) pair(pieces[i], pieces[h])
      for (let pass = 0; pass < 8; pass++) {
        for (let i = 0; i < count; i++) solve(contacts[pass % 2 ? count - 1 - i : i])
      }
      for (let i = 0; i < count; i++) {
        const c = contacts[i]
        if (!c.load) continue
        if (c.closing > impact && c.load > .00008) {
          impact = c.closing
          surface = c.b === tray ? 'china' : c.b?.source ? 'wood' : c.b ? 'crumb' : c.a.p.y < .06 ? 'floor' : 'wood'
        }
        if (c.n.y > .3) c.a.supported = true
        if (c.n.y < -.3 && c.b?.im && !c.b.source) c.b.supported = true
        if (c.b === tray) {
          j.copy(c.friction).addScaledVector(c.n, c.load)
          reaction.sub(j)
          torque -= c.rb.z * j.x - c.rb.x * j.z
        }
      }
      for (const {b} of pieces) {
        b.p.addScaledVector(b.v, dt)
        const spin = b.w.length()
        if (spin > 1e-7) b.q.premultiply(turn.setFromAxisAngle(n.copy(b.w).divideScalar(spin), spin * dt)).normalize()
        const rolling = b.supported && Math.abs(1 - 2 * (b.q.x ** 2 + b.q.z ** 2)) < .25
        b.w.multiplyScalar(1 - (rolling ? 6 : .48) * dt)
        // A flat disc resting on a single central sample still has a
        // finite contact patch. Dissipate spin about that point too.
        if (b.supported && !rolling && b.v.lengthSq() < .0001) b.w.y *= 1 - 5 * dt
      }
    }
    react(elapsed)
    if (!quiet && surface && sound) {
      sound('biscuit', Math.min(1, impact * .92), surface)
      quiet = .052
    }
    for (const {b} of pieces) {
      b.awake = true
      b.fallT = !b.supported && b.p.y < b.rest - .012 ? b.fallT + elapsed : 0
      // Damp sub-millimetre rocking in a loaded contact patch as
      // small crumbs compress. Leave a free or rolling disc alone.
      if (b.supported && b.v.lengthSq() + R * R * b.w.lengthSq() < .018 ** 2) {
        b.w.multiplyScalar(Math.exp(-160 * elapsed))
      }
      b.finishStep(elapsed, b.supported, 0, false)
      b.supported = false
    }
  }
  return {begin, step}
}
