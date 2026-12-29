import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createPlayer,createRig} from '../src/player.js'
import {field} from '../src/light.js'

test('the generated cat has the study skeleton, without clip playback',()=>{
  const cat=createRig(), bones=[]
  cat.traverse(o=>{if(o.isBone)bones.push(o.name)})
  assert.equal(new Set(bones).size,43)
  assert.equal(cat.getObjectByName('TailBase').parent.name,'Pelvis')
  assert.equal(cat.getObjectByName('TailTip').parent.name,'Tail10')
  for(const side of ['Left','Right']){
    assert.equal(cat.getObjectByName('Hind'+side+'Paw').parent.name,'Hind'+side+'Hock')
    assert.equal(cat.getObjectByName('Front'+side+'Upper').parent.name,'Chest')
  }
  assert.equal(cat.animations.length,0)
})

test('undercoat, groom and shadow roots stay aligned when the skeleton moves',async()=>{
  const scene=new T.Scene(), renderer={capabilities:{getMaxAnisotropy:()=>16}}
  const player=await createPlayer(scene,renderer,true,()=>{})
  const cat=player.cat
  const g={p:new T.Vector3(.3,0,.5),pitch:0,yaw:.5,crouch:0,mode:'walk',time:1,pace:1.1}
  player.dress('orange')
  for(let j=0;j<45;j++){
    g.time+=1/120
    g.p.z-=.008
    player.update(g,1/120)
  }
  scene.updateMatrixWorld(true)
  player.show(true)
  const a=new T.Vector3(),b=new T.Vector3()
  for(const name of ['Mantle','Brush']){
    const skin=cat.getObjectByName(name), strands=cat.getObjectByName(name+' locks')
    const rig=strands.material.uniforms.coatRig.value
    assert.equal(rig,strands.customDepthMaterial.uniforms.coatRig.value)
    const attrs=skin.geometry.attributes
    for(let i=0;i<attrs.position.count;i+=17){
      const j=attrs.skinIndex.getX(i)
      a.fromBufferAttribute(attrs.position,i).applyMatrix4(rig[j])
      b.fromBufferAttribute(attrs.position,i).applyMatrix4(rig[j+1])
      a.lerp(b,attrs.skinWeight.getY(i))
      skin.getVertexPosition(i,b)
      assert.ok(a.distanceTo(b)<1e-4)
    }
    for(const map of ['map','normalMap','roughnessMap']){
      const t=skin.material[map]
      assert.equal(t.image.width,1024)
      assert.equal(t.image.height,1024)
      assert.equal(t.anisotropy,16)
      assert.equal(t.colorSpace,map==='map'?T.SRGBColorSpace:T.NoColorSpace)
    }
  }
  const tint=cat.getObjectByName('Brush locks').geometry.attributes.tintB
  const before=tint.getX(0)
  player.dress('black')
  assert.notEqual(tint.getX(0),before)
  assert.equal(field.playerBody.value.w,1)
  player.show(false)
  assert.equal(field.playerBody.value.w,0)
})
