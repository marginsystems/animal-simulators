import * as T from 'three'
import {undercoat,coatFor} from './pelt.js'
import {createPlayerLegs} from './player-legs.js'
import {createPlayerTail} from './player-tail.js'
import {createStride,strideLength} from './stride.js'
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
  const head = get('Head')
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
  const pose = createPose(cat)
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
  const player = {cat, calls:0, dress, show, pieces:[...coat.pieces,...legs.pieces], reset:pose.reset,
    update(g,dt) {
      pose.update(g,dt)
      legs.update(g)
      player.calls++
    }}
  cat.visible=false
  scene.add(cat)
  return player
}

// The gameplay rig can also run without a renderer for contact tests.
export function createPose(cat) {
  const get = name => cat.getObjectByName(name)
  const spine = spineNames.map(get), tail = tailNames.map(get)
  const neck = get('Neck'), head = get('Head')
  const predict = createPredictor(), stride = createStride(cat)
  const q = new T.Quaternion(), prev = new T.Quaternion(), euler = new T.Euler()
  const last = new T.Vector3(), p = new T.Vector3(), hip = new T.Vector3()
  const limb = {}, poseTail = createPlayerTail()
  let phase=.25, speed=0, turn=0, yaw=0, glance=0, seen=false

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
    const event = jumpPhase(g), moving = g.mode==='walk' && (!g.launch || g.launch.adjust) ? g.pace || 0 : 0
    const heading = g.bodyYaw ?? g.yaw
    if (!seen) yaw = heading
    cat.position.copy(g.p)
    cat.rotation.y = heading + Math.PI
    const dy = heading-yaw
    turn = damp(turn,clamp(Math.atan2(Math.sin(dy),Math.cos(dy))/Math.max(dt,.001),-3,3),9,dt)
    yaw = heading
    speed = damp(speed,moving,12,dt)
    if (moving>.065) phase = (phase + dt*moving/strideLength(moving))%1
    const y = predict(speed,phase,event)
    const crouch = clamp(g.crouch||0,0,1.2), amount = ss(.02,.95,speed)
    const beat = Math.sin(tau*phase)*amount
    // The learned pose is a reference. Counter-rotate the two girdles
    // over their respective supports and follow the arc of an actual leap.
    const duck = g.duck || 0
    const flight = g.air ? clamp(g.air.at/(g.air.time||.4),0,1) : 0
    const stretch = Math.sin(Math.PI*flight)
    const takeoff = g.launch ? ss(.52,1,g.launch.at/g.launch.time) : 0
    const catchFront = g.landing ? ss(0,.025,g.landing.at)*ss(.14,.05,g.landing.at) : 0
    const move = (g.launch || g.air || g.landing)?.tableMove
    // Raise the chest before the paws hook over the edge. On the way
    // down, reach with the shoulders while the hips trail overhead.
    let tilt = 0
    if (move) {
      const up = move.kind === 'up'
      if (g.launch) tilt = (up ? .28 : -.15)*takeoff
      if (g.air) tilt = up
        ? (.28+.42*ss(0,.17,flight))*ss(.74,.22,flight)
        : -.15-.36*ss(0,.48,flight)+.42*ss(.69,1,flight)
      if (g.landing && !up) tilt = -.09*ss(.13,0,g.landing.at)
    }
    const span = .156 + .022*stretch - .012*crouch
    const slopeY = (move ? span*Math.sin(tilt) : .018*takeoff +
      (g.air ? .018*(1-ss(0,.16,flight))+.032*Math.sin(tau*flight) : 0)) - .012*catchFront
    const bounce = .0045*Math.cos(2*tau*phase)*amount+.0018*Math.sin(g.time*3)
    const hy = clamp(.225+.39*(y[0]-.21),.199,.238)-.053*crouch+bounce-slopeY-.077*duck
    const sy = clamp(.222+.41*(y[1]-.20),.194,.236)-.059*crouch+bounce+slopeY-.079*duck
    const arch = clamp(.65*y[2],.009,.032)*(1-.52*stretch-.55*duck)
    const half = span*Math.cos(tilt)
    last.set(0,0,0);prev.identity()
    for (let i=0;i<spine.length;i++) {
      const t = i/6, u = t*2-1
      const slope = Math.atan2((hy-sy)*.5 + 2*arch*u,half)
      const bend = .011*turn*u*u
      joint(spine[i],-.007*beat*u+bend,hy+(sy-hy)*t+arch*(1-u*u),u*half,
        slope,-.044*beat+.041*turn*u,.036*beat*u-.024*turn*amount)
      if (i===0) hip.copy(last)
    }
    const pitch = clamp(.49*y[3]-.36*g.pitch-.045-.09*stretch+.18*duck-.46*tilt,move?-.40:-.29,.51)
    // A glance is limited to the neck. Keep the head quiet when the player
    // looks back over the cat or checks the landing during flight.
    const focus = g.launch || g.air ? 0 : .36*Math.sin(g.yaw-heading)*(1-amount)
    glance = damp(glance,focus,9,dt)
    const glanceYaw = .122*turn+glance
    const dx = -.003*beat+.011*turn
    joint(neck,dx,sy+.018,half+.002,pitch*.6,glanceYaw*.6)
    joint(head,dx+.065*Math.sin(glanceYaw),sy+.083-.046*pitch-.052*duck,
      half+.098*Math.cos(glanceYaw)+.025*duck,pitch,glanceYaw,-.018*beat-.024*turn)

    last.copy(hip);prev.copy(spine[0].quaternion)
    poseTail(g,dt,y,hip,turn,amount,phase,!seen,tail,joint)
    limb.reset=!seen
    limb.lift=clamp(.018+.52*y[4],.024,.050)
    limb.duty=.665-.121*ss(.52,1.18,speed)
    limb.tuck=clamp(y[4]*9+.18,.16,1)
    stride(g,dt,phase,moving,limb)
    seen=true
  }
  return {update, reset() { seen=false; phase=.25; speed=0; turn=0; glance=0 }}
}
