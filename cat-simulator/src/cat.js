// The cat. Head, ears, eyes, nose, whiskers, a sitting body, a tail and two paws, all from distance functions and
// strands, in centimetres. It knows nothing of the room.
import * as T from 'three'
import {V, clamp, damp, dice, mix, noise3, ss, tube} from './util.js'
import {ball, carve, egg, limb, melt, mesh, scatter} from './sdf.js'
import {fur, newWrist, tonedGLSL, tuckGLSL, twin, wrist, wristGLSL, wristed} from './fur.js'
import {COATS, dyer, gaps, lips, mouth} from './coats.js'
import {EYE, NOSE, SINK, lidAt, lidGLSL, lids} from './lids.js'
import {bounceGLSL, field, lit} from './light.js'
import {noiseGLSL} from './util.js'

const {abs, max, min, hypot, PI} = Math, up = V(0, 1, 0)
const headAt = (x, y, z) => {
  const X = abs(x); let d = egg(x, y - .7, z + 1.45, 4.0, 2.95, 4.1)
  d = melt(d, egg(X - 2.35, y + .95, z + .05, 1.95, 1.75, 2.2), 1.5)
  d = melt(d, egg(x, y + 1.75, z - .6, 2.0, 1.15, 2.4), 1.1)
  d = melt(d, egg(x, y + 1.35, z - 2.5, 1.45, 1.05, 1.65), .8)
  d = melt(d, limb(x, y, z, 0, 2.3, .85, 0, -.42, 3.5, 1.0, .5), .8)
  d = melt(d, egg(X - 1.8, y - 1.9, z - .55, 1.5, .72, 1.35), .8)
  d = melt(d, egg(X - 2.35, y - .45, z - .35, 1.2, 1.5, 1.75), 1.1)
  d = melt(d, limb(X, y, z, 2.2, 1.5, -1.0, 2.5, 2.3, -1.15, 1.5, .95), .7)
  const e = ball(X - EYE.x, y - EYE.y, z - EYE.z, 0); d = carve(d, e - EYE.r - .16, .45); d = melt(d, e - EYE.r - .09, .3)
  d = melt(d, egg(X - .84, y + 1.42, z - 3.2, 1.08, .76, 1.0), .14)
  d = melt(d, egg(x, y + 2.28, z - 2.62, .70, .46, .82), .16)
  d = melt(d, egg(x, y + .62, z - 3.95, .44, .34, .4), .28)
  d = carve(d, limb(x, y, z, 0, -1.02, 4.48, 0, -1.8, 4.25, .07, .17), .2)
  return melt(d, limb(x, y, z, 0, -.8, -2.4, 0, -3.4, -2.5, 2.9, 2.7), 1.8)
}
// A soft triangle, flat in front, with a groove down the middle and two nostrils like commas whose tails run out to the sides.
const noseAt = (x, y0, z0) => {
  const X = abs(x), y = y0 - NOSE.y, z = z0 - NOSE.z; let d = egg(X - .13, y + .30, z - 3.86, .40, .25, .32); d = melt(d, egg(x, y + .48, z - 3.90, .30, .27, .29), .18); d = melt(d, egg(x, y + .72, z - 3.94, .15, .20, .22), .16); d = melt(d, egg(X - .40, y + .37, z - 3.78, .165, .165, .26), .10)
  d = carve(d, limb(X, y, z, .19, -.475, 4.21, .31, -.445, 4.10, .060, .040), .05); d = carve(d, limb(X, y, z, .31, -.445, 4.10, .50, -.325, 3.92, .036, .012), .04); return carve(d, limb(x, y, z, 0, -.40, 4.25, 0, -1, 4.20, .016, .040), .07)
}
const y0 = p => p.y > 13 && p.z > -3
const TAIL = [[1, 7, -13], [6, 3.2, -14.5], [10.8, 2, -9], [11.4, 1.9, -2], [9.2, 1.8, 4.5], [5, 1.8, 9.2], [0, 1.8, 10.6], [-3.6, 1.9, 9.9]]
const FRIGHT = [[1, 7, -13], [1.5, 4.5, -17], [2, .5, -21.5], [1.6, -4, -25.5], [.4, -8.5, -27.6], [-1.4, -12.4, -27], [-2.8, -14.6, -24.4]]
const bodyAt = (x, y, z) => {
  const X = abs(x); let d = egg(x, y - 8.2, z + 6.5, 7.6, 8, 8.4)
  d = melt(d, limb(x, y, z, 0, 10, -5.5, 0, 19, -1.4, 6.6, 4.6), 3); d = melt(d, egg(x, y - 15.8, z - 1.6, 5, 6.2, 4.4), 2)
  d = melt(d, limb(x, y, z, 0, 18, -1, 0, 26.2, .4, 4.2, 3), 2.4); d = melt(d, egg(X - 4.3, y - 15.8, z - .6, 2.7, 5.2, 3.6), 2.4)
  d = melt(d, limb(X, y, z, 2.7, 13.5, 3, 2.35, 2.2, 5.2, 2.3, 1.45), 1.3); d = melt(d, egg(X - 2.4, y - 1.25, z - 6.2, 1.65, 1.2, 2), .8)
  for (let i = 0; i < 4; i++) d = melt(d, egg(X - 1.35 - i * .7, y - .85, z - 7.55 - (i === 1 || i === 2 ? .38 : 0), .46, .72, .85), .22)
  d = melt(d, egg(X - 6.1, y - 6, z + 2.6, 2.9, 5.6, 5.8), 1.6); d = melt(d, egg(X - 6.6, y - 1.25, z - 2.4, 1.5, 1.2, 3.2), 1.2); return d
}
// A foreleg that points along +z, sole down, shaped after photographs of standing cats. The leg is an even column, and the paw on it is only a
// quarter wider: one round dome with a steep front. The toes are hardly shapes of their own. They show as a slightly scalloped
// edge, the middle two ahead, and as three short fine lines over the front. Made separate, they are fingers, and the paw is a hand.
const LEG = 17, TOES = [-1.12, -.41, .41, 1.12].map((x, i) => i % 3 ? {x, y: -.24, z: 1.12, w: .56, h: .74, l: .92} : {x, y: -.32, z: .58, w: .56, h: .66, l: .90})
const pawAt = (x, y, z) => {
  let d = limb(x, y, z, 0, .35, -LEG, 0, .3, -12.5, 1.9, 1.56); d = melt(d, limb(x, y, z, 0, .3, -12.5, 0, .2, -7, 1.56, 1.22), 1.2); d = melt(d, limb(x, y, z, 0, .2, -7, 0, .1, -2.6, 1.22, 1.08), .8)
  d = melt(d, egg(x, y + .02, z + .35, 1.5, 1.04, 2.0), .9); let toes = 9; for (const t of TOES) toes = melt(toes, egg(x - t.x, y - t.y, z - t.z, t.w, t.h, t.l), .22); d = melt(d, toes, .45)
  d = carve(d, limb(x, y, z, 0, .10, 2.2, 0, .82, .75, .10, .02), .16); return carve(d, limb(abs(x), y, z, .82, -.02, 1.85, .76, .66, .42, .10, .02), .16)
}
const beanAt = (x, y, z) => { let d = egg(x, y + .94, z + .46, .64, .35, .54); d = melt(d, egg(abs(x) - .60, y + .92, z + .86, .42, .33, .44), .22); d = melt(d, egg(x, y + .92, z + 1.0, .42, .33, .42), .18); for (const t of TOES) d = min(d, egg(x - t.x * .97, y + .76, z - t.z - t.l + 1.06, .37, .35, .50)); return d }

