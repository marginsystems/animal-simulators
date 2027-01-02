// Real strands, after hair.js from Spider Simulator (MIT, Margin Systems): camera-facing blades bent in the vertex
// shader, lit with a Kajiya-Kay model plus light passing through from behind. Here each strand has a colour at its
// root and another at its tip, as a cat's has, and strands on the eyelids come and go with the lids.
import * as T from 'three'
import {bounceGLSL, field} from './light.js'
import {EYE, K, lidGLSL, lids} from './lids.js'
import {detail, noise3, noiseGLSL, ss} from './util.js'

function strand(SEG) {
  const g = new T.InstancedBufferGeometry(), p = [], index = []
  for (let i = 0; i < SEG; i++) p.push(-1, i / SEG, 0, 1, i / SEG, 0); p.push(0, 1, 0)
  for (let i = 0; i < SEG - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); index.push(SEG * 2 - 2, SEG * 2 - 1, SEG * 2)
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(index); return g
}
export const screen = {value: new T.Vector2(1280, 720)}, castSize = {value: new T.Vector2(1024, 1024)}
export const turn = {value: 0}
export const breeze = {value: new T.Vector3()}
// A wrist that bends and toes that spread. Each paw has its own, shared with the skin under its fur.
export const wrist = {tuck: {value: new T.Vector3()}, bars: {value: new T.Vector4()}}, newWrist = () => ({lines: {value: .75}, bow: {value: 0}, bend: {value: 0}, splay: {value: 0}, sag: {value: 0}, arch: {value: 0}, lift: {value: new T.Vector3(1, 1, 1)}, calm: {value: 0}, thin: {value: 1}, flare: {value: 1}, key: {value: new T.Vector3()}, keyAt: {value: new T.Vector3(0, 1, 0)}})
// The same in script, for what sits on the toes: where a point of the paw comes to lie. `k` is how much longer the leg is than drawn.
export function wristed(v, w, k = 1) {
  const a = w.bend.value, s = Math.min(5.4, Math.max(0, v.z + 6.9)), t = a * s / 5.4, rest = v.z + 6.9 - s, r = 5.4 / (a || 1), d = (v.z + 12) / 3.2, y = v.y - w.sag.value * Math.exp(-d * d) + w.arch.value * ss(-1, -6.2, v.z) * ss(-17, -10, v.z)
  return v.set(v.x * (1 + w.splay.value * ss(-.6, 2, v.z)), (Math.abs(a) > .001 ? r * (1 - Math.cos(t)) : 0) + rest * Math.sin(t) + y * Math.cos(t), ((Math.abs(a) > .001 ? r * Math.sin(t) : s) + rest * Math.cos(t) - y * Math.sin(t) - 6.9) / k)
}
export const wristGLSL = `uniform float bend,splay,sag,thin,flare,lines,bow,arch;uniform vec4 bars;
${noiseGLSL}
// Four round toes, and between them soft valleys that run back over a third of the paw and fade.
// Any longer, and they make fingers. x is how deep in a valley a place lies, y how steep its side is.
vec2 toeGap(vec3 p){
  float X=abs(p.x),e=X-.82-.045*(p.z-1.),s=p.x<0.?-1.:1.;
  // Each toe is round, so its sides meet in a crease and not in a wave.
  float late=1.6*max(0.,.75-lines);vec2 far=vec2(smoothstep(-.45+late,1.05+.4*late,p.z),smoothstep(-.75+late,.75+.4*late,p.z))*smoothstep(-.80,-.20,p.y)*lines,u=1.-clamp(vec2(X,abs(e))/.42,0.,1.),r=sqrt(1.-.96*u*u);
  vec2 g=(1.-r)*1.25*far,k=-min(2.857*u/r,vec2(6.))*far*s;
  return g.x>g.y?vec2(g.x,k.x):vec2(g.y,e<0.?-k.y:k.y);
}
float toeDepth(vec3 p){return .13+.15*smoothstep(.9,1.9,p.z);}
vec3 toed(vec3 p){return p-normalize(vec3(0.,max(p.y+.35,.05),max(p.z-.55,0.)*1.1))*toeDepth(p)*toeGap(p).x;}
vec3 toeTurn(vec3 n,vec3 p){return normalize(vec3(n.x+1.4*toeDepth(p)*toeGap(p).y,n.yz));}
float toeLines(vec3 p){float g=toeGap(p).x;return .16*g+.42*smoothstep(.12,.85,g);}
// The stripes of a foreleg keep their width however far it reaches: they are counted from the wrist, in the size a leg has.
float legBars(vec3 p,vec3 n,float chance){
  if(bars.w<=0.)return 0.;
  float k=length(modelMatrix[2].xyz)/length(modelMatrix[0].xyz),z=p.z<-6.9?(p.z+6.9)*k-6.9:p.z,l=(z+17.)*.05;
  float wob=vn(vec2(p.x*.9+p.y*.6+9.,z*.9+3.))-.5,fine=vn(vec2(p.x*3.+p.y*2.+5.,z*3.+20.))-.5;
  float v=l*9.2+.52+wob*.62+fine*.26+.08*p.x+.07*p.x*p.x+(chance-.5)*.16,row=floor(v),d=abs(v-row-.5);
  // No two are alike: some are broad, some are faint, and some stop halfway round.
  float own=vn(vec2(row*3.7+1.3,8.)),whole=(.74+.26*smoothstep(.15,.45,own))*(.58+.42*smoothstep(.22,.44,vn(vec2(p.x*.75+p.y*.5+3.,row*1.7+5.))+.10)),broad=.24+.14*vn(vec2(row*2.3+4.,3.));
  return bars.w*(1.-smoothstep(broad*.40,broad,d))*(1.-smoothstep(.55,.66,l+wob*.04))*smoothstep(.03,.20,(p.z+17.)*.05)*(.66+.34*smoothstep(.15,.75,chance+vn(vec2(p.x*2.+p.y,z*1.2))*.5))*whole*mix(.82,1.,smoothstep(-.5,.3,n.y));
}
// sag is the elbow: the middle of the leg hangs lower than its ends.
// Raise the carpus over an obstruction without lifting the toes or shoulder.
float archAt(float z){return arch*(1.-smoothstep(-6.2,-1.,z))*smoothstep(-17.,-10.,z);}
float elbow(float z){float d=(z+12.)/3.2;return sag*exp(-d*d);}
// And it is no pole: seen from above the foreleg bends a little outwards.
float bowed(float z){float d=(z+10.5)/4.6;return bow*exp(-d*d);}
// The wrist bends along an arc, five centimetres of it, so the leg keeps its thickness there.
// A leg that reaches far is made longer by its matrix. That holds for the leg alone: the paw takes it back.
vec3 wristed(vec3 p){p=toed(p);
  float k=length(modelMatrix[2].xyz)/length(modelMatrix[0].xyz),slim=mix(1.,inversesqrt(max(k,1.)),smoothstep(-6.5,-12.,p.z))*mix(1.,thin,smoothstep(-2.2,-7.5,p.z))*mix(1.,flare,smoothstep(-10.5,-17.,p.z));p.x*=slim;p.y*=slim; // what stretches gets thinner
  p.y+=archAt(p.z)-elbow(p.z);p.x*=1.+splay*smoothstep(-.6,2.,p.z);p.x+=bowed(p.z);
  float s=clamp(p.z+6.9,0.,5.4),t=bend*s/5.4,rest=p.z+6.9-s,flatly=step(abs(bend),1e-3),r=5.4/(bend+flatly);
  vec2 q=mix(vec2(r*sin(t),r*(1.-cos(t))),vec2(s,0.),flatly)+rest*vec2(cos(t),sin(t))+p.y*vec2(-sin(t),cos(t));q.x-=6.9;
  if(q.x<-7.)q.x=-7.+(q.x+7.)*(17.*k-7.)*.1;return vec3(p.x,q.y,q.x/k);
}
vec3 wristSwing(vec3 h,float z){float a=bend*clamp((z+6.9)/5.4,0.,1.),c=cos(a),s=sin(a);return vec3(h.x,h.z*s+h.y*c,h.z*c-h.y*s);}
vec3 wristTurn(vec3 n,float z){return wristSwing(normalize(vec3(n.x,n.y,n.z-n.y*(elbow(z)*(z+12.)*-.195+(archAt(z+.01)-archAt(z-.01))*50.)+n.x*bowed(z)*(z+10.5)*.0945)),z);}`
// A cat that hugs a tree with its arms has no front feet under it as well: the sitting body draws them, and its heels, into the belly.
// `tuck` says how far: x the front legs, y the heels, and z how much of its rump, which hangs down behind the tail when it lies along something.
// Below zero, z draws the ruff in under the chin of a cat that sits up straight, or its head stands on its chest like a lid.
export const tuckGLSL = `uniform vec3 tuck;
vec3 tucked(vec3 p){float x=abs(p.x),k=max(tuck.x*smoothstep(12.5,7.5,p.y)*smoothstep(-1.5,2.,p.z)*smoothstep(5.4,4.6,x),tuck.y*smoothstep(4.6,2.6,p.y)*smoothstep(-2.,0.,p.z));p=mix(p,vec3(p.x*.6,9.,-3.),k);
  float low=max(0.,8.5-p.y)*max(0.,tuck.z);p.y+=.62*low;p.z+=.10*low*smoothstep(-4.,-12.,p.z);p.z+=min(0.,tuck.z)*2.4*smoothstep(17.5,23.,p.y)*smoothstep(0.,2.5,p.z);return p;}`
