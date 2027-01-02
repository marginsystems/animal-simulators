// The camera, taken over from Spider Simulator (MIT, Margin Systems): 4x MSAA HDR frame, light beams marched
// through the live shadow map, temporal blending, a golden-angle bokeh gather, bloom and a filmic finish.
// Lengths are in scene units. `reach` is how far beams are marched, `haze` their colour, `bloomFrom` where bloom starts.
import {createPace} from './pace.js'
import * as T from 'three'
import {createSteady, squeeze} from './steady.js'

const full = 'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}'
const passes = []
const pass = (uniforms, fragmentShader) => passes[passes.push(new T.ShaderMaterial({uniforms, vertexShader: full, fragmentShader: 'varying vec2 vUv;\n' + fragmentShader, depthTest: false, depthWrite: false, toneMapped: false})) - 1]
const u = value => ({value})

// The HDR colour buffer and its depth buffer must support the same count.
// MAX_SAMPLES alone can advertise modes that only work with RGBA8.
export function hdrSamples(gl, requested = 4) {
  const counts = format => gl.getInternalformatParameter(gl.RENDERBUFFER, format, gl.SAMPLES) ?? []
  const colour = counts(gl.RGBA16F), depth = counts(gl.DEPTH_COMPONENT24)
  return Math.max(0, ...Array.from(colour).filter(n => n > 1 && n <= requested && depth.includes(n)))
}

