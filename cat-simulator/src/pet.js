import {Matrix4, Raycaster, Sphere} from 'three'
import {V, clamp, damp, ss} from './util.js'

// Trace against the fur envelope in head space. Its centre moves as the
// cat sniffs, leans into a hand or turns towards the bauble.
const ray = new Raycaster(), local = new Matrix4(), face = new Sphere(V(0, .22, 0), 4.6)
const hit = V()
export function touchHead(camera, head, point) {
  ray.setFromCamera(point, camera)
  ray.ray.applyMatrix4(local.copy(head.matrixWorld).invert())
  if (!ray.ray.intersectSphere(face, hit)) return null
  return {side: clamp(hit.x / 3.8, -1, 1), crown: ss(-1, 3.6, hit.y)}
}

export function createPet() {
  const a = {}
  function reset() {
    Object.assign(a, {id: null, at: null, time: 0, release: 1, side: 0, crown: 0,
      blink: 0, lean: 0, pressure: 0, rub: 0, cooldown: 0})
  }
  function stroke(id, at) {
    if (a.id !== null && a.id !== id) return false
    if (!at) { a.id = null; return false }
    if (!a.at) a.time = 0
    a.at = at
    a.id = id
    a.release = 0
    if (a.cooldown > 0) return false
    a.cooldown = 1.7
    return true
  }
  function step(dt) {
    a.cooldown = Math.max(0, a.cooldown - dt)
    if (!a.at) return
    a.time += dt
    if (a.id === null) a.release += dt
    // A tap still gets a full slow blink. A held stroke rolls the cheek
    // under the hand, easing the chin up a moment after the eyelids close.
    const release = Math.min(a.release, a.time - .18)
    a.side = damp(a.side, a.at.side, 10, dt)
    a.crown = damp(a.crown, a.at.crown, 11, dt)
    // A second touch can arrive while the cheek is still relaxing.
    a.pressure = damp(a.pressure, ss(0, .15, a.time) * ss(.37, 0, release), 32, dt)
    a.blink = damp(a.blink, ss(0, .16, a.time) * ss(.64, .16, release), 31, dt)
    a.lean = damp(a.lean, ss(.035, .36, a.time) * ss(.71, .07, release), 24, dt)
    a.rub = a.lean * Math.sin(4.8 * a.time + .55 * Math.sin(a.time * 2))
    if (release >= .95) {
      a.at = null
      a.side = a.crown = a.lean = a.rub = a.pressure = a.blink = 0
    }
  }
  reset()
  return Object.assign(a, {reset, stroke, step})
}
