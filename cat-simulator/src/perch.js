// The boughs a climbing cat holds on to. One crosses in front of it at every rung, and its paws go from one to the next:
// paws that rest on nothing look wrong, however good the paws are.
import * as T from 'three'
import {HELD, RUNG} from './gait.js'
import {EYE_UP} from './game.js'
import {V, dice, paint} from './util.js'

const THICK = .0105, SOLE = .0145, UP = new T.Vector3(0, 1, 0)
export function createPerch(tree, scene, {phone = false} = {}) {
  const group = new T.Group(), yaw = new T.Quaternion(), r = dice(23), src = tree.sprig, green = tree.needles.material.clone(); group.visible = false; scene.add(group)
  for (const k in tree.needles.material.uniforms) if (!(k in T.UniformsLib.lights)) green.uniforms[k] = tree.needles.material.uniforms[k]; green.uniforms.kick = {value: new T.Vector4(0, -9, 0, 0)}
  // Whatever a paw does here, it does on this side of the boughs. So they are drawn as if they were a little further away.
  const wooden = tree.trunk.material.clone(), {onBeforeCompile, customProgramCacheKey} = tree.trunk.material; wooden.onBeforeCompile = (s, renderer) => { onBeforeCompile.call(wooden, s, renderer); s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n{vec4 back=projectionMatrix*(mvPosition-vec4(0.,0.,.07,0.));gl_Position.z=back.z/back.w*gl_Position.w;}') }; wooden.customProgramCacheKey = () => customProgramCacheKey.call(tree.trunk.material) + 'perch'
  // It grows from left to right, bare where the paws go, with twigs on both sides of them and a few in front.
  const line = x => V(x, .018 * Math.sin(x * 7) - .22 * x * x, .03 * Math.sin(x * 5 + 1) - .025), boughs = [0, 1, 2].map(() => {
    const g = new T.InstancedBufferGeometry(), A = [], B = [], C = [], twig = (x, d, size) => { const p = line(x); A.push(p.x, p.y, p.z, size); d.normalize(); B.push(d.x, d.y, d.z, r()); C.push(0, .8, -.6, .10 + r() * .16) }
    g.setIndex(src.index); for (const k of ['position', 'normal', 'stem', 'edge']) g.setAttribute(k, src.attributes[k])
    for (let x = -.36; x < .32; x += .042) for (const s of [-1, 1]) { const at = x + r() * .02; if (Math.abs(at) > .085) twig(at, V(.8, .15 + r() * .3, s * (.7 + r() * .4)), .085 + r() * .035); else if (s < 0) twig(at, V((r() - .5) * .9, -.25 - r() * .35, -1), .060 + r() * .025) }
    twig(.32, V(1, .1, 0), .11); for (const [k, a] of [['spot', A], ['way', B], ['lamp', C]]) g.setAttribute(k, new T.InstancedBufferAttribute(new Float32Array(a), 4)); g.instanceCount = A.length / 4
    const o = new T.Group(), curve = new T.CatmullRomCurve3([-.42, -.28, -.14, 0, .14, .24, .33].map(line)), wood = new T.TubeGeometry(curve, phone ? 14 : 28, THICK, phone ? 8 : 12), P = wood.attributes.position, c = V(), rings = (phone ? 8 : 12) + 1
    for (let i = 0; i < P.count; i++) { const t = Math.floor(i / rings) / (phone ? 14 : 28); c.copy(curve.getPointAt(Math.min(1, t))); const k = 1.12 - .72 * t * t + .05 * Math.sin(t * 40 + i % rings); P.setXYZ(i, c.x + (P.getX(i) - c.x) * k, c.y + (P.getY(i) - c.y) * k, c.z + (P.getZ(i) - c.z) * k) } wood.computeVertexNormals()
    const trunk = new T.Mesh(paint(wood, '#3a2a1a', .95), wooden), leaves = new T.Mesh(g, green); trunk.receiveShadow = leaves.receiveShadow = true; leaves.frustumCulled = false; o.add(trunk, leaves); group.add(o); return o
  })
  // `g` is the game: how high the cat is says which boughs are in front of it.
  group.place = g => {
    const n = Math.floor(g.h / RUNG), f = g.h / RUNG - n; group.quaternion.copy(tree.group.quaternion).multiply(yaw.setFromAxisAngle(UP, g.gait.faced ? g.gait.faced[0] : g.yaw)); group.position.copy(g.eye)
    boughs.forEach((b, i) => { const k = n - 1 + i; b.position.set(0, HELD.y - EYE_UP - SOLE - THICK + (i - 1 - f) * RUNG, -HELD.z - .004); b.rotation.set(0, (k % 2 ? Math.PI : 0) + .14 * Math.sin(k * 1.9), .05 * Math.sin(k * 3.1)) })
  }
  return group
}
