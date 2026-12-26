// The cat. Head, ears, eyes, nose, whiskers, a sitting body, a tail and two paws, all from distance functions and
// strands, in centimetres. It knows nothing of the room.
import * as T from 'three'
import {createLick} from './lick.js'
import {createIdle} from './idle.js'
import {V, clamp, damp, dice, mix, noise3, ss, tube} from './util.js'
import {ball, carve, egg, limb, melt, mesh, scatter} from './sdf.js'
import {fur, newWrist, tonedGLSL, tuckGLSL, twin, wrist, wristGLSL, wristed} from './fur.js'
import {COATS, dyer, lips, mouth} from './coats.js'
import {LEG, TOES, beanAt, clawGeometry, gaps, notch, padMaps, pawAt} from './paws.js'
import {DROP, EYE, NOSE, SINK, drawn, dropped, lidAt, lidGLSL, lids} from './lids.js'
import {buildCurl} from './curl.js'
import {rigTail} from './tail.js'
import {bounceGLSL, field, lit} from './light.js'
import {noiseGLSL} from './util.js'

const {abs, max, min, hypot, PI} = Math, up = V(0, 1, 0)
// An open eye bulges out of a fold. When it shuts, the lid is no more than a soft hill between brow and cheek: `shut` asks for that surface.
const headAt = (x, y, z, shut) => {
  y = drawn(x, y, z); const X = abs(x); let d = egg(x, y - .7, z + 1.45, 4.0, 3.0, 4.1)
  d = melt(d, egg(x, y - 2.35, z + 1.25, 2.1, 1.58, 2.4), 1.4); d = melt(d, egg(X - 2.35, y + .95, z + .05, 1.95, 1.75, 2.2), 1.5)
  d = melt(d, egg(x, y + 1.75, z - .6, 2.0, 1.15, 2.4), 1.1)
  d = melt(d, egg(x, y + 1.35, z - 2.5, 1.45, 1.05, 1.65), .8)
  d = melt(d, limb(x, y, z, 0, 2.3, .85, 0, -.42, 3.5, 1.0, .5), .8)
  d = melt(d, egg(X - 1.8, y - 1.9, z - .55, 1.5, .72, 1.35), .8)
  d = melt(d, egg(X - 2.35, y - .45, z - .35, 1.2, 1.5, 1.75), 1.1)
  d = melt(d, limb(X, y, z, 2.2, 1.5, -1.0, 2.5, 2.3, -1.15, 1.5, .95), .7)
  const e = ball(X - EYE.x, y - EYE.y, z - EYE.z, 0); if (shut) d = melt(d, e - .92, 1.2); else { d = carve(d, e - EYE.r - .16, .45); d = melt(d, e - EYE.r - .09, .3) }
  d = melt(d, egg(X - .84, y + 1.42, z - 3.2, 1.08, .76, 1.0), .14)
  d = melt(d, egg(x, y + 2.28, z - 2.62, .70, .46, .82), .16)
  d = melt(d, egg(x, y + .62, z - 3.95, .44, .34, .4), .28)
  d = carve(d, limb(x, y, z, 0, -1.02, 4.48, 0, -1.8, 4.25, .07, .17), .2)
  return melt(d, limb(x, y, z, 0, -.8, -2.4, 0, -3.4, -2.5, 2.9, 2.7), 1.8)
}
// Where a place on the lids moves to when the eye shuts, and which way it looks then. Null where nothing changes.
const smoothed = p => {
  if (p.z < -.8 || hypot(abs(p.x) - EYE.x, p.y - EYE.y, p.z - EYE.z) > 2.4) return null; let d = headAt(p.x, p.y, p.z, 1); if (abs(d) < .012) return null; const q = p.clone(), n = V(), h = .05
  for (let i = 0; i < 3; i++) { n.set(headAt(q.x + h, q.y, q.z, 1) - headAt(q.x - h, q.y, q.z, 1), headAt(q.x, q.y + h, q.z, 1) - headAt(q.x, q.y - h, q.z, 1), headAt(q.x, q.y, q.z + h, 1) - headAt(q.x, q.y, q.z - h, 1)).normalize(); q.addScaledVector(n, -d); d = headAt(q.x, q.y, q.z, 1) } return [q, n]
}
// A soft triangle, flat in front, with a groove down the middle and two nostrils like commas whose tails run out to the sides.
const noseAt = (x, y0, z0) => {
  const X = abs(x), y = y0 - NOSE.y, z = z0 - NOSE.z; let d = egg(X - .13, y + .30, z - 3.86, .40, .25, .32); d = melt(d, egg(x, y + .48, z - 3.90, .30, .27, .29), .18); d = melt(d, egg(x, y + .72, z - 3.94, .15, .20, .22), .16); d = melt(d, egg(X - .40, y + .37, z - 3.78, .165, .165, .26), .10)
  d = carve(d, limb(X, y, z, .19, -.475, 4.21, .31, -.445, 4.10, .060, .040), .05); d = carve(d, limb(X, y, z, .31, -.445, 4.10, .50, -.325, 3.92, .036, .012), .04); return carve(d, limb(x, y, z, 0, -.40, 4.25, 0, -1, 4.20, .016, .040), .07)
}
const y0 = p => p.y > 13 && p.z > -3
const TAIL = [[1, 7, -13], [6, 3.2, -14.5], [10.8, 2, -9], [11.4, 1.9, -2], [9.4, 1.8, 4.5], [6.9, 1.8, 9.2], [4.2, 1.9, 10.9]]
const FRIGHT = [[1, 7, -13], [1.5, 4.5, -17], [2, .5, -21.5], [1.6, -4, -25.5], [.4, -8.5, -27.6], [-1.4, -12.4, -27], [-2.8, -14.6, -24.4]]
const bodyAt = (x, y, z) => {
  const X = abs(x); let d = egg(x, y - 8.2, z + 6.5, 7.6, 8, 8.4)
  d = melt(d, limb(x, y, z, 0, 10, -5.5, 0, 19, -1.4, 6.6, 4.6), 3); d = melt(d, egg(x, y - 15.8, z - 1.6, 5, 6.2, 4.4), 2)
  d = melt(d, limb(x, y, z, 0, 18, -1, 0, 26.2, .4, 4.2, 3), 2.4); d = melt(d, limb(x, y, z, 0, 25, 1.9, 0, 17.2, 3.0, 2.8, 3.1), 2) // the ruff: from the chin to the chest without a step
  d = melt(d, egg(X - 3.25, y - 14.8, z - .4, 2.4, 5.4, 3.5), 2.4)
  d = melt(d, limb(X, y, z, 3.0, 13.5, 3, 2.45, 2.2, 5.5, 2.05, 1.32), .9); d = melt(d, egg(X - 2.4, y - 1.25, z - 6.2, 1.65, 1.2, 2), .8)
  for (let i = 0; i < 4; i++) d = melt(d, egg(X - 1.35 - i * .7, y - .85, z - 7.55 - (i === 1 || i === 2 ? .38 : 0), .46, .72, .85), .22)
  d = melt(d, egg(X - 6.4, y - 6, z + 2.6, 3.0, 5.6, 5.8), 1.6); d = melt(d, egg(X - 6.6, y - 1.25, z - 2.4, 1.5, 1.2, 3.2), 1.2); return d
}
// Skin under the fur, in the colour of the coat's roots, so gaps between hairs show nothing strange.
const bending = (m, own) => { const old = m.onBeforeCompile, key = m.customProgramCacheKey(); m.onBeforeCompile = s => { old(s); Object.assign(s.uniforms, own, {bars: wrist.bars}); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec3 lift,key,keyAt;uniform float calm;${tonedGLSL}`).replace('irradiance+=bounce(wp,inverseTransformDirection(normal,viewMatrix));', '{vec3 wn=inverseTransformDirection(normal,viewMatrix);float own=calm*smoothstep(.64,.34,(diffuseColor.r-diffuseColor.b)/max(diffuseColor.r,1e-4))*smoothstep(.02,.15,diffuseColor.r);irradiance+=lift*toned(bounce(wp,wn),own)+toned(key,own)*clamp(dot(wn,keyAt)*.72+.28,0.,1.);}'); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + wristGLSL).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal=wristTurn(toeTurn(objectNormal,position),position.z);').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed=wristed(transformed);').replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_COLOR\n{float d=legBars(position,normal,.5)*.92;vColor.rgb=mix(vColor.rgb,bars.rgb*.6,d)*(1.-.8*toeLines(position));}\n#endif') }; m.customProgramCacheKey = () => key + 'wrist'; return m }
const tucking = m => { const old = m.onBeforeCompile, key = m.customProgramCacheKey(); m.onBeforeCompile = s => { old(s); s.uniforms.tuck = wrist.tuck; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + tuckGLSL).replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed=tucked(transformed);') }; m.customProgramCacheKey = () => key + 'tuck'; return m }
// What a shut eye does to the place of the skin. Its shadow has to do the same: that of an open eye would lie on the shut lid as a dark disc.
const SHUT = '{float shut0=1.-open*(position.x>0.?1.-wink:1.);transformed=necked(transformed+shutBy*shut0*shut0*shut0);}'
const shutShade = () => { const m = new T.MeshDepthMaterial({depthPacking: T.RGBADepthPacking}); m.onBeforeCompile = s => { Object.assign(s.uniforms, lids); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + lidGLSL + 'attribute vec3 shutBy;').replace('#include <begin_vertex>', '#include <begin_vertex>\n' + SHUT) }; m.customProgramCacheKey = () => 'shutshade'; return m }
// White skin under white fur takes the light as the fur does, or it would shine through as orange where the hairs are few.
const WHITE = '{vec3 c=max(diffuseColor.rgb,vec3(.02));float own=.78*smoothstep(.64,.34,(c.r-c.b)/c.r)*smoothstep(.02,.15,c.r);outgoingLight=mix(outgoingLight,c*dot(outgoingLight/c,vec3(.30,.55,.15))*vec3(1.15,1.,.81),own);}'
function skin(face) {
  return lit(new T.MeshStandardMaterial({vertexColors: true, roughness: .9}), {key: 'skin' + face, final: WHITE, uniforms: lids, head: face ? 'varying float vLid;varying vec3 vHead;' + lidGLSL : '',
    vertex: face ? lidGLSL + 'attribute vec3 shutBy,shutTurn;varying vec3 vHead;//headvHead=position;{float s=1.-open*(position.x>0.?1.-wink:1.);vNormal=normalize(normalMatrix*mix(normal,shutTurn,s*s*s));}' + SHUT : '', colour: face ? 'float e=lidAt(vHead);if(e<0.)discard;diffuseColor.rgb=mix(rimTint,diffuseColor.rgb,smoothstep(.012,mix(.09,.052,open*(vHead.x>0.?1.-wink:1.)),e));diffuseColor.rgb*=lidShade(vHead)*(1.+.35*lidOn(vHead));' : '', gloss: face ? 'float e=lidAt(vHead);roughnessFactor=mix(.28,.95,smoothstep(.03,.12,e));' : ''})
}
export function createCat({phone = false, tick = async () => {}} = {}) {
  const r = dice(5), many = n => Math.round(n * (phone ? .36 : 1)), wide = phone ? 1.7 : 1, dyes = [], cat = {coat: 'orange', parts: {}}
  const rimTint = {value: new T.Color('#2a1510')}, faceSkin = skin(1), bodySkin = skin(0)
  { const old = faceSkin.onBeforeCompile; faceSkin.onBeforeCompile = s => { old(s); s.uniforms.rimTint = rimTint; s.fragmentShader = s.fragmentShader.replace('varying float vLid;', 'uniform vec3 rimTint;') } }
  const dyeSkin = (g, part, long, shade = .55) => dyes.push(d => { const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color ?? new T.BufferAttribute(new Float32Array(p.count * 3), 3), P = V(), N = V(), a = new T.Color(), b = new T.Color(), f = d(part, long); for (let i = 0; i < p.count; i++) { P.fromBufferAttribute(p, i); N.fromBufferAttribute(n, i); f(P, N, .5, a, b); const k = mix(shade, max(shade, .84), ss(.48, .64, b.b / max(b.r, 1e-4)) * ss(.28, .6, b.r)); c.setXYZ(i, b.r * k, b.g * k, b.b * k) } g.setAttribute('color', c); c.needsUpdate = true })
  const flat = (v, n) => v.addScaledVector(n, -v.dot(n))
  const solid = (g, m) => { const o = new T.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o }
  const lean = V(), tip = V(), mid = V()
  // Long hair falls in locks: from where it grows to the middle of the lock it belongs to.
  const lock = (p, size) => { const q = .5 / size, a = noise3(p.x * q + 5, p.y * q, p.z * q) - .5, b = noise3(p.x * q, p.y * q + 7, p.z * q + 3) - .5, i = Math.round(p.x / size + a * 2.4), j = Math.round(p.y / size + b * 2.4), k = Math.round(p.z / size + (a - b) * 1.2); return mid.set((i - a * 2.4) * size - p.x, (j - b * 2.4) * size - p.y, (k - (a - b) * 1.2) * size - p.z) }

  function buildHead() {
    const head = new T.Group(), g = mesh(headAt, [-5.2, -7, -6.4], [5.2, 4.6, 5.2], phone ? .17 : .135); dyeSkin(g, 0); { const o = solid(g, faceSkin); o.customDepthMaterial = shutShade(); head.add(o) } { const p = g.attributes.position, by = new Float32Array(p.count * 3), turn = g.attributes.normal.array.slice(), a = V(); for (let i = 0; i < p.count; i++) { const to = smoothed(a.fromBufferAttribute(p, i)); if (to) { by.set(to[0].sub(a).toArray(), i * 3); turn.set(to[1].toArray(), i * 3) } } g.setAttribute('shutBy', new T.BufferAttribute(by, 3)); g.setAttribute('shutTurn', new T.BufferAttribute(turn, 3)) }
    // Grow each whisker from the same little rosette that parts and shades the coat.
    // Keep the roots fixed across detail levels and coat changes.
    const whiskerRandom = dice(73), roots = []
    for (const s of [-1, 1]) for (let row = 0; row < 4; row++) for (let k = 0; k < [4, 4, 3, 2][row]; k++) {
      const x = s * (.62 + k * .265 + row * .048 + whiskerRandom() * .055)
      const y = dropped(x, -1.06 - row * .196 + k * .044 + (whiskerRandom() - .5) * .055, 3.6)
      let z = 5.4
      while (z > 1 && headAt(x, y, z) > 0) z -= .01
      roots.push({p: V(x, y, z), s, row, k})
    }
    const follicle = p => {
      if (p.z < 3.1 || p.y > -.72 - DROP || p.y < -1.85 - DROP || abs(p.x) > 1.8) return 0
      let d = .016
      for (const root of roots) d = min(d, p.distanceToSquared(root.p))
      return 1 - ss(.0008, .016, d)
    }
    const headCount = many(122000)
    const coat = fur(headCount, hair => scatter(g, headCount, r, (p, n) => {
      const X = abs(p.x), y = drawn(p.x, p.y, p.z), dn = hypot(p.x, p.y + .45 - NOSE.y, p.z - 3.75 - NOSE.z), lid = lidAt(p.x, p.y, p.z); if (noseAt(p.x, p.y, p.z) < .02) return
      if (lid < .03 && lidAt(p.x, p.y, p.z, 0) < .05) return
      let len = mix(.1, .34, ss(.5, 2.4, dn)); len = mix(len, .62, ss(1.9, 3.2, y) * ss(3, 1, p.z)); len = mix(len, mix(1.0, 2.3, ss(.4, -2, y)), ss(2.6, 3.8, X) * ss(2.2, .2, p.z)); len = mix(len, 1.6, ss(-1.5, -3.2, y) * ss(2.2, .2, p.z)); len = mix(len, 1.7, ss(-1, -3, p.z)); const tuft = ss(1.0, 1.7, X) * ss(4.0, 3.3, X) * ss(2.0, 2.7, p.y) * ss(-1.4, -.4, p.z) * ss(2.0, 1.0, p.z); len = mix(len, 1.25, tuft); len *= mix(.5, 1, ss(.04, .5, lid)) * mix(.3, 1, ss(.04, .4, mouth(p.x, y, p.z)))
      { const front = ss(.1, 2.7, p.z) * ss(-1.2, .1, y); lean.set(p.x * mix(1, .8, front), y + .62, mix(p.z - 4.2, -1.2, front)) } if (y < -.5) lean.y -= .9 * ss(-.5, -2, y); if (X > 2) { const k = ss(2, 3.4, X); lean.y -= 1.35 * k; lean.x *= 1 - .12 * k }
      if (tuft > 0) lean.lerp(tip.set(p.x * .05, 3.2, -1.1), tuft) // in front of the ears it runs up into them
      len *= 1 - .40 * follicle(p)
      flat(lean, n).normalize(); const cx = noise3(p.x * 2.6, p.y * 2.6, p.z * 2.6) - .5, cy = noise3(p.x * 2.6 + 20, p.y * 2.6, p.z * 2.6 + 7) - .5, cl = .35 + .75 * ss(.4, 1.2, len); lean.x += (r() - .5) * .3 + cx * cl; lean.y += (r() - .5) * .3 + cy * cl; lean.z += (r() - .5) * .3; lean.multiplyScalar(1.35); const guard = r() < .06 ? 1.25 : 1; lean.multiplyScalar(mix(1.75, 1, ss(.25, .8, len)))
      hair(p, n, lean, len * guard * (.6 + r() * .6), (.0190 + .0120 * ss(.5, 1.6, len)) * wide * (.7 + r() * .6), smoothed(p))
    }, (x, y, z) => (z > 0 ? 1.35 : z > -2.5 ? .6 : .28) * (y < -3 ? .7 : 1) * (z > 2.4 ? 1.6 : 1)), r, {face: true})
    dyes.push(d => {
      const paint = d(0)
      coat.userData.dye((p, n, q, a, b) => {
        paint(p, n, q, a, b)
        const f = follicle(p)
        a.multiplyScalar(1 - .38 * f); b.multiplyScalar(1 - .20 * f)
      })
    })
    head.add(coat); cat.parts.headFur = coat
    // A wet, pebbled nose. Vary the colour, roughness and surface normal
    // together, then fade the fine relief once cells fall below a pixel.
    const leather = lit(new T.MeshPhysicalMaterial({color: '#c9776a', roughness: .47, clearcoat: .4, clearcoatRoughness: .33}), {
      key: 'nose', head: 'float pebbles,detailMask;float inside(vec3 p,vec3 a,vec3 b,float r,float s){vec3 d=b-a;float t=clamp(dot(p-a,d)/dot(d,d),0.,1.);return length(p-a-d*t)/mix(r,s,t);}',
      colour: `
        vec2 q=vec2(lp.x,lp.y+.28*lp.z)*18.;
        detailMask=1.-smoothstep(.46,1.25,length(fwidth(q)));
        float nearest=1.;
        for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
          vec2 cell=vec2(i,j),id=floor(q)+cell;
          vec2 delta=cell+.18+.64*vec2(h21(id),h21(id+18.4))-fract(q);
          nearest=min(nearest,dot(delta,delta));
        }
        pebbles=1.-smoothstep(.015,.4,nearest);
        diffuseColor.rgb*=.93+.28*(pebbles-.55)*detailMask+.18*(vn(q*.28)-.5);
        float along=clamp((abs(lp.x)-.185)/.29,0.,1.);
        vec2 h=vec2(abs(lp.x)-.185-.29*along,lp.y-(${(-.485 + NOSE.y).toFixed(3)})-.045*along-.115*along*along);
        float hole=1.-smoothstep(mix(.040,.004,along),mix(.082,.022,along),length(h));
        vec3 at=vec3(abs(lp.x),lp.y-(${NOSE.y.toFixed(3)}),lp.z-(${NOSE.z.toFixed(3)}));
        hole=max(hole,1.-smoothstep(1.2,1.9,min(inside(at,vec3(.19,-.475,4.21),vec3(.31,-.445,4.10),.060,.040),inside(at,vec3(.31,-.445,4.10),vec3(.50,-.325,3.92),.036,.012))));
        float groove=(1.-smoothstep(0.,.05,abs(lp.x)))*(1.-smoothstep(${(-.52 + NOSE.y).toFixed(2)},${(-.38 + NOSE.y).toFixed(2)},lp.y));
        float rim=smoothstep(.42,.60,abs(lp.x))+smoothstep(${(-.22 + NOSE.y).toFixed(2)},${(-.08 + NOSE.y).toFixed(2)},lp.y);
        diffuseColor.rgb*=(1.-.96*hole)*(1.-.40*groove)*(1.-.25*min(rim,1.));`,
      gloss: 'roughnessFactor+=.23*(.55-pebbles)*detailMask;',
      bump: `
        vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
        vec3 rx=cross(dy,normal),ry=cross(normal,dx);
        float det=dot(dx,rx);
        vec3 grad=dFdx(pebbles)*rx+dFdy(pebbles)*ry;
        normal=normalize(normal-.000033*grad*detailMask*sign(det)/max(abs(det),1e-12));`
    })
    cat.leather = leather
    const nose = solid(mesh(noseAt, [-1.05, -1.25 + NOSE.y, 3.0 + NOSE.z], [1.05, .25 + NOSE.y, 4.4 + NOSE.z], phone ? .035 : .024), leather); head.add(nose)
    // Mouth: the dark line where the lips meet.
    const lip = new T.Mesh(mergeLines(), lit(new T.MeshStandardMaterial({color: '#1c0d0a', roughness: .5}), {key: 'lip'})); head.add(lip); cat.lip = lip
    // Whiskers in rows on the pads, and a few above the eyes.
    const wh = fur(roots.length + 6, hair => {
      for (const {p, s, row, k} of roots) {
        const normal = V(s * (.62 + k * .18), .56 - row * .19 + r() * .16, 1.14 - k * .22).normalize()
        const sweep = V(s * (.94 + r() * .26), -.33 - row * .16 + (r() - .5) * .32, -.42 - k * .14 - r() * .32)
        hair(p, normal, sweep, 4.05 + k * 1.22 - row * .35 + r() * 1.9, .0165 + k * .002 + r() * .009)
      }
      for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
        const x = s * (1.70 + k * .25), y = 1.98 + .16 * r()
        let z = 4
        while (z > 0 && headAt(x, y, z) > 0) z -= .02
        hair(V(x, y, z), V(s * .4, 1, .6).normalize(), V(s * (.16 + k * .23), .75, -.45), 1.8 + r() * 1.6, .015)
      }
    }, r, {seg: 12, cast: false, least: .8, soft: true, whiskers: 'face'})
    dyes.push(() => {
      const k = COATS[cat.coat].whisker || 1
      wh.userData.dye((p, n, q, a, b) => {
        a.setRGB(.95, .92, .87).multiplyScalar(k * (.78 + .30 * q))
        b.setRGB(1, .98, .94).multiplyScalar(k)
      })
    })
    head.add(wh); cat.parts.whiskers = wh
    // Ears: a rolled sheet, fur outside, skin and long wisps inside.
    cat.ears = [-1, 1].map(s => {
      const ear = new T.Group(), U = 24, W = 22, H = 3.95, pt = (u, v, th) => { const w = 1.96 * Math.pow(1 - max(0, v), .66) * (1 + (v < 0 ? 1.9 : .3) * v) + .02, a = u * mix(1.45, .85, max(0, v)), R = w / 1.1; const hug = ss(.2, 1, u * s) * ss(.5, -.1, v); return V(Math.sin(a) * R * (1 - .30 * hug) + s * .45 * v * v, v * H - .25 * hug, -Math.cos(a) * R * .85 + R * .55 - v * v * .5 + th * Math.cos(a)) }
      const sheet = th => { const p = [], ix = [], n = new T.BufferGeometry(); for (let j = 0; j <= W; j++) for (let i = 0; i <= U; i++) p.push(...pt(i / U * 2 - 1, -.24 + j / W * 1.235, th)); for (let j = 0; j < W; j++) for (let i = 0; i < U; i++) { const a = i + j * (U + 1), b = a + 1, c = a + U + 1, d = c + 1; th < 0 ? ix.push(a, c, b, b, c, d) : ix.push(a, b, c, b, d, c) } n.setAttribute('position', new T.Float32BufferAttribute(p, 3)); n.setIndex(ix); n.computeVertexNormals(); return n }
      const outer = sheet(-.09), inner = sheet(.02), long = p => clamp(p.y / H, 0, 1), side = d => (part, l) => { const f = d(part, l); return (p, n, q, a, b) => f(V(s * abs(p.x) + s, p.y, p.z), n, q, a, b) }
      dyes.push(d => { const D = side(d)(3, long), c = new Float32Array(outer.attributes.position.count * 3), a = new T.Color(), b = new T.Color(), P = V(); for (let i = 0; i < c.length / 3; i++) { P.fromBufferAttribute(outer.attributes.position, i); D(P, up, .5, a, b); c.set([b.r * .55, b.g * .55, b.b * .55], i * 3) } outer.setAttribute('color', new T.BufferAttribute(c, 3)) })
      const inside = lit(new T.MeshStandardMaterial({color: '#d29a86', roughness: .75, side: T.DoubleSide}), {key: 'ear', colour: 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.33))),.30);float in1=length(vec2(lp.x*.95,(lp.y-.6)*.48)),cup=smoothstep(-.60,.30,lp.z+lp.y*lp.y*.031);diffuseColor.rgb*=(.16+.84*smoothstep(.30,1.75,in1))*mix(vec3(.86,.70,.66),vec3(1.34,1.26,1.22),cup)*(.80+.18*vn(lp.xy*4.)+.16*vn(vec2(lp.x*11.,lp.y*1.6)));', final: 'float veins=smoothstep(.12,.0,abs(vn(vec2(lp.x*2.2+sin(lp.y)*.4,lp.y*.8))-.5));outgoingLight+=diffuseColor.rgb*vec3(1.,.26,.13)*(1.-.45*veins)*(.10+glowPower*.35*smoothstep(1.,4.5,lp.y));'}); (cat.inside ??= []).push(inside)
      ear.add(solid(outer, bodySkin), solid(inner, inside))
      const back = fur(many(6500), hair => scatter(outer, many(6500), r, (p, n) => { lean.set(p.x * .1, 1, -.1); flat(lean, n).normalize(); lean.x += (r() - .5) * .3; lean.multiplyScalar(1.5); const v = p.y / H; hair(p, n, lean, mix(mix(1.35, .75, ss(.3, -.9, p.x * s)), .36, ss(0, .45, v)) * (.6 + r() * .7), .024 * wide) }), r); dyes.push(d => back.userData.dye(side(d)(3, long))); ear.add(back)
      const wisp = fur(many(1500), hair => { for (let i = 0; i < many(1500); i++) { // single fine hairs that rise low on the inner edge and fan out over the pink
        const edge = r() < .66, far = r() < .33, u = edge ? -s * (.99 - r() * r() * .4) : (r() * 2 - 1) * .95, v = edge ? .02 + r() ** 2.1 * .72 : r() * .20 - .03, p = pt(u, v, .03), n = V(edge ? s * .5 : 0, .5, .8).normalize(), bow = noise3(p.y * 3.1 + 3, p.x * 3, s * 5) - .5; lean.set(edge ? s * (.25 + bow * 1.3 + r() * (far ? 1.8 : 1.0)) : (r() - .5) * 1.3, .55 + r() * 1.15, (r() - .3) * .7); hair(p, n, lean, (edge ? 1.45 * (1 - v * .68) * mix(.6, 1, ss(.02, .22, v)) : 1.2) * (.22 + r() * .85) * (far ? 1.45 : 1), .0085 * wide) } }, r); dyes.push(() => { const c = COATS[cat.coat], k = c.points || c.tux || cat.coat === 'black' || c.mottle ? .28 : .9; wisp.userData.dye((p, n, q, a, b) => { a.copy(c.pale).lerp(c.base, .28).multiplyScalar(k * .72); b.copy(c.pale).lerp(c.white, .12).multiplyScalar(k * (.98 + .22 * q)) }) }); ear.add(wisp)
      const rim = fur(many(4700), hair => { for (let i = 0; i < many(900); i++) { const u = r() * 2 - 1, front = i % 9 < 7, v = front ? .93 + r() * .065 : .84 + r() * .155; hair(pt(u * (front ? 1 : .96), v, front ? .01 : -.08), V(u * .4, front ? .35 : .8, front ? .85 : -.5 + r() * .5).normalize(), lean.set(u * .8 + (r() - .5) * .5, 1.5, (r() - .8) * .7), .17 + r() * .22, .017 * wide) } // a tuft closes the tip, and most of it faces us: what faces away has only the light of the moon
        for (let i = 0; i < many(3800); i++) { const e = r() < .5 ? -1 : 1, v = e === s ? r() * 1.14 - .15 : r() * .99, p = pt(e * (.99 - r() * .1), v, -.02), n = V(e * .5, .3, .7).normalize(); lean.set(e * (e === s ? .7 + r() * .7 : .1 + r() * .45), .9 + r() * .4, .15 + (r() - .5) * .8); if (e === s) lean.y -= 1.6 * ss(.3, 0, v); hair(p, n, lean, mix(mix(e === s ? 1.2 : .62, e === s ? .52 : .40, ss(-.1, .25, v)), .26, max(0, v)) * (.4 + r() * r() * 1.1), .015 * wide) } }, r); dyes.push(d => rim.userData.dye(side(d)(3, long))); ear.add(rim)
      ear.position.set(s * 2.58, 2.5, -.9); ear.userData = {s, turn: 0, fold: 0}; head.add(ear); return ear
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
          // Follow a radius from the dilating pupil to the outside of the iris.
          // A rounded slit grows into a nearly circular opening in the dark.
          float rr=length(u);vec2 radial=u/max(rr,.0001);
          vec2 radii=mix(vec2(.04,.56),vec2(.57,.62),pupil);
          float exponent=mix(1.25,2.,pupil);
          vec2 axes=pow(abs(radial)/radii,vec2(exponent));
          float rim=1./max(1.,pow(axes.x+axes.y,1./exponent)),edge=rr-rim;
          float aa=clamp(.55*fwidth(edge),.003,.046),hole=1.-smoothstep(-aa,aa,edge);
          float span=clamp(edge/max(.86-rim,.1),0.,1.);

          // The fibres fan out with the iris. Sampling a unit circle keeps the
          // grain continuous around the eye. Fade finer strands below a pixel.
          float pixel=length(fwidth(radial));
          vec2 seed=vec2(9.7*side,4.3);
          float bundle=vn(radial*10.+seed+u*2.);
          float thread=vn(radial*31.+seed+u*3.2+bundle*1.4);
          float fine=vn(radial*62.+u*7.+seed+bundle*2.);
          float grain=(bundle-.5)*.68+(thread-.5)*.94*(1.-smoothstep(.02,.09,pixel))
                     +(fine-.5)*.65*(1.-smoothstep(.008,.04,pixel));
          float fold=span+.21*(bundle-.5)+.11*grain;
          vec3 iris=mix(inner,outer,smoothstep(.07,.9,fold));
          iris*=max(.22,.87+grain)*(.7+.3*smoothstep(.012,.075,edge));
          iris*=1.+.38*(1.-smoothstep(.0,.095,abs(fold-.24)));
          iris=mix(vec3(dot(iris,vec3(.4,.5,.1))),iris,.86);
          iris*=1.-.9*smoothstep(.77,.95,rr+.03*(bundle-.5));
          vec3 up1=normalize(vN);vec3 light=bounce(vW,up1)*.55;
          #if NUM_SPOT_LIGHTS > 0
          IncidentLight hit;getSpotLightInfo(spotLights[0],(viewMatrix*vec4(vW,1.)).xyz,hit);vec3 L=normalize((vec4(hit.direction,0.)*viewMatrix).xyz);
          vec3 Ll=normalize(headInv*L);vec2 across=vec2(dot(Ll,right),dot(Ll,upv));
          // The cornea gathers the light on the far side of the iris.
          float glowSide=.55+.95*smoothstep(-.5,.75,dot(-across,u)/.8);light+=hit.color*RECIPROCAL_PI*(.25+.75*max(dot(n,L),0.))*glowSide*1.3;
          #endif
          vec3 c=iris*light*shine*1.35;c=mix(c,vec3(.0025,.002,.003),hole);
          float shade=smoothstep(-.02,-.26,e),under=mix(.60,.12,smoothstep(-.40,.30,l.y));c*=under+(1.-under)*shade;c*=.22+1.0*smoothstep(.60,-.45,l.y);
          // Wet: the room is in it.
          vec3 R=reflect(-v,n);float F=.05+.95*pow(max(0.,1.-max(dot(n,v),0.)),4.);vec3 see=textureLod(wet,wetTurn*R,0.).rgb*mix(1.,.55,hole)*wetPower;
          c+=min(see,vec3(30.))*F*1.05*smoothstep(0.,-.06,e);
          #if NUM_SPOT_LIGHTS > 0
          // One clean light in each eye, as a photographer would want it, with a softer halo.
          // Wherever the lamp stands, it shows in both: the cornea bulges, so it never lies further out than half way across the iris.
          vec3 Hl=normalize(Ll+vl);vec2 spot=vec2(dot(Hl,right),dot(Hl,upv));
          spot=vec2(clamp(spot.x,-.17,.17),.20+.05*clamp(spot.y*3.,-1.,1.));
          float d=length(vec2(dot(l,right),dot(l,upv))-spot);
          float width=clamp(.6*fwidth(d),.010,.045);
          float glint=1.-smoothstep(.102-width,.102+width,d);
          c+=hit.color*(.93*glint+.08*smoothstep(.26,.05,d))*(1.-smoothstep(-.1,-.02,e))*step(0.,dot(l,g));
          #endif
          float line=smoothstep(-.04,-.005,e);c=mix(c,vec3(.03,.014,.01),line*.7);c+=see*.02*line;
          // Thin wet meniscus above the lower lid.
          float water=(1.-smoothstep(.0,.038,abs(e+.053)))*(1.-smoothstep(-.32,-.06,l.y));
          c+=water*(.045*light+.08*min(see,vec3(2.)));
          // Between lids that are nearly shut it is dark: there is only a line to see.
          c*=mix(.08,1.,smoothstep(.03,.17,open*(vH.x>0.?1.-wink:1.)));
          gl_FragColor=vec4(c,1.);
        }`})
      const o = new T.Mesh(g, m); o.position.set(s * EYE.x, EYE.y, EYE.z); (cat.eyes ??= []).push(o); const b = new T.Mesh(socket, dark); b.position.copy(o.position); return [o, b]
    })
  }
  function mergeLines() {
    const pts = s => [[0, -1.2], [0, -1.4], ...[.06, .16, .28, .42, .6, .8, .95, 1.08].map(x => [x, lips(x)])].map(([x, v]) => { const y = dropped(x, v, 3.4); let z = 5; while (z > .5 && headAt(s * x, y, z) > -.01) z -= .02; return V(s * x, y, z + .02 - .06 * ss(.72, 1.08, x)) }), list = [-1, 1].map(s => tube(pts(s), .017, 34, 6)), g = list[0], b = list[1], n = g.attributes.position.count, p = new Float32Array(n * 6), q = new Float32Array(n * 6); p.set(g.attributes.position.array); p.set(b.attributes.position.array, n * 3); q.set(g.attributes.normal.array); q.set(b.attributes.normal.array, n * 3)
    const o = new T.BufferGeometry(); o.setAttribute('position', new T.BufferAttribute(p, 3)); o.setAttribute('normal', new T.BufferAttribute(q, 3)); o.setIndex([...g.index.array, ...Array.from(b.index.array, i => i + n)]); return o
  }
  function buildBody() {
    const body = new T.Group(), g = mesh(bodyAt, [-10.5, -.4, -16], [10.5, 30, 9.6], phone ? .5 : .4); dyeSkin(g, 1); body.add(solid(g, tucking(skin(0))))
    const n = many(104000), coat = fur(n, hair => scatter(g, n, r, (p, m) => {
      if (p.y < .25) return; const paw = p.y < 9 && p.z > 1 && abs(p.x) < 5, front = p.z > 0 && p.y > 10; let len = paw ? mix(.45, 1.1, ss(2, 9, p.y)) : p.y < 3 ? .8 : front ? mix(1.6, 2.3, ss(12, 19, p.y)) * mix(1, .85, ss(20, 25, p.y)) : 1.7 * mix(1, .6, ss(18, 25, p.y))
      lean.set(p.x * .06, -1, p.z > 0 ? .12 : -.35); if (p.y < 2.6 && p.z > 3) lean.set(0, -.25, 1); if (front) lean.x += -Math.sign(p.x) * .1 + p.x * .05
      flat(lean, m).normalize(); const clump = noise3(p.x * .7, p.y * .4, p.z * .7) - .5; lean.x += clump * .8 + (r() - .5) * .32; lean.y += (r() - .5) * .32; lean.z += (r() - .5) * .32; if (front) lean.addScaledVector(lock(p, 1.3), .10); if (front && r() < .3) len *= .5; lean.multiplyScalar(front ? 1.3 : 1.8); hair(p, m, lean, len * (.65 + r() * .6), (paw ? .028 : y0(p) ? .021 : .036) * wide * (.7 + r() * .6))
    }, (x, y, z) => (y > 13 && z > -1.5 ? 3.9 : z > -2 ? .95 : .5) * (y < 8 && z > 2 && abs(x) < 5 ? 2 : 1)), r, {paw: 'legs'}); dyes.push(d => coat.userData.dye(d(1))); body.add(coat)
    // Tail, laid round the front paws. And another one that stands up like a bottle brush, for a cat that rides down a tree.
    const tailOf = (points, thick, long, tn) => {
      const curve = new T.CatmullRomCurve3(points.map(p => V(...p))), S = 90, P = curve.getSpacedPoints(S), near = p => { let b = 0, q = 1e9; for (let i = 0; i <= S; i++) { const d = P[i].distanceToSquared(p); if (d < q) { q = d; b = i } } return b }, tg = new T.TubeGeometry(curve, 80, thick, 12); { const p = tg.attributes.position, c = V(); for (let i = 0; i < p.count; i++) { const t = Math.floor(i / 13) / 80, k = t > .94 ? Math.sqrt(max(.02, (1 - t) / .06)) : 1; c.copy(curve.getPointAt(min(1, t))); p.setXYZ(i, c.x + (p.getX(i) - c.x) * k, c.y + (p.getY(i) - c.y) * k, c.z + (p.getZ(i) - c.z) * k) } }
      const along = p => near(p) / S; dyeSkin(tg, 2, along); const tail = fur(tn, hair => scatter(tg, tn, r, (p, m) => { const i = min(S - 1, near(p)); lean.copy(P[i + 1]).sub(P[i]).normalize(); lean.x += (r() - .5) * .4; lean.y += (r() - .5) * .4; lean.z += (r() - .5) * .4; hair(p, m, lean.multiplyScalar(long > 1.5 ? .55 : 1.1), long * (.6 + r() * .6), .045 * wide) }), r); dyes.push(d => tail.userData.dye(d(2, along))); return [solid(tg, bodySkin), tail]
    }
    const calm = tailOf(TAIL, 1.05, 1.35, many(16000)), scared = new T.Group(); scared.add(...tailOf(FRIGHT, 1.15, 1.9, many(16000))); scared.visible = false; body.add(...calm, scared); cat.frighten = on => { scared.visible = on; calm.forEach(o => { o.visible = !on }) }
    const sway = rigTail(calm[0].geometry.parameters.path, ...calm)
    cat.swish = (mode, time = 0) => {
      // Turn around the root at the rump to leave both feet visible under the sign.
      const beside = mode === 'mug', a = beside ? .36 : 0, c = Math.cos(a), s = Math.sin(a)
      for (const o of calm) { o.rotation.y = a; o.position.set(1 - c + 13 * s, 0, s + 13 * c - 13) }
      sway(beside ? time : 0)
      if (mode === 'alibi') cat.curl.userData.tailTime = time
    }
    return body
  }
  // The paws the player sees. Both are the same shape.
  function buildPaws() {
    const g = mesh(pawAt, [-3.2, -3.2, -LEG - 3.2], [3.2, 3.4, 3.2], phone ? .155 : .115), bg = mesh(beanAt, [-1.8, -1.6, -1.8], [1.8, 0, 2.3], .063), long = p => clamp((p.z + LEG) / (LEG + 3), 0, 1); dyeSkin(g, 4, long, .85)
    const n = many(68000), coat = fur(n, hair => scatter(g, n, r, (p, m) => {
      const sole = m.y < -.35 && p.z > -2.3, pad = sole ? beanAt(p.x, p.y, p.z) : 9; if (pad < .01) return
      const toe = ss(-.3, 1.0, p.z), hand = ss(-9.5, -3, p.z), t = TOES.reduce((a, b) => abs(p.x - a.x) < abs(p.x - b.x) ? a : b), side = (p.x - t.x) / t.w; const back = ss(.2, -.65, m.y) * ss(-3.4, -6.8, p.z); let len = (.30 + .022 * max(0, .4 - p.z) + .050 * max(0, -6.8 - p.z)) * (1 + .3 * back); if (sole) len = .34; len *= (1 - .5 * toe * ss(-.25, -.85, p.y)) * (1 - .5 * gaps(p.x, p.y, p.z)) * (1 - .62 * notch(p.x, p.y, p.z))
      // Down the leg, and over every toe outwards from its middle: the dark lines between them are partings, not cuts.
      lean.set(side * mix(.7, .3, ss(-.4, .1, p.y)) * toe, -toe * (.32 + .78 * ss(.1, .6, m.z)) - .25 * back, 1); if (pad < .30) { const e = .04, k = 1.6 * ss(.30, .10, pad); lean.x -= k * (beanAt(p.x + e, p.y, p.z) - pad) / e; lean.z -= k * (beanAt(p.x, p.y, p.z + e) - pad) / e } // over the edge of a pad, so that it lies in the fur
      const cl = 1 - toe * .8, cx = noise3(p.x * 1.1, p.y * 1.1, p.z * .7) - .5, cy = noise3(p.x * 1.1 + 9, p.y * 1.1, p.z * .7 + 5) - .5; lean.x += (r() - .5) * .3 + cx * .5 * cl; lean.y += (r() - .5) * .3 + cy * .5 * cl; lean.z += (r() - .5) * .2
      flat(lean, m).normalize().multiplyScalar(mix(2.1, 1.9, hand)); hair(p, m, lean, len * (.55 + r() * .7) * (r() < .05 ? 1.3 : 1), mix(.030, .0195, hand) * wide * (.7 + r() * .6))
    }, (x, y, z) => mix(mix(.8, 1.35, ss(-12, -7, z)), mix(1.9, 4.25, ss(-5.2, -.2, z)), ss(-7.5, -2.8, z))), r, {paw: true}); dyes.push(d => coat.userData.dye(d(4, long))); cat.beans = []
    const maps = padMaps(bg), clawShape = clawGeometry()
    const horn = lit(new T.MeshStandardMaterial({vertexColors: true, roughness: .32}), {
      key: 'horn', gloss: 'roughnessFactor+=.12*(vn(lp.xy*vec2(68.,14.))-.5);'
    })
    return [-1, 1, -1, 1].map(s => {
      const paw = new T.Group(), own = newWrist()
      const bean = bending(lit(new T.MeshStandardMaterial({...maps, normalScale: new T.Vector2(.6, .6), roughness: 1.15, color: '#cf9d95'}), {
        key: 'bean', colour: 'diffuseColor.rgb*=mix(vec3(.96,.94,.93),vec3(1.),smoothstep(.72,1.0,-lp.y))*(.82+.36*vn(lp.xz*9.));'
      }), own)
      const leg = solid(g, bending(skin(0), own)), pads = solid(bg, bean)
      leg.customDepthMaterial = bending(new T.MeshDepthMaterial({depthPacking: T.RGBADepthPacking}), own)
      pads.customDepthMaterial = leg.customDepthMaterial
      cat.beans.push(bean)
      paw.add(leg, pads, twin(coat, own))
      const claws = TOES.map(() => {
        const c = solid(clawShape, horn)
        c.matrixAutoUpdate = false
        c.visible = false
        paw.add(c)
        return c
      })
      // Apply the inverse reach *after* turning the claw. Otherwise a long
      // reach stretches the hook away from its toe as the wrist bends.
      const root = V(), turn = new T.Matrix4()
      const unsheathe = out => claws.forEach((c, i) => {
        c.visible = out > .02
        if (!c.visible) return
        const t = TOES[i], k = paw.scale.z / paw.scale.x
        const extension = 1.16 * out, z = t.z + t.l - 1.50 + extension
        wristed(root.set(t.x * .96, t.y + .20 + .09 * out, z), own, k)
        c.matrix.makeScale(1, 1, 1 / k)
          .multiply(turn.makeRotationX(-own.bend.value - .14 * (1 - out)))
          .multiply(turn.makeRotationY(t.x * (.045 + own.splay.value * .23)))
          .setPosition(root)
        c.matrixWorldNeedsUpdate = true
      })
      paw.userData = {claws, unsheathe, pads, wrist: own, s}
      return paw
    })
  }

  cat.dress = coat => {
    cat.coat = COATS[coat] ? coat : 'orange'; const c = COATS[cat.coat], d = dyer(cat.coat); wrist.bars.value.set(c.dark.r, c.dark.g, c.dark.b, .95 * min(1, c.tabby)); dyes.forEach(f => f(d)); cat.leather?.color.set(c.nose); rimTint.value.set(c.rim); lids.lidBase.value.copy(c.base); lids.lidPale.value.copy(c.tabby ? c.pale : c.base); if (c.tabby) lids.lidDark.value.setRGB(c.dark.r / c.base.r, c.dark.g / c.base.g, c.dark.b / c.base.b); else lids.lidDark.value.setRGB(1, 1, 1); cat.inside?.forEach(m => m.color.set(c.ear)); cat.beans?.forEach(m => m.color.set(cat.coat === 'black' || c.points || c.mottle ? '#51373b' : cat.coat === 'grey' ? '#a5736f' : '#d29a90'))
    cat.eyes?.forEach((e, i) => { const k = i && c.eye2 || c.eye; e.material.uniforms.inner.value.set(k[0]); e.material.uniforms.outer.value.set(k[1]) })
  }
  // What the cat sees of itself: whiskers at both edges of the view. And what only the light sees: its shadow.
  function buildSelf() {
    const w = fur(14, hair => { for (const s of [-1, 1]) for (let k = 0; k < 4; k++) hair(V(s * (2.0 + k * .30), -2.95 - r() * .15, -4.6 - r() * .4), V(s * .5, .9, -.1).normalize(), V(s * 1.5, .16 - k * .22 + r() * .06, -.25 - r() * .2), 4.6 + r() * 1.6, .034) }, r, {seg: 9, cast: false, least: .3, soft: true, whiskers: 'self'}); w.userData.dye((p, n, q, a, b) => { a.setRGB(.8, .75, .68); b.setRGB(1, .97, .92) }); cat.vibrissae = w
    const ghost = new T.MeshBasicMaterial({colorWrite: false, depthWrite: false}), shade = new T.Group(), take = (o, to) => o.children.forEach(c => { if (c.isMesh && !c.userData.dye && c.castShadow) { const m = new T.Mesh(c.geometry, ghost); m.castShadow = true; m.position.copy(c.position); to.add(m) } }), hd = new T.Group()
    take(cat.body, shade); take(cat.head, hd); cat.ears.forEach(e => { const g = new T.Group(); g.position.copy(e.position); g.rotation.copy(e.rotation); take(e, g); hd.add(g); e.userData.shadow = g }); hd.position.set(0, 27.8, 3.3); shade.add(hd); shade.scale.setScalar(.01); cat.shade = shade; shade.userData.head = hd
  }
  const face = {gaze: V(0, 0, 1), pupil: .74, wish: .74, squint: 0, ears: [0, 0], want: V(0, 0, 1)}
  cat.face = face; cat.E = E; cat.lids = lids
  cat.resetIdle = seed => {
    cat.idle = createIdle(seed)
    cat.lick(0)
    face.want.set(0, 0, 1); face.gaze.copy(face.want)
    face.pupil = face.wish = .74; face.shut = undefined; face.squint = 0; face.ears.fill(0)
    lids.squint.value = lids.wink.value = 0
    for (const ear of cat.ears) ear.userData.turn = 0
    for (const mesh of [cat.parts.whiskers, cat.vibrissae]) mesh.material.uniforms.whiskTip.value.set(0, 0, 0, 0)
    cat.live(0)
  }
  // The shader lays a shut lid flat, and the eyeball behind it has to follow in the same picture. So this is called before every picture, not every step.
  // It goes a little ahead of the lid, or it shows through as yellow crumbs.
  cat.seat = () => cat.eyes?.forEach((e, i) => { const shut = 1 - lids.open.value * (i ? 1 - lids.wink.value : 1); e.position.z = EYE.z - SINK * max(shut ** 3, ss(.76, .93, shut)) })
  cat.live = (dt, mode = 'menu') => {
    const a = cat.idle, watching = mode === 'menu' || mode === 'mug', quiet = watching || mode === 'alibi' || mode === 'play'
    face.gaze.lerp(face.want, -Math.expm1(-dt * (watching ? 34 : 14))).normalize()
    E.gaze.value.copy(face.gaze)
    face.pupil = damp(face.pupil, face.wish, 3, dt); E.pupil.value = face.pupil
    lids.open.value = face.shut ?? a.open
    lids.squint.value = damp(lids.squint.value, face.squint + (watching ? a.soften + .19 * a.nod : 0), 4, dt)
    cat.ears.forEach((e, i) => {
      const s = e.userData.s, ear = a.pinnae[i], flick = quiet ? ear.flick * a.rest : 0
      const turn = e.userData.turn = damp(e.userData.turn, face.ears[i] + (quiet ? (ear.swivel + .12 * a.nod) * a.rest : 0), 12, dt)
      e.rotation.set(-.06 - face.squint * .1 - .21 * flick, s * (.38 + turn * .7 + .31 * flick), -s * (.43 + .12 * abs(turn) + .16 * flick), 'YXZ')
      e.userData.shadow.rotation.copy(e.rotation)
    })
    for (const mesh of [cat.parts.whiskers, cat.vibrissae]) {
      const u = mesh.material.uniforms
      if (mode === 'study') u.whisk.value.set(0, 0, 0, 0)
      else u.whisk.value.fromArray(a.whisk)
      u.whiskTip.value.lerp(u.whisk.value, -Math.expm1(-21 * dt))
    }
  }
  const inv = new T.Matrix4(); cat.before = head => { inv.copy(head.matrixWorld).invert(); E.headInv.value.setFromMatrix4(inv); const e = E.headInv.value.elements, l = hypot(e[0], e[1], e[2]); for (let i = 0; i < 9; i++) e[i] /= l }
  cat.make = async (mark = () => {}) => { cat.head = buildHead(); mark('head'); await tick(); cat.body = buildBody(); mark('body'); await tick(); cat.paws = buildPaws(); cat.hind = cat.paws.splice(2); await tick(); cat.curl = buildCurl({phone, skin: bodySkin, dyes, cat}); mark('curl'); await tick(); buildSelf(); cat.lick = createLick(cat.head); cat.resetIdle(1); cat.dress(cat.coat); return cat }
  return cat
}
