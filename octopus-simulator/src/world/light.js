// The light of the hall. Its windows are large and lit from inside, so they are treated as what they are: glowing
// rectangles. Every surface works out how much of each it sees, and wet ones show them as reflections.
import * as T from 'three'
import {skin, u} from '../octopus/shared.js'
export const PANES = 5
export const light = {
  centre: u(Array.from({length: PANES}, () => new T.Vector4(0, -99, 0, .1))), // middle, half the width
  facing: u(Array.from({length: PANES}, () => new T.Vector4(1, 0, 0, .1))), // where it looks (x, z), kind (1: round column), half the height
  color: u(Array.from({length: PANES}, () => new T.Vector3())),
  lamps: u(1), dimmed: u(1), sunk: u(0), solidness: u(1), time: skin.time, cells: skin.cells, cloud: skin.cloud, blob: u(Array.from({length: 41}, () => new T.Vector4(0, -99, 0, .01))), air: u(new T.Vector4(.010, .020, .030, .035))
}
let used = 0
export function pane(x, y, z, nx, nz, w, h, color, column = 0) { const i = used++; light.centre.value[i].set(x, y, z, w / 2); light.facing.value[i].set(nx, nz, column, h / 2); light.color.value[i].set(...color); return i }
const MOON_TO = 'vec3(.36,1.,.10)'
export const lightGLSL = `
uniform vec4 paneC[${PANES}],paneF[${PANES}],blob[41],air;uniform float solidness;uniform vec3 paneK[${PANES}];uniform float lamps,dimmed,hallTime,sunk;
float net(vec2 p,float t){float a=texture2D(cloud,p+vec2(t*.020,t*.013)).g,b=texture2D(cloud,p*1.31+vec2(-t*.017,t*.021)+.37).g;return min(a,b)*1.6+.35*a*b;}
void panes(vec3 P,vec3 N,vec3 V,float rough,out vec3 diff,out vec3 spec){
  diff=vec3(0.);spec=vec3(0.);vec3 R=reflect(-V,N);
  for(int i=0;i<${PANES};i++){
    vec4 c=paneC[i],f=paneF[i];vec3 n=vec3(f.x,0.,f.y),to=c.xyz-P;if(f.z>.5){n=normalize(vec3(-to.x,0.,-to.z));}
    vec3 side=vec3(-n.z,0.,n.x);float across=clamp(-dot(to,side),-c.w,c.w),high=clamp(P.y-c.y,-f.w,f.w);
    vec3 q=c.xyz+side*across*.7+vec3(0.,high*.7,0.),L=q-P;float d2=dot(L,L)+1e-4,d=sqrt(d2);L/=d;float ahead=smoothstep(.02,.40,-dot(to,n)),face=dot(-L,n)*ahead;
    if(face>0.){float A=4.*c.w*f.w,nl=max(0.,(dot(N,L)+.22)/1.22);float swim=net(P.xz*.23+P.y*.17+L.xz*.06,hallTime);
      diff+=paneK[i]/*near*/*(A*nl*sqrt(face)/(3.1416*d2+A))*(.62+1.5*swim*smoothstep(4.5,.8,d));}
    float rn=dot(R,n);if(rn<-.02){float t=dot(to,n)/rn;if(t>0.){vec3 h=P+R*t-c.xyz;vec2 o=max(abs(vec2(dot(h,side),h.y))-vec2(c.w,f.w),0.);float w=.012+rough*rough*t*1.3;float s=exp(-dot(o,o)/(w*w))*(c.w*f.w)/((c.w+w)*(f.w+w));
      spec+=paneK[i]*s*(.75+.5*(h.y/f.w))*(1.-.55*rough)*smoothstep(-.02,-.2,rn)*ahead;}}
  }
  // The moon comes in through a skylight and falls on the drain.
  {vec3 a=normalize(${MOON_TO}),o=P-vec3(.2,0.,-17.2);float along=dot(o,a);vec3 e=o-a*along;float in1=smoothstep(.78,.34,length(e))*step(along,3.4);if(in1>0.)diff+=vec3(.55,.78,1.10)*1.9*in1*max(0.,dot(N,a))*max(0.,dot(N,a))*mix(1.,.55,step(.02,P.y));}
  diff*=lamps;spec*=lamps;
}
// The animal keeps light from what is right under it.
float covered(vec3 P,vec3 N){float k=1.;if(distance(P,blob[0].xyz)>1.3)return 1.;{vec3 d=blob[0].xyz-P;float l2=dot(d,d),r=blob[0].w;k*=1.-solidness*clamp(dot(N,d)/sqrt(l2)*.6+.4,0.,1.)*min(1.,r*r/l2)*.75;}
  // Each arm is a bent line with a thickness; close to it the light is gone, a hand's width away it is back.
  float most=0.;for(int a=0;a<8;a++)for(int j=0;j<4;j++){vec4 A=blob[1+a*5+j],B=blob[2+a*5+j];vec3 ab=B.xyz-A.xyz,ap=P-A.xyz;float t=clamp(dot(ap,ab)/dot(ab,ab),0.,1.);vec3 d=ap-ab*t;float r=mix(A.w,B.w,t),l=length(d);most=max(most,clamp(-dot(N,d)/l*.8+.5,0.,1.)*r*r*2.2/(l*l+r*r*.9)*smoothstep(r*5.,r,l));}
  return k*(1.-solidness*min(.92,most*.95));}
`
const uniforms = s => Object.assign(s.uniforms, {paneC: light.centre, paneF: light.facing, paneK: light.color, lamps: light.lamps, dimmed: light.dimmed, sunk: light.sunk, hallTime: light.time, cells: light.cells, cloud: light.cloud, blob: light.blob, solidness: light.solidness, air: light.air})
// Adds the hall's light to any of three's own materials.
export function lit(s, {cover = true, wet = 1, gloss = '1.', soft = 0, lamps = false} = {}) {
  uniforms(s)
  if (!/varying vec3 [\w,]*vWorld\b/.test(s.vertexShader)) s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWorld;').replace('#include <project_vertex>', '#include <project_vertex>\n#ifdef USE_INSTANCING\nvWorld=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;\n#else\nvWorld=(modelMatrix*vec4(transformed,1.)).xyz;\n#endif')
  // Skin pressed on a window gets no light from the bit of window it covers.
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D cells,cloud;varying vec3 vWorld;${soft ? lightGLSL.replace('/*near*/', '*smoothstep(.03,.36,d)') : lightGLSL}`)
    .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
    {vec3 wN=inverseTransformDirection(normal,viewMatrix),wV=normalize(cameraPosition-vWorld),pd,ps;panes(vWorld,${soft ? 'normalize(mix(wN,inverseTransformDirection(normalize(vNormal),viewMatrix),.7))' : 'wN'},wV,max(material.roughness,${soft.toFixed(2)}),pd,ps);float cov=${cover ? 'covered(vWorld,wN)' : '1.'};${cover ? 'reflectedLight.directDiffuse*=mix(1.,cov,.75);reflectedLight.directSpecular*=cov;' : ''}
    ${soft ? `if(sunk>0.){float ca=net(vWorld.xz*.8+vWorld.y*.45,hallTime);reflectedLight.directDiffuse*=mix(1.,.66+2.*ca*clamp(wN.y*.6+.6,0.,1.),sunk);float rimW=pow(max(0.,1.-clamp(dot(wN,wV),0.,1.)),4.);reflectedLight.directDiffuse+=sunk*rimW*vec3(.04,.10,.12)*${gloss};}` : ''}
    float fr=.04+.96*pow(max(0.,1.-clamp(dot(wN,wV),0.,1.)),5.);reflectedLight.directDiffuse+=pd*material.diffuseColor*.50*cov;${lamps ? `{float side=step(2.6,vWorld.x)*step(-4.65,vWorld.z)*step(vWorld.z,-2.15),top=1.77;if(vWorld.x<-2.6){side=step(-9.,vWorld.z)*step(vWorld.z,-7.8);top=1.72;}reflectedLight.directDiffuse+=material.diffuseColor*side*vec3(.70,.64,.55)*exp(-(((vWorld.y-top)*1.05)*((vWorld.y-top)*1.05)));}` : ''}reflectedLight.indirectDiffuse*=cov;reflectedLight.directSpecular+=ps*mix(vec3(fr),material.specularColor,metalnessFactor)*${gloss}*${wet.toFixed(2)}*cov;}`)
    .replace('#include <opaque_fragment>', `if(!(outgoingLight.r+outgoingLight.g+outgoingLight.b<1e5))outgoingLight=vec3(1.)*.1;outgoingLight=min(outgoingLight,vec3(50.));{float far0=distance(cameraPosition,vWorld);outgoingLight=mix(outgoingLight,air.rgb*lamps,lamps*(1.-exp(-far0*air.w)));}\n#include <opaque_fragment>\nif(lamps<.5)gl_FragColor.a=roughnessFactor; // the picture of the ground keeps how rough it is`)
}
// A surface of the hall: colour, roughness, and a few lines that paint it from where it is in the world.
let kinds = 0
export function stuff({color = '#888', roughness = .7, metalness = 0, paint = '', bump = 0, map = null, side = T.FrontSide, wet = 1, more = {}, head = '', rest = false} = {}) {
  const m = new T.MeshStandardMaterial({color, roughness, metalness, map, side}), id = paint || head ? 'k' + kinds++ : 'plain' + wet
  m.customProgramCacheKey = () => 'stuff' + id + bump
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, more); lit(s, {wet})
    s.vertexShader = s.vertexShader.replace('varying vec3 vWorld;', 'varying vec3 vWorld;varying vec3 vFace;').replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\nvFace=mat3(modelMatrix)*mat3(instanceMatrix)*normal;\n#else\nvFace=mat3(modelMatrix)*objectNormal;\n#endif')
    let first = ''; if (rest) { s.vertexShader = s.vertexShader.replace('varying vec3 vFace;', 'varying vec3 vFace,vRest;varying float vCrease;attribute vec3 rest;attribute float crease;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest=rest;vCrease=crease;'); first = 'varying vec3 vRest;varying float vCrease;' }
    s.fragmentShader = s.fragmentShader.replace('varying vec3 vWorld;', 'varying vec3 vWorld;varying vec3 vFace;' + first + head)
      .replace('#include <color_fragment>', `#include <color_fragment>\nfloat rough1=roughness,high1=0.,glow1=0.;{vec3 P=vWorld,F=abs(normalize(vFace));vec2 W=F.y>.6?P.xz:F.x>.6?P.zy:P.xy;${paint}${rest ? 'diffuseColor.rgb*=1.-.72*vCrease;glow1*=1.-vCrease;' : ''}}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rough1;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*glow1*lamps;')
    if (bump) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `{vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition),r1=cross(dy,normal),r2=cross(normal,dx);float det=dot(dx,r1);vec3 g=sign(det)*(dFdx(high1)*r1+dFdy(high1)*r2)*${bump.toFixed(4)};normal=normalize(abs(det)*normal-g+normal*1e-12);}`)
  }
  return m
}
// What stands in the water: light from above with ripples in it, fading into the colour of the water with depth.
export function sunken({color = '#777', color2 = null, pane: [nx, nz, off] = [1, 0, 0], water = [.02, .16, .24], dense = 1.1, sway = 0, glow = 0, leafy = false, side = T.FrontSide, lampY = 2.2, power = 1, crust = false} = {}) {
  return new T.ShaderMaterial({side, uniforms: {cloud: light.cloud, cells: light.cells, time: light.time, lamps: light.lamps, c1: u(new T.Color(color)), c2: u(new T.Color(color2 || color)), pane: u(new T.Vector3(nx, nz, off)), water: u(new T.Vector3(...water)), k: u(new T.Vector4(dense, sway, glow, power))},
    vertexShader: `uniform float time;uniform vec4 k;varying vec3 p,n;varying vec2 q;void main(){vec3 o=position;q=uv;
      #ifdef USE_INSTANCING
      mat4 m=modelMatrix*instanceMatrix;
      #else
      mat4 m=modelMatrix;
      #endif
      vec4 w=m*vec4(o,1.);float b=k.y*uv.y*uv.y;w.x+=b*sin(time*.9+w.y*2.1+w.z*1.7);w.z+=b*cos(time*.7+w.y*1.8+w.x*2.);p=w.xyz;n=normalize(mat3(m)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `uniform sampler2D cloud,cells;uniform float time,lamps;uniform vec3 c1,c2,pane,water;uniform vec4 k;varying vec3 p,n;varying vec2 q;
      ${crust ? 'float crust(vec3 s,vec3 w){return (texture2D(cells,s.zy*9.).a*w.x+texture2D(cells,s.xz*9.).a*w.y+texture2D(cells,s.xy*9.).a*w.z)*.5+(texture2D(cloud,s.zy*5.).r*w.x+texture2D(cloud,s.xz*5.).r*w.y+texture2D(cloud,s.xy*5.).r*w.z)*.9;}' : ''}
      void main(){vec3 N=normalize(n);if(!gl_FrontFacing)N=-N;vec3 w=abs(N);w=pow(w,vec3(5.));w/=w.x+w.y+w.z;vec4 a=texture2D(cloud,p.zy*1.3)*w.x+texture2D(cloud,p.xz*1.3)*w.y+texture2D(cloud,p.xy*1.3)*w.z,c=texture2D(cells,p.zy*3.1)*w.x+texture2D(cells,p.xz*3.1)*w.y+texture2D(cells,p.xy*3.1)*w.z;
      vec3 col=mix(c1,c2,smoothstep(.3,.7,a.r))*(.35+1.1*c.a)*(.7+.6*a.a);${leafy ? 'float rib=smoothstep(.10,.01,abs(q.x-.5)),vein=texture2D(cloud,vec2(q.x*.9+q.y*2.,q.y*7.)).g;col*=(1.-.35*rib)*(.75+.35*vein);' : 'col=mix(col,c2*1.5+.05,smoothstep(.55,.9,a.b)*.5);'}
      ${crust ? `vec4 f1=texture2D(cells,p.zy*9.)*w.x+texture2D(cells,p.xz*9.)*w.y+texture2D(cells,p.xy*9.)*w.z,f2=texture2D(cloud,p.zy*5.)*w.x+texture2D(cloud,p.xz*5.)*w.y+texture2D(cloud,p.xy*5.)*w.z;vec3 t1=normalize(cross(N,abs(N.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))),t2=cross(N,t1);float wide=length(fwidth(p)),e=max(.0035,wide),h0=crust(p,w);vec2 slope=vec2(crust(p+t1*e,w)-h0,crust(p+t2*e,w)-h0)/e*.017*(1.-smoothstep(.006,.020,wide));N=normalize(N-t1*slope.x-t2*slope.y);float pit=smoothstep(.34,.12,f1.r);col*=(.55+.8*f2.a)*(1.-.45*pit);float green=smoothstep(.52,.78,f2.b)*smoothstep(-.2,.6,N.y);col=mix(col,vec3(.13,.17,.05)*(.6+.8*f1.a),green*.6);col=mix(col,vec3(.62,.50,.44)*(.7+.5*f1.a),smoothstep(.74,.90,f1.b)*.45);` : ''}
      float rip=min(texture2D(cloud,p.xz*.55+time*.02).g,texture2D(cloud,p.xz*.7-time*.017+.4).g);
      vec3 l=vec3(.75,1.,1.05)*(pow(max(0.,N.y*.7+.3),1.5)*(1.3+2.6*rip)+.10)*k.w;float deep=max(0.,-(dot(p.xz,pane.xy)-pane.z));
      vec3 lit=mix(col,mix(col*l,water,1.-exp(-deep*k.x)),lamps)+col*k.z*lamps;${leafy ? 'lit+=c1*vec3(1.05,1.15,.35)*(1.-.6*rib)*(.35+.65*vein)*exp(-deep*1.6)*smoothstep(-.1,.9,1.-abs(N.y))*(.30+.9*rip)*.55*lamps;' : ''}gl_FragColor=vec4(lit,1.);}`})
}
