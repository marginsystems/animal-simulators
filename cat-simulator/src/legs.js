// Puts a foreleg where it belongs: the elbow end at the shoulder, the paw where it lies, whatever the wrist does.
import {Vector3} from 'three'
import {wristed} from './fur.js'
const way = new Vector3(), high = new Vector3(), mid = new Vector3(), to2 = new Vector3(), UP = new Vector3(0, 1, 0)
// `stands` is how much weight the paw carries: then its pads sink into it, and only the fur touches the ground.
export const flex = (p, bend, splay = 0, sag = 0, stands = 0) => { const w = p.userData.wrist; w.bend.value = bend; w.splay.value = splay + .065 * stands; w.sag.value = sag; p.userData.pads.position.set(0, .21 * stands * Math.cos(bend), -.21 * stands * Math.sin(bend)) }
// The paw keeps its size. Only what is above the wrist grows or shrinks to fit. `up` is where the back of the paw looks.
export function leg(p, from, to, {size = .0096, roll = 0, up = UP, most = 1.9, claws = 0, casts = true} = {}) {
  p.visible = true; p.scale.setScalar(size); wristed(mid.set(0, 0, 0), p.userData.wrist); (p.userData.at ??= new Vector3()).copy(to); p.position.copy(to)
  for (let i = 0; i < 3; i++) { way.copy(p.position).sub(from).normalize(); high.copy(up).addScaledVector(way, -up.dot(way)).normalize(); p.position.copy(to).addScaledVector(way, -mid.z * size).addScaledVector(high, -mid.y * size) }
  p.up.copy(up); p.lookAt(to2.copy(p.position).add(way)); p.up.copy(UP); if (roll) p.rotateZ(roll)
  p.scale.z = size * Math.min(most, Math.max(.5, p.position.distanceTo(from) / (17 * size))); p.userData.unsheathe(claws)
  if (p.children[0].castShadow !== casts) p.traverse(o => { if (o.isMesh) o.castShadow = casts })
}
