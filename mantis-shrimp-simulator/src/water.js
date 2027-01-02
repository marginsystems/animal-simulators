// The water. One small caustics picture is worked out every frame and lights everything in the tank, and every
// ray is dimmed only by the stretch of it that runs through water, so the room behind the glass stays warm.
import * as T from 'three'

export const TANK = {x: 3.6, z: 2.4, top: 3.5, wall: .07} // decimetres: 72 by 40 cm, 35 cm of water
export const shared = {
  caustic: {value: null}, time: {value: 0}, sunDir: {value: new T.Vector3(.2, 1, .1)},
  boxMin: {value: new T.Vector3(-TANK.x, -1, -TANK.z)}, boxMax: {value: new T.Vector3(TANK.x, TANK.top, TANK.z)},
  murk: {value: new T.Color(.004, .040, .056)}, thick: {value: .105}, wet: {value: 1}, polar: {value: 0}
}
export const WATER = `
uniform sampler2D caustic;uniform vec3 sunDir,boxMin,boxMax,murk;uniform float thick,wet,time,polar;
float causticAt(vec3 p){
  if(wet<.01||p.y>boxMax.y||abs(p.x)>boxMax.x+.02||abs(p.z)>boxMax.z+.02)return 1.;
  vec2 q=(p.xz-sunDir.xz/sunDir.y*p.y)*.42;float c=texture2D(caustic,q).r;
  vec2 pl=p.xz-vec2(.25,.15);float pool=.16+.84*exp(-dot(pl,pl)*vec2(.13,0.).x);return mix(1.,(.30+c*2.3)*pool,wet);
}
// How far a ray from the eye to p runs through water.
float through(vec3 p){
  vec3 o=cameraPosition,d=p-o;float len=length(d);d/=len;vec3 i=1./(d+sign(d)*1e-5+1e-7),a=(boxMin-o)*i,b=(boxMax-o)*i,lo=min(a,b),hi=max(a,b);
  float t0=max(max(lo.x,max(lo.y,lo.z)),0.),t1=min(min(hi.x,min(hi.y,hi.z)),len);return max(t1-t0,0.)*wet;
}
vec3 dimmed(vec3 c,vec3 p){
  float d=through(p);vec3 keep=exp(-d*thick*vec3(1.55,.72,.62));
  float up=clamp(p.y/3.5,0.,1.);
  return c*keep+murk*(.55+1.1*up)*(1.-exp(-d*thick*1.25));
}`
const C = T.ShaderChunk
C.fog_pars_vertex = 'varying vec3 vWorldP;'
C.fog_vertex = 'vWorldP=cameraPosition+transpose(mat3(viewMatrix))*mvPosition.xyz;'
C.fog_pars_fragment = `varying vec3 vWorldP;\n#ifdef USE_FOG\n${WATER}\n#endif`
C.fog_fragment = '#ifdef USE_FOG\ngl_FragColor.rgb=dimmed(gl_FragColor.rgb,vWorldP);\n#endif'
C.lights_fragment_begin = C.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n#if defined( USE_FOG ) && UNROLLED_LOOP_INDEX == 0\ndirectLight.color*=causticAt(vWorldP);\n#endif')

// Every material in the tank goes through here. `head` is GLSL before main, `color`, `rough` and `glow` run inside it.
export const NOISE = `
float h11(float n){return fract(sin(n*127.1)*43758.5453);}
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return vn(p)*.5+vn(p*2.03+7.1)*.27+vn(p*4.1+3.7)*.15+vn(p*8.3)*.08;}
// nearest and second nearest cell, and which
vec3 cells(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.,id=0.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec2 g=vec2(x,y),r=g+h22(i+g)*.8+.1-f;float d=dot(r,r);if(d<a){b=a;a=d;id=h31(vec3(i+g,3.));}else if(d<b)b=d;}return vec3(sqrt(a),sqrt(b),id);}
`
const BUMP = `vec3 bumped(vec3 n,vec3 vp,float h,float k){vec3 sx=dFdx(vp),sy=dFdy(vp);float hx=dFdx(h),hy=dFdy(h);vec3 r1=cross(sy,n),r2=cross(n,sx);float d=dot(sx,r1);vec3 g=sign(d)*(hx*r1+hy*r2);return normalize(abs(d)*n-g*k);}
`
export function soak(material, {vhead = '', vmain = '', head = '', color = '', rough = '', normal = '', glow = '', trans = '', uniforms = {}} = {}) {
  material.onBeforeCompile = s => {
    Object.assign(s.uniforms, shared, uniforms)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLocal;\n' + vhead).replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocal=position;\n' + vmain)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLocal;\n' + NOISE + BUMP).replace('#include <fog_pars_fragment>', '#include <fog_pars_fragment>\n' + head)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + color).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + rough)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + normal).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + glow)
    if (trans) s.fragmentShader = s.fragmentShader.replace('#include <transmission_fragment>', T.ShaderChunk.transmission_fragment.replace('material.transmission = transmission;', `material.transmission = transmission*(${trans});`))
  }
  material.customProgramCacheKey = () => vhead + vmain + head + color + rough + normal + glow + trans
  return material
}

export function createCaustics(renderer, size = 256) {
  const format = renderer.getContext().getExtension('EXT_color_buffer_float') ? T.RedFormat : T.RGBAFormat
  const target = new T.WebGLRenderTarget(size, size, {type: T.HalfFloatType, format, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true, depthBuffer: false})
  const material = new T.ShaderMaterial({uniforms: {time: shared.time}, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `
  varying vec2 vUv;uniform float time;
  void main(){ // light folding over itself under a rippled surface, after a well-known loop by joltz0r; it repeats seamlessly
    float t=time*.42+23.;vec2 p=mod(vUv*6.28318,6.28318)-250.,i=p;float c=1.;
    for(int n=0;n<5;n++){float k=t*(1.-(3.5/float(n+1)));i=p+vec2(cos(k-i.x)+sin(k+i.y),sin(k-i.y)+cos(k+i.x));c+=1./length(vec2(p.x/(sin(i.x+k)/.005),p.y/(cos(i.y+k)/.005)));}
    c/=5.;c=1.17-pow(max(0.,c),1.4);gl_FragColor=vec4(vec3(clamp(pow(abs(c),7.),0.,1.6)),1.);
  }`})
  const scene = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new T.Mesh(new T.PlaneGeometry(2, 2), material); quad.frustumCulled = false; scene.add(quad)
  shared.caustic.value = target.texture
  return () => { const was = renderer.getRenderTarget(); renderer.setRenderTarget(target); renderer.render(scene, cam); renderer.setRenderTarget(was) }
}
