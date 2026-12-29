import {Box3, Ray, MathUtils, Vector3} from 'three'
import {PERCHES, ROOM, SOLID, TREE} from './room.js'

const {clamp, damp, radToDeg} = MathUtils
const boxes = SOLID.map(([x0, x1, y0, y1, z0, z1]) =>
  new Box3(new Vector3(x0, y0, z0), new Vector3(x1, y1, z1)))

// The movement solver only needs the tops. A low sightline can also hit a leg or apron.
const table = PERCHES.table, side = PERCHES.side
for (const z of [table.z0 + .07, table.z1 - .07]) {
  boxes.push(new Box3(new Vector3(table.x0 + .05, .32, z - .02), new Vector3(table.x1 - .05, .39, z + .02)))
  for (const x of [table.x0 + .07, table.x1 - .07]) {
    boxes.push(new Box3(new Vector3(x - .03, 0, z - .03), new Vector3(x + .03, .39, z + .03)))
  }
}
const sx = (side.x0 + side.x1) / 2, sz = (side.z0 + side.z1) / 2
boxes.push(new Box3(new Vector3(sx - .05, 0, sz - .05), new Vector3(sx + .05, side.y, sz + .05)))
for (const box of boxes) box.expandByScalar(.045)

// Keep a three-quarter view when possible. The low orbit sees beneath the coffee table.
const bearings = [.6, .3, .95, 0, -.55, -.95, 1.4, -1.4, 2, -2, 2.65, -2.65, Math.PI]
const elevations = [0, .84, 1.15, 1.35, .015]
const landmarks = [
  // forward, height, lateral offset
  [.46, .34, 0], [.32, .46, 0], [-.66, .12, 0], [-.66, .68, 0],
  [.28, 0, .1], [.28, 0, -.1], [-.27, 0, .1], [-.27, 0, -.1]
]

