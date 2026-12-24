// Bristles and fur. Taken from hair.js of Spider Simulator (MIT, Margin Systems): camera-facing strands, bent in the
// vertex shader, lit along their length. Here a strand may ride on a bone, and in the tank it is lit by the caustics.
import * as T from 'three'
import {shared, WATER} from './water.js'
const SEG = 3
function strand() {
  const g = new T.InstancedBufferGeometry(), p = [], index = []
  for (let i = 0; i < SEG; i++) p.push(-1, i / SEG, 0, 1, i / SEG, 0)
  p.push(0, 1, 0); for (let i = 0; i < SEG - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
  index.push(SEG * 2 - 2, SEG * 2 - 1, SEG * 2); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(index); return g
}
export const screen = {value: new T.Vector2(1280, 720)}
export function createStrands(count, sample, random, {skeleton = null, water = true, light = {}, gloss = 1, sway = 0} = {}) {
  const g = strand(), d = {root: [], normalDir: [], lean: [], tint: [], shape: []}, o = {root: new T.Vector3(), normal: new T.Vector3(), lean: new T.Vector3(), tint: new T.Color(), length: 1, width: .01, bone: 0}; let made = 0
  for (let i = 0; i < count; i++) { if (sample(i, o) === false) continue; made++; d.root.push(...o.root); d.normalDir.push(...o.normal); d.lean.push(...o.lean); d.tint.push(o.tint.r, o.tint.g, o.tint.b); d.shape.push(o.length, o.width, random(), o.bone) }
  for (const k in d) g.setAttribute(k, new T.InstancedBufferAttribute(new Float32Array(d[k]), k === 'shape' ? 4 : 3)); g.instanceCount = made
  const uniforms = {...shared, screen, gloss: {value: gloss}, sway: {value: sway}, bones: {value: null}, sunColor: light.sun || {value: new T.Color(3, 3, 3)}, sunFrom: light.from || shared.sunDir, above: light.above || {value: new T.Color(.3, .4, .45)}, below: light.below || {value: new T.Color(.15, .12, .08)}, rim: light.rim || {value: new T.Color(0, 0, 0)}, rimFrom: light.rimFrom || {value: new T.Vector3(0, 0, 1)}}
  const material = new T.ShaderMaterial({uniforms, side: T.DoubleSide, alphaToCoverage: true, vertexShader: `
  attribute vec3 root,normalDir,lean,tint;attribute vec4 shape;uniform vec2 screen;uniform float time,sway;${skeleton ? 'uniform highp sampler2D bones;' : ''}
  varying vec3 vTint,vTangent,vN,vWorldP;varying float vT,vRand,vCover;
  void main(){
    float t=position.y;vec3 dir=normalize(normalDir*.75+lean),tip=normalize(normalDir*.16+lean*1.35+sway*vec3(sin(time*1.7+root.x*30.),cos(time*1.3+root.z*24.),sin(time*1.1+root.y*30.)));
    float len=shape.x;vec3 c=root+len*(dir*t+(tip-dir)*t*t*.5),tan=normalize(dir+(tip-dir)*t);
    ${skeleton ? `int w0=textureSize(bones,0).x,j=int(shape.w)*4;ivec2 at=ivec2(j%w0,j/w0);mat4 m=mat4(texelFetch(bones,at,0),texelFetch(bones,at+ivec2(1,0),0),texelFetch(bones,at+ivec2(2,0),0),texelFetch(bones,at+ivec2(3,0),0));` : 'mat4 m=modelMatrix;'}
    vec4 world=m*vec4(c,1.);vec3 tw=normalize(mat3(m)*tan),eye=normalize(cameraPosition-world.xyz),side=normalize(cross(tw,eye)+1e-6);
    float w=shape.y*length(m[0].xyz)*pow(max(1.-t,0.),.6),fine=w,dist=-(viewMatrix*world).z;w=max(w,dist*2./(projectionMatrix[1][1]*screen.y));vCover=fine/w;
    world.xyz+=side*position.x*w*.5;vWorldP=world.xyz;vTangent=tw;vT=t;vRand=shape.z;vN=normalize(mat3(m)*normalDir);vTint=tint;gl_Position=projectionMatrix*viewMatrix*world;
  }`, fragmentShader: `
  varying vec3 vTint,vTangent,vN,vWorldP;varying float vT,vRand,vCover;uniform vec3 sunColor,sunFrom,above,below,rim,rimFrom;uniform float gloss;${WATER}
  void main(){
    vec3 T=normalize(vTangent),N=normalize(vN),V=normalize(cameraPosition-vWorldP),L=normalize(sunFrom),al=vTint*(.7+.6*vRand);float deep=mix(.22,1.,smoothstep(0.,.72,vT));
    vec3 amb=mix(below,above,normalize(N+T*.35).y*.5+.5),col=al*amb*deep,sun=sunColor${water ? '*causticAt(vWorldP)' : ''};
    float TL=dot(T,L),TV=dot(T,V),sl=sqrt(max(0.,1.-TL*TL)),sv=sqrt(max(0.,1.-TV*TV)),wrap=clamp(dot(N,L)*.6+.4,0.,1.),face=smoothstep(-.25,.35,dot(N,L));
    col+=al*sun*.318*mix(wrap,sl*wrap,.5)*deep*1.25+sun*gloss*(.02*pow(max(0.,sl*sv-TL*TV),80.)+al*.2*pow(max(0.,sl*sv-(TL+.12)*TV),24.))*face*deep;
    col+=al*sun*pow(max(0.,dot(-V,L)),3.)*smoothstep(.25,1.,vT)*.5;
    vec3 R=normalize(rimFrom);col+=(al+.03)*rim*(pow(max(0.,1.-abs(dot(N,V))),2.)*max(0.,dot(N,R)*.7+.3)+pow(max(0.,dot(-V,R)),2.)*vT*.6)*deep;
    gl_FragColor=vec4(${water ? 'dimmed(col,vWorldP)' : 'col'},clamp(vCover*1.5+.12+(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)*.25,0.,1.));
  }`})
  const mesh = new T.Mesh(g, material); mesh.frustumCulled = false
  if (skeleton) mesh.onBeforeRender = () => { if (!skeleton.boneTexture) skeleton.computeBoneTexture(); uniforms.bones.value = skeleton.boneTexture }
  return mesh
}
