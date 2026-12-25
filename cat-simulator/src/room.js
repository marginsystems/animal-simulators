// The living room: walls, floor, window and snow, fireplace, furniture. Everything here stands still.
// The cat knows nothing of this file, so it can be put into another room.
import * as T from 'three'
import {V, at, dice, join, lathe, paint, rbox, tube} from './util.js'
import {field, lit, plain} from './light.js'
import {noiseGLSL} from './util.js'

export const TREE = {x: -1.15, z: -1.45}
export const BASKET = {x: 1.75, z: 1.55, r: .27}
export const DOOR = {x: -.75, z: 2.6, w: .9}
// What can be stood on. `y` is the top, the rest is how far it reaches.
export const PERCHES = {
  table: {x0: .15, x1: 1.35, z0: -.42, z1: .22, y: .42, name: 'the coffee table', thick: .04},
  mantel: {x0: 2.4, x1: 2.74, z0: -1.4, z1: .4, y: 1.18, name: 'the mantelpiece', thick: .06},
  sofa: {x0: -2.75, x1: -1.98, z0: .1, z1: 1.8, y: .43, name: 'the sofa', thick: .3},
  sill: {x0: .3, x1: 1.72, z0: -2.62, z1: -2.36, y: .74, name: 'the window sill', thick: .05},
  side: {x0: 2.2, x1: 2.78, z0: -2.4, z1: -1.86, y: .58, name: 'the side table', thick: .03}
}
// Solid boxes: x0 x1 y0 y1 z0 z1.
export const SOLID = [
  ...Object.values(PERCHES).map(p => [p.x0, p.x1, p.y - p.thick, p.y, p.z0, p.z1]),
  [2.72, 3, 0, 2.7, -1.3, .3], [-3, -2.68, 0, .84, -.02, 1.92], [-2.95, -1.96, 0, .6, -.08, .12], [-2.95, -1.96, 0, .6, 1.78, 1.98]
]
export const RUG = {x: .7, z: .05, w: 1.25, d: .875, h: .012} // half its width and depth
export const ROOM = {x0: -3, x1: 3, z0: -2.6, z1: 2.6, h: 2.7}

const WOOD = '#4a2c1a', DARK = '#2c1810', PAINT = '#31504a', TRIM = '#d8cdb8', BRASS = '#b98a3c'

