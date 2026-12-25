// The animal: Odontodactylus scyllarus, 15 cm long, built from plates. One skinned mesh, one set of bristles.
import * as T from 'three'
import {createBuilder, createBones, aim, reach} from './build.js'
import {createStrands} from './strands.js'
import {soak, shared} from './water.js'
import {random} from './film.js'

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), {sin, cos, PI, abs, min, max, sqrt, sign} = Math
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x) }, mix = (a, b, t) => a + (b - a) * t
const ID = {tergite: 1, carapace: 2, leg: 3, arm: 4, club: 5, eye: 6, stalk: 7, scale: 8, feeler: 9, uropod: 10, telson: 11, belly: 12, paddle: 13, jaw: 14, rostrum: 15}
export const ARM = {merus: .25, propodus: .235}

const COLOUR = `
int id=int(vPaint.x+.5);float U=vPaint.y,W=vPaint.z,seed=vPaint.w;vec3 lp=vLocal;float side=abs(U*2.-1.),bump=0.,shine=1.,rgh=.3;vec3 k=vec3(.5),glowing=vec3(0.);
float n1=fbm(lp*26.),n2=vn(lp*140.);float NV=clamp(dot(normalize(vNormal),normalize(vViewPosition)),0.,1.);
const vec3 OLIVE=vec3(.105,.135,.022),EMER=vec3(.012,.17,.085),TEAL=vec3(.006,.20,.22),RED=vec3(.62,.045,.012),ORANGE=vec3(.86,.19,.018),BLUE=vec3(.012,.085,.55),CREAM=vec3(.80,.62,.36),DARK=vec3(.030,.016,.010);
vec3 pc=cells(vec2(U*38.,W*11.)+seed*7.+.5*n1);float pits=smoothstep(.10+.22*fract(pc.z*7.),.02,pc.x)*step(.35,pc.z);
if(id==1){ // abdomen: olive to emerald, a dark line and a bright rim at the back edge of every plate
  k=mix(OLIVE*1.15,EMER,smoothstep(.25,.95,W+.35*(n1-.5)));k=mix(k,TEAL,.55*smoothstep(.75,.92,W)*(1.-side));
  k=mix(k,ORANGE*.8,smoothstep(.60,.80,side+.12*(n1-.5)));k=mix(k,RED,smoothstep(.84,.97,side));
  {float sx=length(vec2((side-.62)*3.4,(W-.52)*1.5));k=mix(k,DARK*1.6,smoothstep(.22,.15,sx+.05*(n2-.5))*.9);k=mix(k,vec3(.65,.62,.45),smoothstep(.05,.0,abs(sx-.235))*.55);}k*=mix(1.,.25,smoothstep(.028,.0,abs(W-.885)));k=mix(k,mix(vec3(.05,.42,.42),ORANGE,smoothstep(.45,.75,side)),smoothstep(.905,.925,W));
  k*=.66+.68*n1;k*=1.-.45*pits;k*=.88+.24*vn(lp*380.);bump=n1*.0022+n2*.0004-pits*.0009;rgh=.18+.34*n1*n2*2.;
}else if(id==2||id==15){ // carapace, with the leopard spots low at the front
  k=mix(OLIVE*1.25,EMER*.85,smoothstep(.2,.8,n1));k=mix(k,TEAL*.7,.35*smoothstep(.55,.2,side));
  float where=smoothstep(.40,.56,side+.10*(n1-.5))*smoothstep(.12,.32,W);
  k=mix(k,vec3(.70,.50,.24),where*.92);
  vec3 c=cells(vec2(U*21.,W*5.4)+vec2(sign(U-.5)*3.7,0.));float d=c.x+.13*(n2-.5),spot=smoothstep(.40,.33,d);
  k=mix(k,mix(DARK*1.4,vec3(.13,.035,.012),smoothstep(.12,.3,d)),spot*where);
  k=mix(k,RED,smoothstep(.93,1.,side)*.8);float groove=smoothstep(.022,.0,abs(side-.24-.05*W));if(id==2){k*=1.-.45*groove;bump-=groove*.004;}
  k=mix(k,ORANGE*.7,smoothstep(.965,.985,W)*.8);
  k*=.74+.52*n1;k*=1.-.3*pits*(1.-where);bump+=n1*.0014-pits*.0011;rgh=.17+.36*n1*n2*2.;
}else if(id==3){ // walking legs
  k=mix(RED,ORANGE,smoothstep(.1,.9,W+.3*(n1-.5)));float topl=.5+.5*cos(U*6.2832);k=mix(k,vec3(.16,.21,.23),smoothstep(.55,.95,topl)*.7*step(seed,.5));k=mix(k,vec3(.80,.52,.34),max(smoothstep(.90,1.,W),smoothstep(.09,.0,W))*.75);k*=mix(1.,.62,smoothstep(.55,.62,vn(vec3(W*13.,seed,2.))));k*=.62+.72*n2;bump=n2*.0012+n1*.0008;rgh=.28+.35*n2;
}else if(id==4){ // the arm: olive and emerald with pale islands, cream below, rust at the joints
  float up=.5+.5*cos(U*6.2832);vec2 mp=vec2(U*(seed<1.5?9.:7.)+seed*3.1,W*(seed>1.5&&seed<2.5?2.:5.5));mp+=.55*vec2(vn(lp*46.),vn(lp*46.+9.));vec3 mc=cells(mp);float isle=smoothstep(.36,.29,mc.x+.10*(n2-.5))*step(.38,mc.z),ringd=smoothstep(.50,.38,mc.x)*step(.38,mc.z)-isle;
  k=mix(OLIVE*1.35,EMER*1.1,smoothstep(.25,.75,n1));k=mix(k,TEAL,.6*smoothstep(.35,.85,W)*n1);k=mix(k,DARK*2.,max(0.,ringd)*.75);k=mix(k,mix(vec3(.74,.66,.46),vec3(.45,.62,.50),n1),isle*.88);
  k=mix(mix(CREAM*.95,vec3(.70,.36,.16),n1),k,smoothstep(.12,.42,up+.2*(n1-.5)));k=mix(k,mix(ORANGE,RED,n2),.9*smoothstep(.90,.99,W+.05*n1)+.7*smoothstep(.10,.0,W));
  float wr=step(1.5,seed)*step(seed,2.5);k=mix(k,mix(vec3(.60,.10,.02),vec3(.05,.20,.22),smoothstep(.35,.65,n1)),.8*wr);k=mix(k,vec3(.80,.62,.36),wr*smoothstep(.62,.72,vn(lp*70.))*.7);
  float ey=length(vec2((U-.27)*4.,(W-.55)*2.2));if(seed<.5||seed>1.5)k=mix(k,vec3(.75,.7,.62),smoothstep(.34,.26,ey)*.0);
  float sad=smoothstep(.34,.0,length(vec2((min(U,1.-U))*4.2,(W-.80)*3.2)));k=mix(k,vec3(.75,.42,.12),sad*.8*step(seed,1.5));
  float ch=seed<.5?spring.x:spring.y;glowing=step(seed,1.5)*sad*ch*ch*vec3(6.,1.7,.16);k*=.70+.6*n1;vec3 ac=cells(vec2(U*30.,W*17.)+.8*vec2(n1,n2)+seed*5.);float ap=smoothstep(.05+.20*fract(ac.z*9.),.0,ac.x)*step(.55,ac.z);float grain=vn(lp*420.);k*=(1.-.45*ap)*(.86+.28*grain);bump=n1*.0036+n2*.0008+grain*.00022-.0007*ap;rgh=.17+.40*n1*n1+.12*grain;
}else if(id==5){ // the club: a pale, worn hammer with a rusty root
  float heel=smoothstep(.55,.95,cos(U*6.2832)+.35*(n1-.5))*smoothstep(.12,.3,W)*smoothstep(.95,.6,W);k=mix(RED*1.1,ORANGE,smoothstep(.2,.8,n1+.3*cos(U*6.2832)));k=mix(k,vec3(.88,.80,.66),heel*.92);k*=1.-.55*heel*smoothstep(.70,.80,vn(lp*vec3(160.,160.,60.)));k=mix(k,vec3(.30,.03,.02),smoothstep(.05,.0,abs(heel-.35))*.5);k*=.75+.5*n1;bump=n1*.0022-heel*smoothstep(.70,.80,vn(lp*vec3(160.,160.,60.)))*.0008;rgh=.16+.22*n2;
}else if(id==6){ // eye: rows of facets, the band of six rows, and three dark spots that look back at you
  vec3 e=normalize(lp/vec3(.047,.063,.053));vec3 v=normalize(vToEye);
  float az=atan(e.x,e.z),lat=asin(clamp(e.y,-1.,1.)),va=atan(v.x,v.z),vl=asin(clamp(v.y,-1.,1.));
  float band=smoothstep(.152,.140,abs(lat));vec2 g=band>.5?vec2(az*17.,lat*22.5):vec2(az*30.+step(.5,fract(lat*15.))*.5,lat*30.);
  vec2 q=abs(fract(g)-.5);float edge=smoothstep(.36,.5,max(q.x,q.y));
  float sp=lat>0.?.40:-.40,da=(az-va),dl=band>.5?lat-clamp(vl*.12,-.08,.08):lat-sp-vl*.45;
  float pup=smoothstep(1.,.72,length(vec2(da/(band>.5?.25:.20),dl/(band>.5?.13:.25))));
  float hue=az*.8+lat*1.3+NV*1.5+seed;k=mix(vec3(.16,.46,.42),vec3(.50,.26,.50),.5+.5*sin(hue*2.1));k=mix(k,vec3(.78,.62,.34),.34+.26*sin(hue*3.7+1.));
  vec3 row=mix(vec3(.95,.70,.30),vec3(.75,.30,.22),step(.5,fract(lat*22.5*.5)));k=mix(k,row,band*.88);k*=1.-.22*edge;k*=1.-.80*smoothstep(.030,.0,abs(abs(lat)-.150));
  float back=smoothstep(2.05,2.45,acos(clamp(e.z,-1.,1.)));k=mix(k,vec3(.10,.24,.42),back);
  k=mix(k,vec3(.003,.002,.004),pup*(1.-back)*1.);bump=-edge*.0002;rgh=.12;shine=1.6;
}else if(id==7){k=mix(vec3(.30,.16,.10),vec3(.05,.20,.46),smoothstep(.1,.6,W));k*=.8+.4*n2;rgh=.3;
}else if(id==8){ // the big paddles beside the head
  k=mix(vec3(.80,.24,.02),mix(vec3(.88,.52,.06),vec3(.30,.36,.05),smoothstep(.35,.8,W+.25*(n1-.5))),smoothstep(.05,.4,W));k=mix(k,DARK,smoothstep(.80,.90,W+.06*(n1-.5))*smoothstep(.98,.86,W)*.85);float rib=abs(fract(W*13.+side*2.)-.5);k*=.8+.35*smoothstep(.1,.4,rib);rgh=.34;bump=rib*.0009;
  glowing=k*.05;
}else if(id==9){float r=smoothstep(.30,.5,abs(fract(W*9.)-.5))*.35+.55;k=seed>20.?mix(vec3(.16,.28,.36),vec3(.70,.46,.06),smoothstep(.2,.9,W)):mix(vec3(.66,.42,.05),vec3(.60,.05,.03),smoothstep(.0,.4,seed*.12+W*.1));k*=.65+.5*r;rgh=.35;
}else if(id==10){ // tail fan: red, a white bar, blue at the end
  float r=W;k=mix(vec3(.62,.60,.44),vec3(.01,.03,.14),smoothstep(.16,.24,r));k=mix(k,BLUE,smoothstep(.30,.95,r)*.8);float rim=smoothstep(.62,.95,abs(abs(U*2.-1.)-.5)*2.);k=mix(k,vec3(.02,.42,.72),(1.-rim)*.55*smoothstep(.2,.4,r));k*=.75+.5*n1;rgh=.26;bump=n1*.001;
}else if(id==11){
  float x=abs(lp.x),ridge=smoothstep(.012,.0,min(x,min(abs(x-.036),abs(x-.068))));k=mix(EMER*.9,TEAL,W);k=mix(k,ORANGE,smoothstep(.7,.95,side)*.8);k=mix(k,CREAM*.7,ridge*.35);k=mix(k,RED,smoothstep(.86,1.,W));k*=.7+.6*n1;bump=n1*.002;rgh=.24;
}else if(id==12){k=mix(vec3(.60,.42,.22),vec3(.16,.24,.10),smoothstep(.36,.68,n1));k=mix(k,vec3(.50,.13,.03),.55*smoothstep(.62,.40,vn(lp*22.+5.)));k*=.6+.5*smoothstep(.3,.7,vn(lp*60.));rgh=.5;if(seed>4.){float dn=smoothstep(.0,-.07,lp.y);k=mix(vec3(.03,.17,.20),vec3(.10,.15,.03),n1);k=mix(k,vec3(.62,.58,.42),smoothstep(.36,.28,cells(vec2(lp.x*62.,lp.y*62.+lp.z*30.)).x)*.55);k=mix(k,vec3(.42,.09,.02),dn*.85);bump=n1*.004;rgh=.36;}bump=n1*.001;
}else if(id==13){k=mix(RED,vec3(.85,.30,.12),W);k*=.8+.4*n1;glowing=k*.04;rgh=.45;
}else if(id==14){k=mix(vec3(.60,.13,.02),vec3(.80,.34,.08),n1);k=mix(k,vec3(.04,.22,.25),smoothstep(.48,.66,n1)*.8);k*=.45+.55*smoothstep(.0,.16,W)*smoothstep(1.02,.90,W);k=mix(k,vec3(.86,.62,.34),smoothstep(.30,.75,W)*step(1.5,seed)*.85);k*=.6+.7*n2;bump=n2*.0009+n1*.001;rgh=.45+.3*n2;}
diffuseColor.rgb=k;`
const HEAD = 'varying vec4 vPaint;varying vec3 vToEye;uniform vec2 spring;'

