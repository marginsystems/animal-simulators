// Everything in the water that is not solid: bubbles, specks, puffs of sand, the torn water behind a club and its flash.
import * as T from 'three'
import {TANK, shared, soak, WATER, NOISE} from './water.js'
import {random} from './film.js'
import {ground} from './tank.js'
const face = `vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),U=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);`
function cloud(cap, extra, vertex, fragment, options = {}) {
  const g = new T.InstancedBufferGeometry(), p = new T.PlaneGeometry(2, 2), data = new Float32Array(cap * 4), more = new Float32Array(cap * 4); g.index = p.index; g.setAttribute('position', p.attributes.position); const a = new T.InstancedBufferAttribute(data, 4), b = new T.InstancedBufferAttribute(more, 4); g.setAttribute('at', a); g.setAttribute('more', b); g.instanceCount = 0
  const m = new T.Mesh(g, new T.ShaderMaterial({uniforms: {...shared, ...extra}, transparent: true, depthWrite: false, ...options, vertexShader: `attribute vec4 at,more;varying vec2 p;varying vec4 vM;varying vec3 vWorldP;uniform float time;void main(){${face}p=position.xy;vM=more;vec3 c=at.xyz;float s=at.w;vec2 e=p;${vertex}vec3 w=c+(R*e.x+U*e.y)*s;vWorldP=w;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`, fragmentShader: `varying vec2 p;varying vec4 vM;varying vec3 vWorldP;${WATER}${NOISE}void main(){${fragment}}`})); m.frustumCulled = false
  return {mesh: m, data, more, set(n) { g.instanceCount = n; a.needsUpdate = b.needsUpdate = true }}
}
export function createFx({coarse = false} = {}) {
  const group = new T.Group(), CAP = coarse ? 160 : 300, list = []
  const bub = cloud(CAP, {}, '', `float r2=dot(p,p);if(r2>1.)discard;float z=sqrt(max(0.,1.-r2));vec3 n=vec3(p,z);float rim=pow(max(0.,1.-z),2.2);vec3 c=vec3(.55,.95,1.)*rim*.9+vec3(1.6,1.9,1.8)*(smoothstep(.16,.08,length(p-vec2(-.25,.55)))+.35*smoothstep(.2,.1,length(p-vec2(.35,-.5))))+vec3(1.,.5,.2)*.25*smoothstep(.5,1.,-p.y)*rim;float a=clamp(rim*.8+.05+dot(c,vec3(.2)),0.,1.);gl_FragColor=vec4(dimmed(c,vWorldP),a);`); bub.mesh.renderOrder = 8; group.add(bub.mesh)
  const add = (x, y, z, r, vx = 0, vy = 0, vz = 0) => { if (list.length < CAP) list.push({x, y, z, r, vx, vy, vz, s: random() * 9, t: 0}) }
  // specks that hang in the light
  const M = coarse ? 140 : 320, motes = cloud(M, {}, `c=at.xyz+vec3(sin(time*.11+at.w*9.)*.3,mod(time*.012*(1.+at.w)+at.y,3.4)-at.y,cos(time*.09+at.w*7.)*.3);s=.0035+.006*more.x;`, `float r=length(p);if(r>1.)discard;gl_FragColor=vec4(vec3(.7,.9,.85)*(.25+1.4*causticAt(vWorldP))*exp(-through(vWorldP)*.25),smoothstep(1.,.2,r)*.42);`, {blending: T.AdditiveBlending})
  for (let i = 0; i < M; i++) { motes.data.set([(random() * 2 - 1) * TANK.x, .1 + random() * 3, (random() * 2 - 1) * TANK.z * .95, random()], i * 4); motes.more.set([random() ** 3, 0, 0, 0], i * 4) } motes.set(M); group.add(motes.mesh)
  // sand stirred up
  const puffs = [], PC = 48, puff = cloud(PC, {}, '', `float r=length(p);float n=fbm(vec3(p*1.7+vM.y*9.,vM.x*.8));float a=smoothstep(1.,.15,r+.55*(n-.5))*vM.z*(.35+.9*n);gl_FragColor=vec4(dimmed(vec3(.55,.46,.34)*(.55+.5*n)*vM.w,vWorldP),a);`); puff.mesh.renderOrder = 4; group.add(puff.mesh)
  const dust = (x, y, z, n = 5, s = .2, pushX = 0, pushZ = 0) => { for (let i = 0; i < n && puffs.length < PC; i++) puffs.push({x: x + (random() - .5) * .1, y, z: z + (random() - .5) * .1, vx: pushX + (random() - .5) * .8, vy: .15 + random() * .3, vz: pushZ + (random() - .5) * .8, s: s * (.5 + random() * .7), t: 0, life: .9 + random() * .9, seed: random()}) }
  // ---- the bubble that the club tears open
  const bu = {...shared, size: {value: 0}, wild: {value: 0}, dirn: {value: new T.Vector3(0, 0, 1)}, heat: {value: 0}}
  const LUMP = `uniform float size,wild,time,heat;uniform vec3 dirn;varying vec3 vL;${NOISE}float lump(vec3 n){return .74+.42*vn(n*1.6+wild*1.3)+.13*vn(n*3.1+wild*2.)+.02*vn(n*6.5+wild*3.)-.16*pow(abs(dot(n,dirn)),2.);}`
  // It bends what is behind it, like any bubble: the picture behind is taken first and looked up through the surface.
  const cav = new T.Mesh(new T.IcosahedronGeometry(1, coarse ? 16 : 28), soak(new T.MeshPhysicalMaterial({color: '#f2ffff', roughness: .03, transmission: coarse ? 0 : 1, transparent: coarse, opacity: coarse ? .5 : 1, ior: 1.30, thickness: .22, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 2.4, iridescence: .6, iridescenceIOR: 1.3}), {uniforms: bu,
    vhead: LUMP.replace('uniform float size,wild,time,heat', 'uniform float size,wild,heat'), vmain: `{vec3 n=normalize(position);float e=.03;vec3 t=normalize(cross(n,vec3(.3,1.,.2))),b=cross(n,t),p0=n*lump(n),p1=normalize(n+t*e),p2=normalize(n+b*e);p1*=lump(p1);p2*=lump(p2);vL=n;transformed=p0*size;vNormal=normalize(normalMatrix*cross(p1-p0,p2-p0));}`,
    head: 'varying vec3 vL;uniform float wild,heat;', color: 'float froth=smoothstep(.60,.80,fbm(vL*6.+wild*2.));float bump=.0009*vn(vL*13.+wild*4.);', normal: 'normal=bumped(normal,-vViewPosition,bump,1.);',
    glow: 'float fr=pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),2.2);totalEmissiveRadiance+=vec3(.70,1.,1.)*fr*1.1+vec3(.75,.92,.95)*froth*fr*.35+vec3(.7,.85,1.)*heat*3.;'})); cav.visible = false; cav.renderOrder = 9; cav.frustumCulled = false; group.add(cav)
  const flash = cloud(3, {}, '', `float r=length(p);if(r>1.)discard;float a=atan(p.y,p.x);float star=pow(max(0.,1.-r),3.)*(1.+.8*pow(abs(cos(a*3.+vM.y)),18.))+exp(-r*r*60.)*3.;float ring=smoothstep(.035,.0,abs(r-vM.z))*step(.01,vM.z)*.7*(1.-vM.z);gl_FragColor=vec4((vec3(.62,.80,1.)*star*vM.x*6.+vec3(.7,.95,1.)*ring*vM.w)*smoothstep(1.,.8,r),1.);`, {blending: T.AdditiveBlending, depthTest: false}); flash.mesh.renderOrder = 12; group.add(flash.mesh)
  const st = {flash: 0, ring: 0, ringOn: 0, seed: 0, at: new T.Vector3()}
  function update(dt, clock) {
    let n = 0; for (let i = list.length - 1; i >= 0; i--) { const b = list[i]; b.t += dt; const rise = .55 + b.r * 9; b.vy += (rise - b.vy) * Math.min(1, dt * 5); b.vx *= Math.exp(-dt * 3); b.vz *= Math.exp(-dt * 3); b.x += (b.vx + Math.sin(b.t * 9 + b.s) * .06) * dt; b.z += (b.vz + Math.cos(b.t * 8 + b.s) * .06) * dt; b.y += b.vy * dt; if (b.y > TANK.top - .02 || Math.abs(b.x) > TANK.x || Math.abs(b.z) > TANK.z) { list[i] = list[list.length - 1]; list.pop() } }
    for (const b of list) { bub.data.set([b.x, b.y, b.z, b.r], n * 4); n++ } bub.set(n)
    n = 0; for (let i = puffs.length - 1; i >= 0; i--) { const q = puffs[i]; q.t += dt; if (q.t > q.life) { puffs.splice(i, 1); continue } const k = Math.exp(-dt * 2.6); q.vx *= k; q.vz *= k; q.vy = q.vy * k - .10 * dt; q.x += q.vx * dt; q.y = Math.max(ground(q.x, q.z) + .03, q.y + q.vy * dt); q.z += q.vz * dt }
    for (const q of puffs) { const f = q.t / q.life; puff.data.set([q.x, q.y, q.z, q.s * (.5 + 1.5 * Math.sqrt(f))], n * 4); puff.more.set([q.t, q.seed, Math.min(1, f * 14) * (1 - f) ** 1.3 * .75, 1], n * 4); n++ } puff.set(n)
    flash.data.set([st.at.x, st.at.y, st.at.z, .62], 0); flash.more.set([st.flash, st.seed, st.ring, st.ringOn], 0); flash.set(st.flash > .01 || st.ringOn > .01 ? 1 : 0)
  }
  return {group, add, dust, cav, bu, st, update, list, motes: motes.mesh, reset() { list.length = puffs.length = 0; Object.assign(st, {flash: 0, ring: 0, ringOn: 0}); cav.visible = false }}
}