export function createChase() {
  const last = new Vector3(), center = new Vector3(), lead = new Vector3(), look = new Vector3()
  const best = new Vector3(), eye = new Vector3(), point = new Vector3(), ray = new Ray()
  let yaw, pitch, fov

  function blocked(from, to) {
    ray.origin.copy(from)
    ray.direction.subVectors(to, from).normalize()
    const lengthSq = from.distanceToSquared(to)
    for (const box of boxes) {
      if (box.containsPoint(to)) return true
      if (!box.containsPoint(from) && ray.intersectBox(box, point) && from.distanceToSquared(point) < lengthSq) return true
    }
    return false
  }

  // Score depth inside the canopy. When the cat crawls under it, favor the shortest way out.
  function branches(to) {
    let cost = 0
    for (let i = 1; i <= 8; i++) {
      point.lerpVectors(center, to, i / 8)
      const radius = Math.max(.1, 1.06 - .44 * point.y)
      cost += Math.max(0, radius - Math.hypot(point.x - TREE.x, point.z - TREE.z))
    }
    return cost
  }

  return function chase(camera, g, dt, reset = false, view = 0) {
    const {p} = g
    const cut = reset || yaw === undefined || last.distanceToSquared(p) > .81
    const turn = g.yaw - (yaw ?? g.yaw)
    yaw = cut ? g.yaw : damp(yaw, yaw + Math.atan2(Math.sin(turn), Math.cos(turn)), 14, dt)
    pitch = cut ? g.pitch ?? 0 : damp(pitch, g.pitch ?? 0, 10, dt)
    center.set(p.x, p.y + .205, p.z)
    const elevation = view ? clamp(.23 - pitch * .2,.16,.48) : clamp(.48 - pitch * .36, .27, .77)
    const portrait = clamp((1 - camera.aspect) / .55, 0, 1)
    const distance = (view === 2 ? 1.19 : view === 1 ? 1.31 : 1.48) + .28 * portrait
    // Above a shelf, look more from the side so the muzzle clears the swat target.
    const shoulder = view === 2 ? 2.65 : view === 1 ? 1.4 : g.perch && g.mode === 'walk' ? 1.04 : .6
    let score = Infinity
    for (const bearing of bearings) {
      const angle = yaw + bearing
      for (const option of elevations) {
        const tilt = option || elevation, reach = distance * Math.cos(tilt)
        eye.set(
          clamp(center.x + reach * Math.sin(angle), ROOM.x0 + .1, ROOM.x1 - .1),
          clamp(center.y + distance * Math.sin(tilt), .12, ROOM.h - .1),
          clamp(center.z + reach * Math.cos(angle), ROOM.z0 + .1, ROOM.z1 - .1)
        )
        const short = Math.max(0, distance - eye.distanceTo(center))
        let cost = Math.abs(Math.abs(bearing) - shoulder) + (bearing < 0 ? .25 : 0)
        cost += Math.abs(tilt - elevation) * 1.45 + short * short * 8
        if (!cut) cost += .28 * eye.distanceToSquared(camera.position)
        if (cost >= score) continue
        if (blocked(center, eye)) cost += 50
        if (!g.treeDown) cost += 5 * branches(eye)
        if (cost < score) {
          score = cost
          best.copy(eye)
        }
      }
    }

    // Keep some translational lag, but carry the lens along on fast jumps. Recheck
    // the actual interpolated ray, which can cut across a table or the tree.
    if (cut) eye.copy(best)
    else {
      eye.subVectors(p, last).multiplyScalar(.65).add(camera.position).lerp(best, 1 - Math.exp(-12 * dt))
      eye.x = clamp(eye.x, ROOM.x0 + .1, ROOM.x1 - .1)
      eye.y = clamp(eye.y, .12, ROOM.h - .1)
      eye.z = clamp(eye.z, ROOM.z0 + .1, ROOM.z1 - .1)
      if (eye.distanceToSquared(center) < .9 || blocked(center, eye) ||
          (!g.treeDown && branches(eye) > branches(best) + .35)) eye.copy(best)
    }
    last.copy(p)
    camera.position.copy(eye)
    const ahead = view === 2 ? .025 : view === 1 ? -.045 : .13
    lead.set(-ahead * Math.sin(yaw), .04 + pitch * .13, -ahead * Math.cos(yaw))
    const target = g.launch?.to ?? g.air?.to ?? g.goal?.at
    if (!view && target) lead.add(point.subVectors(target, center).clampLength(0, 1.5).multiplyScalar(.085))
    // A wall can force a broadside view. Keep the shoulder and raised tip
    // equidistant from the narrow screen edges instead of leading the nose.
    lead.x *= 1 - .85 * portrait
    lead.z *= 1 - .85 * portrait
    if (cut) look.copy(lead)
    else look.lerp(lead, 1 - Math.exp(-12 * dt))
    camera.lookAt(point.addVectors(center, look))
    camera.updateMatrixWorld(true)

    // Fit the moving silhouette in camera space, including the nearer tail.
    // Widen immediately for clearance and ease back in after leaving a corner.
    let required = 45
    const s = Math.sin(g.yaw), c = Math.cos(g.yaw)
    for (const [forward, height, right] of landmarks) {
      point.set(p.x - forward * s + right * c, p.y + height, p.z - forward * c - right * s)
      point.applyMatrix4(camera.matrixWorldInverse)
      const extent = Math.max(Math.abs(point.x) / camera.aspect, Math.abs(point.y))
      required = Math.max(required, 2 * radToDeg(Math.atan2(extent, -.83 * point.z)))
    }
    // Give a locked landing point some extra room, without chasing targets
    // behind the lens or sacrificing the cat to an extreme wide angle.
    if (target && !view) {
      point.copy(target).applyMatrix4(camera.matrixWorldInverse)
      const extent = Math.max(Math.abs(point.x) / camera.aspect, Math.abs(point.y))
      if (point.z < -.1) required = Math.max(required, Math.min(68, 2 * radToDeg(Math.atan2(extent, -.9 * point.z))))
    }
    required = Math.min(required, 96 + 20 * portrait)
    fov = cut ? required : Math.max(required, damp(fov, required, 4, dt))
    camera.fov = fov
    camera.updateProjectionMatrix()
  }
}
