// The walking cat. Rest coordinates here and in the portrait groom are centimetres.
// The coat belongs to the skin, even when the back arches and the tail curls.
import * as T from 'three'
import {mesh, egg, melt, limb, scatter} from './sdf.js'
import {fur} from './fur.js'
import {lit} from './light.js'
import {COATS, dyer} from './coats.js'
import {V, dice, noise3, ss, mix, clamp} from './util.js'

const cm = new T.Matrix4().makeScale(.01,.01,.01)
const toCm = new T.Matrix4().makeScale(100,100,100)
const tailStep = 35.5 / 11

// Fine directional grain in the undercoat between locks. Reuse the maps
// on the legs. Colour is sRGB, normals and roughness are linear.
export function undercoat(renderer) {
  const size=1024, n=size*size, random=dice(982)
  const color=new Uint8ClampedArray(n*4), normal=new Uint8ClampedArray(n*4)
  const rough=new Uint8ClampedArray(n*2), height=new Float32Array(n)
  for(let x=0;x<size;x++){
    let grain=.5
    for(let y=-64;y<size;y++){
      grain=.86*grain+.14*random()
      if(y<0)continue
      const i=y*size+x, k=i*4, t=random()
      height[i]=grain*1.6+t*.18
      color[k]=color[k+1]=color[k+2]=186+grain*83+t*18
      rough[i*2+1]=156+grain*88+t*28
      normal[k+3]=color[k+3]=255
    }
  }
  for(let i=0;i<n;i++){
    const dx=height[(i-1)&(n-1)]-height[(i+1)&(n-1)]
    const dy=height[(i-size)&(n-1)]-height[(i+size)&(n-1)]
    const a=127/Math.sqrt(1+dx*dx+dy*dy)
    normal[i*4]=128+dx*a;normal[i*4+1]=128+dy*a;normal[i*4+2]=128+a
  }
  function map(data,srgb=false,format=T.RGBAFormat){
    const t=new T.DataTexture(new Uint8Array(data.buffer),size,size,format)
    t.colorSpace=srgb ? T.SRGBColorSpace : T.NoColorSpace
    t.wrapS=t.wrapT=T.RepeatWrapping
    t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter
    t.generateMipmaps=true;t.needsUpdate=true
    t.anisotropy=Math.min(16,renderer.capabilities.getMaxAnisotropy())
    return t
  }
  return {map:map(color,true),normalMap:map(normal),roughnessMap:map(rough,false,T.RGFormat)}
}

function trunk(x,y,z){
  // Rump, tucked waist, rib cage, shoulder blades and the ruff below the cheeks.
  const X=Math.abs(x)
  let d=egg(x,y+.5,z+13.6,8.45,8.35,10)
  d=melt(d,egg(x,y+.65,z+3,6.72,7.87,13.5),2.45)
  d=melt(d,egg(x,y+1.1,z-8,7.6,9.15,13.8),2.45)
  d=melt(d,egg(x,y+.3,z-15,7.1,8.65,8.5),2.55)
  d=melt(d,limb(x,y,z,0,1.8,14,0,6.8,22.8,6.9,6.2),2.5)
  d=melt(d,egg(X-4.35,y-1.5,z-13,3.6,6.5,6.5),2.6)
  return d
}
function plume(x,y,z){
  const s=clamp(-z/35.5,0,1)
  return Math.hypot(x,y,z+35.5*s)-(1.85-.65*s-.35*ss(.8,1,s))
}

