// The tank: sand, live rock, weeds, surface, glass box and its frame.
import * as T from 'three'
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import {TANK, soak, shared, NOISE} from './water.js'
import {random} from './film.js'
const {sin, cos, PI, abs, min, max} = Math
// A cheap smooth noise for shapes, the same every time.
export function noise3(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = x - i, g = y - j, h = z - k, s = t => t * t * (3 - 2 * t), r = (a, b, c) => { let n = Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 1274126177); n = Math.imul(n ^ n >>> 13, 1103515245); return ((n ^ n >>> 16) >>> 0) / 4294967295 }, m = (a, b, t) => a + (b - a) * t, u = s(f), v = s(g), w = s(h); return m(m(m(r(i, j, k), r(i + 1, j, k), u), m(r(i, j + 1, k), r(i + 1, j + 1, k), u), v), m(m(r(i, j, k + 1), r(i + 1, j, k + 1), u), m(r(i, j + 1, k + 1), r(i + 1, j + 1, k + 1), u), v), w) }
const fbm = (x, y, z) => noise3(x, y, z) * .55 + noise3(x * 2.1, y * 2.1, z * 2.1) * .28 + noise3(x * 4.3, y * 4.3, z * 4.3) * .17
export const ground = (x, z) => .16 * (fbm(x * .55 + 9, 1.3, z * .55 + 4) - .5) + .030 * sin(z * 9 + 2.4 * sin(x * 1.3) + x * 2) * noise3(x * .8, 5, z * .8) + .22 * max(0, -z / TANK.z) ** 2
export function rock(size, seed, detail = 26) {
  const g = new T.IcosahedronGeometry(1, detail), p = g.attributes.position, v = new T.Vector3()
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = v.clone(), a = fbm(n.x * 1.4 + seed, n.y * 1.4, n.z * 1.4), hole = Math.min(1, abs(fbm(n.x * 3.1, n.y * 3.1 + seed, n.z * 3.1) - .5) * 9); v.multiplyScalar(.62 + a * .75 + .10 * hole + .07 * noise3(n.x * 11, n.y * 11 + seed, n.z * 11)); p.setXYZ(i, v.x * size[0], v.y * size[1], v.z * size[2]) }
  g.deleteAttribute('normal'); g.deleteAttribute('uv'); return g
}
export async function smoothed(g) { const m = mergeVertices(g, 1e-4); m.computeVertexNormals(); return m }

