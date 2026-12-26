// Fit a foreleg around nearby rigid bodies. Use the same bent centreline
// as the fur shader, since the wrist can be well below the shoulder-to-pad
// chord. Each sample covers its neighbours, including on a long reach.
import {V, clamp, ss} from './util.js'
import {leg, soleBend} from './legs.js'
import {wristed} from './fur.js'
import {separate} from './clearance.js'

const probe = V(), normal = V(), push = V(), origin = V(), before = V()
const nearby = []

// The swept sphere describes the reach of the longest toes. For a
// downward pat the palm sits behind those toes, and their curved pads
// reach the crumb before the middle of the paw. Keep the toes pitched
// down as the shoulder moves forward. Blend out over the follow-through.
const along = V(), face = V()
export function cookiePress(w, from, to, size) {
  if (!w.target?.cookie) return 0
  const body = w.target.body
  face.set(0, 1, 0).applyQuaternion(body.q)
  if (face.y < 0) face.negate()
  const close = ss(.111, .036, to.distanceTo(body.p)) * ss(.6, .9, face.y)
  if (close === 0) return 0
  along.subVectors(to, from)
  along.addScaledVector(face, -along.dot(face)).normalize()
  to.addScaledVector(along, -.84 * size * close).addScaledVector(face, -.57 * size * close)
  return close
}

// z measures centimetres along the unbent model. Return a radius in metres
// around the local bone, including the short hairs at the edge of the paw.
export function section(paw, z, out) {
  const w = paw.userData.wrist, size = paw.scale.x, k = paw.scale.z / size
  const skinny = (1 + (1 / Math.sqrt(Math.max(1, k)) - 1) * ss(-6.5, -12, z))
    * (1 + (w.thin.value - 1) * ss(-2.2, -7.5, z))
    * (1 + (w.flare.value - 1) * ss(-10.5, -17, z))
  const y = Math.min(.32, .1 + .022 * Math.max(0, -2.7 - z))
  wristed(out.set(0, z > -1 ? -.12 : y * skinny, z), w, k)
  out.x += w.bow.value * Math.exp(-(((z + 10.5) / 4.6) ** 2))
  if (out.z * k < -7) out.z = (-7 + (out.z * k + 7) * (17 * k - 7) * .1) / k
  out.multiply(paw.scale).applyQuaternion(paw.quaternion).add(paw.position)
  const flesh = .99 + .64 * ss(-3.9, -13, z) + .61 * ss(-2.9, -.35, z)
  return size * (flesh * skinny + .35)
}

function nearArm(it, from, to) {
  if (it.broken) return false
  const {p, shape: s} = it.body
  const extent = it.id === 'laptop' ? .32 : Math.max(s.r || 0, s.top || 0, (s.w || 0) / 2,
    (s.h || 0) / 2, (s.d || 0) / 2) * 1.6
  const r = extent + .09
  return p.x >= Math.min(from.x, to.x) - r && p.x <= Math.max(from.x, to.x) + r &&
    p.y >= Math.min(from.y, to.y) - r && p.y <= Math.max(from.y, to.y) + r &&
    p.z >= Math.min(from.z, to.z) - r && p.z <= Math.max(from.z, to.z) + r
}

export function fitForeleg(paw, from, to, options, items, held, plant, shelf) {
  paw.userData.wrist.arch.value = 0
  leg(paw, from, to, options)
  nearby.length = 0
  for (const it of items) if (nearArm(it, from, to)) nearby.push(it)
  if (!nearby.length) return
  const wrist = paw.userData.wrist
  const bend = wrist.bend.value, flat = soleBend(from, to, options.size)
  const reaching = ss(0, .85, options.reach || 0)
  origin.copy(from)
  before.copy(to)
  for (let pass = 0; pass < 10; pass++) {
    let worst = .0002, fraction = 0, arc = 0
    for (let i = 0; i <= 45; i++) {
      const z = 1 - i * .4
      // Taper the reaching toe envelope towards the tip. Otherwise the
      // second probe pushes the palm back just before the contact lock.
      const taper = i === 0 ? .66 : 1 - reaching * .34 * ss(0, 1, z)
      const radius = section(paw, z, probe) * taper
      for (const it of nearby) {
        // At the instant of contact the physics solver owns the toes.
        // The rest of the limb still has to clear the object being hit.
        if (it === held && z > -2.7) continue
        const depth = separate(probe, radius, it, normal)
        if (depth <= worst) continue
        worst = depth
        arc = ss(-1, -6.2, z) * ss(-17, -10, z)
        fraction = clamp(probe.distanceTo(to) / Math.max(.08, from.distanceTo(to)), .05, 1)
        // There is no exit through the table. Route the forearm over a
        // low rim, and around the side when it meets a tall object.
        if (normal.y < 0 && probe.y < shelf + radius + depth) {
          normal.y = -normal.y
          if (normal.y > .7) worst += .006
        }
        push.copy(normal)
      }
    }
    if (worst <= .0002) break
    // Project the constraint onto both endpoints, keeping a loaded toe
    // fixed in height. A reaching toe at the contact patch stays put.
    // Only the ten centimetres above the wrist stretch. A full arch
    // compressed into a short reach doubles the limb back on itself.
    // Keep a shallow curve and carry the remaining lift at the shoulder.
    const length = 17 * paw.scale.z / options.size - 7
    const maxArch = 3.6 + (Math.min(1.2, .10 * length) - 3.6) * reaching
    if (arc > .2 && push.y > .25 && wrist.arch.value < maxArch) {
      const raise = Math.min(maxArch - wrist.arch.value, (worst + .001) * push.y / (arc * options.size))
      wrist.arch.value += raise
      worst = Math.max(0, worst - raise * arc * options.size * push.y)
    }
    const toe = held ? 0 : (1 - fraction) * (1 - .96 * plant)
    const scale = Math.min(.055, (worst + .0012) / Math.max(.04, fraction ** 2 + (1 - fraction) * toe))
    from.addScaledVector(push, scale * fraction)
    from.sub(origin).clampLength(0, .092)
    // Allow the shoulder to rise, but don't let a sideways collision
    // drag it across the chest or shove it up against the toes.
    const slide = Math.hypot(from.x, from.z)
    const limit = .092 - .071 * reaching
    if (slide > limit) {
      from.x *= limit / slide
      from.z *= limit / slide
    }
    from.add(origin)
    to.addScaledVector(push, scale * toe)
    if (plant > 0) {
      to.sub(before).clampLength(0, .010 + .044 * (1 - plant)).add(before)
      to.y += (before.y - to.y) * plant
    }
    to.y = Math.max(to.y, Math.min(before.y, shelf + .014))
    if (plant) wrist.bend.value = bend + (soleBend(from, to, options.size) - flat) * plant
    leg(paw, from, to, options)
  }
}
