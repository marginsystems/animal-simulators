// The light of the room at three in the morning: a moon with shadows, a fire with shadows, and the tree, which is
// two hundred small lamps and is worked out as a few soft ones along its trunk. Every material adds the last by itself.
import * as T from 'three'
import {probeGLSL, probeUniforms} from './probes.js'
import {noiseGLSL} from './util.js'
// Light that is added to the picture and leaves its alpha alone, which belongs to the whiskers.
export const GLOW = {blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor}
const u = value => ({value})
// No light may be too bright for a 16-bit picture: one infinite pixel would grow into a black hole in every blurred copy.
T.ShaderChunk.opaque_fragment = 'if(!(outgoingLight.r+outgoingLight.g+outgoingLight.b<1e5))outgoingLight=vec3(.1);outgoingLight=clamp(outgoingLight,vec3(0.),vec3(200.));\n' + T.ShaderChunk.opaque_fragment
export const field = {
  playerBody: u(new T.Vector4(0,0,0,0)),
  playerFeet: u(Array.from({length:4}, () => new T.Vector3())),
  reachAt: u(new T.Vector4(0, 0, 0, 0)),
  cookieAt: u(Array.from({length: 5}, () => new T.Vector3(0, -9, 0))),
  cookieAxis: u(Array.from({length: 5}, () => new T.Vector3(0, 1, 0))),
  glassBase: u(new T.Vector4(0, 0, 0, 0)), glassAxis: u(new T.Vector3(0, .125, 0)),
  ...probeUniforms, moonPower: u(1),
  glow: u([new T.Vector4(0, .5, 0, 1), new T.Vector4(0, 1.1, 0, 1), new T.Vector4(0, 1.7, 0, .6), new T.Vector4(2.32, 1.12, -.5, .55)]), glowTint: u(new T.Color(1, .52, .2)), glowPower: u(1),
  sky: u(new T.Color(.05, .085, .17)), skyFrom: u(new T.Vector3(.3, .5, -.8).normalize()), ground: u(new T.Color(.05, .028, .016)), time: u(0),
  hall: u(new T.Vector4(-2.9, 1.2, 1.3, 0)), // the light from the hallway, once somebody is up
  ember: u(new T.Vector4(2.45, .25, -.2, 1))
}
// Occlusion follows both faces and the rounded edge. Tight shadows
// where the discs meet soften and fade as the stack comes apart.
export const cookieShade = `
  uniform vec4 reachAt;
  uniform vec3 cookieAt[5], cookieAxis[5];
  float shadeUnderCookies(vec3 p){
    float open=1.;
    for(int i=0;i<5;i++){
      vec3 d=cookieAt[i]-p;
      if(d.y<.001 || dot(d,d)>.01) continue;
      float axial=dot(d,cookieAxis[i]);
      float r=length(d-cookieAxis[i]*axial);
      float gap=length(max(vec2(r-.025,abs(axial)-.0045),vec2(0.)));
      open*=1.-.62*smoothstep(.001,.005,d.y)*exp(-gap*105.);
    }
    return open;
  }`
export const cookieReceiver = {head: cookieShade, final: `{
  vec3 d=reachAt.xyz-wp;
  float gap=max(0.,d.y-.018);
  float radius=.023+.4*gap;
  float paw=reachAt.w*smoothstep(0.,.01,d.y)*exp(-gap*21.-dot(d.xz,d.xz)/(radius*radius));
  outgoingLight*=shadeUnderCookies(wp)*(1.-.68*paw);
}`}
// Shared contact shadow on bare wood and on the milk that covers it.
// A vertical glass casts a disk. As it tips, only the edge in contact
// stays sharp, and the body casts a longer, softer shadow.
export const glassShade = `
  uniform vec4 glassBase;
  uniform vec3 glassAxis;
  float shadeUnderGlass(vec3 p){
    vec3 d=p-glassBase.xyz;
    float t=clamp(dot(d,glassAxis)/dot(glassAxis,glassAxis),0.,1.);
    float gap=max(0.,length(d-t*glassAxis)-mix(.031,.0365,t));
    return 1.-glassBase.w*(.55*exp(-45.*gap)+.23*exp(-220.*gap));
  }`
