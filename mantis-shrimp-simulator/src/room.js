// The living room behind the glass. It is always far out of focus, so it is painted that way: soft shapes on one big
// sheet, and every light of the tree as the round disc a lens would make of it.
import * as T from 'three'
import {shared, WATER, NOISE} from './water.js'
import {random} from './film.js'
export function createRoom() {
  const group = new T.Group()
  const sheet = new T.Mesh(new T.PlaneGeometry(56, 34), new T.ShaderMaterial({uniforms: {...shared}, depthWrite: false, vertexShader: 'varying vec3 vWorldP;varying vec2 q;void main(){q=position.xy;vec4 w=modelMatrix*vec4(position,1.);vWorldP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: `
  varying vec3 vWorldP;varying vec2 q;${WATER}${NOISE}
  float box(vec2 p,vec2 a,vec2 b,float s){vec2 m=smoothstep(a-s,a+s,p)*smoothstep(b+s,b-s,p);return m.x*m.y;}
  void main(){
    vec2 p=q;p.x=-p.x; // seen from inside the tank, so left is left
    float lamp=exp(-dot((p-vec2(-15.,4.))*vec2(.10,.12),(p-vec2(-15.,4.))*vec2(.10,.12)));
    vec3 c=mix(vec3(.050,.016,.010),vec3(.105,.045,.020),smoothstep(-8.,9.,p.y))+vec3(1.0,.46,.14)*lamp*.42;
    c=mix(c,vec3(.075,.030,.013)+vec3(.35,.13,.03)*lamp,smoothstep(-6.2,-7.6,p.y)); // floor
    float win=box(p,vec2(-7.6,.2),vec2(-1.2,10.5),.35),cross1=smoothstep(.10,.42,abs(p.x+4.4))*smoothstep(.10,.42,abs(p.y-5.6));c=mix(c,mix(vec3(.018,.045,.12),vec3(.05,.10,.20),smoothstep(0.,10.,p.y))*(.6+.4*cross1),win*(.35+.65*cross1)); // night outside
    c=mix(c,vec3(.040,.010,.018)+vec3(.22,.07,.03)*lamp,box(p,vec2(-20.,-7.5),vec2(-4.5,-2.6),.6)); // sofa
    float shelf=box(p,vec2(13.,-7.),vec2(22.,9.),.4),books=vn(vec3(floor(p.x*2.2)*3.1,floor(p.y/2.6)*5.,1.))*smoothstep(.0,.2,abs(fract(p.x*2.2)-.5));c=mix(c,mix(vec3(.03,.012,.008),mix(vec3(.10,.035,.02),vec3(.05,.05,.05),books),smoothstep(.2,.6,abs(fract(p.y/2.6)-.5)*2.)*.7),shelf);
    float h=(p.y+7.)/19.,w=(1.-h)*6.6*(.86+.14*sin(p.y*2.6)),tree=smoothstep(.9,-.9,abs(p.x-6.2)-w)*smoothstep(-.02,.03,h)*step(h,1.02);
    c=mix(c,vec3(.010,.030,.012)+vec3(.12,.07,.015)*(.35+.5*vn(vec3(p*.45,1.))+.25*vn(vec3(p*.9+5.,2.))),tree*.97);
    c+=vec3(1.,.62,.22)*exp(-length((p-vec2(6.2,12.6))*vec2(1.3,1.1)))*1.6; // star
    gl_FragColor=vec4(dimmed(c*.62,vWorldP),1.);
  }`})); sheet.position.set(0, 2, 17); sheet.rotation.y = PI(); group.add(sheet)
  function PI() { return Math.PI }
  // lights
  const at = [], tint = [], warm = ['#ffb259', '#ffc070', '#ff9c3c', '#ffd9a0'], gay = ['#ff2a1c', '#2f7bff', '#25d15a', '#ff4fa0', '#ffb300']
  const put = (x, y, z, r, c, k) => { at.push(-x, y + 2, z, r); const t = new T.Color(c).multiplyScalar(k); tint.push(t.r, t.g, t.b, random()) }
  for (let i = 0; i < 120; i++) { const h = random() ** 1.25 * .94, w = (1 - h) * 6.2; put(6.2 + (random() * 2 - 1) * w, -7 + h * 19, 14.6 + random(), (.16 + .34 * random() ** 1.6), random() < .5 ? warm[i % 4] : gay[i % 5], random() < .16 ? 2.6 : .35 + .8 * random()) }
  for (let i = 0; i < 15; i++) { const t = i / 14; put(-8.3 + t * 7.8, 11.2 - Math.sin(t * 9.42) ** 2 * 1.1, 15.5, .30, warm[i % 4], 1.4) }
  put(-15, 4, 15, 1.1, '#ffb060', .55)
  const g = new T.InstancedBufferGeometry(); const plane = new T.PlaneGeometry(2, 2); g.index = plane.index; g.setAttribute('position', plane.attributes.position); g.setAttribute('at', new T.InstancedBufferAttribute(new Float32Array(at), 4)); g.setAttribute('tint', new T.InstancedBufferAttribute(new Float32Array(tint), 4)); g.instanceCount = at.length / 4
  const discs = new T.Mesh(g, new T.ShaderMaterial({uniforms: {...shared}, depthWrite: false, blending: T.AdditiveBlending, vertexShader: `attribute vec4 at,tint;uniform float time;varying vec2 p;varying vec3 k,vWorldP;void main(){p=position.xy;vec4 w=modelMatrix*vec4(at.xyz,1.);w.xyz+=(vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])*p.x+vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1])*p.y)*at.w;vWorldP=w.xyz;
    k=tint.rgb*(.72+.28*sin(time*(.6+tint.w*1.7)+tint.w*40.));gl_Position=projectionMatrix*viewMatrix*w;}`, fragmentShader: `varying vec2 p;varying vec3 k,vWorldP;${WATER}void main(){float r=length(p),a=smoothstep(1.,.72,r)*(.70+.30*smoothstep(.3,.8,r));if(a<.004)discard;gl_FragColor=vec4(dimmed(k,vWorldP)*a-dimmed(vec3(0.),vWorldP)*a,1.);}`})); discs.frustumCulled = false; sheet.renderOrder = -3; discs.renderOrder = -2; sheet.updateMatrix(); sheet.matrixAutoUpdate = false; discs.updateMatrix(); discs.matrixAutoUpdate = false; group.add(discs)
  return {group, sheet, discs}
}
// What shiny things reflect: the lamp above, dark water, the warm room in front.
export function createSky(renderer) {
  const s = new T.Scene(); s.add(new T.Mesh(new T.SphereGeometry(10, 32, 20), new T.ShaderMaterial({side: T.BackSide, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 d;void main(){vec3 n=normalize(d);
    vec3 c=mix(vec3(.10,.085,.06),vec3(.035,.17,.20),smoothstep(-.35,.5,n.y));vec2 q=n.xz/max(n.y,.02);float lamp=step(0.,n.y)*smoothstep(1.05,.75,abs(q.x))*smoothstep(.42,.28,abs(q.y));c+=vec3(9.,10.,9.6)*lamp;
    c+=vec3(1.1,.42,.12)*smoothstep(.55,1.,n.z)*(.35+smoothstep(.3,.0,abs(n.y-.1)));c+=vec3(.0,.10,.14)*smoothstep(.5,1.,-n.z);gl_FragColor=vec4(c,1.);}`})))
  const p = new T.PMREMGenerator(renderer), r = p.fromScene(s, .015); p.dispose(); return r.texture
}
