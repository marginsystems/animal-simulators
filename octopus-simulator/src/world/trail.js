// What the arms leave behind on the floor: water. A small map of the hall, seen from above, that is only ever added to.
import * as T from 'three'
import {HALL} from './hall.js'
const W = 256, H = 880, N = 73
export function createTrail(renderer, hall) {
  const map = new T.WebGLRenderTarget(W, H, {depthBuffer: false, format: T.RedFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter}), p = new Float32Array(N * 3), g = new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(p, 3).setUsage(T.DynamicDrawUsage)), scene = new T.Scene(), eye = new T.Camera(), perM = H / (HALL.z1 - HALL.z0)
  const m = new T.ShaderMaterial({transparent: true, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendEquation: T.MaxEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor, vertexShader: 'varying float k;void main(){k=step(.001,position.z);gl_Position=vec4(position.xy,0.,1.);gl_PointSize=max(2.,position.z);}', fragmentShader: 'varying float k;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(k*smoothstep(1.,.35,r)),1.);}'}), dots = new T.Points(g, m); dots.frustumCulled = false; scene.add(dots); hall.trail.value = map.texture
  const w = new Float32Array(3), cloth = new T.Points(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(w, 3)), new T.ShaderMaterial({transparent: true, depthTest: false, depthWrite: false, vertexShader: m.vertexShader, fragmentShader: 'varying float k;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(0.,0.,0.,.55*smoothstep(1.,.8,r));}'})), wiped = new T.Scene(); cloth.frustumCulled = false; wiped.add(cloth)
  const into = job => { const was = renderer.getRenderTarget(), auto = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(map); job(); renderer.setRenderTarget(was); renderer.autoClear = auto }
  return {
    clear: () => into(() => { renderer.setClearColor(0, 0); renderer.clear() }),
    // Mavis wipes it up again.
    wipe(x, z, r) { w[0] = (x - HALL.x0) / (HALL.x1 - HALL.x0) * 2 - 1; w[1] = 1 - (z - HALL.z0) / (HALL.z1 - HALL.z0) * 2; w[2] = r * 2 * perM; cloth.geometry.attributes.position.needsUpdate = true; into(() => renderer.render(wiped, eye)) },
    add(sim, wet) {
      let n = 0; const dot = (x, y, z, r) => { p[n++] = (x - HALL.x0) / (HALL.x1 - HALL.x0) * 2 - 1; p[n++] = 1 - (z - HALL.z0) / (HALL.z1 - HALL.z0) * 2; p[n++] = y < r * 1.6 + .012 ? r * 2.3 * perM : 0 }
      for (let k = 0; k < 8; k++) for (let i = 2; i < 24; i += 2.5) { const j = (k * 24 + (i | 0)) * 3, r = (.0345 * (1 - i / 23) + .003) * (.45 + .75 * wet); dot(sim.P[j], sim.P[j + 1], sim.P[j + 2], r) } dot(sim.b[0], sim.b[1] - .06, sim.b[2], .07 * (.4 + .6 * wet)); while (n < N * 3) p[n++] = 0
      g.attributes.position.needsUpdate = true; into(() => renderer.render(scene, eye))
    }
  }
}