// Each vertex and each hair root share the same two adjacent bones.
// Store one palette in centimetres for the instanced strands. The surface
// below uses Three's standard skinning path, including its shadow passes.
function bind(cat,geometry,hair,joints,rest,coordinate,maps,name){
  const n=joints.length, inverse=rest.map(p=>new T.Matrix4().makeTranslation(-p.x*.01,-p.y*.01,-p.z*.01))
  const skeleton=new T.Skeleton(joints,inverse), mat=lit(new T.MeshStandardMaterial({
    ...maps,vertexColors:true,roughness:.96,normalScale:new T.Vector2(.7,.7)
  }),{key:'undercoat'})
  const skin=new T.SkinnedMesh(geometry,mat)
  skin.name=name;hair.name=name+' locks'
  skin.scale.setScalar(.01);hair.scale.setScalar(.01)
  skin.bind(skeleton,cm)
  skin.castShadow=skin.receiveShadow=true
  skin.frustumCulled=false
  cat.add(skin,hair)
  const pos=geometry.attributes.position, normals=geometry.attributes.normal
  const indices=new T.Uint16BufferAttribute(new Uint16Array(pos.count*4),4)
  const weights=new T.Float32BufferAttribute(new Float32Array(pos.count*4),4)
  const colors=new T.Float32BufferAttribute(new Float32Array(pos.count*3),3)
  const uv=new T.Float32BufferAttribute(new Float32Array(pos.count*2),2)
  const p=V(),q=V(),a=new T.Color(),b=new T.Color()
  for(let i=0;i<pos.count;i++){
    p.fromBufferAttribute(pos,i)
    const s=clamp(coordinate(p),0,n-1), j=Math.min(n-2,Math.floor(s))
    indices.setXYZW(i,j,j+1,0,0);weights.setXYZW(i,1-(s-j),s-j,0,0)
    uv.setXY(i,Math.atan2(p.x,p.y)/(2*Math.PI)+.5,p.z*.028)
  }
  geometry.setAttribute('skinIndex',indices);geometry.setAttribute('skinWeight',weights)
  geometry.setAttribute('color',colors);geometry.setAttribute('uv',uv)
  const roots=hair.geometry.attributes.root, along=new Float32Array(roots.count)
  for(let i=0;i<roots.count;i++)along[i]=clamp(coordinate(p.fromBufferAttribute(roots,i)),0,n-1)
  hair.geometry.setAttribute('along',new T.InstancedBufferAttribute(along,1))
  const palette=joints.map(()=>new T.Matrix4()), local=new T.Matrix4()
  const deform=source=>{
    const m=new T.ShaderMaterial({lights:source.lights,side:T.DoubleSide,
      alphaToCoverage:source.alphaToCoverage,fragmentShader:source.fragmentShader,
      uniforms:{...source.uniforms,coatRig:{value:palette}},
      vertexShader:'attribute float along; uniform mat4 coatRig['+n+'];\n'+source.vertexShader.replace(
        'vec4 world=modelMatrix*vec4(c,1.);',
        'int j=min(int(along),'+(n-2)+');float v=along-float(j);'+
        'mat4 pose=coatRig[j]*(1.-v)+coatRig[j+1]*v;'+
        'c=(pose*vec4(c,1.)).xyz;tangent=mat3(pose)*tangent;nd=mat3(pose)*nd;'+
        'vec4 world=modelMatrix*vec4(c,1.);')})
    return m
  }
  hair.material=deform(hair.material)
  hair.customDepthMaterial=deform(hair.customDepthMaterial)
  return {
    pose(){
      local.copy(cat.matrixWorld).invert().premultiply(toCm)
      for(let j=0;j<n;j++)palette[j].multiplyMatrices(local,joints[j].matrixWorld).multiply(inverse[j]).multiply(cm)
    },
    dye(paint){
      for(let i=0;i<pos.count;i++){
        paint(p.fromBufferAttribute(pos,i),q.fromBufferAttribute(normals,i),.5,a,b)
        colors.setXYZ(i,b.r*.72,b.g*.72,b.b*.72)
      }
      colors.needsUpdate=true
      hair.userData.dye(paint)
    }
  }
}

