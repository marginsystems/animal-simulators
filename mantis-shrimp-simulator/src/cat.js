// The cat. A ginger tabby whose face is lit by the tank and whose edges are lit by the tree.
import * as T from 'three'
import {createStrands} from './strands.js'
import {shared, WATER, NOISE} from './water.js'
import {random} from './film.js'
const {sin, cos, PI, abs, min, max, exp, sign} = Math, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => min(b, max(a, x)), mix = (a, b, t) => a + (b - a) * t
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x) }
const d0 = V(), bump = (d, x, y, z, s) => { const l = Math.hypot(x, y, z); return exp(-((d.x - x / l) ** 2 + (d.y - y / l) ** 2 + (d.z - z / l) ** 2) / (s * s)) }
// The skull as a distance in every direction, +z is the way it looks.
function skull(d, out) {
  let r = .60 + .035 * bump(d, 0, 1, .1, .7) - .02 * bump(d, 0, .35, 1, .3)
  r += .115 * bump(d, .85, -.32, .42, .45) + .115 * bump(d, -.85, -.32, .42, .45) // cheeks
  r += .150 * bump(d, .17, -.30, 1, .24) + .150 * bump(d, -.17, -.30, 1, .24) + .10 * bump(d, 0, -.16, 1, .20) + .07 * bump(d, 0, -.62, 1, .25) // muzzle and chin
  r -= .060 * bump(d, .42, .10, 1, .22) + .060 * bump(d, -.42, .10, 1, .22) // where the eyes go
  return out.copy(d).multiplyScalar(r).multiply(d0.set(1.06, .93, .92))
}
const ginger = new T.Color('#c4702c'), dark = new T.Color('#6e2c0c'), pale = new T.Color('#ecc08a'), white = new T.Color('#f8efe2'), tmpC = new T.Color()
function coat(d, out) { // stripes over the brow, rings on the cheeks, a white muzzle
  const m = abs(d.x) * 21 - 1.2 + 1.4 * smooth(.3, .8, d.y) + .6 * sin(d.y * 7), brow = smooth(.26, .48, d.y) * smooth(-.4, .2, d.z) * smooth(.62, .45, abs(d.x)), s = smooth(.15, .60, -cos(m)) * brow + smooth(.45, .9, sin((d.y * 13 + abs(d.x) * 6))) * smooth(.35, .7, abs(d.x)) * (1 - brow)
  out.copy(ginger).lerp(pale, .62 * smooth(.35, .92, d.z) * smooth(.75, .30, d.y) + .22 * smooth(.2, .9, d.z)).lerp(dark, clamp(s) * .75)
  const w = smooth(.62, .82, 1.12 * bump(d, 0, -.36, 1, .42) + .7 * bump(d, 0, -.8, .8, .42) + .5 * bump(d, 0, -.05, 1, .11)) , rings = bump(d, .42, .08, 1, .27) + bump(d, -.42, .08, 1, .27); out.lerp(white, clamp(w + .75 * smooth(.40, .85, rings))); return out
}
export const catLight = {sun: {value: new T.Color(1.15, 1.3, 1.25)}, from: {value: V(0, .25, -1)}, above: {value: new T.Color(.10, .085, .085)}, below: {value: new T.Color(.05, .07, .08)}, rim: {value: new T.Color(4.2, 1.9, .7)}, rimFrom: {value: V(-.55, .45, .8)}}
export function createCat({coarse = false} = {}) {
  const group = new T.Group(), neck = new T.Group(), head = new T.Group(); group.add(neck); neck.add(head); head.rotation.order = 'YXZ'
  const L = {sun: catLight.sun, from: catLight.from, above: catLight.above, below: catLight.below, rim: catLight.rim, rimFrom: catLight.rimFrom}
  const skin = (extra = '', opts = {}) => new T.ShaderMaterial({uniforms: {...shared, sunColor: L.sun, sunFrom: L.from, above: L.above, below: L.below, rim: L.rim, rimFrom: L.rimFrom, ...(opts.uniforms || {})}, vertexColors: !!opts.colors, side: opts.side || T.FrontSide, vertexShader: `varying vec3 vWorldP,vN,vL;varying vec3 vC;void main(){vL=position;vC=${opts.colors ? 'color' : 'vec3(1.)'};vec4 w=modelMatrix*vec4(position,1.);vWorldP=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`, fragmentShader: `varying vec3 vWorldP,vN,vL,vC;uniform vec3 sunColor,sunFrom,above,below,rim,rimFrom;${opts.head || ''}${WATER}${NOISE}
    void main(){vec3 N=normalize(vN)*(gl_FrontFacing?1.:-1.),V=normalize(cameraPosition-vWorldP),L=normalize(sunFrom),R=normalize(rimFrom),k=vC,add=vec3(0.);${extra}
      vec3 c=k*(mix(below,above,N.y*.5+.5)+sunColor*.318*max(0.,dot(N,L)*.75+.25))+(k*.8+.04)*rim*pow(max(0.,1.-abs(dot(N,V))),3.)*max(0.,dot(N,R)*.7+.3)+add;gl_FragColor=vec4(dimmed(c,vWorldP),1.);}`})
  // ---- head
  const sg = new T.SphereGeometry(1, 64, 48), p = sg.attributes.position, colours = [], v = V(), o = V(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); coat(v, tmpC); { const u = .75 + .35 * smooth(.45, .8, tmpC.b); colours.push(tmpC.r * u * 1.06, tmpC.g * u * .98, tmpC.b * u * .86) } skull(v, o); p.setXYZ(i, o.x, o.y, o.z) }
  sg.setAttribute('color', new T.Float32BufferAttribute(colours, 3)); sg.computeVertexNormals(); head.add(new T.Mesh(sg, skin('', {colors: true})))
  const strands = [], normalAt = (d, out) => { const e = .02, a = skull(d, V()), t1 = V(d.y, -d.x, .01).normalize(), t2 = V().crossVectors(d, t1), b = skull(d.clone().addScaledVector(t1, e).normalize(), V()), c = skull(d.clone().addScaledVector(t2, e).normalize(), V()); out.crossVectors(b.sub(a), c.sub(a)).normalize(); if (out.dot(d) < 0) out.negate(); return out }
  const q = coarse ? .45 : 1, headCount = Math.round(24000 * q)
  const headFur = createStrands(headCount, (i, s) => {
    const y = 1 - 2 * (i + .5) / headCount, a = i * 2.399963, r = Math.sqrt(1 - y * y), d = V(cos(a) * r, y, sin(a) * r); if (d.z < -.6) return false
    skull(d, s.root); if (((abs(s.root.x) - .245) / .150) ** 2 + ((s.root.y - .055) / .135) ** 2 < 1 && d.z > 0 || bump(d, 0, -.115, 1, .055) > .4) return false
    skull(d, s.root); normalAt(d, s.normal); s.root.addScaledVector(s.normal, -.004); const face = smooth(.45, .85, d.z), mz = bump(d, 0, -.3, 1, .33)
    s.lean.set(d.x * 1.3, (d.y + .12) * 1.3 - (abs(d.x) > .5 ? .4 : 0), -.55).addScaledVector(s.normal, .18).normalize().add(V(random() - .5, random() - .5, random() - .5).multiplyScalar(.42)).add(V(sin(d.y * 13 + d.x * 5), sin(d.x * 11 + 2), 0).multiplyScalar(.22 * (1 - mz))); s.length = mix(mix(.125, .055, face), .040, mz) * mix(.45, 1.45, random()) * (abs(d.x) > .6 && d.y < 0 ? 1.5 : 1); s.width = mix(.0085, .0065, face) / Math.sqrt(q); coat(d, s.tint); s.tint.multiplyScalar(mix(.62, 1.18, random()))
  }, random, {light: L, gloss: .5}); head.add(headFur)
  // ---- ears
  const ears = [-1, 1].map(s => {
    const e = new T.Group(); e.position.set(s * .37, .42, -.05); e.rotation.set(-.12, s * .25, s * -.32); head.add(e); const shape = (u, w, out, inner) => { const t = u * PI - PI / 2, wide = .275 * (1 - w ** 1.7) ** .8 + .004; return out.set(sin(t) * wide, w * .50 - .06, cos(t) * wide * -.55 + (inner ? .012 : 0) + .10 * w) }
    const g = new T.PlaneGeometry(1, 1, 16, 14), gp = g.attributes.position; for (let i = 0; i < gp.count; i++) { shape(gp.getX(i) + .5, gp.getY(i) + .5, o, 0); gp.setXYZ(i, o.x, o.y, o.z) } g.computeVertexNormals()
    e.add(new T.Mesh(g, skin(`float f=smoothstep(.0,.42,vL.y);bool in1=dot(vN,vec3(0.,0.,-1.))*1.>0.;k=mix(vec3(.55,.20,.05),vec3(.30,.09,.02),f);float pink=smoothstep(.24,.09,abs(vL.x)+vL.y*.26);k=mix(k,vec3(.86,.44,.36),pink*.9);add=k*rim*.05*pink;`, {side: T.DoubleSide})))
    e.add(createStrands(Math.round(900 * q), (i, h) => { const u = random(), w = random() ** .8, rimHair = random() < .5; shape(rimHair ? (random() < .5 ? .03 : .97) : u, w, h.root, 0); h.normal.set((u - .5) * .6, .2, rimHair ? .6 : -1).normalize(); h.lean.set((rimHair ? -sign(h.root.x) * 1.1 : 0) + (random() - .5) * .4, .8, rimHair ? .5 : -.2); h.length = rimHair ? .05 + .09 * random() * (1 - w) : .05; h.width = .009; h.tint.copy(rimHair ? pale : ginger).lerp(dark, w * .5) }, random, {light: L, gloss: .5})); return {e, s, home: e.rotation.clone(), turn: 0}
  })
  // ---- eyes: glassy, with the whole tank in them
  const eyeU = {pupil: {value: .5}, lid: {value: 0}, aimX: {value: 0}, aimY: {value: 0}}
  const eyes = [-1, 1].map(s => {
    const m = new T.Mesh(new T.SphereGeometry(.165, 44, 32), skin(`vec3 n=normalize(vL);vec2 g=n.xy-vec2(aimX,aimY);float r=length(g);float pw=mix(.06,.62,pupil),pu=length(vec2(g.x/pw,g.y/mix(.70,.64,pupil)));
      vec3 iris=mix(vec3(.42,.50,.06),vec3(.80,.42,.03),smoothstep(.12,.80,r))*(.65+.6*vn(vec3(normalize(g)*13.,r*4.)));k=mix(iris*1.35,vec3(.004),smoothstep(1.06,.94,pu));k=mix(k,vec3(.02,.01,.01),smoothstep(.84,.95,r));
      k*=.55+.45*smoothstep(.55,-.1,n.y);k+=vec3(.10,.09,.02)*smoothstep(.62,.2,length(g+vec2(.12,.25)))*step(.30,r);vec3 RR=reflect(-V,N);add+=vec3(1.4)*smoothstep(.05,.02,length(RR.xy-vec2(-.35,-.12)))*step(RR.z,0.);float win=smoothstep(.42,.36,abs(RR.x-.0))*smoothstep(.04,.10,RR.y)*smoothstep(.50,.42,RR.y)*step(RR.z,0.);add+=vec3(.75,1.,1.)*1.7*win+rim*.02*pow(max(0.,1.-abs(dot(N,V))),4.);
      float lidLine=mix(.80,-.40,lid)-n.x*n.x*.55,low=mix(-.70,-.42,lid)+n.x*n.x*.45;float rimd=min(lidLine-n.y,n.y-low);k*=smoothstep(.0,.10,rimd);float cover=max(smoothstep(lidLine-.02,lidLine+.02,n.y+n.x*${(s * .16).toFixed(2)}),smoothstep(low+.02,low-.02,n.y));k=mix(k,vec3(.52,.28,.13)*smoothstep(-.03,-.11,rimd)+.006,cover);add*=1.-cover;`, {uniforms: eyeU, head: 'uniform float pupil,lid,aimX,aimY;'}))
    m.position.set(s * .245, .055, .400); head.add(m); return m
  })
  // ---- nose, mouth, whiskers
  const nose = new T.SphereGeometry(1, 20, 14), np = nose.attributes.position; for (let i = 0; i < np.count; i++) { const x = np.getX(i), y = np.getY(i); np.setXYZ(i, x * .062 * (.55 + .45 * (y * .5 + .5)), y * .040, np.getZ(i) * .035) } nose.computeVertexNormals()
  const nm = new T.Mesh(nose, skin('k=vec3(.70,.24,.20);add=vec3(.5,.7,.7)*.25*pow(max(0.,dot(reflect(-V,N),normalize(vec3(0.,.5,-1.)))),30.);float hole=smoothstep(.016,.008,length(vec2(abs(vL.x)-.027,vL.y+.012)));k*=1.-.85*hole;')); skull(V(0, -.115, 1).normalize(), nm.position); nm.position.z -= .004; nm.scale.setScalar(1.25); head.add(nm)
  const mouth = new T.Mesh(new T.PlaneGeometry(.34, .17), new T.ShaderMaterial({uniforms: {open: {value: 0}}, transparent: true, depthWrite: false, vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 p;uniform float open;void main(){float x=abs(p.x),y=p.y-.05;float c=-.045+.030*pow(abs(x-.075)/.075,2.);float l=smoothstep(.009,.003,abs(y-c))*smoothstep(.155,.13,x);l=max(l,smoothstep(.007,.003,x)*step(-.0,y)*step(y,.03));float o=smoothstep(.0,.01,open)*smoothstep(1.,.85,length(vec2(p.x/.055,(p.y+.035)/(.01+.05*open))));gl_FragColor=vec4(mix(vec3(.05,.012,.01),vec3(.30,.05,.05),o*.6),max(l*.8,o));}'})); skull(V(0, -.27, 1).normalize(), mouth.position); mouth.position.z += .035; mouth.position.y -= .01; mouth.rotation.x = .30; mouth.scale.setScalar(1.2); head.add(mouth)
  head.add(createStrands(26, (i, s) => { const side = i % 2 ? 1 : -1, r = Math.floor(i / 2); if (r < 9) { skull(V(side * (.20 + .06 * (r % 3)), -.20 - .055 * Math.floor(r / 3), 1).normalize(), s.root); s.normal.set(side, .10 * (1 - Math.floor(r / 3)) + .1, .35).normalize(); s.lean.set(side * .9, -.22 + .2 * (1 - Math.floor(r / 3)), -.12); s.length = .52 + .22 * random() } else { s.root.set(side * (.22 + .03 * (r - 9)), .23, .45); s.normal.set(side * .4, 1, .5).normalize(); s.lean.set(side * .5, .4, -.3); s.length = .36 } s.width = .006; s.tint.set('#fff4e4').multiplyScalar(1.1) }, random, {light: L, gloss: 2}))
  // ---- chest and shoulders, a paw for the glass
  const bodyShape = (d, out) => out.copy(d).multiply(d0.set(.86 + .18 * smooth(.2, -.6, d.y), 1.25, .85)).add(V(0, -1.45, -.55))
  const bg = new T.SphereGeometry(1, 36, 28), bp = bg.attributes.position, bc = [], bodyCoat = (d, c) => { const s = smooth(.3, .9, sin(d.y * 14 + abs(d.x) * 3)); c.copy(ginger).lerp(dark, s * .6 * smooth(.2, .5, abs(d.x))); c.lerp(white, smooth(.55, .15, abs(d.x)) * smooth(.3, .8, d.z)); return c }
  for (let i = 0; i < bp.count; i++) { v.fromBufferAttribute(bp, i); bodyCoat(v, tmpC); bc.push(tmpC.r * .7, tmpC.g * .7, tmpC.b * .7); bodyShape(v, o); bp.setXYZ(i, o.x, o.y, o.z) } bg.setAttribute('color', new T.Float32BufferAttribute(bc, 3)); bg.computeVertexNormals()
  const body = new T.Group(); body.add(new T.Mesh(bg, skin('', {colors: true}))); neck.add(body); const bodyCount = Math.round(5200 * q)
  body.add(createStrands(bodyCount, (i, s) => { const y = 1 - 2 * (i + .5) / bodyCount, a = i * 2.399963, r = Math.sqrt(1 - y * y), d = V(cos(a) * r, y, sin(a) * r); if (d.z < -.4) return false; bodyShape(d, s.root); s.normal.copy(d); s.lean.set(d.x * .3, -1, .1).add(V(random() - .5, random() - .5, random() - .5).multiplyScalar(.6)); s.length = .15 + .1 * random(); s.width = .018 / Math.sqrt(q); bodyCoat(d, s.tint) }, random, {light: L, gloss: .5}))
  const paw = new T.Group(); group.add(paw); const pg = new T.CapsuleGeometry(.15, .9, 10, 22), pp = pg.attributes.position; for (let i = 0; i < pp.count; i++) { const y = pp.getY(i), toe = smooth(.35, .55, y); pp.setX(i, pp.getX(i) * (1 + .32 * toe)); pp.setZ(i, pp.getZ(i) * (1 - .1 * toe)) } pg.computeVertexNormals()
  const pads = 'float pad=0.;vec2 a=vL.xy-vec2(0.,.40);pad=max(pad,smoothstep(.075,.055,length(a*vec2(.8,1.))));for(int i=0;i<4;i++){float f=float(i)-1.5;pad=max(pad,smoothstep(.036,.024,length(vL.xy-vec2(f*.074,.545-.018*f*f))));}pad*=step(0.,vL.z);k=mix(mix(vec3(.62,.27,.07),vec3(.9,.8,.68),smoothstep(.05,.3,vL.y)),vec3(.72,.27,.24),pad);'
  paw.add(new T.Mesh(pg, skin(pads))); paw.add(createStrands(Math.round(4600 * q), (i, s) => { const a = random() * 6.283, y = -.45 + random() * 1.0, toe = smooth(.35, .55, y); if (sin(a) > .25 && y > .28 && y < .62) return false; const e = y > .45 ? Math.sqrt(max(0, 1 - ((y - .45) / .15) ** 2)) : 1; s.root.set(cos(a) * .15 * e * (1 + .32 * toe), y, sin(a) * .15 * e); s.normal.set(cos(a), toe * .5, sin(a)).normalize(); s.lean.set((random() - .5) * .4, .9, (random() - .5) * .4); s.length = .045 + .035 * random(); s.width = .0062 / Math.sqrt(q); s.tint.copy(ginger).lerp(dark, .55 * smooth(.35, .8, sin(y * 24 + 1))).lerp(white, smooth(-.02, .22, y)).multiplyScalar(mix(.75, 1.15, random())) }, random, {light: L, gloss: .5})); paw.visible = false
  group.traverse(m => { if (m.isMesh) m.frustumCulled = false })

  const st = {time: 0, x: 0, y: 1.55, near: 0, gaze: V(), startle: 0, paw: 0, pawAt: V(), wide: .6, blink: 0, wait: 2, tilt: 0, down: 0, open: 0}
  const cur = {x: 0, y: 1.55, z: 3.5, yaw: 0, pitch: 0, tilt: 0}, a = V()
  group.rotation.y = PI // it looks at the tank
  function pose(dt) {
    const t = st.time += dt, k = 1 - exp(-dt * 3.2), z = mix(4.5, 3.26, st.near) + st.startle * .75
    cur.x += (st.x - cur.x) * k; cur.y += (st.y + .03 * sin(t * 1.1) + st.startle * .16 - cur.y) * (1 - exp(-dt * (st.startle > .3 ? 14 : 4))); cur.z += (z - cur.z) * (1 - exp(-dt * (st.startle > .3 ? 16 : 2.5)))
    st.startle *= exp(-dt * 1.7); if (!st.free) group.position.set(cur.x, cur.y, cur.z); neck.position.y = sin(t * 1.6) * .012
    group.updateMatrixWorld(); a.copy(st.gaze); group.worldToLocal(a); const yaw = Math.atan2(a.x, max(.4, a.z)), pitch = -Math.atan2(a.y, max(.4, Math.hypot(a.x, a.z))), kk = 1 - exp(-dt * 6)
    cur.yaw += (clamp(yaw, -.9, .9) * .75 - cur.yaw) * kk; cur.pitch += (clamp(pitch, -.8, 1) * .7 - cur.pitch) * kk; cur.tilt += (st.tilt + .10 * sin(t * .37) - cur.tilt) * kk
    head.rotation.set(cur.pitch - .22 * sin(clamp(st.flinch || 0) * PI), cur.yaw, cur.tilt); eyeU.aimX.value = clamp(yaw - cur.yaw, -.4, .4) * .55 ; eyeU.aimY.value = -clamp(pitch - cur.pitch, -.4, .4) * .55
    st.wait -= dt; if (st.wait < 0) { st.blink = 1; st.wait = 2 + random() * 4 } st.blink = max(0, st.blink - dt * 6); st.flinch = max(0, (st.flinch || 0) - dt * 3.2); eyeU.lid.value = max(sin(clamp(st.blink) * PI) * (st.startle > .15 ? 0 : 1), sin(clamp(st.flinch) * PI) ** .6 * .95); eyeU.pupil.value += (clamp(st.wide + st.startle) - eyeU.pupil.value) * (1 - exp(-dt * 5))
    mouth.material.uniforms.open.value = st.open
    ears.forEach(({e, s, home}, i) => { const f = sin(t * .7 + i * 2) > .92 ? sin(t * 26) * .12 : 0; e.rotation.set(home.x - st.startle * .75, home.y + s * st.startle * .7 + f, home.z - s * st.startle * .62) })
    paw.visible = st.paw > .02; if (paw.visible) { a.copy(st.pawAt); a.z = mix(4.6, 2.66 + .02 * sin(t * 9), smooth(0, 1, st.paw)); group.worldToLocal(a); paw.position.copy(a); paw.position.y -= .42; paw.rotation.set(-.12, 0, .12) }
  }
  return {group, neck, head, body, paw, st, cur, eyes, pose, L}
}