export function createRoom(scene, {phone = false} = {}) {
  const group = new T.Group(), r = dice(3), parts = [], add = (g, c, rough, metal) => parts.push(paint(g, c, rough, metal))
  const {x0, x1, z0, z1, h} = ROOM
  // Floor: long oak boards, waxed. The mirror picture is laid over it in the lens' own frame.
  const mirror = {mirrorMap: {value: null}, mirrorSize: {value: new T.Vector2(1, 1)}, mirrorOn: {value: 0}}
  const floor = new T.Mesh(new T.PlaneGeometry(6, 5.2, 1, 1).rotateX(-Math.PI / 2), lit(new T.MeshStandardMaterial({color: '#5a3520', roughness: .38}), {
    key: 'floor', uniforms: mirror, head: 'uniform sampler2D mirrorMap;uniform vec2 mirrorSize;uniform float mirrorOn;float boardsEdge=0.;vec2 boardWarp=vec2(0.);',
    colour: `vec2 q=wp.xz;float w=.145,row=floor(q.x/w),off=h21(vec2(row,3.))*1.7,len=1.5,col=floor((q.y+off)/len);vec2 id=vec2(row,col);float k=h21(id);
      float fx=abs(fract(q.x/w)-.5)*w,fz=abs(fract((q.y+off)/len)-.5)*len;float px=fwidth(q.x)+fwidth(q.y);float gap=max(smoothstep(w*.5-.0022-px,w*.5-.0006,fx),smoothstep(len*.5-.002-px,len*.5-.0006,fz));
      vec2 g=vec2(q.x*26.+k*40.,q.y*1.6+k*9.);float grain=fbm(g+fbm(g*.5)*1.6),fine=fbm(vec2(q.x*160.+k*9.,q.y*5.));
      diffuseColor.rgb=mix(vec3(.105,.042,.016),vec3(.36,.17,.07),grain*.75+k*.28)*(.75+.5*fine);gap*=clamp(.0032/px,.12,1.);diffuseColor.rgb*=1.-.85*gap;boardsEdge=gap;boardWarp=vec2(fbm(q*9.+k*7.)-.47,fbm(q*7.+31.)-.47)+(k-.5)*.35;`,
    gloss: 'roughnessFactor=.34+.3*boardsEdge+.16*(vn(wp.xz*3.)-.5);',
    final: `if(mirrorOn>.5){vec3 e=normalize(cameraPosition-wp);float f=.035+.75*pow(max(0.,1.-max(e.y,0.)),4.);vec2 s=gl_FragCoord.xy/mirrorSize+boardWarp*vec2(.012,.02);
      vec3 m=vec3(0.);for(int i=0;i<5;i++){float a=float(i)*2.4;m+=textureLod(mirrorMap,s+vec2(cos(a),sin(a)*2.2)*.0035*sqrt(float(i)),1.6).rgb;}outgoingLight+=m*.2*f*(1.-.8*boardsEdge);}`
  }))
  floor.receiveShadow = true; group.add(floor)
  // Walls: papered above, panelled below. Boxes with thickness, so the moon only comes in by the window.
  const paper = lit(new T.MeshStandardMaterial({color: '#fff', roughness: .85}), {key: 'paper', colour: `vec2 q=vec2(abs(normalize(vec3(wp)).x)>2.?0.:(abs(wp.x)>2.93?wp.z:wp.x),wp.y);
    vec2 c=q/vec2(.15,.21);c.x+=.5*mod(floor(c.y),2.);vec2 f=(fract(c)-.5)*vec2(.15,.21)/.15;float a=atan(f.y,f.x),l=length(f);float leaf=smoothstep(.03,.0,abs(l-.2-.09*cos(a*4.))-.012)+smoothstep(.02,0.,l-.05)+smoothstep(.02,0.,abs(l-.42-.03*cos(a*8.))-.006)*.6;
    vec3 base=vec3(.075,.165,.14)*(.85+.3*vn(q*60.)),gold=vec3(.42,.32,.14);diffuseColor.rgb=mix(base,gold,clamp(leaf,0.,1.)*.24);`})
  const wall = (w, hh, d, x, y, z, m = paper) => { const o = new T.Mesh(new T.BoxGeometry(w, hh, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; group.add(o); return o }
  const W = {x0: .35, x1: 1.65, y0: .76, y1: 2.2}
  wall(W.x0 - x0, h, .16, (x0 + W.x0) / 2, h / 2, z0 - .08); wall(x1 - W.x1, h, .16, (x1 + W.x1) / 2, h / 2, z0 - .08)
  wall(W.x1 - W.x0, W.y0, .16, 1, W.y0 / 2, z0 - .08); wall(W.x1 - W.x0, h - W.y1, .16, 1, (h + W.y1) / 2, z0 - .08)
  wall(.1, h, 5.4, x0 - .05, h / 2, 0); wall(.1, h, 5.4, x1 + .05, h / 2, 0)
  const D0 = DOOR.x - DOOR.w / 2, D1 = DOOR.x + DOOR.w / 2
  wall(D0 - x0, h, .1, (x0 + D0) / 2, h / 2, z1 + .05); wall(x1 - D1, h, .1, (x1 + D1) / 2, h / 2, z1 + .05); wall(DOOR.w, h - 2.05, .1, DOOR.x, (h + 2.05) / 2, z1 + .05)
  const roof = wall(6.2, .1, 5.6, 0, h + .05, 0, lit(new T.MeshStandardMaterial({color: '#6d675c', roughness: .95}), {key: 'roof', colour: 'vec2 b=abs(fract(wp.xz/vec2(1.5,1.3))-.5)*vec2(1.5,1.3);float e=min(.75-b.x,.65-b.y);diffuseColor.rgb*=.72+.28*smoothstep(.05,.075,e)+.35*smoothstep(.012,.0,abs(e-.062));diffuseColor.rgb*=.9+.2*fbm(wp.xz*3.);'}))
  // Panelling, skirting, rail and picture rail, all round.
  const panel = (len, x, z, ry) => {
    const list = [], n = Math.max(1, Math.round(len / .62)), w = len / n, put = (g, px, py, pz) => list.push(at(g, px, py, pz))
    put(rbox(len, .14, .03, .006), 0, .07, .015); put(rbox(len, .045, .04, .008), 0, .78, .02); put(new T.BoxGeometry(len, .64, .012), 0, .45, .006)
    for (let i = 0; i < n; i++) { const c = -len / 2 + w * (i + .5), a = w - .14, b = .44; for (const [gw, gh, gx, gy] of [[a, .022, 0, b / 2], [a, .022, 0, -b / 2], [.022, b, a / 2, 0], [.022, b, -a / 2, 0]]) put(rbox(gw, gh, .016, .006, 1), c + gx, .46 + gy, .018) }
    add(at(join(list.map(g => g.index ? g.toNonIndexed() : g)), x, 0, z, 0, ry, 0), PAINT, .55)
  }
  panel(6, 0, z0, 0); panel(5.2, x0, 0, Math.PI / 2); panel(5.2, x1, 0, -Math.PI / 2); panel(D0 - x0, (x0 + D0) / 2, z1, Math.PI); panel(x1 - D1, (x1 + D1) / 2, z1, Math.PI)
  // Window: frame, bars, sill, and curtains to the side.
  const wm = 1, wy = (W.y0 + W.y1) / 2, ww = W.x1 - W.x0, wh = W.y1 - W.y0, wz = z0 - .05
  for (const [a, b, x, y] of [[ww + .16, .07, 0, wh / 2 + .02], [.07, wh + .1, -ww / 2 - .02, 0], [.07, wh + .1, ww / 2 + .02, 0]]) add(at(rbox(a, b, .05, .01), wm + x, wy + y, z0 + .01), TRIM, .5)
  for (const [a, b, x, y] of [[.05, wh, 0, 0], [ww, .035, 0, wh * .17], [ww, .025, 0, -wh * .17], [.022, wh, -ww / 4, 0], [.022, wh, ww / 4, 0], [ww, .045, 0, wh / 2 - .02], [ww, .05, 0, -wh / 2 + .02], [.045, wh, ww / 2 - .02, 0], [.045, wh, -ww / 2 + .02, 0]]) add(at(rbox(a, b, .035, .006, 1), wm + x, wy + y, wz), TRIM, .5)
  const S = PERCHES.sill; add(at(rbox(S.x1 - S.x0, .04, .3, .012), wm + .01, S.y - .02, -2.47), TRIM, .42)
  const cloth = lit(new T.MeshStandardMaterial({color: '#5c1512', roughness: .92, side: T.DoubleSide}), {key: 'cloth', colour: 'diffuseColor.rgb*=.75+.5*vn(vec2(wp.x*300.,wp.y*300.));'})
  for (const s of [-1, 1]) {
    const g = new T.PlaneGeometry(.42, 2.2, 60, 30), p = g.attributes.position
    for (let i = 0; i < p.count; i++) { const u = p.getX(i), y = p.getY(i), k = .5 + .5 * y / 1.1, tie = Math.exp(-((y + .25) ** 2) / .05) * .45; p.setXYZ(i, u * (1 - tie) + s * tie * .1, y, Math.sin(u * 62 + y * .7) * .026 * (1.15 - .4 * k) + .02 * Math.sin(u * 23 + 1)) }
    g.computeVertexNormals(); const m = new T.Mesh(g, cloth); m.position.set(wm + s * .92, 1.24, z0 + .1); m.castShadow = m.receiveShadow = true; group.add(m)
  }
  add(at(new T.CylinderGeometry(.012, .012, 2.4, 12), wm, 2.35, z0 + .1, 0, 0, Math.PI / 2), BRASS, .3, 1); for (const s of [-1, 1]) add(at(new T.SphereGeometry(.03, 16, 12), wm + s * 1.2, 2.35, z0 + .1), BRASS, .3, 1)
  // The night outside: a deep blue sky, a moon behind thin cloud, dark firs with snow on them.
  const night = new T.Mesh(new T.PlaneGeometry(9, 6), new T.ShaderMaterial({uniforms: {time: field.time, power: {value: 1}}, vertexShader: 'varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 q;uniform float time,power;${noiseGLSL}
    void main(){float y=q.y+1.2;vec3 c=mix(vec3(.10,.19,.42),vec3(.018,.045,.14),smoothstep(-.5,3.2,y));vec2 m=q-vec2(1.35,1.55);float d=length(m);c+=vec3(.75,.9,1.2)*(1.6*smoothstep(.2,.185,d)*(.8+.2*vn(m*18.))+.22*exp(-d*1.7))*(.75+.25*fbm(q*2.+time*.01));
    for(int i=0;i<3;i++){float k=float(i),x=q.x*(1.5+k*.6)+k*3.7,id=floor(x),f=fract(x)-.5,hh=.2+.75*h21(vec2(id,k))-k*.3,s=(hh-(y+.25))*.42;float t=smoothstep(.0,.02,s*(.75+.25*abs(sin(y*30.)))-abs(f));vec3 fir=mix(vec3(.02,.035,.07),vec3(.34,.44,.66),.32*vn(vec2(q.x*30.,q.y*18.+k)))*(.35+.2*k);c=mix(c,fir,t);}
    c=mix(c,vec3(.24,.34,.56)*(.8+.3*vn(q*4.)),smoothstep(.02,-.05,y+.32+.06*sin(q.x*2.)));gl_FragColor=vec4(c*power,1.);}`}))
  night.position.set(1, 1.7, -6.2); group.add(night)
  // Snow, only outside: drops of light that fall and wander.
  const flakes = phone ? 260 : 620, sg = new T.InstancedBufferGeometry(), quad = new T.PlaneGeometry(1, 1); sg.index = quad.index; sg.setAttribute('position', quad.attributes.position)
  const seeds = new Float32Array(flakes * 4); for (let i = 0; i < seeds.length; i++) seeds[i] = r(); sg.setAttribute('seed', new T.InstancedBufferAttribute(seeds, 4)); sg.instanceCount = flakes
  const snow = new T.Mesh(sg, new T.ShaderMaterial({transparent: true, depthWrite: false, uniforms: {time: field.time}, vertexShader: `attribute vec4 seed;uniform float time;varying vec2 q;varying float a;void main(){q=position.xy*2.;float z=-2.85-seed.z*2.6,sp=.32+.3*seed.w;vec3 p=vec3(1.+(seed.x-.5)*(2.+seed.z*3.4)+sin(time*.6+seed.w*40.)*.12,2.9-mod(seed.y*3.+time*sp,3.),z);a=.55+.45*seed.w;vec4 v=viewMatrix*vec4(p,1.);v.xy+=position.xy*(.011+.016*seed.w);gl_Position=projectionMatrix*v;}`, fragmentShader: 'varying vec2 q;varying float a;void main(){float d=length(q);gl_FragColor=vec4(vec3(.62,.78,1.1)*1.5,a*smoothstep(1.,.35,d));}'}))
  snow.frustumCulled = false; group.add(snow)
  // Fireplace: brick inside, stone round it, the mantel on top.
  const fz = -.5, stone = '#8b8172'
  add(at(rbox(.28, 1.14, .38, .01), 2.86, .57, fz - .57), stone, .75); add(at(rbox(.28, 1.14, .38, .01), 2.86, .57, fz + .57), stone, .75); add(at(rbox(.28, .44, .78, .01), 2.86, .92, fz), stone, .75)
  add(at(rbox(.26, 1.5, 1.5, .01), 2.88, 1.95, fz), PAINT, .7)
  add(at(rbox(.36, .06, 1.84, .014), 2.57 + .02, 1.15, fz), '#e2d8c4', .38); add(at(rbox(.26, .06, 1.7, .02), 2.68, 1.09, fz), '#cfc4ae', .45); add(at(rbox(.55, .03, 1.7, .01), 2.6, .016, fz), '#3a3632', .4)
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) add(at(rbox(.03, .8 - i * .12, .22 - i * .07, .008), 2.715 - i * .008, .52, fz + s * .57), '#a39884', .6)
  add(at(new T.BoxGeometry(.02, .74, .8), 2.99, .37, fz), '#0c0705', .95); for (const s of [-1, 1]) add(at(new T.BoxGeometry(.28, .74, .02), 2.86, .37, fz + s * .385), '#1b0d08', .95)
  const ember = {time: field.time, heat: field.ember}
  const log = (x, y, z, ry, rad, len) => { const g = new T.CylinderGeometry(rad, rad * .92, len, 18, 10), m = new T.Mesh(g, coal); m.position.set(x, y, z); m.rotation.set(Math.PI / 2, 0, ry, 'YXZ'); m.rotation.set(Math.PI / 2, ry, 0, 'YXZ'); group.add(m) }
  const coal = new T.ShaderMaterial({uniforms: ember, vertexShader: 'varying vec3 p,n;void main(){p=(modelMatrix*vec4(position,1.)).xyz;n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', fragmentShader: `varying vec3 p,n;uniform float time;uniform vec4 heat;${noiseGLSL}
    void main(){vec2 q=vec2(p.z*30.,(p.y+p.x)*42.);float c=fbm(q)+.35*fbm(q*2.7),crack=smoothstep(.62,.3,c),b=.6+.4*sin(time*1.3+p.z*9.+4.*vn(q*.1+time*.2));float under=smoothstep(.45,-.7,n.y);gl_FragColor=vec4(vec3(.012,.008,.006)*(1.+n.y)+vec3(4.,.62,.07)*crack*(.18+under)*b*heat.w,1.);}`})
  log(2.84, .1, fz - .06, .15, .055, .5); log(2.9, .1, fz + .05, -.2, .05, .46); log(2.86, .185, fz, .5, .045, .42)
  const flame = new T.InstancedMesh(new T.PlaneGeometry(1, 1, 1, 8).translate(0, .5, 0), new T.ShaderMaterial({transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: ember, vertexShader: `varying vec2 q;varying float k;uniform float time;void main(){q=uv;k=instanceMatrix[3].z*31.;vec4 o=modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.);float hh=instanceMatrix[1].y*(.75+.35*sin(time*5.1+k)*sin(time*3.3+k*2.));vec4 v=viewMatrix*vec4(o.xyz+vec3(0.,position.y*hh,0.),1.);v.x+=position.x*instanceMatrix[0].x+sin(time*4.+k+position.y*5.)*.02*position.y;gl_Position=projectionMatrix*v;}`, fragmentShader: `varying vec2 q;varying float k;uniform float time;uniform vec4 heat;${noiseGLSL}void main(){float n=fbm(vec2(q.x*4.+k,q.y*3.-time*2.2+k));float w=(1.-q.y)*(.25+.9*q.y)*1.1,f=smoothstep(w,w*.2,abs(q.x-.5)*1.6+(n-.4)*.5*q.y)*smoothstep(1.,.5,q.y+n*.3)*smoothstep(0.,.12,q.y);gl_FragColor=vec4(mix(vec3(2.6,.5,.05),vec3(3.4,1.9,.55),f*(1.-q.y))*f*heat.w,1.);}`}), 6)
  for (let i = 0; i < 6; i++) flame.setMatrixAt(i, new T.Matrix4().makeScale(.13 + r() * .05, .16 + r() * .16, 1).setPosition(2.83 + r() * .06, .12 + r() * .05, fz + (i - 2.5) * .07)); flame.frustumCulled = false; group.add(flame)
  // Coffee table.
  const C = PERCHES.table, cx = (C.x0 + C.x1) / 2, cz = (C.z0 + C.z1) / 2, cw = C.x1 - C.x0, cd = C.z1 - C.z0
  // Polish: the lamps of the tree lie in it as soft streaks. The picture was taken in front of the tree, so it is looked up
  // from there and not from here.
  const shine = {scenery: {value: null}, shineAt: {value: new T.Vector3(-.55, .62, -.45)}, shineOn: {value: 1}, near: {value: [0, 1, 2, 3].map(() => new T.Vector4(0, -9, 0, .01))}, ball: {value: new T.Color('#8a0f14')}}
  const timber = lit(new T.MeshStandardMaterial({color: '#fff', roughness: .3}), {key: 'timber', colour: `vec2 q=wp.zx;vec2 g=vec2(q.x*22.,q.y*1.8+wp.y*20.);float a=fbm(g+fbm(g*.6)*2.);diffuseColor.rgb=mix(vec3(.10,.038,.014),vec3(.34,.15,.055),a*1.15)*(.8+.4*fbm(vec2(q.x*190.,q.y*7.)));`, gloss: 'roughnessFactor=.26+.2*vn(wp.xz*vec2(14.,60.));', uniforms: shine, head: 'uniform samplerCube scenery;uniform vec3 shineAt;uniform float shineOn;uniform vec4 near[4];uniform vec3 ball;',
    final: `{vec3 e=normalize(wp-cameraPosition),N=inverseTransformDirection(normal,viewMatrix);N.x+=(fbm(vec2(wp.z*40.,wp.x*4.))-.47)*.05;N.z+=(fbm(vec2(wp.z*60.,wp.x*3.)+9.)-.47)*.05;vec3 R=reflect(e,normalize(N)),far=wp+R*1.55-shineAt;float F=.04+.8*pow(max(0.,1.-max(dot(-e,N),0.)),4.);outgoingLight+=min(textureLod(scenery,far,2.2).rgb,vec3(6.))*F*.55*shineOn;
      // What stands on the table: each thing hides a part of the sky of light above it, and the first one is mirrored.
      float open=1.;for(int i=0;i<4;i++){vec3 d=near[i].xyz-wp;float q=dot(d,d);open*=1.-clamp(near[i].w*near[i].w*max(d.y,0.)/(q*sqrt(q)),0.,1.)*.92;}outgoingLight*=open;
      vec3 m=near[0].xyz-wp;float b=dot(m,R),miss=length(m-R*b)/near[0].w;if(b>0.&&miss<1.15){vec3 n=normalize(R*b-m+R*-sqrt(max(0.,1.-miss*miss))*near[0].w);outgoingLight=mix(outgoingLight,ball*(bounce(near[0].xyz,n)*1.1+.02),smoothstep(1.15,.85,miss)*(.10+.7*F));}}`})
  const top = new T.Mesh(rbox(cw, .035, cd, .012), timber); top.position.set(cx, C.y - .0175, cz); top.castShadow = top.receiveShadow = true; group.add(top)
  const legs = new T.Mesh(join([...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => at(lathe([[.0, 0], [.014, 0], [.018, .02], [.013, .05], [.02, .2], [.028, .32], [.018, .34], [.026, .36], [.026, .39]], 20), cx + a * (cw / 2 - .07), 0, cz + b * (cd / 2 - .07))), at(rbox(cw - .1, .06, .02, .004), cx, C.y - .065, cz - cd / 2 + .06), at(rbox(cw - .1, .06, .02, .004), cx, C.y - .065, cz + cd / 2 - .06)]), timber); legs.castShadow = legs.receiveShadow = true; group.add(legs)
  // Side table by the chimney.
  const I = PERCHES.side, ix = (I.x0 + I.x1) / 2, iz = (I.z0 + I.z1) / 2; const side = new T.Mesh(join([at(new T.CylinderGeometry(.29, .28, .025, 48), ix, I.y - .0125, iz), at(lathe([[.0, 0], [.16, 0], [.15, .02], [.04, .06], [.022, .14], [.034, .3], [.02, .4], [.03, .5], [.09, .555]], 28), ix, 0, iz)]), timber); side.castShadow = side.receiveShadow = true; group.add(side)
  // Sofa: soft boxes in dark velvet.
  const velvet = lit(new T.MeshStandardMaterial({color: '#2f5583', roughness: .9}), {key: 'velvet', colour: 'diffuseColor.rgb*=.8+.35*fbm(wp.zy*9.+wp.x*5.);', final: 'outgoingLight+=diffuseColor.rgb*pow(max(0.,1.-abs(dot(normalize(vViewPosition),normal))),3.)*(irradiance+.02)*1.4;'})
  const soft = []; soft.push(at(rbox(.95, .26, 1.9, .05, 5), -2.47, .2, .95)); for (const s of [-1, 1]) { soft.push(at(rbox(.7, .17, .83, .06, 6), -2.32, .37, .95 + s * .425)); soft.push(at(rbox(.22, .5, .82, .09, 6), -2.76, .62, .95 + s * .425, 0, 0, .12)); soft.push(at(rbox(.96, .6, .17, .075, 6), -2.46, .32, .95 + s * .95)) } soft.push(at(rbox(.16, .8, 2, .06, 5), -2.9, .44, .95))
  const sofa = new T.Mesh(join(soft), velvet); sofa.castShadow = sofa.receiveShadow = true; group.add(sofa)
  // Rug: woven, with a border, and a fringe of wool.
  const rug = new T.Mesh(rbox(RUG.w * 2, RUG.h, RUG.d * 2, .006, 1), lit(new T.MeshStandardMaterial({color: '#fff', roughness: 1}), {key: 'rug', colour: `vec2 q=(wp.xz-vec2(.7,.05)),a=abs(q),half2=vec2(1.25,.875);float e=min(half2.x-a.x,half2.y-a.y);vec3 red=vec3(.19,.034,.03),cream=vec3(.5,.4,.27),navy=vec3(.03,.045,.09);vec3 c=red;
    vec2 g=q/.25,f=fract(g)-.5;float dia=abs(f.x)+abs(f.y);c=mix(c,navy,step(dia,.4));c=mix(c,cream,step(abs(dia-.4),.035));c=mix(c,cream,step(dia,.12));
    if(e<.22){c=navy;float t=(a.x>1.03?q.y:q.x)/.11,z=abs(fract(t)-.5);c=mix(c,red,step(abs(e-.11),.075*(1.-1.2*z)));c=mix(c,cream,step(abs(e-.2),.008)+step(abs(e-.02),.01));}
    float wv=.55+.45*sin(q.x*900.)*sin(q.y*900.);diffuseColor.rgb=c*(.55+.5*vn(q*220.)+.25*fbm(q*5.))*mix(1.,wv,.25);`}))
  rug.position.set(RUG.x, RUG.h / 2, RUG.z); rug.receiveShadow = true; group.add(rug)
  // The basket: wicker rings, and a cushion. This is where the innocent live.
  const wick = []; for (let k = 0; k < 9; k++) { const n = 64, pts = Array.from({length: n}, (_, i) => { const a = i / n * Math.PI * 2, rr = BASKET.r + .03 + k * .004 + .007 * Math.sin(a * 16 + k * Math.PI), front = 1 - .27 * Math.max(0, Math.cos(a - 3.7)) ** 3 * (k / 8); return V(Math.cos(a) * rr, (.015 + k * .019) * front, Math.sin(a) * rr) }); wick.push(paint(tube(pts, .0095, 190, 6, true), ['#7a4f26', '#8d6233', '#6b4320'][k % 3], .7)) }
  const basket = new T.Mesh(join(wick), plain()); basket.position.set(BASKET.x, 0, BASKET.z); basket.castShadow = basket.receiveShadow = true; group.add(basket)
  const pad = new T.Mesh(new T.SphereGeometry(BASKET.r + .02, 40, 20).scale(1, .24, 1), lit(new T.MeshStandardMaterial({color: '#c9b79a', roughness: 1}), {key: 'pad', colour: 'diffuseColor.rgb*=.7+.5*vn(wp.xz*140.)*vn(wp.zx*37.);'})); pad.position.set(BASKET.x, .045, BASKET.z); pad.receiveShadow = true; group.add(pad)
  // Door frame to the hall, and pictures on the wall.
  for (const [a, b, x, y] of [[.08, 2.1, -DOOR.w / 2 - .03, 1.05], [.08, 2.1, DOOR.w / 2 + .03, 1.05], [DOOR.w + .2, .1, 0, 2.1]]) add(at(rbox(a, b, .14, .012), DOOR.x + x, y, z1 + .02), TRIM, .5)
  for (const [x, y, z, w, hh, ry, c] of [[x0 + .02, 1.6, .5, .5, .65, Math.PI / 2, '#1d1712'], [x0 + .02, 1.55, 1.35, .38, .5, Math.PI / 2, '#1d1712'], [2.745, 1.75, -.5, .8, .6, -Math.PI / 2, '#33402f']]) { add(at(rbox(w, hh, .03, .01), x, y, z, 0, ry, 0), BRASS, .42, .9); add(at(new T.BoxGeometry(w - .08, hh - .08, .034), x, y, z, 0, ry, 0), c, .6) }
  const stuff = new T.Mesh(join(parts), plain()); stuff.castShadow = stuff.receiveShadow = true; group.add(stuff)
  // The door itself, on hinges, shut until somebody comes to look.
  const leaf = new T.Group(), dw = DOOR.w - .02; leaf.position.set(D0 + .01, 0, z1 + .03)
  { const list = [paint(at(rbox(dw, 2.02, .036, .005), dw / 2, 1.02, 0), '#cfc3ab', .5), ...[[.32, .5], [.32, 1.28]].flatMap(([a, y]) => [-1, 1].map(s => paint(at(rbox(a, y > 1 ? .72 : .5, .012, .01), dw / 2 + s * .2, y > 1 ? 1.38 : .55, -.02), '#c5b89e', .5))), paint(at(new T.SphereGeometry(.026, 20, 14), dw - .07, 1, -.06), BRASS, .25, 1), paint(at(new T.CylinderGeometry(.009, .009, .05, 10), dw - .07, 1, -.035, Math.PI / 2, 0, 0), BRASS, .25, 1)]; const m = new T.Mesh(join(list), plain()); m.castShadow = m.receiveShadow = true; leaf.add(m) } group.add(leaf)
  // Whoever comes to look: a dressing gown, hands on hips, hair as it was slept on. Seen only against the light, and as
  // the long shadow it throws across the floor.
  const PERSON = `float cap(vec2 p,vec2 a,vec2 b,float ra,float rb){vec2 d=b-a;float t=clamp(dot(p-a,d)/dot(d,d),0.,1.);return length(p-a-d*t)-mix(ra,rb,t);}
  float sm(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
  // Both hands on the hips, the hair in curlers, a dressing gown with its belt hanging, and big slippers.
  float person(vec2 p){
    vec2 h=p-vec2(.02,1.565);h=vec2(h.x*.99-h.y*.12,h.x*.12+h.y*.99);float d=length(h*vec2(1.10,.93))-.120;d=sm(d,length((h-vec2(.0,-.078))*vec2(1.15,1.))-.068,.06);
    for(int i=0;i<7;i++){float a=-.12+float(i)*.565;vec2 c=vec2(cos(a),sin(a));float k=dot(h,c)-.133,l=dot(h,vec2(-c.y,c.x));d=sm(d,length(max(abs(vec2(k,l))-vec2(.010,.014),0.))-.033,.035);}
    d=sm(d,cap(p,vec2(.01,1.48),vec2(.0,1.38),.048,.062),.05);d=sm(d,cap(p,vec2(-.165,1.315),vec2(.165,1.315),.068,.068),.09);
    float w=mix(.285,.150,smoothstep(.30,1.02,p.y))+.055*smoothstep(1.02,1.3,p.y)+.010*sin(p.y*21.)*smoothstep(1.,.5,p.y);d=sm(d,max(abs(p.x)-w,max(p.y-1.34,.27+.018*sin(p.x*26.)-p.y)),.05);
    vec2 q=vec2(abs(p.x),p.y);d=sm(d,cap(q,vec2(.195,1.31),vec2(.375,1.10),.078,.062),.05);d=sm(d,cap(q,vec2(.375,1.10),vec2(.19,.985),.064,.046),.04);d=sm(d,length((q-vec2(.165,.972))*vec2(1.,1.25))-.062,.03);
    d=min(d,cap(p,vec2(.05,1.0),vec2(.10,.60),.013,.018));d=min(d,cap(p,vec2(.05,1.0),vec2(.02,.68),.012,.017));
    d=min(d,cap(q,vec2(.10,.36),vec2(.11,.09),.050,.038));return min(d,cap(q,vec2(.105,.052),vec2(.195,.048),.056,.052));}`
  const guest = {here: {value: 0}, time: field.time}, figure = new T.Mesh(new T.PlaneGeometry(1.2, 2).translate(0, 1, 0), new T.ShaderMaterial({transparent: true, side: T.DoubleSide, uniforms: guest, vertexShader: 'varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 q;uniform float here,time;${PERSON}void main(){float d=person(q);gl_FragColor=vec4(mix(vec3(.02,.013,.01),vec3(1.9,1.15,.55),smoothstep(-.022,.0,d)*.8),smoothstep(.006,-.004,d)*step(.02,here));}`}))
  figure.position.set(DOOR.x + .02, 0, z1 + .1); figure.visible = false; group.add(figure)
  const beam = new T.Mesh(new T.PlaneGeometry(3.6, 3.4).rotateX(-Math.PI / 2).translate(0, 0, -1.7), new T.ShaderMaterial({transparent: true, depthWrite: false, blending: T.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, uniforms: guest, vertexShader: 'varying vec2 q;void main(){q=vec2(position.x,-position.z);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 q;uniform float here,time;${PERSON}${noiseGLSL}
    // The lamp hangs in the hall, high behind the head: each place on the floor looks back at it through the doorway.
    void main(){float back=1.05,high=2.3,k=(q.y+.1)/(q.y+back+.1);vec2 g=vec2(q.x*(1.-k),high*k);float soft=.01+.05*q.y;float door=smoothstep(.45+soft,.45-soft,abs(g.x+.0))*smoothstep(2.04+soft,2.04-soft,g.y);float who=smoothstep(-soft*.7,soft*.7,person(vec2(g.x-.02,g.y)));float fall=1./(1.+q.y*q.y*.5);float wood=.6+.6*fbm(vec2(q.x*34.,q.y*3.));gl_FragColor=vec4(vec3(.62,.33,.13)*wood*door*who*fall*here*1.5,1.);}`}))
  beam.position.set(DOOR.x, .0145, z1); beam.visible = false; beam.renderOrder = 3; group.add(beam)
  // The hallway beyond the door, dark until somebody gets up.
  const hall = new T.Mesh(new T.PlaneGeometry(9, 5), new T.MeshBasicMaterial({color: 0})); hall.position.set(DOOR.x, 1.6, z1 + 1.1); hall.rotation.y = Math.PI; group.add(hall)
  scene.add(group)
  return {group, floor, mirror, night, roof, hall, leaf, guest, figure, beam, shine}
}