export function createLens(canvas, scene, camera, {sun = null, samples = 4, dpr: most = 1.75, reach = 2.6, haze = [1, .8, .56], bloom: glow = .055, bloomFrom = [.9, 3.2]} = {}) {
  const HAZE = `vec3(${haze.map(n => Number(n).toFixed(3)).join()})`, n4 = v => Number(v).toFixed(4)
  const renderer = new T.WebGLRenderer({canvas, powerPreference: 'high-performance', alpha: false, antialias: false, depth: false, stencil: false})
  const gl = renderer.getContext()
  samples = hdrSamples(gl, samples)
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.toneMapping = T.NoToneMapping
  renderer.info.autoReset = false
  const half = {type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, stencilBuffer: false}
  const beamFormat = gl.getExtension('EXT_color_buffer_float') ? T.RedFormat : T.RGBAFormat
  const frame = new T.WebGLRenderTarget(4, 4, {type: T.HalfFloatType, samples, depthTexture: new T.DepthTexture(4, 4, T.UnsignedIntType)})
  const beams = new T.WebGLRenderTarget(4, 4, {...half, format: beamFormat}), beams2 = beams.clone(), pre = new T.WebGLRenderTarget(4, 4, half), rough = pre.clone(), bokeh = pre.clone()
  const mips = Array.from({length: 5}, () => new T.WebGLRenderTarget(4, 4, half)), ups = Array.from({length: 4}, () => new T.WebGLRenderTarget(4, 4, half))
  const near = camera.near, far = camera.far
  // Where every point of the animal was a moment ago. Also says where on the picture the animal is.
  const motion = new T.WebGLRenderTarget(4, 4, {type: T.HalfFloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter})
  const mMotion = new T.ShaderMaterial({uniforms: {before: {value: null}, now: {value: null}, depth: {value: null}, px: {value: new T.Vector2()}, fat: {value: .005}}, side: T.DoubleSide, vertexShader: `attribute vec3 old;uniform mat4 before,now;uniform float fat;varying vec4 a,b;varying float d;void main(){vec3 o=normal*fat;a=now*vec4(position+o,1.);b=before*vec4(old+o,1.);d=a.w;gl_Position=projectionMatrix*viewMatrix*vec4(position+o,1.);}`,
    fragmentShader: `uniform sampler2D depth;uniform vec2 px;varying vec4 a,b;varying float d;void main(){float z=texture2D(depth,gl_FragCoord.xy*px).x,m=${near.toFixed(5)}*${far.toFixed(2)}/(${far.toFixed(2)}-z*(${far.toFixed(2)}-${near.toFixed(5)}));if(m<d-.025)discard;gl_FragColor=vec4((a.xy/a.w-b.xy/b.w)*.5,d,1.);}`})
  const motionScene = new T.Scene(); motionScene.matrixWorldAutoUpdate = false; let motionMesh = null
  const common = {frame: u(frame.texture), depth: u(frame.depthTexture), pixel: u(new T.Vector2()), sharp: u(new T.Vector2(.1, .1)), aperture: u(1), time: u(0)}
  const zfn = `float metres(float z){return ${near.toFixed(5)}*${far.toFixed(2)}/(${far.toFixed(2)}-z*(${far.toFixed(2)}-${near.toFixed(5)}));}
  float hash(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}`
  const coc = `uniform vec2 sharp;uniform float aperture;
  // Signed blur radius as a fraction of frame height. Negative is in front of the sharp band.
  float blurOf(float d){return clamp(aperture*(d-clamp(d,sharp.x,sharp.y))/max(d,1e-3)*.0105,-.013,.0105);}`

  const steady = createSteady(pass, frame, common, camera, coc, zfn), held = u(null)

  const mBeam = pass({depth: common.depth, inverse: u(new T.Matrix4()), eye: u(new T.Vector3()), shadowMap: u(null), shadowMatrix: u(new T.Matrix4()), sunDir: u(new T.Vector3()), time: common.time, mist: u(1), lampAt: u(new T.Vector3())}, `
  #include <packing>
  uniform sampler2D depth,shadowMap;uniform mat4 inverse,shadowMatrix;uniform vec3 eye,sunDir;uniform float time,mist;uniform vec3 lampAt;
  ${zfn}
  void main(){
    float z=texture2D(depth,vUv).x;vec4 w=inverse*vec4(vUv*2.-1.,z*2.-1.,1.);vec3 end=w.xyz/w.w,ray=end-eye;
    float len=min(length(ray),${n4(reach)});ray=normalize(ray);
    float jitter=hash(gl_FragCoord.xy),sum=0.;
    for(int i=0;i<22;i++){
      float t=(float(i)+jitter)/22.;t=t*t*len;vec3 p=eye+ray*t;
      vec4 s=shadowMatrix*vec4(p,1.);float sw=s.w;s.xyz/=s.w;
      float open=(s.x>0.&&s.x<1.&&s.y>0.&&s.y<1.)?step(s.z-.0006,unpackRGBAToDepth(texture2D(shadowMap,s.xy))):0.;
      float haze=.75+.25*sin(p.x*9.+time*.25+sin(p.y*13.-time*.2)*1.4)*sin(p.z*11.+time*.17);
      vec3 off=p-lampAt;float d2=dot(off,off);sum+=open*haze*2.*sqrt(t/len)*len/22.*step(0.,sw)*smoothstep(.5,.30,length(s.xy-.5))/(1.+d2*.55);
    }
    float g=.62,c=dot(ray,sunDir),phase=(1.-g*g)/pow(max(0.,1.+g*g-2.*g*c),1.5);
    gl_FragColor=vec4(vec3(sum*(.35+phase)*.05*mist),1.);
  }`)
  const mSoft = pass({map: u(null), step: u(new T.Vector2())}, `uniform sampler2D map;uniform vec2 step;void main(){vec4 c=vec4(0.);for(int i=-3;i<=3;i++)c+=texture2D(map,vUv+step*float(i));gl_FragColor=c/7.;}`)
  const mPre = pass({held, pixel: common.pixel, beams: u(beams.texture)}, `
  uniform sampler2D held,beams;uniform vec2 pixel;${squeeze}
  void main(){
    // Weigh down fireflies while shrinking, and keep the nearest blur.
    vec3 c=vec3(0.);float w=0.,b=1.;
    for(int i=0;i<4;i++){vec2 o=vec2(float(i&1)-.5,float(i>>1)-.5)*pixel;vec4 t=texture2D(held,vUv+o);vec3 s=min(opened(t.rgb),vec3(40.));float k=1./(1.+max(s.r,max(s.g,s.b)));c+=s*k;w+=k;b=min(b,t.a/BLUR);}
    c=c/w+texture2D(beams,vUv).r*${HAZE};
    if(!(c.r+c.g+c.b<1e6))c=vec3(0.);gl_FragColor=vec4(c,b);
  }`)
  const mBokeh = pass({map: u(pre.texture), ratio: u(1), time: common.time}, `
  uniform sampler2D map;uniform float ratio;${zfn}
  void main(){
    vec4 mid=texture2D(map,vUv);float reach=.013,spin=hash(gl_FragCoord.xy)*6.2832;
    vec3 sum=mid.rgb;float w=1.,nearSum=0.,front=0.;
    for(int i=1;i<49;i++){
      float r=sqrt(float(i)/48.),a=float(i)*2.399963+spin;
      vec2 o=vec2(cos(a)*ratio,sin(a))*r*reach;vec4 s=texture2D(map,vUv+o);
      float rad=r*reach,size=abs(s.a);
      // Things behind the focus cannot bleed over sharp things in front of them.
      if(s.a>mid.a&&s.a>0.)size=min(size,abs(mid.a)*1.6);
      float k=smoothstep(rad-.0016,rad+.0004,size);
      sum+=s.rgb*k;w+=k;if(s.a<0.)front+=k;
    }
    gl_FragColor=vec4(sum/w,clamp(front/18.,0.,1.));
  }`)
  // The spin noise is balanced over every 3x3 block, so one small box filter removes it.
  const mFill = pass({map: u(rough.texture), step: u(new T.Vector2())}, `uniform sampler2D map;uniform vec2 step;void main(){vec4 c=vec4(0.);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)c+=texture2D(map,vUv+vec2(x,y)*step);gl_FragColor=c/9.;}`)
  const mDown = pass({map: u(null), pixel: u(new T.Vector2()), first: u(0)}, `uniform sampler2D map;uniform vec2 pixel;uniform float first;
  vec3 s(vec2 o){vec3 c=min(texture2D(map,vUv+o*pixel).rgb,vec3(30.));if(first>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(${n4(bloomFrom[0])},${n4(bloomFrom[1])},l);}return c;}
  void main(){gl_FragColor=vec4((s(vec2(0.))*4.+s(vec2(1.,1.))+s(vec2(-1.,1.))+s(vec2(1.,-1.))+s(vec2(-1.,-1.))+(s(vec2(1.4,0.))+s(vec2(-1.4,0.))+s(vec2(0.,1.4))+s(vec2(0.,-1.4)))*2.)/16.,1.);}`)
  const mUp = pass({map: u(null), base: u(null), pixel: u(new T.Vector2())}, `uniform sampler2D map,base;uniform vec2 pixel;void main(){vec3 c=vec3(0.);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)c+=texture2D(map,vUv+vec2(x,y)*pixel).rgb*(x==0?2.:1.)*(y==0?2.:1.);gl_FragColor=vec4(c/16.*.95+texture2D(base,vUv).rgb,1.);}`)
  const mEnd = pass({held, pixel: common.pixel, beams: u(beams.texture), bokeh: u(bokeh.texture), bloom: u(ups[0].texture), speed: u(0), fade: u(0), exposure: u(1), grey: u(0), glow: u(glow), motion: u(motion.texture), outline: u(0)}, `
  uniform sampler2D held,beams,bokeh,bloom,motion;uniform float outline;uniform vec2 pixel;uniform float speed,fade,exposure,grey,glow;${squeeze}
  // AgX, Troy Sobotka. Polynomial fit by Benjamin Wrensch.
  vec3 agx(vec3 v){
    v=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104)*v;
    v=clamp((log2(max(v,1e-10))+12.47393)/16.5,0.,1.);
    vec3 a=v*v,b=a*a;v=15.5*b*a-40.14*b*v+31.96*b-6.868*a*v+.4298*a+.1191*v-.00232;
    float l=dot(v,vec3(.2126,.7152,.0722));v=pow(max(v,0.),vec3(1.22,1.24,1.27));v=l+1.32*(v-l);
    v=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116)*v;
    return clamp(v,0.,1.);
  }
  void main(){
    vec2 p=vUv-.5;float r=dot(p,p);vec2 q=vUv;
    vec4 own=texture2D(held,q);float b=own.a/BLUR;
    vec3 round=(texture2D(held,q+vec2(pixel.x,0.)).rgb+texture2D(held,q-vec2(pixel.x,0.)).rgb+texture2D(held,q+vec2(0.,pixel.y)).rgb+texture2D(held,q-vec2(0.,pixel.y)).rgb)*.25;
    vec3 sharp=opened(clamp(own.rgb+(own.rgb-round)*.22,0.,.985));
    if(speed>.01){sharp=vec3(0.);for(int i=0;i<8;i++)sharp+=opened(texture2D(held,q-p*speed*float(i)*.0065*smoothstep(.02,.3,r)).rgb);sharp/=8.;}
    sharp+=texture2D(beams,q).r*${HAZE};
    vec4 soft=texture2D(bokeh,q);
    float k=max(smoothstep(.0009,.0028,abs(b)),soft.a);
    vec3 c=mix(sharp,soft.rgb,k)+texture2D(bloom,q).rgb*glow;
    c*=exposure*(1.-.62*smoothstep(.1,.62,r));
    c=agx(c);
    c=mix(c,vec3(dot(c,vec3(.3,.59,.11)))*vec3(1.02,.98,.92),grey);
    c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)*.006; // enough to hide banding, and it stands still
    if(outline>.001){float in0=texture2D(motion,q).a,most=0.,least=1.;for(int i=0;i<12;i++){float a=float(i)*.5236;float m=texture2D(motion,q+vec2(cos(a),sin(a))*pixel*max(1.6,.0026/pixel.y)).a;most=max(most,m);least=min(least,m);}
      float edge=most*(1.-in0);c=mix(c,c*(1.-.25*(1.-most)),outline);c=mix(c,vec3(1.,.85,.54),edge*outline);}
    gl_FragColor=vec4(c*(1.-fade),1.);
  }`)
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), mEnd), post = new T.Scene(), flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  quad.frustumCulled = false; post.add(quad)
  const draw = (material, target) => { quad.material = material; renderer.setRenderTarget(target); renderer.render(post, flat) }
  // A new size empties the canvas. So it only takes it on right before it draws, or the player would see it black.
  let W = 0, H = 0, quality = 1, stale = false, fixed = null, beamsClear = false
  const clearCol = new T.Color()
  function resize() {
    const dpr = fixed ? 1 : Math.min(devicePixelRatio || 1, most) * quality, w = fixed ? fixed[0] : Math.max(2, Math.round(innerWidth * dpr)), h = fixed ? fixed[1] : Math.max(2, Math.round(innerHeight * dpr))
    if (w === W && h === H) return
    W = w; H = h; beamsClear = false; renderer.setSize(w, h, false); frame.setSize(w, h); steady.resize(w, h); motion.setSize(w, h)
    const hw = w >> 1, hh = h >> 1
    for (const t of [pre, rough, bokeh, beams, beams2]) t.setSize(hw, hh)
    mips.forEach((t, i) => t.setSize(Math.max(1, w >> i + 2), Math.max(1, h >> i + 2))); ups.forEach((t, i) => t.setSize(Math.max(1, w >> i + 2), Math.max(1, h >> i + 2)))
    common.pixel.value.set(1 / w, 1 / h); mBokeh.uniforms.ratio.value = h / w
    camera.aspect = w / h; camera.updateProjectionMatrix()
  }
  const fit = () => { if (stale) { stale = false; resize() } }
  resize(); addEventListener('resize', () => { stale = true })
  function render({time, near, far, aperture = 1, speed = 0, fade = 0, exposure = 1, grey = 0, animal = null, mist = 1, outline = 0}) {
    fit()
    renderer.info.reset()
    common.time.value = time; common.sharp.value.set(near, far); common.aperture.value = aperture
    steady.nudge(W, H); renderer.setRenderTarget(frame); renderer.render(scene, camera)
    const b = mBeam.uniforms, hasBeams = Boolean(sun?.shadow.map && mist > 0)
    if (hasBeams) {
      b.mist.value = mist; b.shadowMap.value = sun.shadow.map.texture; b.shadowMatrix.value.copy(sun.shadow.matrix); b.eye.value.copy(camera.position); b.lampAt.value.copy(sun.position); b.sunDir.value.copy(sun.position).sub(sun.target.position).normalize()
      b.inverse.value.copy(camera.matrixWorld).multiply(camera.projectionMatrixInverse)
      draw(mBeam, beams)
      beamsClear = false
    } else if (!beamsClear) {
      const col = renderer.getClearColor(clearCol), a = renderer.getClearAlpha()
      renderer.setRenderTarget(beams); renderer.setClearColor(0, 0); renderer.clear(); renderer.setClearColor(col, a)
      beamsClear = true
    }
    if (animal) { // the part that belongs to the animal
      if (!motionMesh) { motionMesh = new T.Mesh(animal.geometry, mMotion); motionMesh.frustumCulled = false; motionScene.add(motionMesh) }
      mMotion.uniforms.before.value = steady.fresh() ? steady.plain : steady.before.value; mMotion.uniforms.now.value = steady.plain; mMotion.uniforms.depth.value = frame.depthTexture; mMotion.uniforms.px.value.set(1 / W, 1 / H)
    }
    renderer.setClearColor(0, 0); renderer.setRenderTarget(motion); renderer.clear(); if (animal) renderer.render(motionScene, camera)
    steady.blend(draw, motion.texture); held.value = steady.texture()
    if (hasBeams) { mSoft.uniforms.map.value = beams.texture; mSoft.uniforms.step.value.set(2 / W, 0); draw(mSoft, beams2)
    mSoft.uniforms.map.value = beams2.texture; mSoft.uniforms.step.value.set(0, 2 / H); draw(mSoft, beams) }
    draw(mPre, pre); draw(mBokeh, rough); mFill.uniforms.step.value.set(1 / rough.width, 1 / rough.height); draw(mFill, bokeh)
    let from = pre
    mips.forEach((t, i) => { mDown.uniforms.map.value = from.texture; mDown.uniforms.first.value = i ? 0 : 1; mDown.uniforms.pixel.value.set(1 / from.width, 1 / from.height); draw(mDown, t); from = t })
    for (let i = 3; i >= 0; i--) { mUp.uniforms.map.value = (i === 3 ? mips[4] : ups[i + 1]).texture; mUp.uniforms.base.value = mips[i].texture; const t = mUp.uniforms.map.value.image; mUp.uniforms.pixel.value.set(1 / t.width, 1 / t.height); draw(mUp, ups[i]) }
    Object.assign(mEnd.uniforms.speed, {value: speed}); mEnd.uniforms.fade.value = fade; mEnd.uniforms.exposure.value = exposure; mEnd.uniforms.grey.value = grey; mEnd.uniforms.outline.value = outline
    draw(mEnd, null)
  }
  // Shaders are built by the graphics card in the background, so the picture never stands still for them.
  // Asked for one by one while drawing, they hold everything up for many seconds on a first visit.
  // With `pause` they are handed over a few per frame, so what is already on screen keeps moving.
  // `list`: the things to prepare. With `pause` one after the other, so what is on screen keeps moving.
  async function warm(list, {pause = null, passes: also = true} = {}) {
    const had = new Set(renderer.info.programs), into = (t, job) => { const was = renderer.getRenderTarget(); renderer.setRenderTarget(t); job(); renderer.setRenderTarget(was) }, seen = new Set(); let start = performance.now()
    for (const o of list) { if (!o.material || seen.has(o.material) && !o.isSkinnedMesh && !o.isInstancedMesh) continue; seen.add(o.material); into(frame, () => renderer.compile(o, camera, scene)); if (pause && performance.now() - start > 6) { await pause(); start = performance.now() } }
    if (also) { const kinds = new T.Group(); for (const m of passes) if (m !== mEnd) kinds.add(new T.Mesh(quad.geometry, m)); into(frame, () => renderer.compile(kinds, flat)); into(null, () => renderer.compile(new T.Mesh(quad.geometry, mEnd), flat)) }
    while (renderer.info.programs.some(p => !had.has(p) && !p.isReady())) await new Promise(r => setTimeout(r, 30))
  }
  // The first time something is drawn it costs far more than ever after. So each thing is drawn once
  // where nobody sees it, one per frame, before any of it is shown. `shadows` draws the shadow it throws on the way, too.
  async function rehearse(things, lights, sky, pause, {tell = () => {}, shadows = false} = {}) {
    const eye = camera.clone(), all = lights, spot = new T.WebGLRenderTarget(4, 4, {type: T.HalfFloatType, samples: frame.samples, resolveDepthBuffer: false}), plain = new T.WebGLRenderTarget(4, 4, {type: T.HalfFloatType})
    const bare = scene.background, auto = renderer.shadowMap.autoUpdate, target = renderer.getRenderTarget()
    eye.layers.set(5); for (const l of all) l.layers.enable(5)
    let start = performance.now()
    try {
      for (const o of things) for (const t of [spot, plain]) {
        const culled = o.frustumCulled, count = o.count, up = []; for (let p = o; p && p !== scene; p = p.parent) if (!p.visible) { p.visible = true; up.push(p) }
        o.frustumCulled = false; if (count === 0) o.count = 1; o.layers.enable(5); renderer.shadowMap.autoUpdate = shadows; scene.background = sky
        try { renderer.setRenderTarget(t); renderer.render(scene, eye) } finally { renderer.setRenderTarget(target); renderer.shadowMap.autoUpdate = auto; scene.background = bare; for (const p of up) p.visible = false; o.frustumCulled = culled; if (count === 0) o.count = 0; o.layers.disable(5) }
        if (t === plain) tell(); if (performance.now() - start > 8) { await pause(); start = performance.now() }
      }
    } finally { for (const l of all) l.layers.disable(5); spot.dispose(); plain.dispose() }
  }
  // Hold the frame rate by moving resolution in small steps.
  const pace = createPace()
  function adapt(ms) { const q = pace(ms); if (q !== quality) { quality = q; stale = true } }
  // The size is asked for on the way to a render(), so a new one is taken on here already.
  return {passes, renderer, samples, render, adapt, warm, rehearse, forget() { beamsClear = false; steady.forget() }, size: () => { fit(); return [W, H] }, quality: () => quality, hold(w, h) { fixed = [w, h]; stale = true; steady.forget() }}
}