function bodyDye(name){
  const c=COATS[name], paint=dyer(name)(1), v=V(), tone=new T.Color()
  return (p,n,k,a,b)=>{
    const x=p.x,y=p.y,z=p.z, X=Math.abs(x)
    const rough=noise3(x*.6,y*.51,z*.41)-.5, drift=noise3(x*.18,y*.14,z*.14)-.5
    if(!c.tabby){
      v.set(x,15+.42*z+.34*y,(z-12)*.35-.62*y)
      paint(v,n,k,a,b)
      return
    }
    // Forked, broken mackerel bars fall away from a dark dorsal line.
    const side=ss(8,-5,y), shoulder=ss(8,19,z)
    const arc=.205*z+.54*side+.52*shoulder+Math.sin(.31*z+side*2.6)*.12+drift*.28+rough*.14
    const gap=Math.abs(arc-Math.round(arc))
    const split=ss(.42,.58,noise3(x*.21+31,y*.18,z*.13))*.68
    const bar=ss(.202,.048,Math.min(gap,Math.abs(gap-.36*split)+.048))
    const spine=ss(2.2,.46,X+.78*rough)*ss(2.8,7.2,y)
    const tab=Math.max(spine,bar*(.52+.48*ss(-.36,.32,drift+.06)))
    const bib=ss(-3,-8,y+drift*2)*.7+ss(18,22,z+drift)*ss(6,-1,y)*.7
    const pale=ss(2,-7,y)*.38
    const dark=ss(-6,3,y+drift*4)*clamp(tab*.96+.09+.09*rough,0,1)
    tone.copy(c.base).lerp(c.pale,pale).lerp(c.dark,dark)
    a.copy(tone).lerp(c.pale,.15*(1-dark)).multiplyScalar(.64)
    b.copy(tone).lerp(k<.3 ? c.pale:c.dark,k<.3 ? .35*(1-dark) : ss(.65,.94,k)*.43)
    b.multiplyScalar(1.08+.20*rough)
    const white=clamp(bib*c.bib,0,1)
    b.lerp(c.white,white);a.lerp(tone.copy(c.white).multiplyScalar(.61),white)
  }
}

export function coatFor(cat,spine,head,tail,maps,phone){
  const r=dice(305), comb=V(), loose=V()
  const body=mesh(trunk,[-11,-13,-26],[11,16,31],phone?.54:.37)
  const bush=mesh(plume,[-2.5,-2.5,-37],[2.5,2.5,2.5],phone?.30:.21)
  function groom(g,count,tail){
    return fur(count,hair=>scatter(g,count,r,(p,n)=>{
      const {x,y,z}=p
      const fringe=ss(5,-4,y), ruff=ss(6,20,z)
      const flow=noise3(x*.57,y*.36,z*.22)-.5
      const lock=noise3(x*.92+1,y*.67,z*.44)-.5
      const guard=r()<.067
      const t=clamp(-z/35.5,0,1)
      const length=tail ? 3.7+1.9*ss(0,.38,t)-1.85*ss(.73,1,t) :
        2.65+fringe*.82+ruff*.94+.45*ss(-8,-17,z)
      comb.set(flow*.53,-.11-(tail?.05:.57*fringe),-1)
      comb.addScaledVector(n,-comb.dot(n)).normalize()
      loose.set(lock*.82+r()*.34-.17,flow*.65+r()*.36-.18,lock*.25+r()*.25-.125)
      comb.multiplyScalar(tail?.79:.84+.2*(1-fringe)).add(loose)
      const l=length*(.62+r()*.53+.24*flow)*(guard?1.22:1)
      const width=(tail?.048:.046)*(.66+r()*.68)*(phone?1.43:1)
      hair(p,n,comb,l,width)
    }),r,{least:.22})
  }
  const hair=groom(body,phone?65000:166000,false)
  const brush=groom(bush,phone?21000:52000,true)
  const back=bind(cat,body,hair,[...spine,head],
    [...spine.map((_,i)=>V(0,0,(i-3)*5.2)),V(0,8.3,25.4)],
    p=>p.z<15.6 ? p.z/5.2+3 : 6+ss(15.6,27,p.z)*ss(-5,8,p.y)*.82,maps,'Mantle')
  const train=bind(cat,bush,brush,tail,tail.map((_,i)=>V(0,0,-i*tailStep)),
    p=>-p.z/tailStep,maps,'Brush')
  const piece=(bone,a,b,r)=>({at:()=>bone.matrixWorld,seen:()=>cat.visible,a:V(0,0,a),b:V(0,0,b),r})
  return {
    pieces:[...spine.filter((_,i)=>i%3===0).map(b=>piece(b,-.065,.065,.115)),
      ...tail.filter((_,i)=>i%3===1).map(b=>piece(b,-.064,.035,.063))],
    pose(){back.pose();train.pose()},
    dress(name){
      back.dye(bodyDye(name))
      train.dye(dyer(name)(2,p=>clamp(-p.z/35.5,0,1)))
    }
  }
}
