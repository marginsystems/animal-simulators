// Holds the picture still. Hairs, silk and far edges are finer than a pixel, so any single frame can only
// guess at them and guesses differently each time. Here the lens is nudged by a fraction of a pixel every
// frame, and each new frame is blended into the ones before it, each point carried from where it was. A point of the
// room has only been left behind by the camera. A point of the cat has moved by itself as well, with the piece it is on.
import * as T from 'three'

export const PARTS = 16
const HALTON = Array.from({length: 16}, (_, i) => [2, 3].map(b => { let f = 1, r = 0, n = i + 1; while (n) { f /= b; r += f * (n % b); n = Math.floor(n / b) } return r - .5 }))
// Colours are squeezed below one before they are averaged, so one glint cannot outweigh its neighbours.
export const squeeze = `
vec3 squeezed(vec3 c){if(!(c.r+c.g+c.b<1e6))c=vec3(0.);c=clamp(c,0.,64.);return c/(1.+max(c.r,max(c.g,c.b)));}
vec3 opened(vec3 c){c=max(c,0.);return c/max(1.-max(c.r,max(c.g,c.b)),.0154);}
const float BLUR=50.;`

export function createSteady(pass, frame, common, camera, coc, zfn) {
  const u = value => ({value}), make = () => new T.WebGLRenderTarget(4, 4, {type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false})
  let now = make(), past = make(), count = 0, turn = 0
  const list = make => Array.from({length: PARTS}, make), was = list(() => new T.Matrix4()), v = new T.Vector3(), m = new T.Matrix4()
  const uniforms = {...common, past: u(null), inverse: u(new T.Matrix4()), before: u(new T.Matrix4()), view: u(new T.Matrix4()), nudge: u(new T.Vector2()), keep: u(0), parts: u(0), partA: u(list(() => new T.Vector4())), partB: u(list(() => new T.Vector3())), moved: u(list(() => new T.Matrix4()))}
  const material = pass(uniforms, `
  uniform sampler2D frame,depth,past,shade;uniform vec2 pixel,nudge;uniform mat4 inverse,before,view;uniform float keep;uniform int parts;
  uniform vec4 partA[${PARTS}];uniform vec3 partB[${PARTS}];uniform mat4 moved[${PARTS}];${squeeze}${coc}${zfn}
  vec3 split(vec3 c){return vec3(dot(c,vec3(.25,.5,.25)),(c.r-c.b)*.5,dot(c,vec3(-.25,.5,-.25)));}
  vec3 joined(vec3 c){float t=c.x-c.z;return vec3(t+c.y,c.x+c.z,t-c.y);}
  vec4 earlier(vec2 uv){ // a sharp look-up between pixels: Catmull-Rom in five taps
    vec2 at=uv/pixel,mid=floor(at-.5)+.5,f=at-mid,a=f*(-.5+f*(1.-.5*f)),b=1.+f*f*(-2.5+1.5*f),c=f*(.5+f*(2.-1.5*f)),d=f*f*(-.5+.5*f),bc=b+c;
    vec2 p0=(mid-1.)*pixel,p1=(mid+c/bc)*pixel,p2=(mid+2.)*pixel;
    vec4 s=texture2D(past,vec2(p1.x,p0.y))*bc.x*a.y+texture2D(past,vec2(p0.x,p1.y))*a.x*bc.y+texture2D(past,p1)*bc.x*bc.y+texture2D(past,vec2(p2.x,p1.y))*d.x*bc.y+texture2D(past,vec2(p1.x,p2.y))*bc.x*d.y;
    return s/(bc.x*a.y+a.x*bc.y+bc.x*bc.y+d.x*bc.y+bc.x*d.y);
  }
  void main(){
    vec3 sum=vec3(0.),mean=vec3(0.),square=vec3(0.),least=vec3(9.),most=vec3(-9.);float weight=0.,front=2.,low=9.,high=-9.,own=0.;vec2 lead=vec2(0.);
    for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
      vec2 o=vec2(x,y),q=vUv+o*pixel;vec3 c=texture2D(frame,q).rgb;float lum=max(c.r,max(c.g,c.b));c=split(squeezed(c*mix(texture2D(shade,q).r,1.,smoothstep(.5,2.,lum))));
      vec2 d=o-nudge;float w=exp(-2.3*dot(d,d));sum+=c*w;weight+=w;mean+=c;square+=c*c;least=min(least,c);most=max(most,c);
      // What is nearest is looked for two pixels out. One is not enough beside fur: a hair can colour a pixel and leave no depth there.
      if((x+y&1)==0){q=vUv+o*2.*pixel;float z=texture2D(depth,q).x,b=blurOf(metres(z))*BLUR;low=min(low,b);high=max(high,b);if(x==0&&y==0)own=b;if(z<front){front=z;lead=q;}}
    }
    sum/=weight;mean/=9.;vec3 spread=sqrt(max(square/9.-mean*mean,0.));
    vec4 w=inverse*vec4(lead*2.-1.,front*2.-1.,1.);vec3 p=w.xyz/w.w,from=p;float loose=1.7;
    // On the cat: find the piece this point belongs to and undo that piece's own movement. Between two pieces it goes with both.
    float best=1.,next=1.;int who=-1,also=-1;
    for(int i=0;i<parts;i++){vec3 a=partA[i].xyz,ab=partB[i]-a,ap=p-a;float d=length(ap-ab*clamp(dot(ap,ab)/dot(ab,ab),0.,1.))/partA[i].w;if(d<best){next=best;also=who;best=d;who=i;}else if(d<next){next=d;also=i;}}
    if(who>=0){from=(moved[who]*vec4(p,1.)).xyz;if(also>=0)from=mix((moved[also]*vec4(p,1.)).xyz,from,min(1.,.5+(next-best)*1.6));loose=2.2;}
    vec4 a=view*vec4(p,1.),b=before*vec4(from,1.);vec2 uv=vUv-(a.xy/a.w-b.xy/b.w)*.5;
    float k=b.w>0.&&uv.x>0.&&uv.y>0.&&uv.x<1.&&uv.y<1.?keep:0.;
    // A point that was beside the lens has no place in the picture before. Asking for it gives no number, and no number
    // times nothing is still no number: one such pixel would eat its neighbours, frame by frame, as a growing black square.
    if(!(k>0.)){k=0.;uv=vUv;}
    vec4 old=earlier(uv);if(!(abs(old.r)+abs(old.g)+abs(old.b)+abs(old.a)<1e6)){old=vec4(0.);k=0.;}vec3 h=split(old.rgb);
    // What was there before may only differ from what is there now as far as the neighbours differ.
    vec3 away=h-mean,reach=abs(away)/(spread*loose+.002);float far=max(reach.x,max(reach.y,reach.z));if(far>1.)h=mean+away/far;
    // The sharp look-up swings past a hard edge, darker than dark and brighter than bright. Left in, it adds up to a dotted outline.
    h=clamp(h,least,most);
    // A leg that moves across the picture leaves bits of table in what was there before, and those would stand around it
    // as loose dots. There the past counts for less, and the neighbours stand in for the frames that are missing.
    float loss=(who>=0?1.:.8)*clamp((far-1.6)*.6,0.,1.);k*=1.-.62*loss;sum=mix(sum,mean,.7*loss);
    gl_FragColor=vec4(joined(mix(sum,h,k)),mix(own,clamp(old.a,low,high),k));
  }`)
  const plain = new T.Matrix4(), clean = new T.Matrix4()
  return {
    texture: () => now.texture,
    forget() { count = 0 },
    resize(w, h) { now.setSize(w, h); past.setSize(w, h); count = 0 },
    nudge(w, h) {
      const [x, y] = HALTON[turn = (turn + 1) % 16]; clean.copy(camera.projectionMatrix); plain.multiplyMatrices(clean, camera.matrixWorldInverse)
      camera.projectionMatrix.elements[8] -= x * 2 / w; camera.projectionMatrix.elements[9] -= y * 2 / h; camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); uniforms.nudge.value.set(x, y)
    },
    blend(draw, pieces) {
      uniforms.inverse.value.copy(camera.matrixWorld).multiply(camera.projectionMatrixInverse); uniforms.view.value.copy(plain)
      if (!count) uniforms.before.value.copy(plain)
      let n = 0
      pieces.forEach(({at, seen, a, b, r}, i) => {
        const w = at(); if (!count) was[i].copy(w)
        if (seen()) { v.copy(a).applyMatrix4(w); uniforms.partA.value[n].set(v.x, v.y, v.z, r * Math.hypot(w.elements[0], w.elements[1], w.elements[2])); uniforms.partB.value[n].copy(b).applyMatrix4(w); uniforms.moved.value[n++].copy(was[i]).multiply(m.copy(w).invert()) }
        was[i].copy(w)
      })
      uniforms.parts.value = n
      const next = past; past = now; now = next
      uniforms.past.value = past.texture; uniforms.keep.value = Math.min(.93, count / (count + 1)); draw(material, now); count++
      uniforms.before.value.copy(plain); camera.projectionMatrix.copy(clean); camera.projectionMatrixInverse.copy(clean).invert()
    }
  }
}
