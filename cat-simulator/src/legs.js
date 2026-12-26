// Puts a foreleg where it belongs: the elbow end at the shoulder, the paw where it lies, whatever the wrist does.
import {Vector3} from 'three'
import {wristed} from './fur.js'
const way = new Vector3(), high = new Vector3(), mid = new Vector3(), to2 = new Vector3(), UP = new Vector3(0, 1, 0)
// `stands` is how much weight the paw carries: then its pads sink into it, and only the fur touches the ground.
export const flex = (p, bend, splay = 0, sag = 0, stands = 0) => { const w = p.userData.wrist; w.bend.value = bend; w.splay.value = splay + .065 * stands; w.sag.value = sag; p.userData.pads.position.set(0, .30 * stands * Math.cos(bend), -.30 * stands * Math.sin(bend)) }
// The paw keeps its size. Only what is above the wrist grows or shrinks to fit, down to `least`: pressed together, its stripes and its
// taper stand like a sleeve behind the paw. `up` is where the back of the paw looks.
export function leg(p, from, to, {size = .0096, roll = 0, up = UP, most = 1.9, least = .5, claws = 0, casts = true} = {}) {
  p.visible = true; p.scale.setScalar(size); wristed(mid.set(0, 0, 0), p.userData.wrist); (p.userData.at ??= new Vector3()).copy(to); p.position.copy(to)
  for (let i = 0; i < 3; i++) {
    way.copy(p.position).sub(from).normalize()
    high.copy(up).addScaledVector(way, -up.dot(way)).normalize()
    // Compensate the curved wrist in the same plane as the rolled paw.
    // Otherwise the palm swings away from its contact during a swat.
    if (roll) high.applyAxisAngle(way, roll)
    p.position.copy(to).addScaledVector(way, -mid.z * size).addScaledVector(high, -mid.y * size)
  }
  p.up.copy(up); p.lookAt(to2.copy(p.position).add(way)); p.up.copy(UP); if (roll) p.rotateZ(roll)
  p.scale.z = size * Math.min(most, Math.max(least, p.position.distanceTo(from) / (17 * size))); p.userData.unsheathe(claws)
  if (p.children[0].castShadow !== casts) p.traverse(o => { if (o.isMesh) o.castShadow = casts })
}

// A bent wrist moves the palm away from the forearm's axis, so pointing
// the forearm straight at the contact would tilt the toes through the floor.
// Solve the offset along the leg's up vector using the same arc as wristed().
export function soleBend(from, to, size, pitch = 0) {
  const run = Math.hypot(to.x - from.x, to.z - from.z), drop = from.y - to.y
  const base = Math.atan2(drop, run) + pitch
  const ratio = size / Math.max(.055, Math.hypot(run, drop))
  let bend = base
  for (let n = 0; n < 5; n++) {
    const raise = 5.4 * (1 - Math.cos(bend)) / (bend || 1) + 1.5 * Math.sin(bend)
    bend = base + Math.asin(Math.max(-.8, Math.min(.8, raise * ratio)))
  }
  return Math.min(1.48, bend)
}