// White fur stays white by a fire: the light on it is taken for nearly neutral, as an eye would. `k` is how much.
export const tonedGLSL = `vec3 toned(vec3 c,float k){return mix(c,dot(c,vec3(.30,.55,.15))*vec3(1.15,1.,.81),k);}`
const n4 = v => v.toFixed(4), EYE_AT = `vec3(sign(root.x)*${n4(EYE.x)},${n4(EYE.y)},${n4(EYE.z)})`
// A pad turns first and the fine ends trail behind. Rotate each original segment
// about its start, preserving its length even during a quick change of direction.
const whiskGLSL = (view, seg) => `
uniform vec4 whisk,whiskTip;
vec3 swept(vec3 v,vec2 a){
  vec2 s=sin(a),c=cos(a);
  v.xz=mat2(c.x,s.x,-s.x,c.x)*v.xz;
  v.xy=mat2(c.y,s.y,-s.y,c.y)*v.xy;
  return v;
}
void fanWhisker(vec3 seat,vec3 dir,vec3 tip,float len,float t,inout vec3 p,inout vec3 tangent){
  vec2 start=root.x<0. ? whisk.xy : whisk.zw;
  vec2 endAngle=root.x<0. ? whiskTip.xy : whiskTip.zw;
  if(dot(start,start)+dot(endAngle,endAngle)==0.)return;
  // The camera looks down -Z. Brow hairs sit above the muzzle and turn much less.
  vec2 gain=sign(root.x)*(.92+.16*shape.z)*${view === 'self' ? 'vec2(-.4,.4)' : 'vec2(root.y>1. ? .24 : 1.)'};
  start*=gain;endAngle*=gain;
  const float count=${seg}.;
  p=seat;
  int steps=int(t*count+.5);
  for(int i=0;i<steps;i++){
    float u=(float(i)+.5)/count;
    // The derivative of the original quadratic at the midpoint is the exact chord per unit t.
    p+=len/count*swept(mix(dir,tip,u),mix(start,endAngle,smoothstep(.05,1.,u)));
  }
  tangent=swept(tangent,mix(start,endAngle,smoothstep(.05,1.,t)));
}`
const vertex = (shadow, face, paw, whiskers, seg) => `
attribute vec3 root,normalDir,lean,tintA,tintB;attribute vec3 shape;attribute float tuft;${face ? 'attribute vec3 shutRoot,shutNormal;' : ''}
uniform vec2 screen;uniform vec3 breeze;uniform float puff${shadow ? '' : ',wider'};
varying vec3 vA,vB,vT,vN,vW;varying float vt,vRand,vCover,vRoot${face && !shadow ? ',vSheen' : ''};
#include <common>
${shadow ? '' : '#include <shadowmap_pars_vertex>'}
${face ? lidGLSL : ''}${paw === 'legs' ? tuckGLSL : paw ? wristGLSL : ''}
${whiskers ? whiskGLSL(whiskers, seg) : ''}
void main(){
  float t=position.y,len=shape.x;
  ${face ? `float lid=lidAt(root),shut0=1.-open*(root.x>0.?1.-wink:1.);if(lid<.03+.04*shut0*shut0){gl_Position=vec4(2.,2.,2.,1.);return;}len*=mix(.35,1.,smoothstep(.05,.45,lid));{vec3 e=root-${EYE_AT};len*=1.+1.7*shut0*smoothstep(${n4(1.95 * K)},${n4(1.35 * K)},length(e))*smoothstep(.04,.30,lid);}` : ''}
  vec3 seat=root,up=normalDir,comb=lean;${face ? `{float k=shut0*shut0*shut0;seat=necked(mix(root,shutRoot,k));up=normalize(mix(normalDir,shutNormal,k));vec3 along=lean-up*dot(lean,up);comb=mix(lean,along*(length(lean)/max(length(along),.05)),k);}` : ''}
  vec3 dir=normalize(up*(.75+puff)+comb),tip=normalize(up*(.16+puff)+comb*1.35+breeze*(.4+shape.z));
  vec3 c=seat+len*(dir*t+(tip-dir)*t*t*.5),tangent=normalize(dir+(tip-dir)*t);
  ${whiskers ? 'fanWhisker(seat,dir,tip,len,t,c,tangent);' : ''}
  vec3 nd=up;${paw === 'legs' ? 'c+=tucked(root)-root;' : paw ? `
  // Reaching changes the length of the foreleg. Keep the nap over the toes the same length and angle.
  float unscale=length(modelMatrix[0].xyz)/length(modelMatrix[2].xyz);
  float own=unscale;
  vec3 h=wristSwing(c-seat,root.z);h.z*=own;c=wristed(seat)+h;
  tangent=wristTurn(tangent,root.z);tangent.z*=own;nd=wristTurn(toeTurn(nd,root),root.z);nd.z*=unscale;` : ''}
  vec4 world=modelMatrix*vec4(c,1.);vec3 tw=normalize(mat3(modelMatrix)*tangent);
  vec3 eye=${shadow ? 'vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2])' : 'normalize(cameraPosition-world.xyz)'};
  vec3 side=normalize(cross(tw,eye)+1e-6);float scale=length(modelMatrix[0].xyz),w=shape.y*scale*pow(max(1.-t,0.),.7);vCover=1.;
  ${shadow ? 'float dot1=2.2*(-(viewMatrix*world).z)/(projectionMatrix[0][0]*screen.x);w=max(w*1.9,dot1);' : `w*=wider;
  // Never thinner than a pixel. A hair finer than that covers fewer samples instead, so it thins out with distance.
  float fine=w,dist=-(viewMatrix*world).z;
  #ifdef SOFT_WHISKER
    dist*=1.7;
  #endif
  w=max(w,dist*2./(projectionMatrix[1][1]*screen.y));vCover=fine/max(w,1e-7);`}
  float longer=smoothstep(.25,1.2,shape.x);
  vRand=clamp(.5+(shape.z-.5)*mix(.42,.95,longer)+(tuft-.5)*.50,0.,1.);
  vRoot=mix(.52,${paw === 'legs' ? '.34' : '.21'},longer);
  #ifdef SOFT_WHISKER
    vRoot=.75; // nothing stands round a whisker, so its root is as light as its tip
  #endif
  world.xyz+=side*position.x*w*.5;vW=world.xyz;vT=tw;vt=t;vN=normalize(mat3(modelMatrix)*nd);vA=tintA;vB=tintB;${paw === true && !shadow ? '{float d=legBars(root,normalDir,shape.z)*.92,k=toeLines(root);vA=mix(vA,bars.rgb*.7,d)*(1.-k);vB=mix(vB,bars.rgb,d)*(1.-.85*k);}' : ''}${face && !shadow ? 'vec3 ls=lidShade(root)*(1.+.10*lidOn(root));vA*=ls;vB*=ls;vSheen=1.-.85*lidOn(root);' : ''}
  gl_Position=projectionMatrix*viewMatrix*world;
  ${shadow ? '' : `vec3 transformedNormal=normalize(mat3(viewMatrix)*vN);vec4 worldPosition=world;
  #include <shadowmap_vertex>`}
}`
export const furLight = `
vec3 strandLight(vec3 T,vec3 N,vec3 V,vec3 L,vec3 c,vec3 albedo,float deep,float gloss,float t,float grain){
  float TL=dot(T,L),TV=dot(T,V),sinL=sqrt(max(0.,1.-TL*TL)),sinV=sqrt(max(0.,1.-TV*TV)),wrap=clamp(dot(N,L)*.72+.28,0.,1.);
  vec3 col=albedo*c*RECIPROCAL_PI*mix(wrap,sinL*wrap,.5)*deep*1.25;
  // Tilt the sharp cuticle reflection and the broad, pigmented reflection in opposite directions.
  // Rotating the angle keeps both lobes bounded even when looking straight along a strand.
  float ca=sinL*sinV-TL*TV,sa=TL*sinV+TV*sinL;
  float surface=clamp(.99756*ca-.06976*sa,0.,1.),inside=clamp(.98769*ca+.15643*sa,0.,1.);
  float sharp=mix(62.,106.,grain),facing=smoothstep(-.25,.35,dot(N,L));
  // Hair that is combed away from the eye catches the most light. That is what makes a cheek look soft.
  float away=min(exp(-2.6*TV),5.);
  col+=c*gloss*(.018*pow(surface,sharp)+albedo*.15*pow(inside,sharp*.25)*away)*facing*deep*(.84+.16*t);
  float behind=pow(max(0.,dot(-V,L)),3.)*pow(max(0.,1.-max(dot(N,V),0.)),1.5);return col+(albedo*.9+.008)*c*behind*smoothstep(.25,1.,t)*.5;
}`
// Fine short fur on a shut lid is velvet. With the sheen of the long hairs, the edge of the highlight would draw a disc round the eye.
const fragment = (paw, face) => `
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
uniform float turn;
${bounceGLSL}${furLight}
#ifdef USE_SHADOWMAP
// Four looks at the shadow map, turned from pixel to pixel. The blending over time makes it soft.
float hairShade(sampler2D map,vec2 size,float bias,float r,vec4 c){c.xyz/=c.w;c.z+=bias;if(c.x<0.||c.x>1.||c.y<0.||c.y>1.||c.z>1.)return 1.;float a=fract(52.9829189*fract(dot(gl_FragCoord.xy+5.588238*mod(turn,16.),vec2(.06711056,.00583715))))*6.2832,s=0.;vec2 e=r/size;
  for(int i=0;i<4;i++){float q=sqrt((float(i)+.5)/4.);s+=step(c.z,unpackRGBAToDepth(texture2D(map,c.xy+vec2(cos(a),sin(a))*q*e)));a+=2.4;}return s*.25;}