export async function createTank({coarse = false} = {}) {
  const group = new T.Group(), dry = [] // `dry` is what stays when the water has gone
  // ---- sand
  const sg = new T.PlaneGeometry(TANK.x * 2, TANK.z * 2, coarse ? 120 : 180, coarse ? 74 : 110).rotateX(-PI / 2), sp = sg.attributes.position; for (let i = 0; i < sp.count; i++) sp.setY(i, ground(sp.getX(i), sp.getZ(i))); sg.computeVertexNormals()
  const sand = new T.Mesh(sg, soak(new T.MeshPhysicalMaterial({color: '#fff', roughness: .85, specularIntensity: .5}), {
    // Grains are only drawn one by one where a pixel is smaller than a grain. Further off they melt into their mean.
    head: `vec4 grains(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,id=0.;vec2 away=vec2(0.);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec2 g=vec2(x,y),h=h22(i+g),r=g+h-f;float d=dot(r,r)/(.55+.9*fract(h.x*17.));if(d<a){a=d;id=fract(h.x*31.+h.y*57.);away=r;}}return vec4(sqrt(a),id,away);}`,
    color: `vec2 gp=vLocal.xz,g0=mat2(.83,.56,-.56,.83)*gp;float px=length(fwidth(gp)),big=fbm(vec3(gp*1.3,2.)),mid=fbm(vec3(gp*7.,5.));
    vec4 a1=grains(g0*165.),a2=grains(g0*84.+9.),a3=grains(g0*24.+4.);float f1=smoothstep(.0085,.0026,px),f2=smoothstep(.017,.006,px),f3=smoothstep(.065,.022,px);
    vec3 warmth=mix(vec3(.56,.40,.24),vec3(.80,.66,.45),.35+.45*mid+.2*big),k=warmth*(.80+.42*mid);
    vec3 q1=mix(warmth*.62,mix(vec3(.92,.80,.60),vec3(.95,.93,.88),step(.8,a1.y)),fract(a1.y*7.3));q1=mix(q1,vec3(.20,.12,.08),step(.94,a1.y));q1*=smoothstep(1.05,.35,a1.x)*.55+.55;k=mix(k,q1,f1*.75);
    float on2=step(.80,a2.y)*smoothstep(.66,.30,a2.x);k=mix(k,mix(vec3(.72,.55,.38),vec3(.34,.20,.14),fract(a2.y*23.)),on2*f2*.8);
    float peb=step(.972-.09*smoothstep(.45,.68,vn(vec3(gp*2.6,7.))),a3.y)*smoothstep(.42,.30,a3.x)*f3;k=mix(k,mix(vec3(.80,.74,.66),mix(vec3(.42,.26,.20),vec3(.60,.32,.30),fract(a3.y*91.)),fract(a3.y*37.))*(.8+.3*mid),peb);
    float rip=sin(vWorldP.z*9.+2.4*sin(vWorldP.x*1.3)+vWorldP.x*2.);k*=.60+.62*big;k=mix(k,k*vec3(.62,.50,.42),smoothstep(.25,-.9,rip)*.55);diffuseColor.rgb=k*vec3(.56,.51,.44);
    float bump=mix(mix(mid*.030,sqrt(max(0.,1.-a1.x*a1.x))*.0026,f1*.9)+on2*f2*.0022,.012*sqrt(max(0.,1.-a3.x*a3.x*6.)),peb);`,
    normal: 'normal=bumped(normal,-vViewPosition,bump,1.);', rough: 'roughnessFactor=mix(.88,.35,peb);'}))
  sand.receiveShadow = true; group.add(sand)
  // ---- live rock
  const stone = soak(new T.MeshPhysicalMaterial({color: '#fff', roughness: .8, specularIntensity: .6}), {
    color: `float a=fbm(vWorldP*2.3),b=fbm(vWorldP*5.7+3.),c=vn(vWorldP*31.);vec3 k=mix(vec3(.20,.13,.09),vec3(.42,.31,.21),b);k=mix(k,vec3(.42,.07,.24),smoothstep(.50,.62,a));k=mix(k,vec3(.55,.20,.40),smoothstep(.57,.7,b)*smoothstep(.45,.6,a));
    k=mix(k,vec3(.10,.20,.03),smoothstep(.56,.66,fbm(vWorldP*3.1+11.))*smoothstep(-.1,.7,(vec4(normalize(vNormal),0.)*viewMatrix).y));k*=.55+.75*c;float near=smoothstep(.016,.004,length(fwidth(vWorldP))),dot1=smoothstep(.50,.80,vn(vWorldP*66.))*near;k*=1.-.10*near+.55*dot1;float hole=smoothstep(.70,.86,vn(vWorldP*19.+7.));k*=1.-.6*hole;diffuseColor.rgb=k;float bump=c*.016+b*.05-hole*.018+dot1*.0032;`,
    normal: 'normal=bumped(normal,-vViewPosition,bump,1.);'})
  const rocks = []
  for (const [x, y, z, sx, sy, sz, r] of [[-2.7, .35, -1.0, 1.05, 1.15, .85, 1], [-1.75, .10, -1.45, .8, .55, .5, 5], [-3.0, .1, .35, .55, .5, .5, 8], [2.55, .25, -1.25, 1.1, .95, .75, 12], [3.1, .85, -1.35, .65, 1.1, .6, 17], [1.55, .05, -1.6, .5, .38, .4, 21], [.35, .02, -1.65, .42, .26, .3, 29]]) {
    const m = new T.Mesh(await smoothed(rock([sx, sy, sz], r * 3.7, coarse ? 16 : 24)), stone); m.position.set(x, y, z); m.rotation.y = r; m.castShadow = m.receiveShadow = true; group.add(m); rocks.push({x, z, r: max(sx, sz) * .82, h: y + sy * .9})
  }
  // ---- weeds that lean with the water: one instanced blade
  const bg = new T.PlaneGeometry(1, 1, 2, 14).translate(0, .5, 0), blades = [], tufts = [[-2.2, -.75, 34, 1.7], [-3.2, -.1, 22, 1.3], [2.2, -.7, 30, 1.3], [3.25, -.5, 30, 2.0], [-2.0, -1.95, 26, 1.5], [1.95, -1.95, 18, 1.0], [3.3, .9, 12, .8]]
  for (const [x, z, n, h] of tufts) for (let i = 0; i < n * (coarse ? .6 : 1); i++) { const a = random() * 6.28, r = random() ** .6 * .30; blades.push([x + cos(a) * r, z + sin(a) * r, h * (.45 + .65 * random()), random() * 6.28, .035 + .04 * random(), random()]) }
  const weedMat = soak(new T.MeshPhysicalMaterial({color: '#fff', roughness: .45, side: T.DoubleSide, clearcoat: .4}), {
    vhead: 'attribute vec4 blade;attribute vec2 more;varying float vH,vS;uniform float time;', vmain: `{float h=position.y;vH=h;vS=more.y;float w=more.x*(sin(3.14159*pow(h*.93+.05,.7)))*(1.+.12*sin(h*40.+more.y*20.));float a=blade.w;vec2 d=vec2(cos(a),sin(a));
    float s=sin(time*.8+blade.x*1.5+h*2.6)*.16*h+sin(time*1.7+more.y*9.+h*5.)*.035*h;vec2 lean=d.yx*vec2(-1.,1.)*(more.y-.5)*.7*h*h+vec2(s,s*.6)*blade.z;transformed=vec3(blade.x+d.x*position.x*w+lean.x,ground0(blade.xy)+h*blade.z*(1.-.12*abs(s)),blade.y+d.y*position.x*w+lean.y);}`.replace('ground0(blade.xy)', '(.0)'),
    head: 'varying float vH,vS;', color: 'diffuseColor.rgb=mix(vec3(.03,.10,.015),mix(vec3(.16,.34,.03),vec3(.34,.13,.03),step(.72,vS)),vH)*(.7+.6*vS);', glow: 'totalEmissiveRadiance+=diffuseColor.rgb*.10*vH;'})
  // the blades need the light from the lamp to pass through them, so both sides are lit the same way
  const wg = new T.InstancedBufferGeometry(); wg.index = bg.index; for (const k in bg.attributes) wg.setAttribute(k, bg.attributes[k])
  wg.setAttribute('blade', new T.InstancedBufferAttribute(new Float32Array(blades.flatMap(b => [b[0], b[1], b[2], b[3]])), 4)); wg.setAttribute('more', new T.InstancedBufferAttribute(new Float32Array(blades.flatMap(b => [b[4], b[5]])), 2)); wg.instanceCount = blades.length
  const weeds = new T.Mesh(wg, weedMat); weeds.frustumCulled = false; group.add(weeds)
  // ---- the back wall and the ends
  const wall = soak(new T.MeshBasicMaterial({color: '#fff', side: T.DoubleSide}), {color: 'float u=clamp(vWorldP.y/3.5,0.,1.);diffuseColor.rgb=mix(vec3(.002,.012,.02),vec3(.015,.10,.13),u*u)*(.8+.4*fbm(vWorldP*.8));'})
  const back = new T.Mesh(new T.PlaneGeometry(TANK.x * 2, TANK.top + 1), wall); back.position.set(0, TANK.top / 2 - .1, -TANK.z); group.add(back)
  for (const s of [-1, 1]) { const e = new T.Mesh(new T.PlaneGeometry(TANK.z * 2, TANK.top + 1), wall); e.rotation.y = PI / 2; e.position.set(s * TANK.x, TANK.top / 2 - .1, 0); group.add(e) }
  // ---- the surface from below: a rippled mirror with the lamp in it
  const top = new T.Mesh(new T.PlaneGeometry(TANK.x * 2, TANK.z * 2).rotateX(PI / 2), soak(new T.MeshBasicMaterial({color: '#fff', side: T.DoubleSide}), {color: `vec2 q=vWorldP.xz;float a=vn(vec3(q*3.,time*.6)),b=vn(vec3(q*6.+9.,time*.9)),l=causticAt(vec3(q.x,0.,q.y))*.5+.3;vec2 w=q+vec2(a-.5,b-.5)*.8;
    float lamp=smoothstep(2.4,1.2,abs(w.x))*smoothstep(1.,.3,abs(w.y));diffuseColor.rgb=mix(vec3(.01,.07,.09),vec3(.05,.24,.27),a*b*2.)+vec3(1.3,1.6,1.55)*lamp*(.4+.9*l);`}))
  top.position.y = TANK.top; group.add(top)
  // ---- frame
  const dark = new T.MeshLambertMaterial({color: '#0b0b0e'}), frame = new T.Group()
  for (const y of [-.2, TANK.top + .35]) for (const [w, d, x, z2] of [[TANK.x * 2 + .34, .16, 0, TANK.z + .1], [TANK.x * 2 + .34, .16, 0, -TANK.z - .1], [.16, TANK.z * 2 + .3, TANK.x + .1, 0], [.16, TANK.z * 2 + .3, -TANK.x - .1, 0]]) { const m = new T.Mesh(new T.BoxGeometry(w, .30, d), dark); m.position.set(x, y, z2); frame.add(m) }
  const seam = new T.MeshLambertMaterial({color: '#0c1012'}); for (const s of [-1, 1]) for (const e of [-1, 1]) { const m = new T.Mesh(new T.CylinderGeometry(.05, .05, TANK.top + .6, 8), seam); m.position.set(s * TANK.x, TANK.top / 2, e * TANK.z); frame.add(m) }
  soak(dark); soak(seam); group.add(frame)
  group.updateMatrixWorld(true); group.traverse(o => { o.matrixAutoUpdate = false })
  return {group, sand, rocks, top, back, frame, weeds}
}
