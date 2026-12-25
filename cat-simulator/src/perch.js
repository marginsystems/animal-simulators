// The boughs a climbing cat holds on to. One crosses in front of it at every rung, and its paws go from one to the next:
// paws that rest on nothing look wrong, however good the paws are.
import * as T from 'three'
import {HELD, RUNG, SOLE, THICK, branch, branchLine, climbRadius} from './climb.js'
import {lit} from './light.js'
import {EYE_UP} from './game.js'
import {V, dice, paint, ss} from './util.js'

const UP = new T.Vector3(0, 1, 0)
export function createPerch(tree, scene, {phone = false} = {}) {
  const group = new T.Group(), yaw = new T.Quaternion(), r = dice(23), src = tree.sprig, green = tree.needles.material.clone(); group.visible = false; scene.add(group)
  for (const k in tree.needles.material.uniforms) if (!(k in T.UniformsLib.lights)) green.uniforms[k] = tree.needles.material.uniforms[k]; green.uniforms.kick = {value: new T.Vector4(0, -9, 0, 0)}
  // The trunk fades right by the camera. The branch under the pads must
  // stay solid, at its actual depth, so toes can hook around its far side.
  const wooden = lit(new T.MeshStandardMaterial({vertexColors: true, roughness: .92}), {
    key: 'perch', colour: 'diffuseColor.rgb*=.65+.72*fbm(vec2(lp.x*48.,(lp.y+lp.z)*185.));'
  })
  const boughs = [0, 1, 2].map(() => {
    const g = new T.InstancedBufferGeometry(), A = [], B = [], C = [], twig = (x, d, size) => { const p = branchLine(x); A.push(p.x, p.y, p.z, size); d.normalize(); B.push(d.x, d.y, d.z, r()); C.push(0, .8, -.6, .10 + r() * .16) }
    g.setIndex(src.index); for (const k of ['position', 'normal', 'stem', 'edge']) g.setAttribute(k, src.attributes[k])
    for (let x = -.36; x < .32; x += .042) for (const s of [-1, 1]) { const at = x + r() * .02; if (Math.abs(at) > .085) twig(at, V(.8, .15 + r() * .3, s * (.7 + r() * .4)), .085 + r() * .035); else if (s < 0) twig(at, V((r() - .5) * .9, -.25 - r() * .35, -1), .060 + r() * .025) }
    twig(.32, V(1, .1, 0), .11); for (const [k, a] of [['spot', A], ['way', B], ['lamp', C]]) g.setAttribute(k, new T.InstancedBufferAttribute(new Float32Array(a), 4)); g.instanceCount = A.length / 4
    const o = new T.Group(), curve = new T.CatmullRomCurve3([-.42, -.28, -.14, -.05, 0, .05, .14, .24, .33].map(branchLine)), wood = new T.TubeGeometry(curve, phone ? 14 : 28, THICK, phone ? 8 : 12), P = wood.attributes.position, c = V(), rings = (phone ? 8 : 12) + 1
    for (let i = 0; i < P.count; i++) { const t = Math.floor(i / rings) / (phone ? 14 : 28); c.copy(curve.getPointAt(Math.min(1, t))); const k = 1 + ss(.07, .30, Math.abs(c.x)) * (.12 - .72 * t * t + .05 * Math.sin(t * 40 + i % rings)); P.setXYZ(i, c.x + (P.getX(i) - c.x) * k, c.y + (P.getY(i) - c.y) * k, c.z + (P.getZ(i) - c.z) * k) } wood.computeVertexNormals()
    const trunk = new T.Mesh(paint(wood, '#3a2a1a', .95), wooden), leaves = new T.Mesh(g, green); trunk.receiveShadow = leaves.receiveShadow = true; leaves.frustumCulled = false; o.add(trunk, leaves); group.add(o); return o
  })
  // Work in tree space. Eye bob, looking closer at an ornament, or moving
  // up the taper of the fir must not drag the wood through a planted paw.
  const axis = V(), centre = V()
  let radius = 0
  const radial = (out, p) => out.addScaledVector(axis, p.radius - radius)
  group.place = g => {
    const heading = g.gait.faced?.[0] ?? g.yaw
    group.quaternion.copy(tree.group.quaternion).multiply(yaw.setFromAxisAngle(UP, heading))
    radius = climbRadius(g.h)
    axis.set(Math.cos(g.ang + heading), 0, Math.sin(g.ang + heading))
    tree.toWorld(centre.set(Math.cos(g.ang) * radius, g.h, Math.sin(g.ang) * radius), group.position)
    // Keep the same sprigs on each bough and taper the neighbours out of
    // sight before their meshes are recycled on the other side of the cat.
    const n = Math.floor(g.h / RUNG)
    for (let k = n - 1; k <= n + 1; k++) {
      const b = boughs[(k + 3) % 3], anchor = branch(k)
      const near = ss(.94, .8, Math.abs(k - g.h / RUNG))
      b.visible = k > 0 && near > .001
      radial(b.position.set(0, anchor.height - g.h - EYE_UP - SOLE - THICK, -HELD.z), anchor)
      b.rotation.copy(anchor.rotation)
      b.scale.set(1, near, near)
    }
  }
  group.target = (out, p) => radial(out.set(p.x, p.y - EYE_UP, -p.z), p)
    .applyQuaternion(group.quaternion).add(group.position)
  return group
}