#endif
uniform float gloss,fade,least,calm;uniform vec3 lift${paw === true ? ',key,keyAt' : ''};varying vec3 vA,vB,vT,vN,vW;varying float vt,vRand,vCover,vRoot${face ? ',vSheen' : ''};
// Eyes get used to the colour of a lamp: to a cat by the fire its own white paws are white, not the colour of skin.
// What is orange stays as warm as it was.
${tonedGLSL}
void main(){
  float sheen=gloss${face ? '*vSheen' : ''};vec3 T=normalize(vT),N=normalize(vN),V=normalize(cameraPosition-vW),albedo=mix(vA,vB,smoothstep(.25,.85,vt));
  // White hairs hand the light on to each other: between them it never gets dark.
  float hue=max(albedo.r,1e-4),snow=smoothstep(.52,.36,(hue-albedo.b)/hue)*smoothstep(.28,.60,hue);albedo*=mix(.70+.60*vRand,1.04+.20*vRand,snow)${paw === 'legs' ? '*(1.+.22*snow)' : ''};
  float own=calm*smoothstep(.64,.34,(hue-albedo.b)/hue)*smoothstep(.02,.15,hue);
  float deep=mix(mix(vRoot,1.,.62*snow),1.,smoothstep(0.,.7,vt));vec3 ambient=toned(bounce(vW,normalize(N+T*.35)),own)*lift;
  vec3 col=albedo*ambient*deep*RECIPROCAL_PI*1.6+ambient*.012*sheen*pow(max(1.-abs(dot(T,V)),0.),2.)*deep;
  ${paw === true ? 'col+=strandLight(T,N,V,normalize(keyAt),toned(key,own),albedo,deep,sheen,vt,vRand);' : ''}
  #if NUM_DIR_LIGHTS > 0
    vec3 L=normalize((vec4(directionalLights[0].direction,0.)*viewMatrix).xyz);float s=1.;
    #if NUM_DIR_LIGHT_SHADOWS > 0
      DirectionalLightShadow d=directionalLightShadows[0];s=hairShade(directionalShadowMap[0],d.shadowMapSize,d.shadowBias,2.,vDirectionalShadowCoord[0]);
    #endif
    col+=strandLight(T,N,V,L,toned(directionalLights[0].color,own)*s,albedo,deep,sheen,vt,vRand);
  #endif
  #if NUM_SPOT_LIGHTS > 0
    IncidentLight hit;vec3 at=(viewMatrix*vec4(vW,1.)).xyz;
    #pragma unroll_loop_start
    for(int i=0;i<NUM_SPOT_LIGHTS;i++){
      getSpotLightInfo(spotLights[i],at,hit);
      if(hit.visible){float k=1.;
        #if defined(USE_SHADOWMAP) && UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS
        k=hairShade(spotShadowMap[i],spotLightShadows[i].shadowMapSize,spotLightShadows[i].shadowBias,spotLightShadows[i].shadowRadius*1.4,vSpotLightCoord[i]);
        #endif
        col+=strandLight(T,N,V,normalize((vec4(hit.direction,0.)*viewMatrix).xyz),toned(hit.color,own)*k,albedo,deep,sheen,vt,vRand);}
    }
    #pragma unroll_loop_end
  #endif
  #ifdef SOFT_WHISKER
    float cover=clamp(vCover*1.65,0.,1.)*(1.-.75*vt*vt);
  #else
    float dither=fract(52.9829189*fract(dot(gl_FragCoord.xy+5.588238*mod(turn,16.),vec2(.06711056,.00583715))))-.5;
    float cover=min(1.,vCover*1.5+least)*(1.-.25*smoothstep(.80,1.,vt));
    cover=clamp(cover+dither*.22,0.,1.);
  #endif
  gl_FragColor=vec4(col,cover*fade);
}`
const looks = {}
function material(face, paw) {
  return looks[face + '|' + paw] ??= {
    look: new T.ShaderMaterial({lights: true, side: T.DoubleSide, alphaToCoverage: true, vertexShader: vertex(false, face, paw), fragmentShader: fragment(paw, face), uniforms: {...wrist, ...newWrist(), calm: {value: paw === 'legs' ? .78 : .7}, ...T.UniformsUtils.clone(T.UniformsLib.lights), ...field, ...lids, screen, breeze, turn, puff: {value: 0}, gloss: {value: 1}, fade: {value: 1}, wider: {value: 1}, least: {value: .12}}}),
    cast: new T.ShaderMaterial({side: T.DoubleSide, vertexShader: vertex(true, face, paw), fragmentShader: '#include <packing>\nvoid main(){gl_FragColor=packDepthToRGBA(gl_FragCoord.z);}', uniforms: {...wrist, ...newWrist(), ...lids, screen: castSize, breeze, puff: {value: 0}}})
  }
}
// hairs: list of {root, normal, lean, length, width}. `dye(root, normal, rand, a, b)` gives root and tip colour.
export function fur(count, fill, random, {face = false, seg = detail.hair, cast = true, least = .12, soft = false, paw = false, mixed = false, whiskers = false} = {}) {
  const g = strand(seg), D = {root: new Float32Array(count * 3), normalDir: new Float32Array(count * 3), lean: new Float32Array(count * 3), shape: new Float32Array(count * 3)}; let n = 0; if (face) { D.shutRoot = new Float32Array(count * 3); D.shutNormal = new Float32Array(count * 3) }
  fill((root, normal, lean, length, width, shut) => { if (n >= count) return; if (face) { const [q, m] = shut || [root, normal]; D.shutRoot.set([q.x, q.y, q.z], n * 3); D.shutNormal.set([m.x, m.y, m.z], n * 3) } D.root.set([root.x, root.y, root.z], n * 3); D.normalDir.set([normal.x, normal.y, normal.z], n * 3); D.lean.set([lean.x, lean.y, lean.z], n * 3); D.shape.set([length, width, random()], n * 3); n++ })
  // Shuffled, so that any first part of the list is an even, thinner coat: that is what casts shadows and what a phone may drop.
  if (!mixed) for (let i = n - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); for (const k in D) { const d = D[k]; for (let c = 0; c < 3; c++) { const t = d[i * 3 + c]; d[i * 3 + c] = d[j * 3 + c]; d[j * 3 + c] = t } } }
  for (const k in D) g.setAttribute(k, new T.InstancedBufferAttribute(D[k].subarray(0, n * 3), 3)); for (const k of ['tintA', 'tintB']) g.setAttribute(k, new T.InstancedBufferAttribute(new Float32Array(n * 3), 3)); g.instanceCount = n
  // Neighbours form little locks with shared colour and sheen. Sample once in the unbent coat,
  // at finer spacing across the paw than along it, so the markings follow every reach.
  const tufts = new Uint8Array(n), foot = paw === true
  for (let i = 0; i < n; i++) {
    const j = i * 3
    tufts[i] = Math.round(255 * noise3(D.root[j] * (foot ? 4 : 2), D.root[j + 1] * (foot ? 4 : 1.4), D.root[j + 2] * (foot ? 1.7 : 2)))
  }
  g.setAttribute('tuft', new T.InstancedBufferAttribute(tufts, 1, true))
  const m = material(face, paw); let look = m.look
  if (soft || least !== .12 || whiskers) {
    look = m.look.clone()
    // A whisker adds what it covers to the alpha of the picture. By that the lens knows it, and keeps it sharp in front of what is not.
    if (soft) Object.assign(look, {alphaToCoverage: false, transparent: true, forceSinglePass: true, defines: {SOFT_WHISKER: 1}, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneFactor})
    Object.assign(look.uniforms, field, {screen, breeze, turn, least: {value: least}})
  }
  const o = new T.Mesh(g, look); o.customDepthMaterial = m.cast; o.castShadow = cast; o.receiveShadow = true; o.frustumCulled = false
  if (whiskers) {
    // Forward and lift in radians for the -X pad, then the +X pad.
    const angles = {whisk: {value: new T.Vector4(0, 0, 0, 0)}, whiskTip: {value: new T.Vector4(0, 0, 0, 0)}}
    look.vertexShader = vertex(false, face, paw, whiskers, seg)
    Object.assign(look.uniforms, angles)
    if (cast) {
      const depth = o.customDepthMaterial = m.cast.clone()
      depth.vertexShader = vertex(true, face, paw, whiskers, seg)
      Object.assign(depth.uniforms, m.cast.uniforms, angles)
    }
  }
  // Further off fewer hairs do: `part` says how many of them are drawn, `wide` how much thicker they are for it.
  o.userData.part = o.userData.wide = 1; o.onBeforeRender = (a, b, c, d, m) => { if (m.uniforms.wider.value !== o.userData.wide) { m.uniforms.wider.value = o.userData.wide; m.uniformsNeedUpdate = true } }; o.onBeforeShadow = () => { g.instanceCount = Math.ceil(n * (o.userData.shade || .28) * Math.min(1, o.userData.part * 1.4)) }; o.onAfterShadow = () => { g.instanceCount = Math.ceil(n * o.userData.part) }; o.userData.thin = (k, wide = 1) => { o.userData.part = k; o.userData.wide = wide; g.instanceCount = Math.ceil(n * k) }
  const p = new T.Vector3(), q = new T.Vector3(), a = new T.Color(), b = new T.Color()
  o.userData.dye = paint => { const A = g.attributes.tintA, B = g.attributes.tintB; for (let i = 0; i < n; i++) { p.fromArray(D.root, i * 3); q.fromArray(D.normalDir, i * 3); paint(p, q, D.shape[i * 3 + 2], a, b); A.array.set([a.r, a.g, a.b], i * 3); B.array.set([b.r, b.g, b.b], i * 3) } A.needsUpdate = B.needsUpdate = true }
  return o
}
// The same strands once more, on a leg with a wrist of its own.
export function twin(o, own) {
  const copy = m => new T.ShaderMaterial({lights: m.lights, side: m.side, alphaToCoverage: m.alphaToCoverage, vertexShader: m.vertexShader, fragmentShader: m.fragmentShader, uniforms: {...m.uniforms, ...own}}), t = new T.Mesh(o.geometry, copy(o.material))
  t.customDepthMaterial = copy(o.customDepthMaterial); t.castShadow = t.receiveShadow = true; t.frustumCulled = false; t.userData = o.userData; t.onBeforeRender = o.onBeforeRender; t.onBeforeShadow = o.onBeforeShadow; t.onAfterShadow = o.onAfterShadow; return t
}
