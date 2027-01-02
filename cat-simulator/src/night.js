// Greg Zaal's Moonlit Golf (Poly Haven, CC0). See public/skies/moonlit_golf/sky.json.
// The sky is part of the room so its light passes through the window into the interior
// environment capture. Eyes, ornaments and the waxed floor all see that same window.
// It comes packed, whole and in full size, as blender/sky.py wrote it: .6 MB in place of 28.
import * as T from 'three'

export function windowSky() {
  // Align the photographed moon with the shadow-casting light in main.js.
  // Scaling the elevation before normalising preserves a level horizon.
  const yaw = 2 * Math.PI * (2269.5 / 4096 - .5) - Math.atan2(-6.05, 1.95)
  const height = Math.tan((.5 - 556.5 / 2048) * Math.PI) * Math.hypot(6.05, 1.95) / 4.7
  const c = Math.cos(yaw), s = Math.sin(yaw)
  const fallback = new T.DataTexture(new Uint8Array(4), 1, 1)
  fallback.needsUpdate = true
  const uniforms = {
    orientation: {value: new T.Matrix3().set(c, 0, -s, 0, height, 0, s, 0, c)},
    panorama: {value: fallback},
    photo: {value: 0},
    power: {value: 1}
  }
  const night = new T.Mesh(new T.BoxGeometry(2, 2, 2), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, uniforms,
    vertexShader: `
      uniform mat3 orientation;
      varying vec3 ray;
      void main(){
        ray=orientation*position;
        // The camera turns but never moves closer to the moon.
        gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;
      }`,
    fragmentShader: `
      #include <common>
      uniform sampler2D panorama;
      uniform float power,photo;
      varying vec3 ray;
      // The inverse of the curve in blender/sky.py. The brightest value it can hold is 65, which is the moon.
      vec3 unpack(vec3 c){c=min(pow(c,vec3(2.2)),.9977);return .15*c/(1.-c);}
      void main(){
        vec2 uv=equirectUv(normalize(ray));
        // Keep the mip level continuous across the panorama seam.
        vec2 dx=dFdx(uv),dy=dFdy(uv);
        dx.x-=floor(dx.x+.5);
        dy.x-=floor(dy.x+.5);
        vec3 sky=unpack(textureGrad(panorama,vec2(uv.x,1.-uv.y),dx*vec2(1.,-1.),dy*vec2(1.,-1.)).rgb)*vec3(.85,1.5,2.6);
        // Until the photograph is there, a plain blue night over snow.
        vec3 plain=mix(vec3(.085,.13,.21),mix(vec3(.05,.10,.20),vec3(.03,.06,.16),uv.y*2.-1.),smoothstep(.495,.505,uv.y));
        sky=mix(plain,sky,photo);
        gl_FragColor=vec4(min(sky,vec3(64.))*power,1.);
      }`
  }))
  night.frustumCulled = false
  night.renderOrder = 1000
  // The start never waits for this, and neither does the page's load event, which an image element would hold back.
  // Whoever calls hang() decides when: handing a picture this size to the graphics card takes a moment, which nobody
  // should feel in the middle of a round.
  const load = () => fetch('./skies/moonlit_golf/moonlit_golf_4k.webp').then(r => r.blob()).then(b => createImageBitmap(b)).then(image => {
    if (image.width !== 4096 || image.height !== 2048) { image.close?.(); throw new Error('Expected the full 4096 × 2048 panorama') }
    const texture = new T.Texture(image)
    texture.flipY = false // it has no effect on a bitmap, so the shader reads the picture upside down
    texture.wrapS = T.RepeatWrapping
    texture.onUpdate = () => { texture.onUpdate = null; image.close?.() }
    texture.needsUpdate = true
    return texture
  }).catch(error => console.warn('Window panorama unavailable', error))
  const photograph = load()
  const hang = texture => {
    const prev = uniforms.panorama.value
    uniforms.panorama.value = texture
    uniforms.photo.value = 1
    if (prev && prev !== fallback && prev !== texture) { prev.image?.close?.(); prev.dispose() }
  }
  const reload = (lost = false) => {
    const prev = uniforms.panorama.value
    uniforms.panorama.value = fallback
    uniforms.photo.value = 0
    if (prev && prev !== fallback) { prev.image?.close?.(); if (!lost) prev.dispose() }
    return load().then(texture => { if (texture) hang(texture); return texture })
  }
  return {night, photograph, hang, reload}
}
