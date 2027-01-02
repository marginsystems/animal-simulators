// What stands about in the tank: shells to crack, things to break, and the animals that walk away offended.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {breakable} from './shatter.js'
import {createBuilder, createBones, reach} from './build.js'
import {soak, shared, TANK} from './water.js'
import {random} from './film.js'
import {ground} from './tank.js'
const {sin, cos, PI, abs, min, max, exp, hypot} = Math, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
function sheet(nu, nv, f) { const g = new T.PlaneGeometry(1, 1, nu, nv), p = g.attributes.position, uv = g.attributes.uv, o = V(); for (let i = 0; i < p.count; i++) { f(uv.getX(i), uv.getY(i), o); p.setXYZ(i, o.x, o.y, o.z) } g.computeVertexNormals(); return g }
// A snail shell is one curve: a ring that turns, shrinks and climbs, always by the same share.
let fine = 1 // phones get fewer corners
function snailShell(turns = 3.6, size = .2, tall = 1.25) { return sheet(fine < 1 ? 16 : 24, fine < 1 ? 92 : 130, (u, v, o) => { const a = v * turns * 2 * PI, k = exp(-a * .118), R = size * .62 * k, r = size * .60 * k, th = u * 2 * PI, w = R + r * cos(th) * .95; o.set(w * cos(a), size * tall * (1 - k) * 1.55 + r * sin(th) * 1.08, w * sin(a)); }) }
// the horny lid a snail pulls shut behind itself
function lid(size) { return sheet(26, 6, (u, v, o) => { const a = .16, k = exp(-a * .118), R = size * .62 * k, r = size * .585 * k * v, th = u * 2 * PI, w = R + r * cos(th) * .95; o.set(w * cos(a) , size * .02 + r * sin(th) * 1.08, w * sin(a) - .02 * (1 - v * v)) }) }
const snailBody = (turns, size) => { const a = snailShell(turns, size).toNonIndexed(), b = lid(size).toNonIndexed(), uv = b.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i), -1 - uv.getY(i)); return mergeGeometries([a, b]) }
function valve(s) { return sheet(fine < 1 ? 28 : 44, fine < 1 ? 14 : 24, (u, v, o) => { const a = (u - .5) * PI * 1.12, r = v ** .8 * .24 * (1 + .10 * cos(a)), rib = .007 * cos(u * 90) * v; o.set(sin(a) * r * 1.12, s * (.115 * sin(min(1, v * .98) * PI * .5 + PI * .5) ** .0 * Math.sqrt(max(0, 1 - v ** 2.4)) + rib) + s * .004, cos(a) * r - .08) }) }
const box = (w, h, d, x, y, z, n = 6) => new T.BoxGeometry(w, h, d, max(2, Math.round(w * n * 3)), max(2, Math.round(h * n * 3)), max(1, Math.round(d * n * 3))).translate(x, y, z), tube = (r0, r1, h, x, y, z, o = false, seg = 28) => new T.CylinderGeometry(r1, r0, h, seg, max(2, Math.round(h * 16)), o).translate(x, y + h / 2, z)
function castle() {
  const parts = [], tower = (x, z, r, h) => { parts.push(tube(r * 1.12, r, h, x, 0, z)); parts.push(tube(r * 1.0, r * 1.22, .05, x, h, z)); for (let i = 0; i < 7; i++) { const a = i / 7 * 2 * PI; parts.push(box(.052, .06, .035, 0, 0, r * 1.14, 8).rotateY(a).translate(x, h + .08, z)) } }
  tower(-.30, .12, .13, .52); tower(.30, .12, .13, .46); tower(.06, -.14, .16, .80); parts.push(box(.52, .34, .10, 0, .17, .14)); for (let i = 0; i < 5; i++) parts.push(box(.06, .06, .10, -.20 + i * .10, .37, .14)); parts.push(new T.ConeGeometry(.185, .28, 28, 8, true).translate(.06, 1.0, -.14))
  return mergeGeometries(parts.map(g => g.index ? g.toNonIndexed() : g))
}
let boardTex; function boardPicture() { if (boardTex) return boardTex; const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#e9dcc0'; x.fillRect(0, 0, 512, 256); x.strokeStyle = '#a3261c'; x.lineWidth = 14; x.strokeRect(16, 16, 480, 224); x.fillStyle = '#a3261c'; x.textAlign = 'center'; x.font = '800 104px Fraunces, Georgia, serif'; x.fillText('NO', 256, 118); x.font = '800 82px Fraunces, Georgia, serif'; x.fillText('FISHING', 256, 202); for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(60,40,20,${random() * .10})`; x.fillRect(random() * 512, random() * 256, random() * 60, 1.5) } boardTex = new T.CanvasTexture(c); boardTex.colorSpace = T.SRGBColorSpace; boardTex.anisotropy = 4; return boardTex }

const LOOK = {
  snail: {color: 'float w=vUv0.y*3.6,b=fract(vUv0.x*3.+.1);vec3 k=mix(vec3(.62,.40,.20),vec3(.82,.68,.46),fbm(vLocal*22.));k=mix(k,vec3(.24,.06,.03),smoothstep(.42,.5,abs(b-.5)+.12*(vn(vLocal*40.)-.5))*.85);k*=.8+.3*sin(vUv0.y*330.);if(vUv0.y<-.5){float q=-1.-vUv0.y;k=mix(vec3(.20,.09,.04),vec3(.42,.24,.10),.5+.5*sin((q+vUv0.x)*38.));}diffuseColor.rgb=k;float bump=vUv0.y<0.?0.:sin(vUv0.y*330.)*.0012;', normal: 'normal=bumped(normal,-vViewPosition,bump,1.);'},
  clam: {color: 'float g=vUv0.y;vec3 k=mix(vec3(.80,.62,.50),vec3(.45,.16,.20),.5+.5*sin(g*46.+fbm(vLocal*12.)*5.));k=mix(k,vec3(.75,.7,.62),smoothstep(.3,0.,g));diffuseColor.rgb=k*(.7+.5*vn(vLocal*50.));float bump=sin(g*120.)*.0010;', normal: 'normal=bumped(normal,-vViewPosition,bump,1.);'},
  castle: {color: 'float m=fbm(vWorldP*4.);vec2 br=vec2(atan(vLocal.x,vLocal.z)*3.,vLocal.y*13.);br.x+=step(.5,fract(br.y*.5))*.5;vec2 bf=abs(fract(br)-.5);float mor=smoothstep(.40,.48,max(bf.x*.9,bf.y));vec3 k=mix(vec3(.62,.38,.30),vec3(.72,.52,.42),vn(vec3(floor(br),1.)));k=mix(k,vec3(.20,.12,.10),mor*.7);if(vLocal.y>.87)k=vec3(.10,.20,.42)*(1.-.4*mor);k=mix(k,vec3(.08,.20,.05),smoothstep(.55,.72,m)*smoothstep(.7,.0,vLocal.y));float door=smoothstep(.01,.0,abs(vLocal.x)-.085)*step(vLocal.y,.17+sqrt(max(0.,.0072-vLocal.x*vLocal.x)))*step(.17,vLocal.z);k=mix(k,vec3(.02,.012,.01),door);diffuseColor.rgb=k*.9;float bump=-mor*.006;', normal: 'normal=bumped(normal,-vViewPosition,bump,1.);'}
}
// ---- the owners of the shells
const slugMat = () => soak(new T.MeshPhysicalMaterial({color: '#c99a6c', roughness: .30, clearcoat: 1, clearcoatRoughness: .12, side: T.DoubleSide}), {uniforms: {}, color: 'diffuseColor.rgb=mix(vec3(.56,.24,.27),vec3(.22,.06,.11),smoothstep(.30,.72,fbm(vLocal*24.)))*(.55+.75*smoothstep(0.,.13,vLocal.y));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.98,.72,.55),smoothstep(.66,.86,vn(vLocal*130.))*.55);float bump=fbm(vLocal*36.)*.0035+vn(vLocal*150.)*.0010;', normal: 'normal=bumped(normal,-vViewPosition,bump,1.);', glow: '{float tr=pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),1.6);totalEmissiveRadiance+=vec3(.34,.09,.03)*(.10+.55*tr);}'})
let shareSlug, eyeWhite, eyeDark
export function slug(scale = 1) {
  shareSlug ??= slugMat(); eyeWhite ??= soak(new T.MeshPhysicalMaterial({color: '#e8dcc4', roughness: .35, clearcoat: 1})); eyeDark ??= soak(new T.MeshPhysicalMaterial({color: '#0a0506', roughness: .1, clearcoat: 1}))
  // a soft body: a frilled sole, the coil that filled the shell, a neck and a head with a jutting lip
  const g = new T.Group(), eyes = [], sole = sheet(40, 40, (u, v, o) => { const a = u * 2 * PI, z = .5 - v, e = sin(PI * min(.9999, max(1e-4, v))) ** .45 * (v > .55 ? 1 - (v - .55) * 1.55 : 1), frill = 1 + .07 * cos(v * 74) + .05 * sin(v * 31); o.set(cos(a) * .074 * e * frill, max(0, sin(a)) * .030 * e + .004, z * .46) })
  const coil = sheet(26, 60, (u, v, o) => { const a = u * 2 * PI, t = v * 7.4, k = exp(-t * .20), r = .058 * k * Math.sqrt(min(1, v * 9)) * (v > .97 ? (1 - v) / .03 : 1), R = .050 * k; o.set(.03 * (1 - k) * 2.2 + r * cos(a), .078 + (R + r * sin(a)) * cos(t) * .95, -.030 - (R + r * sin(a)) * sin(t)) })
  const neck = sheet(26, 26, (u, v, o) => { const a = u * 2 * PI, r = (.050 + .016 * sin(v * PI) + (v > .8 ? .010 : 0)) * Math.sqrt(min(1, (1 - v) * 7)), wr = 1 + .035 * sin(v * 58); o.set(cos(a) * r * wr * 1.02, .034 + .056 * v ** .8 + sin(a) * r * wr * .92, .02 + v * .165) })
  for (const q of [sole, coil, neck]) g.add(new T.Mesh(q, shareSlug))
  for (const s of [-1, 1]) {
    const st = new T.Group(); st.position.set(s * .026, .118, .125); st.rotation.set(-.2, 0, s * -.30)
    const stem = new T.Mesh(new T.CylinderGeometry(.0075, .017, .10, 12, 6).translate(0, .05, 0), shareSlug), ball = new T.Mesh(new T.SphereGeometry(.024, 20, 16), eyeWhite), pupil = new T.Mesh(new T.SphereGeometry(.0150, 14, 10).translate(0, 0, .0115), eyeDark), lid = new T.Mesh(new T.SphereGeometry(.0268, 20, 12, 0, 6.283, 0, 1.42), shareSlug)
    ball.position.y = .112; lid.rotation.set(.62, 0, s * .80); ball.add(pupil, lid); st.add(stem, ball); g.add(st); eyes.push({st, ball, s})
    const feeler = new T.Mesh(new T.CapsuleGeometry(.0065, .034, 4, 8), shareSlug); feeler.position.set(s * .036, .070, .186); feeler.rotation.set(1.2, 0, s * -.6); g.add(feeler)
  }
  const mouth = new T.Mesh(new T.TorusGeometry(.024, .0042, 8, 24, PI), eyeDark), lip = new T.Mesh(new T.CapsuleGeometry(.011, .034, 5, 10).rotateZ(PI / 2), shareSlug); mouth.position.set(0, .060, .199); mouth.rotation.x = -.30; lip.scale.set(1.15, .7, .7); lip.position.set(0, .047, .192); g.add(mouth, lip)
  g.scale.setScalar(scale); g.traverse(m => { m.castShadow = true }); g.userData.eyes = eyes; return g
}
const Q1 = new T.Vector3()
export function glare(g, at, t, mood = 1) {
  const eyes = g.userData.eyes; if (!eyes?.length) return
  for (const {st, s} of eyes) st.rotation.x = -.2 + .08 * sin(t * 2 + s)
  g.updateWorldMatrix(true, true)
  for (const {st, ball} of eyes) { Q1.copy(at); st.worldToLocal(Q1).sub(ball.position); ball.rotation.set(Math.max(-1, Math.min(1, -Math.atan2(Q1.y, hypot(Q1.x, Q1.z)))), Math.max(-1.4, Math.min(1.4, Math.atan2(Q1.x, Q1.z))), 0) }
}

// ---- a small shore crab, also from plates and bones; claws go up when you come close
const CRAB = `int id=int(vPaint.x+.5);vec3 k=mix(vec3(.55,.10,.03),vec3(.72,.24,.05),fbm(vLocal*20.));float bump=vn(vLocal*55.)*.004;if(id==1){k=mix(k,vec3(.25,.06,.04),smoothstep(.5,.65,fbm(vLocal*31.)));k=mix(k,vec3(.8,.5,.3),smoothstep(.62,.72,vn(vLocal*70.))*.6);}if(id==3)k=mix(k,vec3(.88,.74,.58),smoothstep(.45,.9,vPaint.z));if(id==4){k=vec3(.01);bump=0.;}if(id==5)k=mix(k,vec3(.02,.01,.01),smoothstep(.6,.95,vPaint.z));diffuseColor.rgb=k;`
let crabMat
export function crab(size = 1) {
  const B = createBuilder(), {bone, bind, list} = createBones(), root = bone('root', null), body = bone('b', root, 0, .10, 0), legs = [], claws = [], eyes = []
  crabMat ??= soak(new T.MeshPhysicalMaterial({color: '#fff', roughness: .35, clearcoat: .8, clearcoatRoughness: .25, side: T.DoubleSide}), {vhead: 'attribute vec4 paint;varying vec4 vPaint;', vmain: 'vPaint=paint;', head: 'varying vec4 vPaint;', color: CRAB, normal: 'normal=bumped(normal,-vViewPosition,bump,1.);'})
  B.sheet(body.at, 1, 40, 26, (u, v, p) => { const a = u * 2 * PI, b = v * PI, r = sin(b), tooth = 1 + .05 * max(0, cos(a * 13)) * (cos(a) > -.2 ? 1 : 0); p.set(sin(a) * r * .185 * tooth * (1 + .12 * cos(a)), cos(b) * (b < PI / 2 ? .056 : .046), cos(a) * r * .128 * tooth) }, {wrap: true})
  for (const s of [-1, 1]) {
    const e = bone('', body, s * .048, .022, .098, .3, 0, 0); B.limb(e.at, 1, -.01, .034, v => [.010, .012, 0, -.004 + .030 * v], {nu: 10, nv: 6, cap: .2}); B.sheet(e.at, 4, 12, 10, (u, v, p) => { const a = u * 2 * PI, b = v * PI; p.set(sin(b) * cos(a) * .017, .035 + cos(b) * .021, sin(b) * sin(a) * .017 + .02) }, {wrap: true}); eyes.push(e)
    for (let i = 0; i < 4; i++) { const hip = bone('', body, s * .13, -.012, .05 - i * .045), knee = bone('', hip, 0, 0, .125); B.limb(hip.at, 5, -.02, .13, v => [.011 * (1 - .3 * v), .023 * (1 - .45 * v)], {nu: 9, nv: 6}); B.limb(knee.at, 5, -.01, .15, v => [.008 * (1 - v * .9), .014 * (1 - v * .92) + .002 * Math.sin(v * 3.1)], {nu: 8, nv: 8, cap: .03}); legs.push({hip, knee, s, i}) }
    const a = bone('', body, s * .12, 0, .075, 0, s * .8), c = bone('', a, 0, 0, .105, 0, s * -1.5), f = bone('', c, 0, .012, .12); B.limb(a.at, 1, -.02, .115, v => [.022, .026], {nu: 10, nv: 6, cap: .2}); B.limb(c.at, 3, -.015, .215, v => { const h = sin(PI * min(1, v * .9 + .12)) ** .7; return [.032 * h, (v < .62 ? .055 : .030) * h, 0, v > .62 ? -.022 * (v - .62) / .38 : 0] }, {nu: 14, nv: 16}); B.limb(f.at, 3, -.01, .10, v => [.016 * (1 - v * .6), .020 * (1 - v * .7), 0, .020 * sin(v * PI)], {nu: 9, nv: 8}); claws.push({a, c, f, s})
  }
  const mesh = bind(B.geometry(), crabMat), group = new T.Group(); mesh.castShadow = mesh.receiveShadow = true; group.add(root, mesh); const tmp = V(), pole = V(), q = new T.Quaternion(), st = {phase: random() * 9, go: 0, threat: 0, tumble: 0, t: random() * 9}; root.scale.setScalar(size)
  function pose(dt, way = 1) {
    st.t += dt; st.phase += dt * st.go * 17; body.rotation.set(-.12 - .22 * st.threat, 0, sin(st.phase) * .05 * st.go); body.position.y = (.105 + .03 * st.threat + .01 * abs(sin(st.phase))) ; eyes.forEach((e, i) => { e.rotation.z = sin(st.t * 1.3 + i * 2) * .12 })
    claws.forEach(({a, c, f, s}, i) => { const wave = st.threat * sin(st.t * 5 + (s > 0 ? 0 : .9)) * .18; a.rotation.set(-.2 - 1.0 * st.threat + wave, s * (.8 + .25 * st.threat), 0); c.rotation.set(-.05 - .25 * st.threat, s * -1.5 * (1 - .55 * st.threat), 0); f.rotation.x = -.18 - (.25 + .22 * sin(st.t * 6 + i)) * (.2 + st.threat) })
    root.updateMatrixWorld(true); root.getWorldQuaternion(q); legs.forEach(l => { const p = st.phase + l.i * 1.7 + (l.s > 0 ? PI : 0), lift = max(0, sin(p)) * st.go; tmp.set(l.s * (.27 + .012 * l.i) + cos(p) * .045 * st.go * way, .003 + lift * .05, .085 - l.i * .075).multiplyScalar(1); root.localToWorld(tmp); pole.set(l.s * .5, 1, 0).applyQuaternion(q); reach(l.hip, l.knee, .125 * size, .15 * size, tmp, pole) }); root.updateMatrixWorld(true)
  }
  return {group, root, body, pose, st, size}
}

export async function createPrey({coarse = false} = {}) {
  fine = coarse ? .6 : 1
  const group = new T.Group(), list = []
  const make = (kind, mesh, x, z, o) => { const y = ground(x, z), holder = new T.Group(); if (mesh.geometry && kind !== 'hermit') { mesh.updateMatrix(); const b = new T.Box3().setFromBufferAttribute(mesh.geometry.attributes.position.clone().applyMatrix4(mesh.matrix)); mesh.position.y -= b.min.y + .045 } holder.position.set(x, y, z); holder.add(mesh); group.add(holder); mesh.floor = 0; const it = {kind, mesh, holder, home: V(x, y, z), homeTurn: o.turn || 0, pos: V(x, y + (o.up ?? .16), z), up: o.up ?? .16, r: o.r ?? .2, hard: o.hard ?? .8, hp: o.hp ?? 1, full: o.hp ?? 1, food: o.food || 0, broken: false, hits: 0, owner: null, age: 0, ...o.more}; holder.rotation.y = it.homeTurn; list.push(it); return it }
  const spots = [[.55, .55], [-1.55, .35], [1.75, -.35], [-1.25, -1.05]]
  for (const [i, [x, z]] of spots.entries()) { const s = breakable(snailBody(3.6, .185 + .02 * i), LOOK.snail, {pieces: 11}); s.rotation.set(-1.32, 0, .20); s.position.set(0, .115 + .012 * i, .10); const it = make('snail', s, x, z, {turn: i * 1.7 + .4, food: 1, r: .22, up: .17}); it.owner = slug(1.1 + .08 * i); it.owner.visible = false; it.holder.add(it.owner); it.owner.position.set(-.02, 0, .10) }
  for (const [x, z, a] of [[-1.05, 1.15, .5], [2.35, .55, 2.2]]) { const g = mergeGeometries([valve(1), valve(-1)].map(g => g.toNonIndexed())), s = breakable(g, LOOK.clam, {pieces: 12, material: {clearcoat: .35, roughness: .45}}); s.position.y = .115; s.rotation.x = -.20; make('clam', s, x, z, {turn: a, food: 1, r: .25, up: .13, hp: 1}) }
  { const s = breakable(castle(), LOOK.castle, {pieces: 14, material: {clearcoat: .5, roughness: .4}}); make('castle', s, 1.35, -.95, {turn: -.35, r: .42, up: .3, hp: 2, hard: .95}) }
  { const post = tube(.028, .024, .62, 0, 0, 0, false, 10), board = box(.62, .31, .035, 0, .60, .03, 10), n = [post.toNonIndexed(), board.toNonIndexed()]; { const uv = n[0].attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, -1, 0) } { const uv = n[1].attributes.uv, p = n[1].attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) + .31) / .62, (p.getY(i) - .445) / .31) }
    const s = breakable(mergeGeometries(n), {head: 'uniform sampler2D words;', uniforms: {words: {value: boardPicture()}}, color: 'float gr=vn(vec3(vLocal.xy*vec2(9.,90.),1.));vec3 k=vec3(.33,.19,.09)*(.6+.7*gr);if(vUv0.x>=0.&&vLocal.z>.02)k=texture2D(words,vUv0).rgb*(.75+.35*gr);diffuseColor.rgb=k;'}, {pieces: 9, material: {clearcoat: .1, roughness: .6}}); make('sign', s, -2.15, .95, {turn: .55, r: .26, up: .42, hp: 1, hard: .7}) }
  { const base = box(.44, .20, .28, 0, .10, 0, 8), lid = sheet(18, 16, (u, v, o) => { const a = u * PI; o.set((v - .5) * .46, .20 + sin(a) * .11, cos(a) * .145) }).toNonIndexed(), s = breakable(mergeGeometries([base.toNonIndexed(), lid]), {color: 'float pl=smoothstep(.06,.0,abs(fract(vLocal.y*14.)-.5)*.5);vec3 k=mix(vec3(.26,.11,.04),vec3(.38,.19,.08),vn(vec3(vLocal.x*7.,vLocal.y*60.,vLocal.z*7.)));k*=1.-.6*pl;float band=step(.86,fract(abs(vLocal.x)*5.6+.35))+step(abs(vLocal.y-.205),.013);k=mix(k,vec3(.78,.50,.12),clamp(band,0.,1.));diffuseColor.rgb=k;metalnessFactor2=clamp(band,0.,1.)*.8;', head: 'float metalnessFactor2=0.;', rough: 'roughnessFactor=mix(.55,.25,metalnessFactor2);'}, {pieces: 11, material: {roughness: .5, clearcoat: .3}}); make('chest', s, -2.35, -.45, {turn: .3, r: .27, up: .18, hp: 1, hard: .8}) }
  // a hermit crab in a borrowed shell, and a crab with opinions
  { const s = breakable(snailShell(3.4, .19), LOOK.snail, {pieces: 11}), c = crab(.62); s.position.set(0, .15, -.06); s.rotation.set(-.5, .6, .6); const it = make('hermit', s, 1.0, 1.15, {turn: -2, food: 1, r: .23, up: .2, more: {walker: c, speed: 0, dir: 1}}); it.holder.add(c.group) }
  { const c = crab(1.05); const it = make('crab', new T.Object3D(), -.92, .42, {turn: .2, food: 0, r: .26, up: .13, hp: 1, more: {walker: c, dir: 1, wait: 1}}); it.holder.add(c.group) }
  const v = V()
  function reset() { for (const it of list) { it.broken = false; it.hp = it.full; it.hits = 0; it.age = 0; it.holder.position.copy(it.home); it.holder.rotation.set(0, it.homeTurn, 0); it.holder.visible = true; it.fled = 0; it.mesh.mend?.(); it.mesh.visible = true; it.pos.copy(it.home).setY(it.home.y + it.up); if (it.owner) { it.owner.visible = false; it.owner.position.set(-.02, 0, .10); it.owner.rotation.set(0, 0, 0) } if (it.walker) { it.walker.st.tumble = 0; it.walker.st.go = it.walker.st.threat = 0; it.walker.root.position.set(0, 0, 0); it.walker.root.rotation.set(0, 0, 0) } } }
  // Returns what came of it.
  function hit(it, from, push, power) { it.hits++; if (it.kind === 'crab') { it.fled = 1.6; it.walker.st.tumble = 1; it.kick = push.clone().setY(0).normalize().multiplyScalar(1.7 * power); return 'bowled' } it.hp -= .55 + .6 * power; if (it.hp > 0) { it.mesh.crack = 1; return 'cracks' } it.broken = true; if (it.owner) it.owner.rotation.y = Math.atan2(-push.x, -push.z) - it.holder.rotation.y; it.mesh.crack = 1; it.mesh.burst(from, push, .9 + .5 * power); if (it.kind === 'hermit') it.fled = 3; return 'breaks' }
  function update(dt, fxDt, me, t) {
    for (const it of list) {
      if (it.broken && fxDt) { it.mesh.age += fxDt; it.age += fxDt; const g = max(0, (it.age - 9) / 2); it.mesh.gone = min(1, g); if (g >= 1) it.mesh.visible = false }
      if (it.owner) { if (it.broken) { it.owner.visible = true; it.owner.scale.setScalar(1.15 * min(1, .3 + it.age * 3)); const k = max(0, it.age - 1.5); it.owner.position.z = .10 - .0 * k; v.copy(it.holder.position).sub(me.pos).setY(0); if (k > 0) { const away = Math.atan2(v.x, v.z) - it.holder.rotation.y; it.owner.rotation.y += Math.atan2(sin(away - it.owner.rotation.y), cos(away - it.owner.rotation.y)) * (1 - exp(-dt * 1.2)); it.owner.translateZ(dt * .10); it.owner.scale.z = 1.08 + .12 * sin(it.age * 5) } } if (it.owner.visible) glare(it.owner, me.eye, t) }
      if (it.walker) {
        const w = it.walker, d = hypot(me.pos.x - it.holder.position.x, me.pos.z - it.holder.position.z); let sp = 0
        if (it.kind === 'crab') { w.st.threat += ((d < 1.35 && !it.fled ? 1 : 0) - w.st.threat) * (1 - exp(-dt * 5)); if (it.fled > 0) { it.fled = max(0, it.fled - dt); sp = 1.3 } else if (d < .75) sp = .5; else if ((it.wait -= dt) < 0) { it.wait = 1.5 + random() * 3; it.dir = random() < .5 ? -1 : 1; it.stroll = random() * .9 } else if (it.stroll > 0) { it.stroll -= dt; sp = .22 } }
        else { it.fled = max(0, (it.fled || 0) - dt); w.st.threat += ((d < 1 && !it.broken ? .5 : 0) - w.st.threat) * (1 - exp(-dt * 4)); if (it.broken) sp = it.fled ? 1.1 : 0; else if ((it.wait = (it.wait ?? 2) - dt) < 0) { it.wait = 3 + random() * 3; it.stroll = .9; it.dir = random() < .5 ? -1 : 1 } else if (it.stroll > 0) { it.stroll -= dt; sp = .14 } }
        if (it.kick) { it.holder.position.addScaledVector(it.kick, dt); it.kick.multiplyScalar(exp(-dt * 3.5)); if (it.kick.length() < .05) it.kick = null }
        w.st.tumble = max(0, w.st.tumble - dt * 1.3); w.root.rotation.x = -w.st.tumble * 6.283 * (w.st.tumble > .02 ? 1 : 0); w.root.position.y = sin(w.st.tumble * PI) * .35
        if (sp && w.st.tumble < .3) { // crabs run sideways, facing you
          const face = Math.atan2(me.pos.x - it.holder.position.x, me.pos.z - it.holder.position.z); it.holder.rotation.y += Math.atan2(sin(face - it.holder.rotation.y), cos(face - it.holder.rotation.y)) * (1 - exp(-dt * 4)); v.set(1, 0, 0).applyAxisAngle(Y, it.holder.rotation.y).multiplyScalar(it.dir * sp * dt); if (it.fled) v.addScaledVector(Q1.copy(it.holder.position).sub(me.pos).setY(0).normalize(), sp * dt * .8); it.holder.position.add(v)
          if (abs(it.holder.position.x) > 2.6 || abs(it.holder.position.z) > 1.35) { it.dir *= -1; it.holder.position.x = max(-2.6, min(2.6, it.holder.position.x)); it.holder.position.z = max(-1.35, min(1.35, it.holder.position.z)) } it.holder.position.y = ground(it.holder.position.x, it.holder.position.z)
        }
        w.st.go += ((sp ? min(1, sp * 1.4 + .3) : 0) - w.st.go) * (1 - exp(-dt * 9)); w.pose(dt, it.dir); it.pos.copy(it.holder.position); it.pos.y += it.up
      }
    }
  }
  return {group, list, hit, update, reset}
}
const Y = V(0, 1, 0)