// What the lens is focused on. The lamps ask, so that one is drawn either as a lamp or as a disc.
export const focus = {sharp: u(new T.Vector2(.1, .1)), aperture: u(1)}
export const bounceGLSL = `
${probeGLSL}
uniform float moonPower;
uniform vec4 glow[4];uniform vec3 glowTint,sky,skyFrom,ground;uniform float glowPower,time;uniform vec4 hall,ember;
vec3 bounce(vec3 p,vec3 n){
  vec3 s=vec3(0.);
  for(int i=0;i<4;i++){vec3 d=glow[i].xyz-p;float q=dot(d,d);s+=glowTint*glow[i].w*glowPower*(.42+.58*dot(n,d)*inversesqrt(q+.02))/(q+.22);}
  vec3 e=ember.xyz-p;float qe=dot(e,e);s+=vec3(1.,.3,.07)*ember.w*.16*(.5+.5*dot(n,e)*inversesqrt(qe+.02))/(qe+.3);
  vec3 h=hall.xyz-p;float qh=dot(h,h);s+=vec3(1.,.78,.5)*hall.w*(.35+.65*max(0.,dot(n,h)*inversesqrt(qh)))/(qh*.5+1.);
  float up=n.y*.5+.5;
  // The bake replaces a share of the ambient term. The tree, fire and
  // hallway respond independently to their live intensities above.
  float dome=.35+.65*max(0.,dot(n,skyFrom))+.5*up;
  vec3 ambient=sky*(.8*dome+.2*moonPower*roomBounce(p,n));
  return s*.5+ambient+ground*(1.-up);
}`
// Puts the tree's light, and a pattern if there is one, into one of Three's own materials.
// `colour` may change diffuseColor, `gloss` may change roughnessFactor and metalnessFactor. Both know wp, the place in the world.
export function lit(m, {colour = '', gloss = '', bump = '', head = '', uniforms = {}, vertex = '', key = '', surface = false, local = false, final = ''} = {}) {
  // Evaluate on the actual receiver so the occlusion ends at a ledge.
  if (['floor','timber','velvet','rug','plain'].includes(key)) {
    head += '\nuniform vec4 playerBody; uniform vec3 playerFeet[4];\n'
    final += `{
      vec3 d=playerBody.xyz-wp;
      if(playerBody.w>.5 && d.y>-.045 && d.y<.5 && dot(d.xz,d.xz)<.36){
        vec2 axis=playerFeet[0].xz+playerFeet[1].xz-playerFeet[2].xz-playerFeet[3].xz;
        axis*=inversesqrt(dot(axis,axis)+.00001);
        vec2 r=d.xz-axis*clamp(dot(axis,d.xz),-.14,.14);
        float open=1.-.36*exp(-dot(r,r)*52.-max(0.,d.y)*7.);
        for(int i=0;i<4;i++){
          vec3 q=playerFeet[i]-wp;
          float gap=max(0.,q.y-.025);
          float width=.043+.36*gap;
          open*=1.-.77*smoothstep(.0,.017,q.y)*exp(-gap*23.-dot(q.xz,q.xz)/(width*width));
        }
        outgoingLight*=open;
      }
    }`
  }
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, field, uniforms)
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 wp;varying vec3 lp;${surface ? 'attribute vec2 surface;varying vec2 vSurface;' : ''}${vertex.includes('//head') ? vertex.split('//head')[0] : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nlp=position;${surface ? 'vSurface=surface;' : ''}${vertex.includes('//head') ? vertex.split('//head')[1] : vertex}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n{vec4 q=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      q=instanceMatrix*q;
      #endif
      wp=(modelMatrix*q).xyz;}`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 wp;varying vec3 lp;${surface ? 'varying vec2 vSurface;' : ''}${noiseGLSL}${bounceGLSL}${head}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n{${colour}}`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${surface ? 'roughnessFactor=vSurface.x;metalnessFactor=vSurface.y;' : ''}{${gloss}}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{${bump}}`)
      .replace('#include <lights_fragment_end>', `irradiance+=bounce(wp,inverseTransformDirection(normal,viewMatrix));\n#include <lights_fragment_end>`)
      .replace('#include <opaque_fragment>', `${final}\n#include <opaque_fragment>`)
  }
  m.customProgramCacheKey = () => key + colour + gloss + bump + final + vertex + surface
  return m
}
export const plain = (o = {}, k = {}) => lit(new T.MeshStandardMaterial({vertexColors: true, ...o}), {surface: true, key: 'plain', ...k})