export function createShrimp({coarse = false} = {}) {
  const B = createBuilder(), {bone, bind, list, names} = createBones(), q = coarse ? .7 : 1, n = x => Math.max(5, Math.round(x * q))
  const root = bone('root', null), body = bone('body', root, 0, .19, 0)
  // ---- the chain of plates
  const front = [], back = []; let last = body, z = 0
  for (const [name, L] of [['t8', .058], ['t7', .058], ['t6', .055], ['t5', .05], ['head', .36]]) { const b = bone(name, last, 0, 0, z); front.push(b); last = b; z = L }
  const head = names.head; last = body; z = 0
  const SEGS = [['a1', .105, .134, .098], ['a2', .108, .142, .102], ['a3', .110, .147, .104], ['a4', .110, .147, .103], ['a5', .112, .143, .100], ['a6', .10, .132, .092]]
  for (const [name, L] of SEGS) { const b = bone(name, last, 0, 0, z); back.push(b); last = b; z = -L }
  const telson = bone('telson', last, 0, 0, -.095); back.push(telson)
  const tergite = (on, id, w, h, zf, zr, {spread = 2.35, lip = .010, seed = 0, taper = .95, nu = 44, nv = 18, w0 = 1, h0 = 1, corner = .16, dome = 0} = {}) => B.sheet(on, id, n(nu), n(nv), (u, v, p) => {
    const t = u * 2 - 1, th = t * spread, s = mix(taper, 1, smooth(0, .55, v)) , l = smooth(.90, 1, v), e = smooth(.93, 1, abs(t)), ww = w * mix(w0, 1, smooth(0, .8, v)), hh = h * mix(h0, 1, smooth(0, .75, v))
    const over = max(0, abs(th) - PI / 2), x = over ? sign(th) * (1 + .05 * sin(over * 2)) : sign(sin(th)) * abs(sin(th)) ** .92, y = over ? -over * .92 : cos(th) ** .92
    const zz = v * (1 - corner * smooth(.72, 1, abs(t)) * smooth(.4, 1, v)) + corner * .7 * smooth(.72, 1, abs(t)) * (1 - v) * (1 - v)
    p.set(x * (ww * s - lip * l - lip * e), y * (hh * s + dome * sin(v * PI)) - lip * l * (y > 0 ? 1 : 0) + (over ? lip * e : 0), mix(zf, zr, zz) + lip * .8 * (l > .98 ? 1 : 0))
  }, {seed})
  SEGS.forEach(([name, L, w, h], i) => {
    tergite(back[i].at, ID.tergite, w, h, .03, -L - .012, {seed: i}); B.limb(back[i].at, ID.belly, .02, -L - .01, v => [w * .9, h * .72, 0, -h * .18], {nu: n(18), nv: 4, cap: .3})
  })
  ;[[.128, .098], [.126, .098], [.124, .098], [.122, .098]].forEach(([w, h], i) => { tergite(front[i].at, ID.tergite, w, h, .075, -.012, {seed: 7 + i, nv: 12, spread: 2.0}); B.limb(front[i].at, ID.belly, .06, -.01, v => [w * .88, h * .8, 0, -h * .15], {nu: n(18), nv: 4, cap: .3}) })
  // carapace: narrow in front, full at the back, its sides hanging down over the mouth
  tergite(head.at, ID.carapace, .124, .104, .315, -.022, {spread: 2.45, w0: .70, h0: .74, taper: .97, nu: 72, nv: 44, corner: .20, lip: .011, dome: .012})
  B.limb(head.at, ID.belly, .335, 0, v => [mix(.066, .108, smooth(0, .8, v)), mix(.052, .082, smooth(0, .8, v)), 0, mix(-.018, -.026, v)], {nu: n(22), nv: 12, cap: .2, seed: 5}); for (const s of [-1, 1]) { B.limb(head.at, ID.jaw, .285, .352, v => [.024 * (1 - v * .3), .046 * (1 - v * .25), s * (.026 - .006 * v), -.050 + .01 * v], {nu: n(14), nv: 10, cap: .45, seed: 1}); B.limb(head.at, ID.jaw, .20, .335, v => [.016, .030 * (1 - v * .4), s * (.060 - .018 * v), -.066], {nu: 10, nv: 10, cap: .4, seed: 1}) } B.limb(head.at, ID.jaw, .315, .358, v => [.030 * (1 - v * .3), .018, 0, -.004], {nu: 12, nv: 8, cap: .5, seed: 1})
  // rostral plate: a small shield between the eyes
  B.sheet(head.at, ID.rostrum, n(16), n(16), (u, v, p) => { const t = u * 2 - 1, w = .047 * (1 - v ** 2.6) + .002; p.set(t * w, .071 + .017 * (1 - t * t) - .020 * v * v + .002, .300 + v * .085) }, {seed: 0})
  // ---- eyes
  const eyes = [-1, 1].map(s => {
    const stalk = bone('stalk' + s, head, s * .036, .046, .338), eye = bone('eye' + s, stalk, 0, 0, .062)
    B.limb(stalk.at, ID.stalk, -.02, .052, v => [mix(.021, .030, v * v), mix(.020, .028, v * v)], {nu: n(16), nv: 10, cap: .05})
    B.sheet(eye.at, ID.eye, n(48), n(40), (u, v, p) => { const a = u * PI * 2, b = v * PI; p.set(.047 * sin(b) * sin(a), .063 * cos(b), .053 * sin(b) * cos(a)) }, {wrap: true, seed: s > 0 ? .4 : 0})
    return {s, stalk, eye, yaw: 0, pitch: 0, roll: 0, ty: 0, tp: 0, tr: 0, wait: random()}
  })
  B.limb(head.at, ID.stalk, .30, .355, v => [.055 * (1 - v * .35), .024, 0, .044], {nu: n(16), nv: 6, cap: .3})
  // ---- feelers: two stout stems with three whips each, and the pair below the paddles
  const whips = []
  const whip = (parent, x, y, z, len, r, parts, rx, ry, seed) => { let p = parent; const chain = []; for (let i = 0; i < parts; i++) { const L = len / parts, b = bone('', p, i ? 0 : x, i ? 0 : y, i ? L : z, i ? 0 : rx, i ? 0 : ry, 0), r0 = r * (1 - i / parts * .75), r1 = r * (1 - (i + 1) / parts * .75); B.sheet(b.at, ID.feeler, 7, 3, (u, v, o) => { const w = mix(r0, r1, v), t = u * PI * 2; o.set(sin(t) * w, cos(t) * w, -r0 * .6 + (L + r1 * .6) * v) }, {wrap: true, seed: seed + i}); chain.push(b); p = b } whips.push({chain, seed: random() * 9}) }
  for (const s of [-1, 1]) {
    const a = bone('ant' + s, head, s * .022, -.004, .345, .05, s * .34), b = bone('', a, 0, 0, .075, -.34, s * .16)
    B.limb(a.at, ID.feeler, -.02, .08, v => [mix(.011, .008, v), mix(.011, .008, v)], {nu: 10, nv: 8, seed: 21}); B.limb(b.at, ID.feeler, -.005, .065, v => [mix(.008, .007, v), mix(.008, .007, v)], {nu: 10, nv: 8, seed: 21})
    whip(b, 0, 0, .06, .30, .0045, 6, -.55, s * .40, 0); whip(b, 0, 0, .06, .26, .0042, 6, -.10, s * .74, 0); whip(b, 0, 0, .06, .22, .0040, 6, -.30, s * .06, 0)
    whip(head, s * .062, -.022, .33, .34, .0050, 7, -.05, s * 1.02, 1)
  }
  // ---- the paddles beside the head
  const paddle = (on, id, L, w, t, z0 = 0, seed = 0) => B.limb(on.at, id, z0, L, v => [w * sin(PI * min(1, v * .93 + .07) ** .82) ** .62, t], {nu: n(22), nv: n(20), cap: .02, seed})
  const scales = [-1, 1].map(s => { const stem = bone('', head, s * .068, -.012, .315, -.10, s * .62), b = bone('scale' + s, stem, 0, 0, .07, -.12, s * .30, s * .35); B.limb(stem.at, ID.jaw, -.02, .085, v => [.019 - .004 * v, .017 - .003 * v], {nu: 10, nv: 8}); paddle(b, ID.scale, .185, .044, .0045); return {s, stem, b} })
  // ---- the arms that everybody comes for
  const arms = [-1, 1].map((s, i) => {
    const hip = bone('hip' + s, head, s * .078, -.050, .150), arm = bone('arm' + s, hip, 0, 0, 0), wrist = bone('wrist' + s, arm, 0, -.012, ARM.merus), fist = bone('fist' + s, wrist, 0, 0, .0), dactyl = bone('dactyl' + s, fist, 0, .010, ARM.propodus, 0)
    B.limb(arm.at, ID.arm, -.035, ARM.merus + .012, v => { const b = sin(PI * clamp(v * .92 + .05)) ** .55; return [.017 + .024 * b + .004 * sin(v * 9), .021 + .043 * b, 0, .010 * b] }, {nu: n(28), nv: n(28), cap: .08, seed: i, square: .9})
    B.sheet(wrist.at, ID.arm, n(26), 16, (u, v, p) => { const a = u * PI * 2, b = v * PI, r = sin(b), cut = .30 * Math.exp(-(((a - 1.6) / .5) ** 2)) + .30 * Math.exp(-(((a - 4.7) / .5) ** 2)), ridge = .16 * Math.exp(-((sin(a / 2) / .22) ** 2)); const sq = Math.pow(r, .7); p.set(sin(a) * sq * .024 * (1 - cut), cos(a) * sq * .036 * (1 + ridge) + .004, -cos(b) * .030) }, {wrap: true, seed: 2})
    B.limb(fist.at, ID.arm, .004, ARM.propodus + .012, v => { const b = sin(PI * clamp(v * .86 + .1)) ** .5; return [.014 + .013 * b, .016 + .021 * b, 0, -.004] }, {nu: n(22), nv: n(20), cap: .08, seed: 3 + i, square: .9})
    // the heel of the dactyl is the hammer, the rest of it folds away like a pocket knife
    B.limb(dactyl.at, ID.club, -.046, .046, v => [.031, .036, 0, .012], {nu: n(24), nv: n(18), cap: .5, seed: i})
    B.limb(dactyl.at, ID.club, .02, -.165, v => [.013 * (1 - v * .8), .015 * (1 - v * .85), 0, .016 + .012 * sin(v * PI)], {nu: 10, nv: 14, cap: .05, seed: i})
    return {s, hip, arm, wrist, fist, dactyl, cock: 0, swing: 0, out: 0}
  })
  // ---- small arms under the mouth
  const jaws = []
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {
    const hip = bone('', head, s * (.030 + i * .017), -.082, .262 - i * .050), knee = bone('', hip, 0, 0, .10), tip = bone('', knee, 0, 0, .085)
    B.limb(hip.at, ID.jaw, -.01, .105, v => [mix(.0075, .0045, v), mix(.010, .006, v)], {nu: 9, nv: 8}); B.limb(knee.at, ID.jaw, -.005, .088, v => [mix(.0045, .0055, v), mix(.006, .008, v)], {nu: 9, nv: 8}); B.limb(tip.at, ID.jaw, -.012, .034, v => [.008, .019 * (1 - v * .25)], {nu: 12, nv: 8, cap: .5, seed: 2})
    jaws.push({hip, knee, tip, s, i})
  }
  // ---- walking legs: three pairs, each with a thin side branch
  const L1 = .155, L2 = .185, legs = []
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {
    const on = front[i], hip = bone('', on, s * .088, -.060, .03), knee = bone('', hip, 0, 0, L1), twig = bone('', hip, s * .008, .006, .05, -.5, s * .2)
    B.limb(hip.at, ID.leg, -.02, L1 + .006, v => [mix(.015, .010, v), mix(.017, .011, v)], {nu: 10, nv: 12}); B.limb(knee.at, ID.leg, -.007, L2, v => [mix(.010, .0035, v ** 1.4) + .003 * smooth(.45, .6, v) * (1 - v), mix(.011, .0035, v ** 1.4)], {nu: 10, nv: 14, cap: .03, seed: 1}); B.limb(twig.at, ID.leg, 0, .13, v => [.005 * (1 - v * .5), .008 * (1 - v * .4)], {nu: 7, nv: 8})
    legs.push({hip, knee, on, s, i, foot: V(), lift: 0})
  }
  // ---- swimming paddles, tail plate, tail fan
  const oars = []; for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const b = bone('', back[i], s * .060, -.066, -.04, 1.9, s * .12); paddle(b, ID.paddle, .125, .046, .004); oars.push({b, i, s}) }
  B.sheet(telson.at, ID.telson, n(56), n(26), (u, v, p) => { const t = u * 2 - 1, w = .108 * (1 - .26 * v * v), x = t * w, a = abs(x), ridge = .012 * Math.exp(-((a / .010) ** 2)) + .009 * Math.exp(-(((a - .036) / .008) ** 2)) + .008 * Math.exp(-(((a - .068) / .008) ** 2)); const teeth = .030 * max(Math.exp(-(((a - .070) / .012) ** 2)), Math.exp(-(((a - .040) / .012) ** 2)) * .9, .7 * Math.exp(-(((a - .014) / .009) ** 2))); p.set(x, (.052 * (1 - t * t) + ridge * sin(min(1, v * 1.2) * PI) ** .4) * (1 - .35 * v) - .012, .02 - v * (.135 + teeth * smooth(.6, 1, v))) })
  B.sheet(telson.at, ID.belly, 16, 10, (u, v, p) => { const t = u * 2 - 1; p.set(t * .104 * (1 - .26 * v * v), -.014 - .012 * (1 - t * t), .02 - v * .135) })
  const fans = []; for (const s of [-1, 1]) for (const k of [0, 1]) { const b = bone('', back[5], s * (.092 - k * .022), -.030, -.075, .02, PI + s * (k ? -.22 : -.62), 0); B.limb(b.at, ID.uropod, -.01, .05, v => [.018, .012], {nu: 9, nv: 5, cap: .2}); paddle(b, ID.uropod, k ? .165 : .205, k ? .032 : .044, .0055, .02); fans.push({b, s, k}) }

  // ---- one mesh
  const spring = {value: new T.Vector2()}
  const material = soak(new T.MeshPhysicalMaterial({color: '#fff', roughness: .3, clearcoat: 1, clearcoatRoughness: .10, side: T.DoubleSide, iridescence: 0, envMapIntensity: 1}), {
    vhead: 'attribute vec4 paint;varying vec4 vPaint;varying vec3 vToEye;', vmain: 'vPaint=paint;{mat4 bm=getBoneMatrix(skinIndex.x);vToEye=transpose(mat3(bm))*(cameraPosition-(bm*vec4(position,1.)).xyz);}', head: HEAD, color: COLOUR,
    rough: 'roughnessFactor=rgh;', normal: 'normal=bumped(normal,-vViewPosition,bump,1.);nonPerturbedNormal=normalize(mix(nonPerturbedNormal,normal,.8));',
    glow: 'totalEmissiveRadiance+=glowing;{float f=pow(max(0.,1.-NV),2.);vec3 film=.5+.5*cos(6.2832*(NV*1.6+vec3(.0,.33,.67))+n1*2.);totalEmissiveRadiance+=k*film*f*.10*shine;}', uniforms: {spring}})
  const mesh = bind(B.geometry(), material); mesh.castShadow = mesh.receiveShadow = true
  // three keeps the depth material apart: it only needs the bones, which it has.
  const group = new T.Group(); group.add(root, mesh)

  // ---- bristles
  const spots = []
  const fringe = (b, L, w, z0, from, to, len, count, tint, tint2, power = .82) => { for (let i = 0; i < count * q; i++) spots.push(o => { const v = mix(from, to, random()), s = random() < .5 ? -1 : 1, e = (v0 => w * sin(PI * min(1, v0 * .93 + .07) ** power) ** .62), x = e(v) * s, dv = .01, tx = (e(min(1, v + dv)) - e(v)) * s, tz = dv * (L - z0); o.bone = b.at; o.root.set(x * .97, 0, z0 + (L - z0) * v); o.normal.set(tz * s, (random() - .5) * .006, -tx * s).normalize(); o.lean.copy(o.normal).multiplyScalar(.6).add(V(0, (random() - .5) * .3, .55)); o.length = len * mix(.65, 1.15, random()); o.width = .0021; o.tint.copy(tint).lerp(tint2, random()) }) }
  const col = c => new T.Color(c)
  for (const {b} of scales) fringe(b, .185, .044, 0, .05, 1, .036, 420, col('#ff5a1c'), col('#c02a4a'))
  for (const {b, k} of fans) fringe(b, k ? .165 : .205, k ? .032 : .044, .02, .3, 1, .032, 300, col('#ff4a1a'), col('#ff9a50'))
  for (const {b} of oars) fringe(b, .125, .046, 0, .25, 1, .034, 130, col('#ff6a30'), col('#ffb070'))
  for (const {tip} of jaws) for (let i = 0; i < 40 * q; i++) spots.push(o => { const a = random() * 6.28; o.bone = tip.at; o.root.set(cos(a) * .012, sin(a) * .013, .005 + random() * .02); o.normal.set(cos(a), sin(a), .4).normalize(); o.lean.set(cos(a) * .3, sin(a) * .3, 1); o.length = .014 + random() * .01; o.width = .0016; o.tint.set('#ff9a50') })
  // fine hairs: along the back edge of every plate low on the sides, down the legs, under the arms
  back.slice(0, 6).forEach((b, i) => { const [, L, w, h] = SEGS[i]; for (let j = 0; j < 170 * q; j++) spots.push(o => { const s = random() < .5 ? -1 : 1, th = mix(1.35, 2.3, random()), over = max(0, th - PI / 2); o.bone = b.at; o.root.set(s * w * (over ? 1.03 : sin(th)), over ? -over * .92 * h : cos(th) * h, mix(-L * .55, -L * .92, random())); o.normal.set(s, -.3, -.2).normalize(); o.lean.set(s * .35, -.7 + random() * .4, -.8); o.length = .010 + .016 * random(); o.width = .0013; o.tint.set('#ff8a3c').lerp(new T.Color('#ffd0a0'), random()) }) })
  for (const l of legs) for (const [b, len, r, m] of [[l.hip, L1, .012, 26], [l.knee, L2, .007, 46]]) for (let j = 0; j < m * q; j++) spots.push(o => { const t = random() * 6.283, z = random() * len * .95; o.bone = b.at; o.root.set(cos(t) * r * (1 - z / len * .5), sin(t) * r * (1 - z / len * .5), z); o.normal.set(cos(t), sin(t), .2).normalize(); o.lean.set(cos(t) * .5, sin(t) * .5, 1); o.length = .008 + .014 * random(); o.width = .0011; o.tint.set('#ff9a58').lerp(new T.Color('#ffe0c0'), random()) })
  for (const a of arms) for (let j = 0; j < 130 * q; j++) spots.push(o => { const z = mix(.03, ARM.merus * .95, random()), t = PI + (random() - .5) * 1.1; o.bone = a.arm.at; o.root.set(sin(t) * .038, cos(t) * .052, z); o.normal.set(sin(t), cos(t), 0); o.lean.set((random() - .5) * .5, -.6, .7); o.length = .010 + .014 * random(); o.width = .0012; o.tint.set('#e8a070').lerp(new T.Color('#fff0d8'), random()) })
  const bristles = createStrands(spots.length, (i, o) => spots[i](o), random, {skeleton: mesh.skeleton, sway: .10, light: {sun: {value: new T.Color(4, 4.2, 4)}, above: {value: new T.Color(.35, .5, .55)}, below: {value: new T.Color(.16, .12, .08)}}})
  group.add(bristles)

  // ---- life
  const st = {time: 0, phase: 0, speed: 0, strafe: 0, turn: 0, swim: 0, rear: 0, flick: 0, fists: 0, gaze: V(0, .3, 5), both: 0, bob: 0, curl: 0, eat: 0, hurt: 0, look: 0, wind: 0, kick: 0}
  const tmp = V(), up = V(0, 1, 0), pole = V(), m = new T.Matrix4(), inv = new T.Quaternion()
  const turnBy = (b, x, y = 0, z = 0) => b.rotation.set(b.home.x + x, b.home.y + y, b.home.z + z)
  function pose(dt) {
    const t = st.time += dt, go = clamp(abs(st.speed) * 1.2 + abs(st.strafe) + abs(st.turn) * .15); st.phase += dt * (1.2 * go + 5.2 * (st.speed || abs(st.strafe) || st.turn * .06))
    const breathe = sin(t * 1.3) * .006, sw = st.swim, fl = st.flick, jolt = i => (st.jolt || 0) * sin((st.joltAt || 0) * 30 - i * .75) * Math.exp(-i * .12) // the blow runs back through the body
    body.position.y = .185 + breathe + .012 * abs(sin(st.phase * 2)) * go * (1 - sw); { const w = st.wind || 0, q = st.kick || 0; body.position.z = -.075 * w - .045 * q; body.position.y -= .030 * w + .006 * q } // it draws back and crouches before a blow, and the blow throws it back
    body.rotation.set(-.05 * st.rear - sw * .05 + .10 * (st.wind || 0) - .025 * (st.kick || 0), 0, sin(st.phase) * .025 * go)
    // the front lifts like a watchful meerkat, a little at every plate
    const lift = .055 + .20 * st.rear; front.forEach((b, i) => turnBy(b, i < 4 ? -lift * (i === 0 ? .6 : 1) + sw * .04 : lift * 1.9 * (1 - .35 * st.rear) - .06 + sin(t * .9) * .012 + jolt(4 - i) * .055, st.turn * .035 + sin(t * .7 + i) * .004 + (i === 4 ? st.look * .3 : 0)))
    back.forEach((b, i) => turnBy(b, -.02 + sin(t * 1.1 - i * .5) * .008 + (i ? .032 : 0) * (1 - sw) + sw * sin(t * 7 - i * .8) * .05 - fl * .42 - st.curl * .34 + jolt(i + 4) * .13 + (st.wind || 0) * .035, -st.turn * .05 + sin(st.phase - i * .7) * .022 * go))
    fans.forEach(({b, s, k}) => turnBy(b, -.06 + .05 * sin(t * 1.4 + k) + st.fists * .22, s * (k ? -.05 : -.12) * (.6 + .4 * sin(t * .8) + st.fists * 1.6)))
    oars.forEach(({b, i, s}) => { const a = t * (5 + 7 * sw + 3 * go) - i * .85 + (s > 0 ? .15 : 0); turnBy(b, .30 + sin(a) * (.30 + .32 * sw), 0, s * .1) })
    scales.forEach(({s, stem, b}) => { turnBy(stem, sin(t * 1.1 + s) * .05 - st.fists * .35, s * (.06 * sin(t * .83 + s * 2) + st.fists * .25)); turnBy(b, sin(t * 1.9 + s) * .06 + jolt(1) * .30, s * .05 * sin(t * 2.3)) })
    whips.forEach(({chain, seed}, w) => chain.forEach((b, i) => turnBy(b, -.05 + jolt(i * 1.4) * .30 + sin(t * 1.6 + seed - i * .55) * .055 * (i ? 1 : 1.6), sin(t * 1.23 + seed * 2 - i * .5) * .06 * (i ? 1 : 1.8))))
    jaws.forEach(({hip, knee, tip, s, i}) => { const a = sin(t * (2.1 + i * .3) + s * .9 + i * 1.7), e = st.eat * sin(t * 13 + s * 1.4 + i); turnBy(hip, 1.02 - i * .10 + a * .05 + e * .2, s * (.10 + .10 * i + .04 * a)); turnBy(knee, -2.18 + i * .10 + a * .09 + e * .35, s * (-.42 - .10 * i)); turnBy(tip, -.75 + a * .16, s * -.2) })
    arms.forEach(a => { // `cock` folds the arm tight and pulls it back, `swing` throws it
      const f = st.fists * (1 - a.swing), wave = sin(t * 1.2 + a.s * .8) * .02
      a.arm.rotation.set(mix(.30, -.02, a.cock) - .16 * a.swing - f * (.62 + .05 * sin(t * 3 + a.s)) + wave, a.s * mix(.16, .20, a.cock) - a.s * a.swing * .30 - a.s * f * .02, a.s * -.12)
      a.fist.rotation.x = mix(mix(2.72, 2.93, a.cock), 1.02, a.swing) - f * 1.25 - (a.up || 0) * .62; a.arm.rotation.x -= (a.up || 0) * .42; a.arm.rotation.y += a.s * (a.side || 0); a.dactyl.rotation.x = a.out * .5
      })
    spring.value.set(arms[0].cock * (1 - arms[0].swing), arms[1].cock * (1 - arms[1].swing))
    root.updateMatrixWorld(true)
    // six feet, each a third of a beat behind the one in front of it
    root.getWorldQuaternion(inv); legs.forEach(l => {
      const ph = ((st.phase * .5 + l.i * .30 + (l.s > 0 ? .5 : 0)) % 1 + 1) % 1, sw1 = .36, sweep = ph < sw1 ? mix(-1, 1, smooth(0, sw1, ph)) : mix(1, -1, (ph - sw1) / (1 - sw1)), air = ph < sw1 ? sin(ph / sw1 * PI) : 0, amp = .075 * min(1, go * 1.4), dirz = sign(st.speed || 1)
      tmp.set(l.s * (.235 + .02 * l.i) + amp * sweep * sign(st.strafe) * min(1, abs(st.strafe) * 2), air * .055 * min(1, go * 2) + .004, .02 + l.i * .115 + amp * sweep * dirz * (abs(st.speed) > .05 || abs(st.turn) > .3 ? 1 : 0))
      if (sw > 0) { tmp.x = mix(tmp.x, l.s * .13, sw); tmp.y = mix(tmp.y, .02 + sin(t * 6 + l.i) * .02, sw); tmp.z = mix(tmp.z, -.12 + l.i * .06, sw) }
      root.localToWorld(tmp); pole.set(l.s * .9, 1.1, .1).applyQuaternion(inv); reach(l.hip, l.knee, L1, L2, tmp, pole)
    })
    // eyes: each goes its own way, unless something is worth looking at with both
    eyes.forEach(e => {
      e.stalk.rotation.set(-.62 + e.pitch * .25, e.s * .34 + e.yaw * .2, 0)
      if ((e.wait -= dt) < 0) { e.wait = .35 + random() * 1.5; e.ty = (random() - .5) * 1.3 + e.s * .25; e.tp = (random() - .5) * .8; e.tr = (random() - .5) * 1.5; if (random() < .3) e.tr *= .1 }
      e.stalk.updateMatrixWorld(true); tmp.copy(st.gaze); e.stalk.worldToLocal(tmp).sub(e.eye.position); const gy = clamp(Math.atan2(tmp.x, tmp.z), -1.5, 1.5), gp = clamp(-Math.atan2(tmp.y, Math.hypot(tmp.x, tmp.z)), -1.3, 1.3), k = 1 - Math.exp(-dt * 13), b = st.both, own = 1 - b
      e.yaw += (e.ty * own + gy * b - e.yaw) * k; e.pitch += ((e.tp + .5) * own + gp * b - e.pitch) * k; e.roll += ((e.tr) * (own * .9 + .1) - e.s * .10 * b - e.roll) * k * .6
      e.eye.rotation.set(e.pitch, e.yaw, e.roll, 'YXZ')
    })
    root.updateMatrixWorld(true)
  }
  const solid = [[head, V(0, 0, 0), V(0, 0, .33), .14], [body, V(0, 0, .2), V(0, 0, 0), .14], ...back.slice(0, 6).map((b, i) => [b, V(0, 0, 0), V(0, 0, -.1), .15]), [telson, V(0, 0, 0), V(0, 0, -.2), .13], ...arms.flatMap(a => [[a.arm, V(0, 0, 0), V(0, 0, .25), .07], [a.fist, V(0, 0, .03), V(0, 0, .25), .05]]), ...eyes.map(e => [e.eye, V(0, -.01, 0), V(0, .01, 0), .062]), ...scales.map(e => [e.b, V(0, 0, .03), V(0, 0, .18), .06]), ...legs.flatMap(l => [[l.hip, V(), V(0, 0, L1), .02], [l.knee, V(), V(0, 0, L2), .016]])].map(([on, a, b, r]) => ({on, a, b, r}))
  // Where the heel of a club is right now.
  const heel = (i, out) => out.set(0, .045, 0).applyMatrix4(arms[i].dactyl.matrixWorld)
  return {group, root, body, head, st, arms, eyes, mesh, bristles, pose, solid, heel, legs, vertices: B.count, bones: list.length, hairs: spots.length}
}
