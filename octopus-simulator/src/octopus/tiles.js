// Two small pictures that repeat, worked out once on the graphics card: the colour cells with their bumps, and the
// larger blotches. Skin, stone and water all read from them.
import * as T from 'three'
const NOISE = `
vec2 h2(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return fract(sin(p)*43758.5453);}
float h1(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453);}
float vn(vec2 p,float n){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h1(mod(i,n)),h1(mod(i+vec2(1,0),n)),f.x),mix(h1(mod(i+vec2(0,1),n)),h1(mod(i+vec2(1,1),n)),f.x),f.y);}
float fbm(vec2 p,float n){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p,n);p=p*2.+17.;n*=2.;a*=.5;}return s;}
vec4 cells(vec2 p,float n){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;vec2 id=vec2(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(x,y),c=mod(i+o,n),q=o+.12+.76*h2(c)-f;float d=dot(q,q);if(d<a){b=a;a=d;id=c;}else b=min(b,d);}return vec4(sqrt(a),sqrt(b),h1(id+3.7),h1(id+11.1));}`
export function createTiles(renderer) {
  const make = (size, body) => {
    const t = new T.WebGLRenderTarget(size, size, {generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, depthBuffer: false, anisotropy: 4})
    const draw = () => {
      const m = new T.ShaderMaterial({vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 vUv;${NOISE}\nvoid main(){${body}}`, depthTest: false})
      const g = new T.PlaneGeometry(2, 2), s = new T.Scene(), q = new T.Mesh(g, m), cam = new T.Camera()
      q.frustumCulled = false; s.add(q)
      const was = renderer.getRenderTarget(); renderer.setRenderTarget(t); renderer.render(s, cam); renderer.setRenderTarget(was)
      m.dispose(); g.dispose()
    }
    draw()
    return {texture: t.texture, draw}
  }
  // r: distance to the middle of a large colour cell, g: which cell, b: the same for the small ones, a: height of the skin
  const cells = make(512, `vec2 w=vec2(fbm(vUv*8.,8.),fbm(vUv*8.+5.,8.))-.5;vec4 a=cells(vUv*26.+w*1.2,26.),b=cells(vUv*47.+w,47.),c=cells(vUv*15.+w*1.6,15.);
      float bump=(1.-smoothstep(0.,.75,c.x))*(.35+.65*c.z)*.55+(1.-smoothstep(0.,.8,a.x))*.22+fbm(vUv*20.,20.)*.3;gl_FragColor=vec4(a.x*.9,a.z,b.x*.9,bump);`)
  // r: clouds, g: a net of thin lines, b: loose round spots, a: finer clouds
  const cloud = make(512, `vec2 w=vec2(fbm(vUv*4.,4.),fbm(vUv*4.+9.,4.))-.5;vec4 a=cells(vUv*9.+w*1.8,9.),b=cells(vUv*7.+w,7.);
      gl_FragColor=vec4(smoothstep(.2,.8,fbm(vUv*4.+w,4.)),1.-smoothstep(.02,.22,a.y-a.x),(1.-smoothstep(.12,.34,b.x))*step(.45,b.z),smoothstep(.2,.8,fbm(vUv*13.,13.)));`)
  return {
    cells: cells.texture,
    cloud: cloud.texture,
    redraw() { cells.draw(); cloud.draw() }
  }
}
