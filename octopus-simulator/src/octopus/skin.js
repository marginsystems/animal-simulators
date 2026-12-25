// The skin. Real octopus skin has no paint: pale tissue below, and over it thousands of small bags of yellow, red and
// brown that muscles pull open or let shut. The same here: every cell is a dot whose size changes.
// Hidden, the cells take their colours from a picture of the ground right under the animal, cell by cell.
import * as T from 'three'
import {skin, u} from './shared.js'
import {lit} from '../world/light.js'
export {skin, u}
export const skinGLSL = `
uniform sampler2D ground,mirrorMap;uniform mat4 groundAt,mirrorAt;uniform float mirrorOn;uniform float wave,hush,skinTime,mood,wet,show,pale,tuck;uniform vec3 upward,floorAt;
varying vec3 vRest,vRestN;varying vec4 vInfo;
vec4 tri(sampler2D m,vec3 p,vec3 w){return texture2D(m,p.zy)*w.x+texture2D(m,p.xz)*w.y+texture2D(m,p.xy)*w.z;}
struct Hide{vec3 color;float rough;float height;float coat;float thin;};
float matchAt(float order,float id){return smoothstep(order-.06,order+.10,wave+(id-.5)*.16);}
Hide hide(){
  vec3 w=pow(abs(normalize(vRestN)),vec3(6.));w/=w.x+w.y+w.z;vec3 p=vRest;float oral=vInfo.z,arm=vInfo.y;
  vec4 c=tri(cells,p*11.,w),big=tri(cloud,p*2.7+.13,w),fine=tri(cloud,p*9.+.37,w);
  float id=c.g,t=skinTime;
  // Calm colours. Clouds of tension drift over the animal, and every cell trembles a little on its own.
  float drift=tri(cloud,p*1.7+vec3(t*.021,-t*.013,t*.017),w).r,shiver=.05*sin(t*(2.+5.*id)+id*40.);
  float dark=smoothstep(.30,.72,big.r*.62+drift*.5+mood*.4-.06),net=big.g*(.35+.5*mood);
  vec3 tissue=mix(vec3(.60,.31,.17),vec3(.78,.56,.38),fine.r);
  float spot=big.b*smoothstep(.35,.62,big.a+.25*(fine.b-.5));tissue=mix(tissue,vec3(.80,.70,.58),spot*.6);
  float open1=mix(.56,.94,dark)*(1.-.40*spot)+shiver-pale*.4,open2=mix(.18,.86,dark)*(1.-.7*spot)+net*.6+shiver*.7-pale*.5;
  float d1=1.-smoothstep(open1-.13,open1+.10,c.r),d2=1.-smoothstep(open2-.16,open2+.10,c.b);
  float apart=smoothstep(.0006,.0019,length(fwidth(vRest)));d1=mix(d1,clamp(open1*1.05+.12,0.,1.),apart*.20);d2=mix(d2,open2*.8,apart*.15);// from far away the dots run together a little
  vec3 pig1=mix(vec3(.36,.048,.020),vec3(.56,.135,.036),id),pig2=mix(vec3(.115,.022,.018),vec3(.20,.045,.026),fract(id*7.));
  vec3 calm=mix(tissue,pig1,d1*.93);calm=mix(calm,pig2,d2*mix(.45,.85,dark));
  // Like marble: a net of dark veins around paler islands, wide enough to be seen from across the room.
  vec4 wide=tri(cloud,p*1.15+.71+(big.rga-.5)*.05,w);float vein=1.-smoothstep(.0,.085,abs(wide.r-.5+.10*(big.a-.5))),isle=smoothstep(.53,.68,wide.a+.16*(big.b-.5));
  calm=mix(calm,calm*vec3(1.22,1.36,1.45)+vec3(.03,.018,.012),isle*.5*(1.-.4*arm));calm*=1.-vein*vec3(.30,.42,.42)*(1.-.55*arm);
  // Darker along the back, in clouds that do not end anywhere in particular; paler to the sides.
  float back=smoothstep(-.2,.9,vRestN.y)*(1.-.75*arm),cloud1=smoothstep(.36,.66,big.r*.6+fine.a*.25+drift*.25);calm*=mix(vec3(1.22,1.16,1.08),vec3(.56,.44,.44),clamp(cloud1*(.18+.72*back)+.15*back-.1,0.,1.)*(1.-.7*spot));
  vec3 under=mix(vec3(.74,.50,.40),vec3(.83,.66,.54),fine.r)*mix(.86,1.05,big.r);under=mix(under,pig1*1.25,(1.-smoothstep(.12,.42,c.r))*.42*step(.45,id));
  calm=mix(calm,under,smoothstep(.25,.8,oral)*(1.-.25*arm)*(1.-.85*tuck*(1.-smoothstep(.22,.46,arm))));
  // Hidden. Every cell looks at one place on the ground and can only show a few steps of colour.
  // It does not come as a line: patches go first, others hold out, and at the edge the cells flicker.
  float own=floor(fract(atan(vRest.x,vRest.z)/6.2832)*8.),late=(big.r-.5)*.30+(fine.r-.5)*.14+(fract(own*.618+.3)-.5)*.62*smoothstep(.0,.35,arm)*smoothstep(1.,.75,arm),m=matchAt(vInfo.w+late,id);m=clamp(m+m*(1.-m)*2.2*sin(t*19.+id*50.),0.,1.);vec4 g=vec4(calm,.4);
  if(m>.001){
    // It copies the ground in patches the size of a thumbnail, each a little off, not point by point: paint, not glass.
    // Where a patch looks is a compromise between what lies under it and what the one who is looking would see behind it.
    vec3 ray=normalize(vWorld-cameraPosition),foot=vWorld;float down=dot(ray,upward),above=dot(vWorld-floorAt,upward);if(down<-.03)foot+=ray*min(above/-down,.80)*.90;
    vec4 patch1=tri(cells,p*4.2+.21,w),bend=tri(cloud,p*2.3+.61,w),slow=textureLod(cloud,p.zy*2.3+.61,5.3)*w.x+textureLod(cloud,p.xz*2.3+.61,5.3)*w.y+textureLod(cloud,p.xy*2.3+.61,5.3)*w.z;vec4 at=groundAt*vec4(foot,1.);
    vec2 spot=at.xy/at.w*.5+.5+(vec2(slow.r,slow.a)-.5)*.010+(vec2(patch1.g,fract(patch1.g*17.3))-.5)*.0010+(vec2(id,fract(id*13.7))-.5)*.0013;
    vec4 s=textureLod(ground,spot,.8);
    vec3 want=max(s.rgb,vec3(.004));float l=max(want.r,max(want.g,want.b));
    vec3 step1=want/l*exp2(floor(log2(l)*1.7+patch1.g*.5+id*.35)/1.7+.10);want=mix(want,step1,.46);
    want*=mix(vec3(1.03,.99,.95),vec3(.96,1.,1.04),bend.r);
    float dot1=1.-smoothstep(.34,.60,c.r),dot2=1.-smoothstep(.25,.6,c.b);float tone=1.10-.13*dot1-.09*dot2+.08*(fine.r-.5)+.09*(patch1.g-.5);
    want=mix(want*tone,want*tone*vec3(1.05,.95,.86),dot1*.3);g=vec4(want+.004,s.a);
  }
  Hide h;h.color=mix(calm,g.rgb,m);h.rough=mix(mix(.58,.30,wet)+.22*(big.r-.5),max(.72,g.a),m);float calmBump=mix(.10,.48,smoothstep(.35,.75,big.a+.2*big.b));// What is finer than the picture can show would only be noise in the light: there the skin is smooth and folded.
  float seen=1.-.80*apart;h.height=(c.a*(.5+fine.a)*mix(calmBump,.30,m)+d1*.05*(1.-m))*seen+big.a*.62;h.height+=(.46*(1.-abs(2.*fine.r-1.))+.26*(1.-abs(2.*fine.a-1.))*seen-.10*big.g)*(1.-m)*(1.-.75*arm);h.height*=1.-.72*smoothstep(.3,.8,oral);h.coat=1.-.94*m;h.thin=mix(.10,.85,arm)+.35*smoothstep(.0,.3,oral)*(1.-oral);
  // The edge of the change is a dark ring running over the skin.
  float rim=m*(1.-m)*4.;h.color=mix(h.color,pig2,rim*.55*(1.-hush*.0));return h;
}
vec3 bumped(vec3 pos,vec3 n,float height,float k){vec3 dx=dFdx(pos),dy=dFdy(pos),r1=cross(dy,n),r2=cross(n,dx);float det=dot(dx,r1)*faceDirection;vec3 g=sign(det)*(dFdx(height)*k*r1+dFdy(height)*k*r2);vec3 r=abs(det)*n-g;float l=dot(r,r);return l>1e-24?r/sqrt(l):n;}
`
const link = (s, extra = {}) => Object.assign(s.uniforms, {cells: skin.cells, cloud: skin.cloud, ground: skin.ground, groundAt: skin.groundAt, wave: skin.wave, hush: skin.hush, skinTime: skin.time, mood: skin.mood, wet: skin.wet, show: skin.show, pale: skin.pale, tuck: skin.tuck, upward: skin.upward, floorAt: skin.floorAt, spike: skin.spike, mirrorMap: skin.mirrorMap, mirrorAt: skin.mirrorAt, mirrorOn: skin.mirrorOn}, extra)
const fragment = (s, bump) => {
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nfloat faceDirection=1.;' + skinGLSL)
    .replace('#include <color_fragment>', 'Hide me=hide();diffuseColor.rgb=me.color;')
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=me.rough;')
    .replace('#include <normal_fragment_maps>', `float still=matchAt(vInfo.w,.5)*hush;vec3 lie=normalize((viewMatrix*vec4(upward,0.)).xyz);if(!(dot(normal,normal)>.01))normal=lie;normal=normalize(mix(normal,lie,still*.94));normal=bumped(-vViewPosition,normal,me.height,${bump}*(1.-.78*still));`)
    .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat*=(1.-.80*sunk)*me.coat*(.55+.9*texture2D(cloud,vRest.xz*7.).a);material.specularColor*=mix(.06,1.,me.coat)*(1.-.55*sunk);material.specularF90*=mix(.03,1.,me.coat);')
    // Light goes into flesh and comes out a little further on: the edge of the shade is soft and red.
    .replace('#include <opaque_fragment>', `{vec3 bN=-inverseTransformDirection(normal,viewMatrix),q1,q2;panes(vWorld,bN,vec3(0.,1.,0.),.9,q1,q2);float rimT=pow(max(0.,1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.)),2.2);outgoingLight+=q1*me.coat*(1.6*me.thin+.10+1.2*rimT)*vec3(.66,.17,.09)*(.4+me.color*1.4);
      // What falls on the other side of an arm comes through as red. In the shade flesh is never grey: the light around it has been inside.
      float shade=1.-smoothstep(.02,.30,dot(reflectedLight.directDiffuse,vec3(.33)));outgoingLight+=me.coat*lamps*shade*vec3(.024,.006,.004)*(.5+1.6*me.color.r);
      // Hidden on the floor it also shines like the floor: the same mirror picture, at the place one would see without it.
      float flatOn=still*step(.5,mirrorOn)*smoothstep(.9,.99,upward.y)*step(floorAt.y,.05);vec3 rayF=normalize(vWorld-cameraPosition);if(flatOn>.01&&rayF.y<-.03){vec3 footF=vWorld+rayF*(max(0.,vWorld.y)/-rayF.y);vec4 mp=mirrorAt*vec4(footF,1.);vec2 mu=mp.xy/mp.w*.5+.5;float fr=.035+.965*pow(max(0.,1.-clamp(-rayF.y,0.,1.)),5.);outgoingLight+=flatOn*fr*.8*textureLod(mirrorMap,mu+vec2(0.,.010),4.2).rgb;}}\n#include <opaque_fragment>`)
}
export function fleshMaterial() {
  const m = new T.MeshPhysicalMaterial({roughness: .4, clearcoat: .5, clearcoatRoughness: .33, specularIntensity: .8})
  m.onBeforeCompile = s => {
    link(s)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rest,restN;attribute vec4 info;uniform float spike;varying vec3 vRest,vRestN,vWorld;varying vec4 vInfo;')
      .replace('#include <begin_vertex>', 'vec3 transformed=position+objectNormal*info.x*spike*.017;vRest=rest;vRestN=restN;vInfo=info;vWorld=(modelMatrix*vec4(transformed,1.)).xyz;')
    fragment(s, '.0034'); lit(s, {cover: false, wet: 1.5, gloss: 'mix(.10,1.,me.coat)', soft: .34, lamps: true})
  }
  return m
}
// The same skin on parts that are placed with a matrix: suckers and eyelids.
export function partMaterial(kind) {
  const m = new T.MeshPhysicalMaterial({roughness: .4, clearcoat: .5, clearcoatRoughness: .2})
  m.onBeforeCompile = s => {
    link(s)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rest;attribute vec4 info;varying vec3 vRest,vRestN,vWorld;varying vec4 vInfo;varying vec3 vOwn;')
      .replace('#include <begin_vertex>', `vec3 transformed=position;vOwn=position;vRest=rest+position*${kind === 'cup' ? 'info.x' : '1.'};vRestN=objectNormal;vInfo=info;\n#ifdef USE_INSTANCING\nvWorld=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;\n#else\nvWorld=(modelMatrix*vec4(transformed,1.)).xyz;\n#endif`)
    fragment(s, '.0020')
    s.fragmentShader = s.fragmentShader.replace('varying vec4 vInfo;', 'varying vec4 vInfo;varying vec3 vOwn;')
    if (kind === 'cup') s.fragmentShader = s.fragmentShader.replace('diffuseColor.rgb=me.color;', `float rr=length(vOwn.xz),mm=matchAt(vInfo.w,.5);vec3 rimC=mix(vec3(.72,.44,.33),vec3(.82,.60,.48),vInfo.y),cup=mix(rimC,me.color,smoothstep(.92,1.18,rr));cup*=mix(.30,1.,smoothstep(.22,.62,rr));cup=mix(cup,vec3(.20,.06,.045),1.-smoothstep(.12,.40,rr));cup*=.93+.07*cos(atan(vOwn.z,vOwn.x)*18.)*smoothstep(.45,.8,rr);diffuseColor.rgb=mix(cup,me.color*mix(.45,1.,smoothstep(.2,.6,rr)),mm);me.height*=.3;`)
    lit(s, {cover: false, wet: 1.1, gloss: 'mix(.10,1.,me.coat)', soft: .34, lamps: true})
  }
  return m
}
export function eyeMaterial() {
  const m = new T.MeshPhysicalMaterial({roughness: .22, clearcoat: 1, clearcoatRoughness: .02, metalness: 0})
  m.userData.open = u(.5); m.userData.dim = u(0)
  m.onBeforeCompile = s => {
    link(s, {slit: m.userData.open, dim: m.userData.dim})
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOwn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOwn=position;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vOwn;uniform float slit,dim;')
      .replace('#include <color_fragment>', `
      // z looks out, y is up in the world. The pupil is a level bar with round ends, a little thicker towards them.
      vec2 p=vOwn.xy;float r=length(p),a=atan(p.y,p.x);
      float half1=.52,h=mix(.055,.30,slit)*(1.+.35*smoothstep(.1,.5,abs(p.x)));vec2 q=vec2(max(abs(p.x)-half1+h,0.),p.y);float bar=length(q)-h;
      float pupil=1.-smoothstep(-.012,.022,bar);
      vec4 n=texture2D(cloud,vec2(a*.9549,r*.55)),k=texture2D(cells,p*.9);
      // Gold flecks in lines running outward over a rust ground, dark towards the edge and around the pupil.
      vec4 ray=texture2D(cloud,vec2(a*.6366,r*.16+.3)),ray2=texture2D(cells,vec2(a*1.2732,r*.5));
      vec3 iris=mix(vec3(.36,.115,.018),vec3(.88,.47,.07),smoothstep(.22,.78,ray.a*.75+.3*n.a+.10*(1.-r)));iris=mix(iris,vec3(1.,.80,.36),(1.-smoothstep(.12,.40,ray2.b))*.55*smoothstep(.15,.4,r));
      iris*=mix(1.,.16,smoothstep(.50,.84,r))*(.34+.66*smoothstep(0.,.15,bar));iris*=.72+.5*smoothstep(-.5,.6,-p.y);iris=mix(iris,vec3(.05,.014,.010),smoothstep(.78,.92,r));
      float back=smoothstep(.45,.15,vOwn.z);pupil*=1.-back;diffuseColor.rgb=mix(mix(iris*mix(1.,.35,dim),vec3(.004),pupil),vec3(.10,.022,.014),back);float wetGold=(1.-pupil)*(1.-back)*(1.-smoothstep(.7,.9,r));`)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=wetGold*.06;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=iris*wetGold*.16*(1.-dim);')
    lit(s, {cover: false, wet: 2.2})
  }
  return m
}
