// The front glass. Every hit starts cracks where the club landed, or drives on the ones that are already there.
// The cracks are a growing set of straight pieces; the bands of colour are worked out from the stress at their tips.
import * as T from 'three'
import {TANK, shared, soak, WATER, NOISE} from './water.js'
import {createCracks, outlines, tracing} from './crack.js'
import {stream} from './film.js'
import {screen} from './strands.js'
const {sin, cos, PI, abs, min, max, hypot} = Math
export const MOST = 24
export function createGlass({coarse = false, z = TANK.z, thin = 1} = {}) {
  const random = stream(), Z = z, group = new T.Group(), state = {damage: 0, hits: 0, broken: false, tape: null, pieces: [], map: null}
  // ---- the pane itself: what it mirrors, specks of algae, beads of water outside
  const uni = {...shared, tips: {value: Array.from({length: MOST}, () => new T.Vector4(0, 0, 0, 0))}, count: {value: 0}, wetness: {value: 0}, see: {value: 0}, hot: {value: new T.Vector4(0, 0, 0, 0)}, tapeAt: {value: new T.Vector4(0, 0, 0, 0)}, leaks: {value: Array.from({length: 8}, () => new T.Vector4(0, 0, -1, 0))}, pieces: {value: null}}
  const pane = new T.Mesh(new T.PlaneGeometry(TANK.x * 2, TANK.top + .5), new T.ShaderMaterial({uniforms: uni, transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true, premultipliedAlpha: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
    vertexShader: 'varying vec3 vWorldP;varying vec2 q;void main(){vec4 w=modelMatrix*vec4(position,1.);vWorldP=w.xyz;q=vec2(w.x,w.y);gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: `
    varying vec3 vWorldP;varying vec2 q;uniform vec4 tips[${MOST}];uniform vec4 hot;uniform int count;uniform float wetness,see;uniform vec4 leaks[8];uniform sampler2D pieces;${WATER}${NOISE}
    void main(){
      vec3 V=normalize(cameraPosition-vWorldP);float nv=abs(V.z),fres=.03+.97*pow(max(0.,1.-nv),5.);
      // the tank in the mirror: dark water above, pale sand below, the weeds as streaks
      vec3 R=reflect(-V,vec3(0.,0.,-1.));vec2 m=q+R.xy/max(abs(R.z),.12)*3.;float sand=smoothstep(.35,-.2,m.y);vec3 mir=mix(vec3(.02,.12,.15),vec3(.40,.37,.28),sand)*(.6+.8*fbm(vec3(m*1.2,1.)));mir=mix(mir,vec3(.006,.055,.072),smoothstep(.8,4.5,length(R.xy)/max(abs(R.z),.05))); // far away the mirrored tank is only water
      float inside=step(cameraPosition.z,${Z.toFixed(2)});
      vec3 c=mir*fres*(inside>.5?1.:.6);float a=fres;
      float spots=smoothstep(.70,.86,fbm(vec3(q*3.,5.)))*smoothstep(.9,0.,q.y)*.35;c+=vec3(.02,.05,.012)*spots;a+=spots*.6;
      // a piece that hangs loose mirrors another part of the tank, a hole mirrors nothing
      if(${thin === 1 ? 'true' : 'false'}){vec4 pc=texture2D(pieces,vec2((q.x+${TANK.x.toFixed(3)})/${(TANK.x * 2).toFixed(3)},q.y/${(TANK.top + .25).toFixed(3)}));if(pc.b>.8)discard;if(pc.b>.3){vec2 l=(pc.rg-.5)*2.;c+=mix(vec3(.03,.13,.15),vec3(.34,.40,.36),smoothstep(-.9,.9,l.y+.5*l.x+.4*sin(q.x*3.+q.y*2.)))*.05;a+=.02;}}
      // water that found its way out runs down the outside
      for(int i=0;i<8;i++){vec4 l=leaks[i];if(l.z<0.)continue;float age=time-l.z,y=l.y-q.y,run=min(age*(.55+.5*l.w)+.10,l.y);if(y<-.02||y>run)continue;float x=q.x-l.x-.012*sin(y*4.+l.w*9.)*smoothstep(0.,.5,y),w=.005+.0025*sin(y*23.-time*3.)+.016*exp(-abs(y-run)*30.),e=smoothstep(w,w*.55,abs(x));vec3 wet1=mix(vec3(.05,.12,.12),vec3(.95,1.,.95),smoothstep(-.2,.8,x/w))*.75+vec3(.6,.3,.1)*smoothstep(.2,-.9,x/w)*.5;e*=.30+.45*exp(-abs(y-run)*9.);c=mix(c,wet1,e);a=mix(a,.6,e);}
      // beads on the outside
      if(wetness>.01){vec3 b=cells(q*vec2(9.,8.)+vec2(0.,time*.05*step(.5,fract(q.x*3.))));float r=.13+.2*b.z,on=step(1.-wetness*.75,b.z)*smoothstep(r,r*.75,b.x);vec3 bead=mix(vec3(.02,.07,.08),vec3(.9,.6,.3),smoothstep(.0,r,b.x)*.35);c=mix(c,bead,on*.75);a=mix(a,.7,on);}
      if(see>.01){
        // Two principal stresses pull on every point. Around a crack tip their difference falls with the square root of the
        // distance and with the sine of the angle: that draws the butterflies. Glass turns the light by that much.
        vec2 s=vec2(.0);float near=9.;
        for(int i=0;i<count;i++){vec4 t=tips[i];vec2 d=q-t.xy;float r=max(length(d),.02),th=atan(d.y,d.x)-t.w;float k=t.z/sqrt(r)*(.25+.75*abs(sin(th)))*exp(-r*2.7);float o=2.*(t.w+th*1.5);s+=k*vec2(cos(o),sin(o));near=min(near,r);}
        vec2 e=vec2(${TANK.x.toFixed(1)}-abs(q.x),q.y);s+=.16*vec2(exp(-e.x*2.2),0.)+.22*vec2(cos(1.),sin(1.))*exp(-e.y*1.6)+.05*vec2(vn(vec3(q*.7,1.)),vn(vec3(q*.7,5.)));
        float toHot=length(q-hot.xy);s*=mix(1.,.30+.70*exp(-toHot*.9),hot.z);float path=length(s)*(1500.+(hot.z>0.?140.*sin(time*7.)*exp(-length(q-hot.xy)*2.):0.));// nanometres
        vec3 I=vec3(0.);vec3 wl=vec3(615.,545.,455.);I=pow(abs(sin(3.14159*path/wl)),vec3(2.));I=mix(I,vec3(dot(I,vec3(.333))),.0);I*=smoothstep(120.,560.,path)*exp(-path*.00016)*(.7+.3*smoothstep(0.,500.,path));
        float core=smoothstep(.055,.02,near);
        c=mix(c,I*I*1.9*(.35+1.15*smoothstep(1.1,.1,near))+vec3(1.,.82,.45)*hot.z*(smoothstep(.022,.0,abs(toHot-.24-.05*sin(time*5.)))*1.6+smoothstep(.05,.0,toHot)),see);a=mix(a,min(1.,.62+.4*dot(I,vec3(.4))),see);
      }
      gl_FragColor=vec4(dimmed(c,vWorldP)-dimmed(vec3(0.),vWorldP)*(1.-a),a);
    }`})); pane.position.set(0, TANK.top / 2 + .05, Z); pane.renderOrder = 5; group.add(pane)
  // ---- the cracks. Each is a wall through the thickness of the pane: a bright edge on the inner face, another on the
  // outer one, and between them a band that mirrors the lamp from one side and is dark from the other.
  const cap = coarse ? 3600 : 6000, THICK = thin < 1 ? .004 : .050, pack = Array.from({length: 5}, () => new T.InstancedBufferAttribute(new Float32Array(cap * 4), 4)), g = new T.InstancedBufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 0, 1, 0, 1, 1, 0, 0, 0, 1, 1, 0, 1, 0, 1, 1, 1, 1, 1, 0, -1, 2, 1, -1, 2, 0, 1, 2, 1, 1, 2], 3)); g.setIndex([4, 5, 6, 5, 7, 6, 0, 1, 2, 1, 3, 2, 8, 9, 10, 9, 11, 10])
  ;['ab', 'life', 'off', 'wide', 'lay'].forEach((k, i) => g.setAttribute(k, pack[i])); g.instanceCount = 0
  const wallG = new T.InstancedBufferGeometry(), lineG = new T.InstancedBufferGeometry()
  for (const v of [wallG, lineG]) { v.setIndex(g.index); for (const k in g.attributes) v.setAttribute(k, g.attributes[k]); v.instanceCount = 0 }
  wallG.setDrawRange(0, 6); lineG.setDrawRange(6, 12)
  // Two passes over the same pieces: the thin edges are in focus, the wall between them never touches the depth.
  const crackLook = wall => new T.ShaderMaterial({uniforms: {...uni, clock: {value: 0}, screen}, transparent: true, depthWrite: !wall, side: T.DoubleSide, premultipliedAlpha: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec4 ab,life,off,wide,lay;uniform float clock,time;uniform vec2 screen;uniform vec4 leaks[8];varying float vFlash;varying vec3 vWorldP,vNw;varying float vSide,vKind,vS,vRem,vOn,vSeed,vJoined;
    void main(){ // life: birth, time it takes, way from the blow, length. off: how far the wall leans at both ends. wide: way left to the tip at both ends, width, seed
      float t=clamp((clock-life.x)/life.y,0.,1.),u=position.x*t;vOn=step(life.x,clock);vec2 d=normalize(ab.zw-ab.xy+1e-7),n=mix(lay.xy,lay.zw,u),p=mix(ab.xy,ab.zw,u),o=mix(off.xy,off.zw,u);
      vJoined=step(0.,-wide.y);float rem=mix(wide.x,abs(wide.y),u);vRem=rem;vS=life.z+life.w*u;vKind=position.z;vSeed=wide.w;
      float w=wide.z*(.12+.88*pow(clamp(rem/.7,0.,1.),.6))+vJoined*wide.z*.35*exp(-rem*9.)+wide.z*.5*exp(-vS*22.);w*=clamp(distance(cameraPosition,vec3(p,${Z.toFixed(3)}))/1.7,.34,1.);float dot1=${coarse ? '1.35' : '.95'}*distance(cameraPosition,vec3(p,${Z.toFixed(3)}))/(projectionMatrix[1][1]*screen.y)*(.35+.65*smoothstep(0.,.12,rem+vJoined));w=max(w,dot1); // up close an edge stays a hair, far away it never falls apart into dots
      float deep=max(vJoined,.06+.94*smoothstep(0.,.55,rem));o*=deep; // the crack runs ahead on the inner face
      vec3 q=vec3(p,${Z.toFixed(3)});if(vKind<.5)q.xy+=n*position.y*w;else if(vKind<1.5){q.xy+=o*position.y;q.z+=${THICK.toFixed(4)}*deep*position.y;}else{q.xy+=o+n*position.y*max(w*.62,dot1);q.z+=${THICK.toFixed(4)}*deep;}
      vFlash=0.;for(int i=0;i<8;i++){vec4 l=leaks[i];float ag=time-l.z;if(l.z>=0.&&ag<.6)vFlash+=exp(-ag*${coarse ? '9.' : '13.'})*${coarse ? '1.5' : '1.'}*smoothstep(${coarse ? '.50' : '.36'},.04,distance(p,l.xy));}
      vSide=position.y;vec3 along=vec3(n.y,-n.x,0.),across=vec3(o,${THICK.toFixed(4)});vNw=normalize(cross(along,across));vWorldP=q;gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}`,
    fragmentShader: `varying vec3 vWorldP,vNw;varying float vSide,vKind,vS,vRem,vOn,vSeed,vJoined,vFlash;uniform float see;${WATER}${NOISE}
    void main(){
      if(vOn<.5)discard;vec3 V=normalize(cameraPosition-vWorldP);float f=dot(V,vNw),grain=vn(vec3(vWorldP.xy*17.,vSeed*9.));vec3 c;float a;
      ${wall ? `
        // Mostly you look straight through it. What shows is a mirror that waves a little: the dark tank, the lamp, and the
        // lights of the tree as sharp glints, strongest where you look at it from half aside.
        vec3 N=normalize((f>0.?vNw:-vNw)+.16*(vec3(vn(vec3(vS*6.,vSeed*9.,vSide)),vn(vec3(vS*7.,vSeed*5.,3.+vSide)),grain)-.5)),R=reflect(-V,N);float aside=exp(-(abs(f)-.62)*(abs(f)-.62)/.09),lamp=smoothstep(.30,.72,R.y)*smoothstep(.25,.7,vn(vec3(vWorldP.xy*2.6,vSeed*7.)));
        vec3 dots=cells(vec2(atan(R.x,R.z),R.y)*vec2(9.,11.));float glint=smoothstep(.17,.10,dots.x)*step(.42,dots.z)*smoothstep(-.35,.1,R.z);vec3 bulb=mix(vec3(1.,.62,.25),mix(vec3(1.,.16,.08),vec3(.25,.75,1.),step(.86,dots.z)),step(.70,dots.z));
        float close=exp(-vS*3.2),hackle=mix(1.,vn(vec3(vS*150.+vSide*(5.+5.*vn(vec3(vS*4.,1.,vSeed*7.))),vSide*1.6,vSeed*5.)),close*(.35+.65*vSide)),rib=smoothstep(.80,.98,.5+.5*sin(vS*70.+pow(abs(vSide-.5),2.)*14.+vSeed*20.))*close;
        c=vec3(.66,.88,.92)*(.05+.85*lamp*aside)*hackle+bulb*glint*(.35+1.1*aside)+vec3(.5,.65,.66)*rib*.22;a=(.10+.16*(1.-lamp)*aside+.34*lamp*aside)*(.7+.3*hackle)+.5*glint*aside+.10*rib;
        float green=pow(max(0.,1.-abs(f)),5.);c+=vec3(.02,.20,.13)*green*.6;a=clamp(a+.16*green,0.,.9);
        // just behind the tip the gap is thinner than light is long, and shows it
        float path=vRem*2300.;vec3 bow=pow(abs(sin(3.14159*path/vec3(610.,540.,455.))),vec3(2.));float thinner=exp(-vRem*5.5)*(1.-vJoined*.6);c=mix(c,bow*.95,thinner*.75);a=mix(a,.50,thinner*.6);
        c*=max(a,.12);
        c+=vec3(1.,.96,.86)*vFlash*.35;a=max(a,min(.9,vFlash)*.3*smoothstep(0.,.5,1.-abs(vSide)));
      ` : `
        float e=1.-abs(vSide),glint=smoothstep(.62,.95,vn(vec3(vWorldP.xy*9.+V.xy*7.,2.)));float gone=smoothstep(.22,.62,vn(vec3(vWorldP.xy*3.7+V.xy*2.5,vSeed*3.)));a=(.10+.78*glint+.40*grain)*(.12+.88*gone)*(vKind<.5?1.25:1.)*smoothstep(0.,.55,e)*(vKind>1.5?.55:1.);c=vec3(.82,.98,1.)*(.22+.55*grain+2.3*glint)*smoothstep(0.,.55,e)*(vKind>1.5?.45:1.);
        c+=vec3(1.,.96,.86)*vFlash*2.6*smoothstep(0.,.5,1.-abs(vSide));a=max(a,min(.9,vFlash)*smoothstep(0.,.5,1.-abs(vSide)));
      `}
      c*=1.-.6*see;a*=1.-.5*see;gl_FragColor=vec4(dimmed(c,vWorldP)-dimmed(vec3(0.),vWorldP)*(1.-a*.0)*step(1.,0.),a);}`})
  const walls = new T.Mesh(wallG, crackLook(true)), lines = new T.Mesh(lineG, crackLook(false)); walls.frustumCulled = false; walls.renderOrder = 5.5; group.add(walls); lines.frustumCulled = false; lines.renderOrder = 6; group.add(lines)
  // ---- loose pieces: cut off on all sides they lean a little, so what you see through them and in them jumps at the edge
  let piecePixels = null, pieceTex = null, pixels = null, looseMesh = null
  if (thin === 1) {
    const pw = 640, ph = Math.round(pw * (TANK.top + .25) / (TANK.x * 2))
    piecePixels = new Uint8Array(pw * ph * 4); pieceTex = new T.DataTexture(piecePixels, pw, ph); pixels = new Uint32Array(piecePixels.buffer)
  } else {
    pieceTex = new T.DataTexture(new Uint8Array(4), 1, 1); pieceTex.needsUpdate = true
  }
  uni.pieces = {value: pieceTex}; pane.material.uniforms.pieces = uni.pieces
  if (thin === 1) {
    looseMesh = new T.Mesh(new T.PlaneGeometry(TANK.x * 2, TANK.top + .25), soak(new T.MeshPhysicalMaterial({color: '#ffffff', roughness: 0, transmission: coarse ? 0 : 1, transparent: coarse, opacity: coarse ? .06 : 1, ior: 1.5, thickness: .55, fog: false, side: T.DoubleSide, envMapIntensity: 1.1, specularIntensity: 1, depthWrite: false}), {uniforms: {pieces: uni.pieces}, head: 'uniform sampler2D pieces;vec2 lean1=vec2(0.);',
      color: `{vec4 pc=texture2D(pieces,vec2((vWorldP.x+${TANK.x.toFixed(3)})/${(TANK.x * 2).toFixed(3)},vWorldP.y/${(TANK.top + .25).toFixed(3)}));if(pc.b<.3||pc.b>.8)discard;lean1=(pc.rg-.5)*2.;}`, normal: `normal=normalize((viewMatrix*vec4(normalize(vec3(lean1*.17,sign(cameraPosition.z-${Z.toFixed(2)}))),0.)).xyz);`}))
    looseMesh.position.set(0, (TANK.top + .25) / 2, Z + .035); looseMesh.renderOrder = 4; looseMesh.visible = false; group.add(looseMesh)
  }
  // bruises: the white crushed spot at every hit
  const bruise = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({uniforms: uni, transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true, vertexShader: 'varying vec2 p;varying vec3 vWorldP;varying float s;void main(){p=position.xy*2.;s=instanceMatrix[3][0]*7.3;vec4 w=instanceMatrix*vec4(position,1.);vWorldP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: `varying vec2 p;varying vec3 vWorldP;varying float s;${WATER}${NOISE}void main(){float r=length(p),a=atan(p.y,p.x),n=vn(vec3(p*7.,s)),e=smoothstep(.55+.35*vn(vec3(cos(a)*3.,sin(a)*3.,s)),.1,r);gl_FragColor=vec4(dimmed(vec3(.80,.86,.86)*(.35+.75*n*n+.35*vn(vec3(p*23.,s+4.))),vWorldP),e*(.45+.4*n));}`}), 80); bruise.count = 0; bruise.frustumCulled = false; bruise.renderOrder = 7; group.add(bruise)
  const m4 = new T.Matrix4(), X = TANK.x, HIGH = TANK.top + .25, cracks = createCracks({width: X * 2, height: HIGH, random, most: cap - 60, mini: thin < 1}), {tips} = cracks
  let drawn = 0, cutAt = Infinity, events = []
  const leaning = (t, s) => (t.tiltA ??= (random() - .5) * .026, t.tiltP ??= random() * 6, thin < 1 ? 0 : t.tiltA + .010 * sin(s * 3.7 + t.tiltP) + .006 * sin(s * 11 + t.tiltP * 3))
  function store(s) { const i = s.n * 4, t = s.tip, a = leaning(t, s.s0), b = leaning(t, s.s0 + s.len), mid = (p, q) => Math.atan2(sin(p) + sin(q), cos(p) + cos(q)), next = t.pieces[s.at + 1], d0 = s.at ? mid(t.pieces[s.at - 1].dir, s.dir) : s.dir, d1 = next ? mid(s.dir, next.dir) : s.dir, [A, L, O, W, Y] = pack.map(p => p.array); t.w ??= (coarse ? 1.55 : 1) * (t.side ? .0036 : .0060) * (.8 + .5 * random()) * (thin < 1 ? .42 : 1); t.seed ??= random()
    A[i] = s.x0; A[i + 1] = s.y0; A[i + 2] = s.x1; A[i + 3] = s.y1; L[i] = s.birth; L[i + 1] = max(1e-5, s.dur); L[i + 2] = s.s0; L[i + 3] = s.len; Y[i] = -sin(d0); Y[i + 1] = cos(d0); Y[i + 2] = -sin(d1); Y[i + 3] = cos(d1); O[i] = Y[i] * a; O[i + 1] = Y[i + 1] * a; O[i + 2] = Y[i + 2] * b; O[i + 3] = Y[i + 3] * b; W[i] = s.rem; W[i + 1] = s.done ? -s.end - 1e-4 : s.end + 1e-4; W[i + 2] = t.w; W[i + 3] = t.seed }
  const taped = t => state.tape && hypot(t.x - state.tape.x, t.y - state.tape.y) < state.tape.r
  const pull = t => t.done ? 0 : Math.sqrt(.12 + t.len) * (.55 + .75 * (TANK.top - max(0, t.y)) / TANK.top) * (t.side ? .72 : 1) * (taped(t) ? .25 : 1)
  function refresh() {
    const live = tips.filter(t => !t.done).sort((a, b) => pull(b) - pull(a)); uni.count.value = min(MOST, live.length); live.slice(0, MOST).forEach((t, i) => uni.tips.value[i].set(t.x, t.y, pull(t) * (i === 0 ? .60 : .22), t.dir)); wallG.instanceCount = lineG.instanceCount = g.instanceCount = drawn = cracks.segs.length; for (const p of pack) p.needsUpdate = true
    state.hot = live[0] || null; if (state.hot) uni.hot.value.set(state.hot.x, state.hot.y, 1, 0); else uni.hot.value.set(0, 0, 0, 0); uni.wetness.value = max(0, min(.42, (state.damage - .25) * .7)); return live
  }
  const paint = (look, label) => { if (!pixels) return; for (let c = 0; c < pixels.length; c++) pixels[c] = look[label[c]] }
  // Which parts of the pane hang loose now. Each gets a lean of its own and keeps it.
  function sortPieces() {
    const r = cracks.regions(), old = state.pieces, list = []; for (const q of r.list) if (q !== r.main && q.area < 6) { const was = old.find(o => hypot(o.x - q.x, o.y - q.y) < .10 && abs(o.area - q.area) < q.area * .5 + .01); list.push(Object.assign(q, {lx: was?.lx ?? (random() - .5) * 2, ly: was?.ly ?? (random() - .5) * 2, hole: was?.hole || false})) }
    // a hole stays a hole, whatever happens around it
    for (const h of old) if (h.hole && !list.some(q => q.hole && hypot(q.x - h.x, q.y - h.y) < .12)) { const i = Math.floor((h.x + X) / r.S), j = Math.floor(h.y / r.S), id = r.label[j * r.W + i], q = list.find(q => q.id === id); if (q) q.hole = true }
    const look = new Uint32Array(r.count).fill(0xff008080); for (const q of list) look[q.id] = (0xff000000 | (q.hole ? 255 : 140) << 16 | (128 + q.ly * 120 | 0) << 8 | (128 + q.lx * 120 | 0)) >>> 0
    paint(look, r.label); pieceTex.needsUpdate = true
    state.pieces = list; state.map = r; if (looseMesh) looseMesh.visible = list.some(q => !q.hole); return list
  }
  // Gives every square of the big rest to its nearest seed, four squares at a time.
  function* shareOut(own, id, seeds, W, H) {
    const sx = Float32Array.from(seeds, q => q[0]), sy = Float32Array.from(seeds, q => q[1]); for (let j = 0; j < H; j += 2) { if (j % 20 === 18) yield; for (let i = 0; i < W; i += 2) { let k = -1; for (let v = j; v < min(H, j + 2); v++) for (let u = i; u < min(W, i + 2); u++) { const c = v * W + u; if (own[c] !== id) continue; if (k < 0) { let d = 1e9; for (let n = 0; n < sx.length; n++) { const x = sx[n] - i, y = sy[n] - j, e = x * x + y * y; if (e < d) { d = e; k = n } } } own[c] = 20000 + k } } }
  }
  // The browser makes code fast once it has run a few times. So it runs a few times on a pane nobody sees, bite by bite.
  function* practise() {
    const c = createCracks({width: X * 2, height: HIGH, random: Math.random, most: 2500}); for (let i = 0; i < 14; i++) { c.strike((Math.random() - .5) * 5, .4 + Math.random() * 2.6, .9, 0, .015); yield }
    for (let i = 0; i < 6; i++) { c.regions(); yield } for (let i = 0; i < 3; i++) { const m = c.regions(); yield; paint(new Uint32Array(m.list.length + 200).fill(0xff008080), m.label); yield; yield* shareOut(m.label, m.main.id, Array.from({length: 170}, () => [Math.random() * m.W, Math.random() * m.H]), m.W, m.H); yield* tracing(m, X, () => true, .016); yield }
  }
  // The whole pane as pieces, for the end: what is loose already, and the rest burst into angular bits
  function* allPieces() {
    sortPieces(); yield; const {label, main, W, H, S} = state.map, own = Int16Array.from(label), seeds = [], holes = new Set(state.pieces.filter(q => q.hole).map(q => q.id)); for (let i = 0; i < 14; i++) for (let j = 0; j < 7; j++) if (random() < .85) seeds.push([(i + random()) / 14 * W, (j + random()) / 7 * H]); const from = cracks.breaks; for (let i = 0; i < 90; i++) { const b = from[Math.floor(random() * from.length)] || {x: 0, y: 1}, a = random() * 6.283, r = .04 + .55 * random() ** 1.5; seeds.push([(b.x + X + cos(a) * r) / S, (b.y + sin(a) * r) / S]) }
    yield* shareOut(own, main.id, seeds, W, H)
    return (yield* tracing({label: own, W, H, S}, X, id => !holes.has(id), .026)).map(o => o.poly)
  }
  const pieceAt = (x, y) => { const r = state.map; if (!r) return null; const i = Math.floor((x + X) / r.S), j = Math.floor(y / r.S); if (i < 0 || j < 0 || i >= r.W || j >= r.H) return null; const id = r.label[j * r.W + i]; return state.pieces.find(q => q.id === id) || null }
  // A hit at x, y. `power` is about 1 for a full strike, `pace` how far a crack runs in one tick of `clock`. Says what happened.
  function hit(x, y, power, clock, pace = 6) {
    state.hits++; const mini = thin < 1, live = tips.filter(t => !t.done).sort((a, b) => pull(b) - pull(a)), hot = live[0], z0 = mini ? .27 : .72; m4.makeScale((.13 + .1 * power) * z0, (.13 + .1 * power) * z0, 1).setPosition(x, y, Z - .004)
    const loose = mini ? null : pieceAt(x, y)
    if (loose && !loose.hole && loose.area < 1.1) { // it was only waiting for this
      loose.hole = true; const shape = outlines(state.map, X, id => id === loose.id, .022)[0]; sortPieces(); const gain = .10 * power + min(.05, loose.area * .1); state.damage += gain; pop({piece: loose, shape}); refresh(); return {kind: 'pops', gain, left: max(0, 1 - state.damage), hot: state.hot, piece: loose, shape, met: [], until: clock}
    }
    if (bruise.count < 80) { bruise.setMatrixAt(bruise.count++, m4); bruise.instanceMatrix.needsUpdate = true }
    const close = mini ? [] : live.map(t => ({t, d: hypot(t.x - x, t.y - y)})).filter(o => o.d < .62).sort((a, b) => a.d - b.d), onHot = hot && close.some(o => o.t === hot && o.d < .5)
    let kind = onHot ? 'runs' : close.length ? 'grows' : 'star', gain = {runs: .080, grows: .049, star: .037}[kind] * power
    const near = onHot ? [{tip: hot, len: 1.3 * power + .3, forks: 3}, ...close.filter(o => o.t !== hot).slice(0, 2).map(o => ({tip: o.t, len: .4 * power, forks: 1}))] : close.slice(0, 3).map((o, i) => ({tip: o.t, len: (i ? .3 : .7) * power, forks: 1}))
    const r = cracks.strike(x, y, power, clock, pace, {near}), changed = new Set(r.touched); for (const t of changed) for (const s of t.pieces) store(s)
    const joints = r.met.filter(m => m.between && (r.mate ? hypot(m.x - x, m.y - y) > .1 : true)), joined = r.mate && joints.length > 0; if (joined) { kind = kind === 'runs' ? 'runs' : 'joins'; gain += .034 * power }
    const until = r.met.reduce((t, m) => max(t, m.t), clock); for (const t of changed) for (const s of t.pieces.slice(-1)) if (s.birth >= clock) cutAt = cutAt === Infinity ? s.birth + s.dur : max(cutAt, s.birth + s.dur)
    if (!mini) for (const m of joints.slice(0, 2)) events.push({...m, kind: 'joint'})
    state.damage += gain * (state.tape && hypot(x - state.tape.x, y - state.tape.y) < state.tape.r ? .55 : 1); refresh(); return {kind, gain, joined, mate: r.mate, met: joints, until, end: cutAt, left: max(0, 1 - state.damage), hot: state.hot}
  }
  function reset() { random.rewind(); drop(); cracks.clear(); state.joints = 0; events = []; cutAt = Infinity; Object.assign(state, {damage: 0, hits: 0, broken: false, tape: null, hot: null, pieces: [], map: null}); bruise.count = 0; uni.wetness.value = 0; for (const l of uni.leaks.value) l.set(0, 0, -1, 0); if (piecePixels) { piecePixels.fill(0); pieceTex.needsUpdate = true } if (looseMesh) looseMesh.visible = false; refresh(); group.visible = true }
  // ---- what comes out: the piece turns over and drops, and the water follows it in a bow
  const shards = [], jets = [], glassy = thin < 1 ? null : new T.MeshPhysicalMaterial({color: coarse ? '#7fc4b4' : '#e6fffb', roughness: .02, clearcoat: 1, transmission: coarse ? 0 : 1, transparent: coarse, opacity: coarse ? .38 : 1, ior: 1.5, thickness: .2, attenuationColor: new T.Color('#5fd8c8'), attenuationDistance: 14, fog: false, envMapIntensity: coarse ? .5 : 1.8, side: T.DoubleSide}), jetG = thin < 1 ? null : new T.CylinderGeometry(1, 1, 1, 14, 30, true), jetU = {...shared}
  // Six spouts and one splinter wait unseen from the start, so that no shader has to be built in the middle of a blow.
  const spouts = thin < 1 ? [] : Array.from({length: 6}, () => { const j = new T.Mesh(jetG, new T.ShaderMaterial({uniforms: {...jetU, at: {value: new T.Vector4(0, 1, Z, .1)}, age: {value: 0}, far: {value: .2}}, transparent: true, depthWrite: false, side: T.DoubleSide,
      vertexShader: `uniform vec4 at;uniform float age,far,time;varying vec2 q;varying vec3 n0,vWorldP;void main(){float s=(position.y+.5),z=s*min(4.6,age*7.);q=vec2(atan(position.x,position.z),z);float r=at.w*(1.-.35*smoothstep(0.,.5,z)+.22*z*z*.3)*(1.+.10*sin(q.x*3.+z*9.-time*26.)+.06*sin(q.x*5.-z*17.+time*31.));vec3 p=vec3(at.x+position.x*r,at.y-far*z*z+position.z*r,at.z+z);n0=normalize(vec3(position.x,position.z,0.));vWorldP=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: `uniform float age;varying vec2 q;varying vec3 n0,vWorldP;${WATER}${NOISE}void main(){vec3 V=normalize(cameraPosition-vWorldP);float f=max(0.,1.-abs(dot(V,n0))),st=vn(vec3(q.x*2.6,q.y*2.2-time*9.,1.)),fine=vn(vec3(q.x*7.,q.y*5.-time*17.,4.)),tear=smoothstep(1.2,4.4,q.y);float a=mix(.30+.5*pow(f,2.)+.35*smoothstep(.6,.9,st),smoothstep(.45+.25*tear,.75,st*.6+fine*.4),tear)*(1.-smoothstep(3.6,4.6,q.y));vec3 c=mix(vec3(.05,.17,.18),vec3(.80,.92,.90),smoothstep(.35,.95,.5*f+.6*st*fine+.35*tear))+vec3(.9,.5,.2)*pow(f,3.)*.35;gl_FragColor=vec4(dimmed(c,vWorldP),clamp(a,0.,.92));}`})); j.frustumCulled = false; j.renderOrder = 7; j.visible = false; group.add(j); return j }), splinter = thin < 1 ? null : new T.Mesh(new T.BoxGeometry(.05, .05, .02), glassy); if (splinter) { splinter.visible = false; group.add(splinter) }
  function pop({piece, shape}) {
    const s = new T.Shape(shape.poly.map(([x, y]) => new T.Vector2((x - piece.x) * .97, (y - piece.y) * .97))), m = new T.Mesh(new T.ExtrudeGeometry(s, {depth: .07, bevelEnabled: false}), glassy); m.position.set(piece.x, piece.y, Z); m.renderOrder = 7; group.add(m); shards.push({m, v: new T.Vector3((random() - .5) * .5, .3 + random() * .3, 2.6 + random()), w: new T.Vector3(-2 - 3 * random(), (random() - .5) * 4, (random() - .5) * 3)})
const j = spouts[jets.length]; if (!j) return; j.material.uniforms.at.value.set(piece.x, piece.y, Z, min(.16, Math.sqrt(piece.area / PI) * .72)); j.material.uniforms.far.value = .16 * 2.4 / max(.35, TANK.top - piece.y); j.material.uniforms.age.value = 0; j.visible = true; jets.push(j)
  }
  function drop() { for (const s of shards) { group.remove(s.m); s.m.geometry.dispose() } for (const j of jets) j.visible = false; shards.length = jets.length = 0 }
  // Gives back the joints that closed since the last call.
  function update(clock, see, dt = 0) {
    for (const s of shards) { s.v.y -= 9 * dt; s.m.position.addScaledVector(s.v, dt); s.m.rotation.x += s.w.x * dt; s.m.rotation.y += s.w.y * dt; s.m.rotation.z += s.w.z * dt; s.m.visible = s.m.position.y > -3 } for (const j of jets) j.material.uniforms.age.value += dt

    pane.material.depthWrite = see > .5; walls.visible = lines.visible = bruise.visible = drawn > 0; lines.material.uniforms.clock.value = walls.material.uniforms.clock.value = clock; uni.see.value = see
    if (clock >= cutAt) { cutAt = Infinity; if (thin === 1) sortPieces() }
    let now = []; if (events.length) { now = events.filter(e => e.t <= clock); if (now.length) events = events.filter(e => e.t > clock); for (const e of now) { state.joints++; const l = uni.leaks.value[state.leak = ((state.leak ?? -1) + 1) % 8]; l.set(e.x, e.y, shared.time.value, random()) } } return now
  }
  reset(); return {group, pane, lines, walls, pieceTex, unseen: [looseMesh, bruise, splinter, spouts[0]], loose: looseMesh, tips, cracks, state, hit, reset, update, refresh, pull, sortPieces, pieceAt, allPieces, practise}
}
