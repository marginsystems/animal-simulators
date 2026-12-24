// Things that break. The seams are there from the start: every piece owns the points nearest to its seed, so before the
// blow the parts fit exactly and nothing has to be swapped. After it each part flies on its own, worked out in the shader.
import * as T from 'three'
import {soak} from './water.js'
import {random} from './film.js'
const MAX = 14
export function breakable(geometry, look, {pieces = 11, material = {}, slices = null} = {}) {
  let g = geometry.index ? geometry.toNonIndexed() : geometry; const p = g.attributes.position, nr = g.attributes.normal, uv = g.attributes.uv, box = new T.Box3().setFromBufferAttribute(p), size = box.getSize(new T.Vector3()), mid = box.getCenter(new T.Vector3()), seeds = []
  while (seeds.length < pieces) { const i = Math.floor(random() * p.count), s = new T.Vector3().fromBufferAttribute(p, i).lerp(mid, .12); if (seeds.every(o => o.distanceTo(s) > size.length() * .5 / Math.cbrt(pieces) * (1 - seeds.length * .03) * .7) || random() < .04) seeds.push(s) }
  const P = [], N = [], U = [], K = [], a = [new T.Vector3(), new T.Vector3(), new T.Vector3()], order = []
  for (let i = 0; i < p.count; i += 3) {
    const own = new Set(); for (let j = 0; j < 3; j++) { a[j].fromBufferAttribute(p, i + j) } const edge = Math.max(a[0].distanceTo(a[1]), a[1].distanceTo(a[2]), a[2].distanceTo(a[0]))
    const c = a[0].clone().add(a[1]).add(a[2]).multiplyScalar(1 / 3), d = seeds.map(s => s.distanceTo(c)), least = Math.min(...d); d.forEach((x, k) => { if (x < least + edge * 1.35 + .05) own.add(k) })
    for (const k of own) for (let j = 0; j < 3; j++) { P.push(a[j].x, a[j].y, a[j].z); N.push(nr.getX(i + j), nr.getY(i + j), nr.getZ(i + j)); U.push(uv ? uv.getX(i + j) : 0, uv ? uv.getY(i + j) : 0); K.push(k) }
  }
  g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setAttribute('chunk', new T.Float32BufferAttribute(K, 1))
  const u = {seeds: {value: Array.from({length: MAX}, (_, i) => seeds[i] || new T.Vector3(99, 99, 99))}, flyV: {value: Array.from({length: MAX}, () => new T.Vector3())}, flyW: {value: Array.from({length: MAX}, () => new T.Vector4(1, 0, 0, 0))}, age: {value: 0}, crack: {value: 0}, floorY: {value: -1}, gone: {value: 0}}
  const vhead = `attribute float chunk;varying float vChunk;varying vec2 vUv0;uniform vec3 seeds[${MAX}],flyV[${MAX}];uniform vec4 flyW[${MAX}];uniform float age,floorY,gone;
  mat3 spin(vec3 a,float t){float c=cos(t),s=sin(t),o=1.-c;return mat3(o*a.x*a.x+c,o*a.x*a.y+a.z*s,o*a.x*a.z-a.y*s,o*a.x*a.y-a.z*s,o*a.y*a.y+c,o*a.y*a.z+a.x*s,o*a.x*a.z+a.y*s,o*a.y*a.z-a.x*s,o*a.z*a.z+c);}`
  // Water brakes them: the way travelled runs out, then they sink and lie down.
  const vmain = `vChunk=chunk;vUv0=uv;if(age>0.){int i=int(chunk+.5);vec3 s=seeds[i];float go=(1.-exp(-age*3.4))/3.4;mat3 R=spin(normalize(flyW[i].xyz),flyW[i].w*go*3.);vec3 c=s+flyV[i]*go*3.4;c.y-=.75*max(0.,age-.10)*max(0.,age-.10)/(1.+age*.9);float low=floorY+.03;c.y=max(c.y,min(low,s.y));transformed=(R*(position-s))*(1.-gone)+c;}`
  const nmain = `#include <beginnormal_vertex>\nif(age>0.){int i=int(chunk+.5);objectNormal=spin(normalize(flyW[i].xyz),flyW[i].w*(1.-exp(-age*3.4))/3.4*3.)*objectNormal;}`
  const head = `varying float vChunk;varying vec2 vUv0;uniform vec3 seeds[${MAX}];uniform float crack,age;`
  const cut = `vec3 jag=vLocal+(vec3(vn(vLocal*17.),vn(vLocal*17.+7.),vn(vLocal*17.+13.))-.5)*.075+(vec3(vn(vLocal*47.),vn(vLocal*47.+7.),vn(vLocal*47.+13.))-.5)*.022;float d0=9.,d1=9.;int who=0;for(int i=0;i<${pieces};i++){float d=distance(jag,seeds[i])+.0;if(d<d0){d1=d0;d0=d;who=i;}else if(d<d1)d1=d;}if(who!=int(vChunk+.5))discard;float seamd=d1-d0+.006*(vn(vLocal*60.)-.5);`
  const mat = soak(new T.MeshPhysicalMaterial({color: '#fff', roughness: .3, clearcoat: .7, clearcoatRoughness: .2, side: T.DoubleSide, ...material}), {...look, vhead: vhead + (look.vhead || ''), vmain, head: head + (look.head || ''), uniforms: {...u, ...(look.uniforms || {})}, color: cut + (look.color || '') + `diffuseColor.rgb*=1.-crack*.9*smoothstep(.012,.0,seamd);{float brk=step(.0001,age)*smoothstep(.016,.004,seamd);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.92,.86,.76),brk);}if(!gl_FrontFacing){float pv=dot(normalize(vNormal),normalize(vViewPosition));diffuseColor.rgb=mix(vec3(.86,.78,.72),.6+.35*cos(6.28*(pv*1.3+vec3(0.,.33,.67))+vLocal.y*5.),.28);}`})
  const was = mat.onBeforeCompile; mat.onBeforeCompile = s => { was(s); s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', nmain) }
  const depth = new T.MeshDepthMaterial({depthPacking: T.RGBADepthPacking, side: T.DoubleSide}); depth.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + vhead).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vmain) }
  const mesh = new T.Mesh(g, mat); mesh.customDepthMaterial = depth; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; const v = new T.Vector3(), q = new T.Quaternion()
  return Object.defineProperties(mesh, Object.getOwnPropertyDescriptors({
    // `from` is where the club landed and `push` where it was going, both in the world
    burst(from, push, power = 1) { mesh.updateWorldMatrix(true, false); mesh.getWorldQuaternion(q).invert(); const f = mesh.worldToLocal(from.clone()), d = push.clone().applyQuaternion(q), scale = size.length(); seeds.forEach((s, i) => { v.copy(s).sub(f); const far = v.length() / scale; v.normalize().multiplyScalar(.55).add(d.clone().multiplyScalar(.7)).multiplyScalar((.5 + .7 * random()) * power * (1.2 - .5 * far)).add(new T.Vector3((random() - .5) * .9, .05 + random() * .45, (random() - .5) * .5)); u.flyV.value[i].copy(v).multiplyScalar(1.15); u.flyW.value[i].set(random() - .5, random() - .5, random() - .5, 6 + random() * 12) }); u.age.value = 1e-4 },
    get age() { return u.age.value }, set age(x) { u.age.value = x }, set crack(x) { u.crack.value = x }, set gone(x) { u.gone.value = x }, set floor(y) { u.floorY.value = y }, mend() { u.age.value = 0; u.crack.value = 0; u.gone.value = 0 }
  }))
}
