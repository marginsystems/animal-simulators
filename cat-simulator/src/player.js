import * as T from 'three'
import {undercoat,coatFor} from './pelt.js'
import {createPlayerLegs} from './player-legs.js'
import {createStride} from './stride.js'
import {createPredictor, jumpPhase} from '../motion/predict.js'
import {field} from './light.js'
import {clamp, damp, ss} from './util.js'

const tau = 2 * Math.PI
const length = .355 / 11
const spineNames = ['Pelvis','Lumbar','Back','Body','Thorax','Withers','Chest']
const tailNames = ['TailBase', ...Array.from({length:10}, (_, i) => 'Tail' + String(i+1).padStart(2,'0'))]

// Same joint hierarchy as the three-cat study. No reference mesh or clips.
export function createRig(){
  const rig=new T.Group()
  function joint(parent,name){
    const node=new T.Bone()
    node.name=name
    parent.add(node)
    return node
  }
  const chain=(base,names)=>names.reduce(joint,base)
  const root=joint(rig,'Root'), pelvis=joint(root,'Pelvis')
  const chest=chain(pelvis,spineNames.slice(1))
  const head=chain(chest,['Neck','Head'])
  for(const n of ['EarLeft','LidLeft','EarRight','LidRight','NoseSocket'])joint(head,n)
  chain(pelvis,[...tailNames,'TailTip']).position.z=-length
  for(const side of ['Left','Right']){
    chain(chest,['Upper','Lower','Wrist','Paw'].map(s=>'Front'+side+s))
    chain(pelvis,['Upper','Lower','Hock','Paw'].map(s=>'Hind'+side+s))
  }
  return rig
}

export async function createPlayer(scene,renderer,phone,tick) {
  const cat=createRig()
  const get = name => cat.getObjectByName(name)
  const root = get('Root'), spine = spineNames.map(get), tail = tailNames.map(get)
  const neck = get('Neck'), head = get('Head')
  const maps=undercoat(renderer)
  await tick()
  const coat=coatFor(cat,spine,head,[...tail,get('TailTip')],maps,phone)
  await tick()
  const legs=createPlayerLegs(cat,{phone,maps})
  let current
  function dress(name){
    if(current===name)return
    coat.dress(name)
    legs.dress(name)
    current=name
  }
  root.position.set(0,0,0)
  root.quaternion.identity()
  const predict = createPredictor(), stride = createStride(cat)
  const q = new T.Quaternion(), prev = new T.Quaternion(), euler = new T.Euler()
  const last = new T.Vector3(), p = new T.Vector3(), hip = new T.Vector3()
  const limb = {}, bend = new Float32Array(tail.length)
  let phase=.25, speed=0, turn=0, yaw=0, seen=false
  const paws = ['FrontLeft','FrontRight','HindLeft','HindRight'].map(s => get(s+'Paw'))
  function show(on) {
    cat.visible = on
    const body = field.playerBody.value
    body.w = on ? 1 : 0
    if (on) {
      coat.pose()
      body.set(cat.position.x,cat.position.y,cat.position.z,1)
      for (let i=0;i<paws.length;i++) field.playerFeet.value[i].setFromMatrixPosition(paws[i].matrixWorld)
    }
  }
  const player = {cat, calls:0, update, dress, show, pieces:[...coat.pieces,...legs.pieces], reset() { seen=false; phase=.25; speed=0; turn=0 }}
  cat.visible=false
  scene.add(cat)

  // Each joint is described in the cat's local frame. Only the transform
  // relative to its parent is stored on the skinned skeleton.
  function joint(bone, x, y, z, pitch, heading=0, roll=0) {
    bone.position.copy(p.set(x,y,z).sub(last)).applyQuaternion(prev.invert())
    last.set(x,y,z)
    q.setFromEuler(euler.set(pitch,heading,roll,'YXZ'))
    bone.quaternion.multiplyQuaternions(prev,q)
    prev.copy(q)
  }

  function update(g, dt) {
    const event = jumpPhase(g), moving = g.mode==='walk' && !g.launch ? g.pace || 0 : 0
    if (!seen) yaw = g.yaw
    cat.position.copy(g.p)
    cat.rotation.y = g.yaw + Math.PI
    const dy = g.yaw-yaw
    turn = damp(turn,clamp(Math.atan2(Math.sin(dy),Math.cos(dy))/Math.max(dt,.001),-3,3),9,dt)
    yaw = g.yaw
    speed = damp(speed,moving,12,dt)
    if (moving>.065) phase = (phase + dt*moving/(.44*clamp(g.strideScale || 1,.26,1.08)))%1
    const y = predict(speed,phase,event)
    player.calls++
    const crouch = clamp(g.crouch||0,0,1.2), amount = ss(.02,.95,speed)
    const beat = Math.sin(tau*phase)*amount
    const bounce = .004*Math.cos(2*tau*phase)*amount+.0018*Math.sin(g.time*3)
    const hy = clamp(.229 + .52*(y[0]-.21),.181,.249)-.052*crouch+bounce
    const sy = clamp(.226 + .55*(y[1]-.20),.180,.242)-.059*crouch+bounce
    const arch = clamp(y[2],.005,.046)
    const half = .156 + (g.mode==='air'?.016:0) - .012*crouch
    last.set(0,0,0);prev.identity()
    for (let i=0;i<spine.length;i++) {
      const t = i/6, u = t*2-1
      const slope = Math.atan2((hy-sy)*.5 + 2*arch*u,half)
      joint(spine[i],-.010*beat*u,hy+(sy-hy)*t+arch*(1-u*u),u*half,slope,-.052*beat-.032*turn*u,.028*beat*u)
      if (i===0) hip.copy(last)
    }
    const pitch = clamp(.62*y[3]-.52*g.pitch,-.32,.68)
    joint(neck,-.01*beat,sy+.018,half+.002,pitch*.6)
    joint(head,-.01*beat+.008*turn,sy+.083-.046*pitch,half+.098,pitch,turn*.09,-.018*beat)

    last.copy(hip);prev.copy(spine[0].quaternion)
    // Infer segment tangents, then carry the bend down a constant-length
    // chain. Near the floor, rotate the tangent up instead of shrinking it.
    p.set(hip.x,hip.y+.047,hip.z-.075)
    for(let i=0;i<tail.length;i++){
      const target = clamp(Math.atan2(y[16+i],y[5+i]),-1.35,2.34)
      bend[i] = seen ? damp(bend[i],target,24-i*.85,dt) : target
      const a = Math.max(bend[i],Math.asin(clamp((.055-p.y)/length,-1,1)))
      const side = -.145*turn + .18*Math.sin(g.time*3-i*.19) + .12*amount*Math.sin(tau*phase-i*.17)
      joint(tail[i],p.x,p.y,p.z,a,side)
      p.set(0,0,-length).applyQuaternion(prev).add(last)
    }
    limb.reset=!seen
    limb.lift=clamp(.022+.58*y[4],.025,.062)
    limb.duty=.67-.126*amount
    limb.tuck=clamp(y[4]*9+.18,.16,1)
    stride(g,dt,phase,moving,limb)
    legs.update(g)
    seen=true
  }
  return player
}
