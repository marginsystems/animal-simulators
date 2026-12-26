// The pads meet the floor in centimetres, as in paws.js. Mirror the impression
// in the shader so both feet keep an upward face and the inside toe always leads.
import * as T from 'three'
import {lit} from './light.js'
import {TOES} from './paws.js'
import {RUG} from './room.js'
import {MAX_PRINTS as LIMIT} from './tracks.js'

const centres = TOES.map(t => {
  // A loaded foot fans out slightly. The two outer pads also press back.
  const outer = Math.abs(t.x) > 1
  return new T.Vector2(t.x * .97 * (outer ? 1.155 : 1.12),
    t.z + t.l - .98 + (outer ? -.04 : .022) - Math.sign(t.x) * .065)
})
const head = `
  flat varying vec4 stamp;
  uniform vec2 toes[4];
  uniform vec4 rugBounds;
  float sheen, film;
  float oval(vec2 q,vec2 r){return (length(q/r)-1.)*min(r.x,r.y);}
  float joinPad(float a,float b,float k){
    float h=max(k-abs(a-b),0.);
    return min(a,b)-.25*h*h/k;
  }
  float pads(vec2 p){
    // The two humps under the toes and the three scallops at the heel.
    vec2 q=vec2(abs(p.x),p.y+.045*p.x);
    float d=oval(q-vec2(.32,-.035),vec2(.408,.41));
    d=joinPad(d,oval(q-vec2(.70,-.64),vec2(.46,.46)),.32);
    d=joinPad(d,oval(q-vec2(0.,-.75),vec2(.47,.48)),.21);
    for(int i=0;i<4;i++){
      vec2 t=p-toes[i];
      t.x+=t.y*toes[i].x*.118;
      t.x*=1.+.16*t.y;
      d=min(d,oval(t,vec2(.348,.448)));
    }
    return d;
  }
  float droplets(vec2 p,float seed){
    float d=3.;
    for(int i=0;i<5;i++){
      vec2 k=vec2(float(i),seed);
      float a=(float(i)+h21(k))*1.257;
      vec2 c=vec2(cos(a),sin(a))*(1.54+.50*h21(k+7.));
      d=min(d,length(p-c)-.035-.075*h21(k+3.));
    }
    return d;
  }`

const colour = `
  vec2 p=vec2(lp.x*stamp.x,-lp.z)*100.;
  float amount=stamp.y,age=stamp.z,seed=stamp.w;
  float rug=step(.006,wp.y);
  vec2 edge=rugBounds.zw-abs(wp.xz-rugBounds.xy);
  float support=mix(1.,smoothstep(0.,.006,min(edge.x,edge.y)),rug);
  // A little fluid wells up at the edges on wood. Wool absorbs it.
  float spread=smoothstep(0.,.18,age);
  float d=pads(p)+.09*(1.-amount)-.032*spread*amount;
  d=min(d,droplets(p,seed)+.22*(1.-amount)+.06*rug);
  float aa=clamp(.58*fwidth(d),.012,.33);
  float pixel=length(fwidth(p));
  float detail=1.-smoothstep(.055,.32,pixel);
  float pressure=mix(.5,vn(p*2.7+seed),1.-smoothstep(.22,.65,pixel));
  float pore=vn(wp.xz*mix(vec2(900.,120.),vec2(220.),rug));
  float tooth=(vn(p*13.+seed)-.5)*.048+(pore-.5)*(.045+.08*rug);
  float edgeD=d-.10*(pressure-.5)+tooth*detail;
  float cover=1.-smoothstep(-aa,aa,edgeD);
  float rim=1.-smoothstep(.015,.11+aa,abs(edgeD));
  // The least-loaded parts of each pad stop transferring first.
  float thin=(1.-amount)*.52+.09*rug;
  float fleck=smoothstep(thin-.17,thin+.18,.68*pressure+.32*mix(.5,pore,detail));
  diffuseColor.a*=support*cover*amount*(.76+.14*pressure+.095*rim)*(.18+.82*fleck)*(1.-.23*rug);
  sheen=(.34+.66*amount)*(1.-.74*rug)*(1.-.56*smoothstep(.5,6.,age));
  film=(1.-smoothstep(-.12,.02,d+tooth))*sheen;
`

// Differentiate the film in view space. The meniscus catches passing lights
// even on a rotated print. Keep derivatives together before cutting the mask.
const bump = `
  vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
  vec3 a=cross(dy,normal),b=cross(normal,dx);
  float det=dot(dx,a);
  vec3 slope=dFdx(film)*a+dFdy(film)*b;
  normal=normalize(normal-.00018*slope*sign(det)/max(abs(det),1e-10));
  if(diffuseColor.a<.001)discard;
`

export function createPrints() {
  const plane = new T.PlaneGeometry(.056, .056).rotateX(-Math.PI / 2)
  const stamp = new T.InstancedBufferAttribute(new Float32Array(4 * LIMIT), 4)
  plane.setAttribute('stampData', stamp.setUsage(T.DynamicDrawUsage))
  const material = lit(new T.MeshStandardMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -.5, polygonOffsetUnits: -2,
    // The lens uses destination alpha to resolve individual hairs.
    blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor,
    blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor
  }), {
    key: 'prints', head, colour, bump, gloss: 'roughnessFactor=.69-.54*sheen+.10*(1.-film);',
    uniforms: {toes: {value: centres}, rugBounds: {value: new T.Vector4(RUG.x, RUG.z, RUG.w, RUG.d)}},
    vertex: 'attribute vec4 stampData;flat varying vec4 stamp;//head\nstamp=stampData;'
  })
  const mesh = new T.InstancedMesh(plane, material, LIMIT)
  const matrix = new T.Matrix4(), tint = new T.Color()
  mesh.setColorAt(0, tint)
  mesh.instanceColor.setUsage(T.DynamicDrawUsage)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.receiveShadow = true
  mesh.frustumCulled = false
  mesh.renderOrder = 1
  mesh.visible = false
  mesh.count = 0
  mesh.userData.update = marks => {
    let n = 0
    for (const {x, y, z, yaw, side, amount, age, colour} of marks) {
      if (amount <= 0) continue
      mesh.setMatrixAt(n, matrix.makeRotationY(yaw).setPosition(x, y, z))
      mesh.setColorAt(n, tint.set(colour))
      // A print's grain stays put when older prints leave the batch.
      stamp.setXYZW(n, side, amount, age, x * 37 + z * 53 + yaw * 3)
      if (++n === LIMIT) break
    }
    mesh.count = n
    mesh.visible = n > 0
    if (n) mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = stamp.needsUpdate = true
  }
  return mesh
}
