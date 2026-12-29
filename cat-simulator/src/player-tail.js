// The predictor supplies the tail's bend. The room supplies the limits.
// Solve the eleven links in world metres so a camera orbit cannot steer them.
import {catSolids} from './furniture.js'
import {ROOM, RUG} from './room.js'
import {V, clamp, mix} from './util.js'

const count = 11, step = .355 / count
// Allow for the undercoat, guard hairs and the ends of the turning links.
const radius = .061
const {x0, x1, z0, z1, h} = ROOM
const obstacles = [
  ...catSolids,
  [x0, x1, -1, RUG.h, z0, z1],
  [x0, x1, h, h + 1, z0, z1],
  [x0 - 1, x0 + .03, 0, h, z0, z1],
  [x1 - .03, x1 + 1, 0, h, z0, z1],
  [x0, x1, 0, h, z0 - 1, z0 + .03],
  [x0, x1, 0, h, z1 - .03, z1 + 1]
]

// Signed distance and outward normal. The attachment can start inside a
// solid on an abrupt reset or if the player turns their rump into a corner.
function surface(p, b, n) {
  n.set(p.x - clamp(p.x, b[0], b[1]), p.y - clamp(p.y, b[2], b[3]), p.z - clamp(p.z, b[4], b[5]))
  const d = n.length()
  if (d) {
    n.divideScalar(d)
    return d
  }
  let gap = b[0] - p.x
  n.set(-1, 0, 0)
  if (p.x - b[1] > gap) { gap = p.x - b[1]; n.set(1, 0, 0) }
  if (b[2] - p.y > gap) { gap = b[2] - p.y; n.set(0, -1, 0) }
  if (p.y - b[3] > gap) { gap = p.y - b[3]; n.set(0, 1, 0) }
  if (b[4] - p.z > gap) { gap = b[4] - p.z; n.set(0, 0, -1) }
  if (p.z - b[5] > gap) { gap = p.z - b[5]; n.set(0, 0, 1) }
  return gap
}

export function createPlayerTail() {
  const near = [], anchor = V(), base = V(), normal = V(), target = V()
  const tangents = Array.from({length: count}, () => V())

  // The whole segment must stay on the free side of the supporting plane
  // at its base. Rotate the direction onto the permitted cone. Clamping
  // the endpoint instead would squash the tail against the wood.
  function slide(dir) {
    for (let iter = 0; iter < 4; iter++) {
      let clear = true
      for (const box of near) {
        const gap = surface(anchor, box, normal) - radius
        if (gap > step) continue
        const dot = dir.dot(normal), limit = clamp(-gap / step, -1, 1)
        if (dot >= limit - 1e-7) continue
        dir.addScaledVector(normal, -dot)
        if (dir.lengthSq() < 1e-6) {
          if (Math.abs(normal.y) < .9) dir.set(0, 1, 0)
          else dir.set(0, 0, 1)
          dir.addScaledVector(normal, -dir.dot(normal))
        }
        dir.setLength(Math.sqrt(1 - limit * limit)).addScaledVector(normal, limit)
        clear = false
      }
      if (clear) return iter > 0
    }
    return true
  }

  return (g, dt, y, hip, turn, amount, phase, reset, tail, joint) => {
    const yaw = g.bodyYaw ?? g.yaw, s = Math.sin(yaw), c = Math.cos(yaw)
    const p = g.p, rear = .075 - hip.z
    anchor.set(p.x - c * hip.x + s * rear, p.y + hip.y + .047, p.z + s * hip.x + c * rear)
    near.length = 0
    for (const box of obstacles) {
      if (surface(anchor, box, normal) < count * step + radius + .12) near.push(box)
    }
    for (let pass = 0; pass < 4; pass++) {
      let clear = true
      for (const box of near) {
        const gap = surface(anchor, box, normal) - radius
        if (gap < -1e-7) {
          anchor.addScaledVector(normal, -gap)
          clear = false
        }
      }
      if (clear) break
    }

    // At a brisk walk the footage fit can lift the entire chain past
    // vertical. Keep the measured relative curl but carry it out behind the
    // pelvis. Crouching under a table also lowers the tip before contact.
    const tilt = .90 * Math.max(0, Math.atan2(y[16], y[5]) + .11)
    base.copy(anchor)
    let touching = false
    for (let i = 0; i < count; i++) {
      const u = i / (count - 1)
      const angle = clamp(Math.atan2(y[16 + i], y[5 + i]) - tilt, -1.18, 1.48)
      const pitch = mix(angle, -.32 + .38 * u * u, (g.duck || 0) * .88)
      const sweep = -.19 * turn * (.4 + u) + (.19 + .3 * u) * Math.sin(2.25 * g.time - 1.6 * u)
        + .08 * amount * Math.sin(2 * Math.PI * phase - 1.7 * u)
      const dir = tangents[i], flat = Math.cos(pitch)
      target.set(Math.sin(yaw + sweep) * flat, Math.sin(pitch), Math.cos(yaw + sweep) * flat)
      // Contact corrections propagate toward the tip and release gradually
      // as the cat leaves the obstacle. A turn leads with the tail base.
      if (reset) dir.copy(target)
      else dir.lerp(target, 1 - Math.exp(-(24 - 13 * u) * dt)).normalize()
      if (slide(dir)) touching = true
      anchor.addScaledVector(dir, step)
    }
    // Spread the bend upstream of a contact instead of leaving a sharp
    // elbow. Reapply clearance along the new curve after each relaxation.
    if (touching) for (let pass = 0; pass < 3; pass++) {
      anchor.copy(base)
      for (let i = 0; i < count; i++) {
        const dir = tangents[i]
        if (i) dir.addScaledVector(tangents[i - 1], .55)
        if (i < count - 1) dir.addScaledVector(tangents[i + 1], .55)
        dir.normalize()
        slide(dir)
        anchor.addScaledVector(dir, step)
      }
    }
    anchor.copy(base)
    for (let i = 0; i < count; i++) {
      const dir = tangents[i]
      const dx = anchor.x - p.x, dz = anchor.z - p.z
      // Use the shortest swing so the fur doesn't twist as a segment
      // slides up a wall and passes through vertical.
      const lateral = c * dir.x - s * dir.z, aft = s * dir.x + c * dir.z
      const flat = Math.hypot(lateral, aft)
      const pitch = Math.atan2(dir.y, flat), heading = Math.atan2(lateral, aft)
      // Cancel the Z component of the YXZ quaternion, even near the pole.
      const roll = Math.atan2(dir.y * Math.sin(heading), flat + Math.cos(heading))
      joint(tail[i], -c * dx + s * dz, anchor.y - p.y, -s * dx - c * dz, pitch, heading, roll)
      anchor.addScaledVector(dir, step)
    }
  }
}