// Skin under the fur, in the colour of the coat's roots, so gaps between hairs show nothing strange.
const bending = (m, own) => { const old = m.onBeforeCompile, key = m.customProgramCacheKey(); m.onBeforeCompile = s => { old(s); Object.assign(s.uniforms, own); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec3 lift,key,keyAt;uniform float calm;${tonedGLSL}`).replace('irradiance+=bounce(wp,inverseTransformDirection(normal,viewMatrix));', '{vec3 wn=inverseTransformDirection(normal,viewMatrix);float own=calm*smoothstep(.64,.34,(diffuseColor.r-diffuseColor.b)/max(diffuseColor.r,1e-4))*smoothstep(.02,.15,diffuseColor.r);irradiance+=lift*toned(bounce(wp,wn),own)+toned(key,own)*clamp(dot(wn,keyAt)*.72+.28,0.,1.);}'); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + wristGLSL).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal=wristTurn(objectNormal,position.z);').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed=wristed(transformed);') }; m.customProgramCacheKey = () => key + 'wrist'; return m }
const tucking = m => { const old = m.onBeforeCompile, key = m.customProgramCacheKey(); m.onBeforeCompile = s => { old(s); s.uniforms.tuck = wrist.tuck; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + tuckGLSL).replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed=tucked(transformed);') }; m.customProgramCacheKey = () => key + 'tuck'; return m }
function skin(face) {
  return lit(new T.MeshStandardMaterial({vertexColors: true, roughness: .9}), {key: 'skin' + face, uniforms: lids, head: face ? 'varying float vLid;varying vec3 vHead;' + lidGLSL : '',
    vertex: face ? lidGLSL + 'varying vec3 vHead;//headvHead=position;transformed.z-=lidSink(position);' : '', colour: face ? 'float e=lidAt(vHead);if(e<0.)discard;diffuseColor.rgb=mix(rimTint,diffuseColor.rgb,smoothstep(.02,.075,e-.008*(1.-open*(vHead.x>0.?1.-wink:1.))));diffuseColor.rgb*=lidShade(vHead)*(1.+.7*lidOn(vHead));' : '', gloss: face ? 'float e=lidAt(vHead);roughnessFactor=mix(.28,.95,smoothstep(.03,.12,e));' : ''})
}
export function createCat({phone = false, tick = async () => {}} = {}) {
  const r = dice(5), many = n => Math.round(n * (phone ? .36 : 1)), wide = phone ? 1.7 : 1, dyes = [], cat = {coat: 'orange', parts: {}}
  const rimTint = {value: new T.Color('#2a1510')}, faceSkin = skin(1), bodySkin = skin(0)
  { const old = faceSkin.onBeforeCompile; faceSkin.onBeforeCompile = s => { old(s); s.uniforms.rimTint = rimTint; s.fragmentShader = s.fragmentShader.replace('varying float vLid;', 'uniform vec3 rimTint;') } }
  const dyeSkin = (g, part, long, shade = .55) => dyes.push(d => { const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color ?? new T.BufferAttribute(new Float32Array(p.count * 3), 3), P = V(), N = V(), a = new T.Color(), b = new T.Color(), f = d(part, long); for (let i = 0; i < p.count; i++) { P.fromBufferAttribute(p, i); N.fromBufferAttribute(n, i); f(P, N, .5, a, b); c.setXYZ(i, b.r * shade, b.g * shade, b.b * shade) } g.setAttribute('color', c); c.needsUpdate = true })
  const flat = (v, n) => v.addScaledVector(n, -v.dot(n))
  const solid = (g, m) => { const o = new T.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o }
  const lean = V(), tip = V()

  function buildHead() {
    const head = new T.Group(), g = mesh(headAt, [-5.2, -7, -6.4], [5.2, 4.6, 5.2], phone ? .17 : .135); dyeSkin(g, 0); head.add(solid(g, faceSkin))
    const coat = fur(many(98000), hair => scatter(g, many(98000), r, (p, n) => {
      const X = abs(p.x), dn = hypot(p.x, p.y + .45 - NOSE.y, p.z - 3.75 - NOSE.z), lid = lidAt(p.x, p.y, p.z); if (noseAt(p.x, p.y, p.z) < .02) return
      if (lid < .03 && lidAt(p.x, p.y, p.z, 0) < .05) return
      let len = mix(.1, .34, ss(.5, 2.4, dn)); len = mix(len, .62, ss(1.9, 3.2, p.y) * ss(3, 1, p.z)); len = mix(len, mix(1.1, 2.7, ss(.4, -2, p.y)), ss(2.6, 3.8, X) * ss(2.2, .2, p.z)); len = mix(len, 1.9, ss(-1.5, -3.2, p.y) * ss(2.2, .2, p.z)); len = mix(len, 1.7, ss(-1, -3, p.z)); const tuft = ss(1.0, 1.7, X) * ss(4.0, 3.3, X) * ss(2.0, 2.7, p.y) * ss(-1.4, -.4, p.z) * ss(2.0, 1.0, p.z); len = mix(len, 1.25, tuft); len *= mix(.5, 1, ss(.04, .5, lid)) * mix(.3, 1, ss(.04, .4, mouth(p.x, p.y, p.z)))
      lean.set(p.x, p.y + .62, p.z - 4.2); if (p.z > 1.4 && p.y > -.5) lean.set(p.x * .8, (p.y + .6) * 1.05, -1.2); if (p.y < -.5) lean.y -= .9 * ss(-.5, -2, p.y); if (X > 2) lean.y -= 1.2 * ss(2, 3.4, X)
      if (tuft > 0) lean.lerp(tip.set(p.x * .05, 3.2, -1.1), tuft) // in front of the ears it runs up into them
      flat(lean, n).normalize(); const cx = noise3(p.x * 2.6, p.y * 2.6, p.z * 2.6) - .5, cy = noise3(p.x * 2.6 + 20, p.y * 2.6, p.z * 2.6 + 7) - .5, cl = .35 + .75 * ss(.4, 1.2, len); lean.x += (r() - .5) * .3 + cx * cl; lean.y += (r() - .5) * .3 + cy * cl; lean.z += (r() - .5) * .3; lean.multiplyScalar(1.35); const guard = r() < .06 ? 1.25 : 1; lean.multiplyScalar(mix(1.75, 1, ss(.25, .8, len)))
      hair(p, n, lean, len * guard * (.6 + r() * .6), (.019 + .012 * ss(.5, 1.6, len)) * wide * (.7 + r() * .6))
    }, (x, y, z) => (z > 0 ? 1.35 : z > -2.5 ? .6 : .28) * (y < -3 ? .7 : 1) * (z > 2.4 ? 1.5 : 1)), r, {face: true}); dyes.push(d => coat.userData.dye(d(0))); head.add(coat); cat.parts.headFur = coat
    // Nose leather.
    const leather = lit(new T.MeshPhysicalMaterial({color: '#c9776a', roughness: .5, clearcoat: .35, clearcoatRoughness: .42}), {key: 'nose', colour: `vec2 q=lp.xy*22.;float n=vn(q)*.6+vn(q*2.1)*.4;diffuseColor.rgb*=.72+.45*n;float along=clamp((abs(lp.x)-.185)/.29,0.,1.);vec2 h=vec2(abs(lp.x)-.185-.29*along,lp.y-(${(-.485 + NOSE.y).toFixed(3)})-.045*along-.115*along*along);float hole=smoothstep(mix(.082,.022,along),mix(.040,.004,along),length(h)),groove=smoothstep(.05,.0,abs(lp.x))*smoothstep(${(-.38 + NOSE.y).toFixed(2)},${(-.52 + NOSE.y).toFixed(2)},lp.y),rim=smoothstep(.42,.60,abs(lp.x))+smoothstep(${(-.22 + NOSE.y).toFixed(2)},${(-.08 + NOSE.y).toFixed(2)},lp.y);diffuseColor.rgb*=(1.-.96*hole)*(1.-.40*groove)*(1.-.25*min(rim,1.));`, bump: 'vec2 q=lp.xy*22.;float n=vn(q)*.6+vn(q*2.1)*.4;vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);normal=normalize(normal-(dFdx(n)*normalize(dx)+dFdy(n)*normalize(dy))*.35);'}); cat.leather = leather
    const nose = solid(mesh(noseAt, [-1.05, -1.25 + NOSE.y, 3.0 + NOSE.z], [1.05, .25 + NOSE.y, 4.4 + NOSE.z], phone ? .045 : .032), leather); head.add(nose)
    // Mouth: the dark line where the lips meet.
    const lip = new T.Mesh(mergeLines(), lit(new T.MeshStandardMaterial({color: '#1c0d0a', roughness: .5}), {key: 'lip'})); head.add(lip); cat.lip = lip
    // Whiskers in rows on the pads, and a few above the eyes.
    const wh = fur(80, hair => { for (const s of [-1, 1]) { for (let row = 0; row < 4; row++) for (let k = 0; k < 4 - (row === 3 ? 1 : 0); k++) { const x = s * (.68 + k * .26 + row * .03), y = -1.06 - row * .2 + k * .05; let z = 5.4; while (z > 1 && headAt(x, y, z) > 0) z -= .02; const p = V(x, y, z), n = V(s * (.8 + k * .3), .34 - row * .15 + r() * .16, .8 - k * .28).normalize(); hair(p, n, V(s * (1.0 + r() * .3), -.5 - row * .16 + r() * .3, -.55 - k * .15 - r() * .3), 4.4 + k * 1.15 - row * .3 + r() * 1.8, .034) }
      for (let k = 0; k < 4; k++) { const x = s * (1.75 + k * .2), y = 2.05; let z = 4; while (z > 0 && headAt(x, y, z) > 0) z -= .02; hair(V(x, y, z), V(s * .4, 1, .6).normalize(), V(s * (.35 + k * .15), .75, -.5), 2.4 + r() * 1.3, .02) } } }, r, {seg: 9, cast: false, least: .8, soft: true}); dyes.push(() => { const k = COATS[cat.coat].whisker || 1; wh.userData.dye((p, n, q, a, b) => { a.setRGB(.95 * k, .92 * k, .86 * k); b.setRGB(k, .98 * k, .94 * k) }) }); head.add(wh); cat.parts.whiskers = wh
    // Ears: a rolled sheet, fur outside, skin and long wisps inside.
    cat.ears = [-1, 1].map(s => {
      const ear = new T.Group(), U = 24, W = 22, H = 4.0, pt = (u, v, th) => { const w = 2.15 * Math.pow(1 - max(0, v), .66) * (1 + (v < 0 ? 1.9 : .3) * v) + .02, a = u * mix(1.45, .85, max(0, v)), R = w / 1.1; const hug = ss(.2, 1, u * s) * ss(.5, -.1, v); return V(Math.sin(a) * R * (1 - .30 * hug) + s * .45 * v * v, v * H - .25 * hug, -Math.cos(a) * R * .85 + R * .55 - v * v * .5 + th * Math.cos(a)) }
      const sheet = th => { const p = [], ix = [], n = new T.BufferGeometry(); for (let j = 0; j <= W; j++) for (let i = 0; i <= U; i++) p.push(...pt(i / U * 2 - 1, -.24 + j / W * 1.235, th)); for (let j = 0; j < W; j++) for (let i = 0; i < U; i++) { const a = i + j * (U + 1), b = a + 1, c = a + U + 1, d = c + 1; th < 0 ? ix.push(a, c, b, b, c, d) : ix.push(a, b, c, b, d, c) } n.setAttribute('position', new T.Float32BufferAttribute(p, 3)); n.setIndex(ix); n.computeVertexNormals(); return n }
      const outer = sheet(-.09), inner = sheet(.02), long = p => clamp(p.y / H, 0, 1), side = d => (part, l) => { const f = d(part, l); return (p, n, q, a, b) => f(V(s * abs(p.x) + s, p.y, p.z), n, q, a, b) }
      dyes.push(d => { const D = side(d)(3, long), c = new Float32Array(outer.attributes.position.count * 3), a = new T.Color(), b = new T.Color(), P = V(); for (let i = 0; i < c.length / 3; i++) { P.fromBufferAttribute(outer.attributes.position, i); D(P, up, .5, a, b); c.set([b.r * .55, b.g * .55, b.b * .55], i * 3) } outer.setAttribute('color', new T.BufferAttribute(c, 3)) })
      const inside = lit(new T.MeshStandardMaterial({color: '#d29a86', roughness: .75, side: T.DoubleSide}), {key: 'ear', colour: 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.33))),.35);float in1=length(vec2(lp.x*.9,(lp.y-1.2)*.42)),cup=smoothstep(-.50,.42,lp.z+lp.y*lp.y*.031);diffuseColor.rgb*=(.16+.84*smoothstep(.2,1.7,in1))*mix(vec3(.30,.20,.18),vec3(1.06),cup)*(.8+.3*vn(lp.xy*4.));', final: 'float veins=smoothstep(.12,.0,abs(vn(vec2(lp.x*2.2+sin(lp.y)*.4,lp.y*.8))-.5));outgoingLight+=diffuseColor.rgb*vec3(1.,.26,.13)*(1.-.45*veins)*(.10+glowPower*.35*smoothstep(1.,4.5,lp.y));'}); (cat.inside ??= []).push(inside)
      ear.add(solid(outer, bodySkin), solid(inner, inside))
      const back = fur(many(6500), hair => scatter(outer, many(6500), r, (p, n) => { lean.set(p.x * .1, 1, -.1); flat(lean, n).normalize(); lean.x += (r() - .5) * .3; lean.multiplyScalar(1.5); const v = p.y / H; hair(p, n, lean, mix(1.35, .34, ss(0, .4, v)) * (.6 + r() * .7), .024 * wide) }), r); dyes.push(d => back.userData.dye(side(d)(3, long))); ear.add(back)
      const wisp = fur(many(4600), hair => { for (let i = 0; i < many(4600); i++) { const edge = r() < .52, far = r() < .16, u = edge ? -s * (.99 - r() * r() * .34) : (r() * 2 - 1) * .95, v = edge ? r() ** 1.2 * .86 : r() * .22, p = pt(u, v, .03), n = V(edge ? s * .5 : 0, .5, .8).normalize(); lean.set(edge ? s * (.35 + r() * (far ? 1.7 : .9)) : (r() - .5) * 1.1, .6 + r() * 1.1, (r() - .3) * .7); hair(p, n, lean, (edge ? 1.55 * (1 - v * .68) : 1.45) * (.25 + r() * .85) * (far ? 1.5 : 1), .012 * wide) } }, r); dyes.push(() => { const c = COATS[cat.coat], k = c.points || c.tux || cat.coat === 'black' || c.mottle ? .28 : .9; wisp.userData.dye((p, n, q, a, b) => { a.copy(c.pale).multiplyScalar(k * .42); b.copy(c.pale).multiplyScalar(k * (.86 + .3 * q)) }) }); ear.add(wisp)
      const rim = fur(many(4300), hair => { for (let i = 0; i < many(500); i++) { const u = r() * 2 - 1, v = .86 + r() * .13; hair(pt(u * .96, v, -.02), V(u * .4, .8, -.3 + r() * .7).normalize(), lean.set(u * .8 + (r() - .5) * .5, 1.5, (r() - .45) * .9), .34 + r() * .44, .019 * wide) } // a tuft closes the tip
        for (let i = 0; i < many(3800); i++) { const e = r() < .5 ? -1 : 1, v = e === s ? r() * 1.14 - .15 : r() * .99, p = pt(e * (.99 - r() * .1), v, -.02), n = V(e * .5, .3, .7).normalize(); lean.set(e * (.7 + r() * .7), .9 + r() * .4, .15 + (r() - .5) * .8); if (e === s) lean.y -= 1.6 * ss(.3, 0, v); hair(p, n, lean, mix(mix(1.5, .8, ss(-.1, .25, v)), .42, max(0, v)) * (.4 + r() * r() * 1.3), .017 * wide) } }, r); dyes.push(d => rim.userData.dye(side(d)(3, long))); ear.add(rim)
      ear.position.set(s * 2.42, 2.55, -.9); ear.userData = {s, turn: 0, fold: 0}; head.add(ear); return ear
    })
    head.add(...eyes()); return head
  }
  // Both eyes: a wet ball, the iris a little way below the surface, a slit that opens in the dark.
  const E = {gaze: {value: V(0, 0, 1)}, pupil: {value: .5}, wet: {value: null}, wetTurn: {value: new T.Matrix3()}, headInv: {value: new T.Matrix3()}, shine: {value: 1}, wetPower: {value: 1}}
  function eyes() {
    const g = new T.SphereGeometry(EYE.r, 56, 40), socket = new T.SphereGeometry(EYE.r + .1, 32, 24), dark = lit(new T.MeshStandardMaterial({color: '#1d0c09', roughness: .3, side: T.BackSide}), {key: 'socket'})
    return [-1, 1].flatMap(s => {
      const m = new T.ShaderMaterial({lights: true, uniforms: {...T.UniformsUtils.clone(T.UniformsLib.lights), ...field, ...lids, ...E, inner: {value: new T.Color()}, outer: {value: new T.Color()}, side: {value: s}}, vertexShader: `varying vec3 vP,vN,vW,vH;
        #include <common>
        #include <shadowmap_pars_vertex>
        void main(){vP=normalize(position);vH=(position+vec3(${(s * EYE.x).toFixed(4)},${EYE.y.toFixed(4)},${EYE.z.toFixed(4)}));vec4 worldPosition=modelMatrix*vec4(position,1.);vW=worldPosition.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*worldPosition;vec3 transformedNormal=normalize(mat3(viewMatrix)*vN);
        #include <shadowmap_vertex>
        }`, fragmentShader: `varying vec3 vP,vN,vW,vH;uniform vec3 gaze,inner,outer;uniform float pupil,side,shine,wetPower;uniform samplerCube wet;uniform mat3 wetTurn,headInv;
        #include <common>
        #include <packing>
        #include <lights_pars_begin>
        #include <shadowmap_pars_fragment>
        ${noiseGLSL}${bounceGLSL}${lidGLSL}
        void main(){
          vec3 n=normalize(vN),v=normalize(cameraPosition-vW),g=normalize(gaze+vec3(side*.11,0.,0.)),l=normalize(vP),vl=normalize(headInv*v);
          float e=lidAt(vH);
          vec3 right=normalize(cross(vec3(0.,1.,0.),g)),upv=cross(g,right);
          vec3 rd=refract(-vl,l,1./1.336);float t=(.74-dot(l,g))/min(dot(rd,g),-.08);vec3 q=l+rd*max(t,0.);vec2 u=vec2(dot(q,right),dot(q,upv));
          float rr=length(u),a=atan(u.y,u.x);
          float pw=mix(.045,.56,pupil),ph=mix(.60,.62,pupil),lens=abs(u.x)/max(pw*pow(max(1.-pow(abs(u.y)/ph,mix(1.6,2.,pupil)),0.),mix(1.,.5,pupil)),1e-3);if(abs(u.y)>ph)lens=9.;
          float hole=smoothstep(1.06,.94,lens);
          float fib=vn(vec2(a*22.,rr*5.))*.55+vn(vec2(a*47.+3.,rr*9.))*.45,web=vn(vec2(a*9.,rr*16.));
          float k=smoothstep(.22,.86,rr+.14*(fib-.5));vec3 iris=mix(inner,outer,k)*(.32+1.15*fib*fib+.25*fib)*(.75+.5*web);iris=mix(vec3(dot(iris,vec3(.4,.5,.1))),iris,.82);iris=mix(iris,inner*1.5,smoothstep(.2,.0,lens-1.05)*.35*(1.-hole));
          iris*=1.-.88*smoothstep(.80,.97,rr);
          vec3 up1=normalize(vN);vec3 light=bounce(vW,up1)*.55;
          #if NUM_SPOT_LIGHTS > 0
          IncidentLight hit;getSpotLightInfo(spotLights[0],(viewMatrix*vec4(vW,1.)).xyz,hit);vec3 L=normalize((vec4(hit.direction,0.)*viewMatrix).xyz);
          vec3 Ll=normalize(headInv*L);vec2 across=vec2(dot(Ll,right),dot(Ll,upv));
          // The cornea gathers the light on the far side of the iris.
          float glowSide=.55+.95*smoothstep(-.5,.75,dot(-across,u)/.8);light+=hit.color*RECIPROCAL_PI*(.25+.75*max(dot(n,L),0.))*glowSide*1.3;
          #endif
          vec3 c=iris*light*shine*1.35;c=mix(c,vec3(.0025,.002,.003),hole);
          float shade=smoothstep(-.02,-.26,e);c*=.16+.84*shade;c*=.22+1.0*smoothstep(.60,-.45,l.y);
          // Wet: the room is in it.
          vec3 R=reflect(-v,n);float F=.05+.95*pow(max(0.,1.-max(dot(n,v),0.)),4.);vec3 see=textureLod(wet,wetTurn*R,0.).rgb*mix(1.,.55,hole)*wetPower;
          c+=min(see,vec3(30.))*F*1.05*smoothstep(0.,-.06,e);
          #if NUM_SPOT_LIGHTS > 0
          // One clean light in each eye, as a photographer would want it.
          // Wherever the lamp stands, it shows in both: the cornea bulges, so it never lies further out than half way across the iris.
          {vec3 Hl=normalize(Ll+vl);vec2 spot=vec2(dot(Hl,right),dot(Hl,upv));spot=vec2(clamp(spot.x,-.17,.17),.20+.05*clamp(spot.y*3.,-1.,1.));float d=length(vec2(dot(l,right),dot(l,upv))-spot);c+=hit.color*(.9*smoothstep(.115,.09,d)+.08*smoothstep(.26,.05,d))*smoothstep(-.02,-.1,e)*step(0.,dot(l,g));}
          #endif
          float line=smoothstep(-.05,-.005,e);c=mix(c,vec3(.03,.014,.01),line*.75);c+=see*.02*line;
          gl_FragColor=vec4(c,1.);
        }`})
      const o = new T.Mesh(g, m); o.position.set(s * EYE.x, EYE.y, EYE.z); (cat.eyes ??= []).push(o); const b = new T.Mesh(socket, dark); b.position.copy(o.position); return [o, b]
    })
  }
  function mergeLines() {
    const pts = s => [[0, -1.2], [0, -1.4], ...[.06, .16, .28, .42, .6, .8, 1, 1.2, 1.36].map(x => [x, lips(x)])].map(([x, y]) => { let z = 5; while (z > .5 && headAt(s * x, y, z) > -.01) z -= .02; return V(s * x, y, z + .02) }), list = [-1, 1].map(s => tube(pts(s), .017, 34, 6)), g = list[0], b = list[1], n = g.attributes.position.count, p = new Float32Array(n * 6), q = new Float32Array(n * 6); p.set(g.attributes.position.array); p.set(b.attributes.position.array, n * 3); q.set(g.attributes.normal.array); q.set(b.attributes.normal.array, n * 3)
    const o = new T.BufferGeometry(); o.setAttribute('position', new T.BufferAttribute(p, 3)); o.setAttribute('normal', new T.BufferAttribute(q, 3)); o.setIndex([...g.index.array, ...Array.from(b.index.array, i => i + n)]); return o
  }
  function buildBody() {
    const body = new T.Group(), g = mesh(bodyAt, [-10.5, -.4, -16], [10.5, 30, 9.6], phone ? .5 : .4); dyeSkin(g, 1); body.add(solid(g, tucking(skin(0))))
    const n = many(104000), coat = fur(n, hair => scatter(g, n, r, (p, m) => {
      if (p.y < .25) return; const paw = p.y < 9 && p.z > 1 && abs(p.x) < 5, front = p.z > 0 && p.y > 10; let len = paw ? mix(.45, 1.1, ss(2, 9, p.y)) : p.y < 3 ? .8 : front ? mix(1.6, 2.3, ss(12, 19, p.y)) * mix(1, .85, ss(20, 25, p.y)) : 1.7 * mix(1, .6, ss(18, 25, p.y))
      lean.set(p.x * .06, -1, p.z > 0 ? .12 : -.35); if (p.y < 2.6 && p.z > 3) lean.set(0, -.25, 1); if (front) lean.x += -Math.sign(p.x) * .1 + p.x * .05
      flat(lean, m).normalize(); const clump = noise3(p.x * .7, p.y * .4, p.z * .7) - .5; lean.x += clump * .8 + (r() - .5) * .32; lean.y += (r() - .5) * .32; lean.z += (r() - .5) * .32; lean.multiplyScalar(front ? 1.3 : 1.8); hair(p, m, lean, len * (.65 + r() * .6), (paw || y0(p) ? .028 : .036) * wide * (.7 + r() * .6))
    }, (x, y, z) => (y > 13 && z > -1.5 ? 2.6 : z > -2 ? .95 : .5) * (y < 8 && z > 2 && abs(x) < 5 ? 2 : 1)), r, {paw: 'legs'}); dyes.push(d => coat.userData.dye(d(1))); body.add(coat)
    // Tail, laid round the front paws. And another one that stands up like a bottle brush, for a cat that rides down a tree.
    const tailOf = (points, thick, long, tn) => {
      const curve = new T.CatmullRomCurve3(points.map(p => V(...p))), S = 90, P = curve.getSpacedPoints(S), near = p => { let b = 0, q = 1e9; for (let i = 0; i <= S; i++) { const d = P[i].distanceToSquared(p); if (d < q) { q = d; b = i } } return b }, tg = new T.TubeGeometry(curve, 80, thick, 12); { const p = tg.attributes.position, c = V(); for (let i = 0; i < p.count; i++) { const t = Math.floor(i / 13) / 80, k = t > .94 ? Math.sqrt(max(.02, (1 - t) / .06)) : 1; c.copy(curve.getPointAt(min(1, t))); p.setXYZ(i, c.x + (p.getX(i) - c.x) * k, c.y + (p.getY(i) - c.y) * k, c.z + (p.getZ(i) - c.z) * k) } }
      const along = p => near(p) / S; dyeSkin(tg, 2, along); const tail = fur(tn, hair => scatter(tg, tn, r, (p, m) => { const i = min(S - 1, near(p)); lean.copy(P[i + 1]).sub(P[i]).normalize(); lean.x += (r() - .5) * .4; lean.y += (r() - .5) * .4; lean.z += (r() - .5) * .4; hair(p, m, lean.multiplyScalar(long > 1.5 ? .55 : 1.1), long * (.6 + r() * .6), .045 * wide) }), r); dyes.push(d => tail.userData.dye(d(2, along))); return [solid(tg, bodySkin), tail]
    }
    const calm = tailOf(TAIL, 1.05, 1.35, many(16000)), scared = new T.Group(); scared.add(...tailOf(FRIGHT, 1.15, 1.9, many(16000))); scared.visible = false; body.add(...calm, scared); cat.frighten = on => { scared.visible = on; calm.forEach(o => { o.visible = !on }) }; return body
  }
  // The paws the player sees. Both are the same shape.
  function buildPaws() {
    const g = mesh(pawAt, [-3.2, -3.2, -LEG - 3.2], [3.2, 3.4, 3.2], phone ? .25 : .16), bg = mesh(beanAt, [-1.8, -1.6, -1.8], [1.8, 0, 2.3], .09), long = p => clamp((p.z + LEG) / (LEG + 3), 0, 1); dyeSkin(g, 4, long, .85)
    const n = many(52000), coat = fur(n, hair => scatter(g, n, r, (p, m) => {
      const sole = m.y < -.35 && p.z > -2.3; if (sole && beanAt(p.x, p.y, p.z) < .05) return
      const toe = ss(.2, 1.3, p.z), hand = ss(-9.5, -3, p.z), t = TOES.reduce((a, b) => abs(p.x - a.x) < abs(p.x - b.x) ? a : b), side = (p.x - t.x) / t.w; let len = mix(mix(1.4, .72, ss(-LEG, -7.5, p.z)), .48, hand); len = mix(len, .30, ss(-2, .9, p.z)); if (m.y < -.2 && p.z < -4) len *= 1.25; if (sole) len = .34; len *= (1 - .5 * toe * ss(-.25, -.85, p.y)) * (1 - .5 * gaps(p.x, p.y, p.z))
      // Down the leg, and over every toe outwards from its middle: the dark lines between them are partings, not cuts.
      lean.set(side * .6 * toe, -toe * (m.z > .2 ? 1.0 : .3), 1); if (m.y < -.2 && p.z < -4) lean.y -= .25
      const cl = 1 - toe * .8, cx = noise3(p.x * 1.1, p.y * 1.1, p.z * .7) - .5, cy = noise3(p.x * 1.1 + 9, p.y * 1.1, p.z * .7 + 5) - .5; lean.x += (r() - .5) * .3 + cx * .5 * cl; lean.y += (r() - .5) * .3 + cy * .5 * cl; lean.z += (r() - .5) * .2
      flat(lean, m).normalize().multiplyScalar(mix(2.1, 1.9, hand)); hair(p, m, lean, len * (.55 + r() * .7) * (r() < .05 ? 1.3 : 1), mix(.034, .024, hand) * wide * (.7 + r() * .6))
    }, (x, y, z) => z > -4.5 ? 2.6 : z > -10 ? 1.1 : .8), r, {paw: true}); dyes.push(d => coat.userData.dye(d(4, long))); cat.beans = []
    const horn = lit(new T.MeshStandardMaterial({color: '#efe2cf', roughness: .25, transparent: true, opacity: .92}), {key: 'horn'}), at = V()
    return [-1, 1, -1, 1].map(s => {
      const paw = new T.Group(), own = newWrist(), pads = new T.Mesh(bg), bean = bending(lit(new T.MeshStandardMaterial({color: '#d29a90', roughness: .55}), {key: 'bean', colour: 'diffuseColor.rgb*=.75+.4*vn(lp.xz*9.);'}), own), leg = solid(g, bending(skin(0), own)); leg.customDepthMaterial = bending(new T.MeshDepthMaterial({depthPacking: T.RGBADepthPacking}), own); cat.beans.push(bean); pads.material = bean; paw.add(leg, pads, twin(coat, own))
      const claws = TOES.map(t => { const c = new T.Mesh(clawShape, horn); paw.add(c); return c })
      // Claws come out of the toes as far as `out` says, on top, where the player sees them, and go where the toes go.
      const unsheathe = out => claws.forEach((c, i) => { const t = TOES[i], k = paw.scale.z / paw.scale.x; c.visible = out > .02; wristed(c.position.copy(at.set(t.x, t.y + .30, t.z + t.l - 1.5 + 1.45 * out)), own, k); c.rotation.x = -own.bend.value; c.scale.set(1.2, 1.2, 1.2 / k) })
      paw.userData = {claws, unsheathe, pads, wrist: own, s}; return paw
    })
  }
  const clawShape = (() => { const g = new T.ConeGeometry(.12, 1, 8, 8).translate(0, .5, 0).rotateX(PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i); p.setY(i, p.getY(i) * 1.5 - .5 * z * z) } g.computeVertexNormals(); return g })()

  cat.dress = coat => {
    cat.coat = COATS[coat] ? coat : 'orange'; const c = COATS[cat.coat], d = dyer(cat.coat); dyes.forEach(f => f(d)); cat.leather?.color.set(c.nose); rimTint.value.set(c.rim); cat.inside?.forEach(m => m.color.set(c.ear)); cat.beans?.forEach(m => m.color.set(cat.coat === 'black' || c.points || c.mottle ? '#3b2925' : '#d29a90'))
    cat.eyes?.forEach((e, i) => { const k = i && c.eye2 || c.eye; e.material.uniforms.inner.value.set(k[0]); e.material.uniforms.outer.value.set(k[1]) })
  }
  // What the cat sees of itself: whiskers at both edges of the view. And what only the light sees: its shadow.
  function buildSelf() {
    const w = fur(14, hair => { for (const s of [-1, 1]) for (let k = 0; k < 4; k++) hair(V(s * (2.0 + k * .30), -2.95 - r() * .15, -4.6 - r() * .4), V(s * .5, .9, -.1).normalize(), V(s * 1.5, .16 - k * .22 + r() * .06, -.25 - r() * .2), 4.6 + r() * 1.6, .034) }, r, {seg: 9, cast: false, least: .3, soft: true}); w.userData.dye((p, n, q, a, b) => { a.setRGB(.8, .75, .68); b.setRGB(1, .97, .92) }); cat.vibrissae = w
    const ghost = new T.MeshBasicMaterial({colorWrite: false, depthWrite: false}), shade = new T.Group(), take = (o, to) => o.children.forEach(c => { if (c.isMesh && !c.userData.dye && c.castShadow) { const m = new T.Mesh(c.geometry, ghost); m.castShadow = true; m.position.copy(c.position); to.add(m) } }), hd = new T.Group()
    take(cat.body, shade); take(cat.head, hd); cat.ears.forEach(e => { const g = new T.Group(); g.position.copy(e.position); g.rotation.copy(e.rotation); take(e, g); hd.add(g) }); hd.position.set(0, 27.8, 3.3); shade.add(hd); shade.scale.setScalar(.01); cat.shade = shade; shade.userData.head = hd
  }
  // What the face does by itself. `look` is a direction in the head's own space.
  const face = {look: V(0, 0, 1), gaze: V(0, 0, 1), pupil: .74, wish: .74, blink: 0, next: 2, slow: 0, squint: 0, ears: [0, 0], t: 0, want: V(0, 0, 1)}
  cat.face = face; cat.E = E; cat.lids = lids
  // The shader sinks a shut lid, and the eyeball behind it has to follow in the same picture. So this is called before every picture, not every step.
  cat.seat = () => cat.eyes?.forEach((e, i) => { const shut = 1 - lids.open.value * (i ? 1 - lids.wink.value : 1); e.position.z = EYE.z - (SINK + .04) * shut ** 3 })
  cat.live = (dt, random) => {
    face.t += dt; const k = 1 - Math.exp(-dt * 14); face.gaze.lerp(face.want, k).normalize(); E.gaze.value.copy(face.gaze)
    face.pupil = damp(face.pupil, face.wish, 3, dt); E.pupil.value = face.pupil
    if ((face.next -= dt) < 0 && face.blink <= 0) { face.slow = random() < .4 ? 1 : 0; face.blink = 1; face.next = 3 + random() * 4 }
    if (face.blink > 0) face.blink -= dt / (face.slow ? 1.5 : .22); const b = clamp(face.blink, 0, 1), shut = face.slow ? ss(0, .35, b) * ss(1, .6, b) : Math.sin(b * PI); lids.open.value = face.shut ?? 1 - shut; lids.squint.value = damp(lids.squint.value, face.squint, 4, dt)
    cat.ears?.forEach((e, i) => { const s = e.userData.s, tw = max(0, Math.sin(face.t * .9 + i * 2.6) - .93) * 5; e.userData.turn = damp(e.userData.turn, face.ears[i] + tw * .5, 9, dt); e.rotation.set(-.06 - face.squint * .1, s * (.38 + e.userData.turn * .7), -s * (.34 + .12 * abs(e.userData.turn)), 'YXZ') })
  }
  const inv = new T.Matrix4(); cat.before = head => { inv.copy(head.matrixWorld).invert(); E.headInv.value.setFromMatrix4(inv); const e = E.headInv.value.elements, l = hypot(e[0], e[1], e[2]); for (let i = 0; i < 9; i++) e[i] /= l }
  cat.make = async (mark = () => {}) => { cat.head = buildHead(); mark('head'); await tick(); cat.body = buildBody(); mark('body'); await tick(); cat.paws = buildPaws(); cat.hind = cat.paws.splice(2); await tick(); cat.live(.001, r); buildSelf(); cat.dress(cat.coat); return cat }
  return cat
}
