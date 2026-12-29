import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera} from 'three'
import {createGame} from '../src/game.js'
import {createChase} from '../src/chase.js'
import {PERCHES, TREE} from '../src/room.js'
import {clearArc} from '../src/steering.js'
import {V} from '../src/util.js'

function fixture() {
  const noop=()=>{}
  const tree={group:{position:V(TREE.x,0,TREE.z)},state:{rate:V()},reset:noop,step:noop}
  const props={list:[],all:[],step:noop,reset:noop}
  const g=createGame({tree,props,on:{sound:noop}})
  g.reset()
  g.screen='play'
  const camera=new PerspectiveCamera(49,1.72,.02,14), chase=createChase()
  const step=(n=1)=>{
    for(let i=0;i<n;i++) {
      const last=g.bodyYaw
      g.simulate(1/120)
      assert.ok(Math.cos(g.bodyYaw-last)>=Math.cos(5.5/120)-1e-7)
      chase(camera,g,1/120)
    }
  }
  return {g,step,camera}
}

function centered(g,camera) {
  const arm=camera.position.clone().sub(g.p).setY(0).normalize()
  assert.ok(arm.dot(V(Math.sin(g.yaw),0,Math.cos(g.yaw)))>.99999)
  assert.ok(Math.abs(g.p.clone().project(camera).x)<1e-5)
}

test('no shoulder offset at spawn, on the carpet or on a landing',()=>{
  const {g,step,camera}=fixture()
  step()
  centered(g,camera)
  g.put(.66,1.55,0)
  g.pitch=.08
  step(48)
  centered(g,camera)
  g.press('jump')
  for(let i=0;i<150;i++) {step();centered(g,camera)}
  assert.equal(g.perch,'table')
})

test('orbit is independent, movement faces the view-relative input and C recenters',()=>{
  const {g,step,camera}=fixture()
  g.put(-.64,.68,0)
  g.look(Math.PI/2,0)
  step(90)
  assert.equal(g.bodyYaw,0)
  centered(g,camera)
  g.press('up')
  step(112)
  assert.ok(g.p.x>-.20 && Math.abs(g.p.z-.68)<.09)
  assert.ok(Math.sin(g.bodyYaw)<-.9999)
  g.press('up',false)
  step(72)
  const start=g.p.x
  g.press('down')
  step(141)
  assert.ok(g.p.x<start-.3 && Math.sin(g.bodyYaw)>.999)
  assert.ok(Math.sin(g.yaw)<-.999)
  g.press('down',false)
  g.centerCamera()
  step(60)
  centered(g,camera)
  assert.equal(g.bodyYaw,g.yaw)
})

test('trot, brake, then turn right without strafing or dragging the camera along',()=>{
  const {g,step}=fixture()
  g.put(-.60,1.7,0)
  g.press('up')
  step(60)
  assert.ok(Math.abs(g.pace-.78)<.01)
  g.fast=true
  step(55)
  assert.ok(Math.abs(g.pace-1.22)<.01)
  g.press('up',false)
  step(60)
  assert.ok(g.pace<.005)
  g.fast=false
  g.press('right')
  step(106)
  assert.ok(Math.sin(g.bodyYaw)<-.999 && g.v.x>.76 && Math.abs(g.v.z)<.005)
  assert.equal(g.yaw,0)
})

test('crawling through the table hides invalid leap prompts and blocks vertical tunnelling',()=>{
  const {g,step,camera}=fixture()
  g.put(.7,.96,0)
  g.press('up')
  let inside=0
  for(let i=0;i<415;i++) {
    step()
    if(g.p.z<.22 && g.p.z>-.42) {
      inside++
      assert.equal(g.goal,null)
      assert.equal(g.duck,1)
      assert.ok(camera.position.y<.32)
      g.press('jump')
      assert.equal(g.launch,null)
    }
  }
  assert.ok(inside>80 && g.p.z<-.6)
  assert.equal(g.mode,'walk')
  assert.ok(!clearArc(V(.71,0,.13),V(.71,PERCHES.table.y,-.1),.7))
  assert.ok(!clearArc(V(.71,0,.65),V(.71,0,-.85),.15))
})

test('a jump turns into the locked approach before lifting, even looking back',()=>{
  const {g,step}=fixture()
  g.put(.66,1.36,Math.PI)
  g.look(Math.PI,-.22)
  step()
  assert.equal(g.goal?.perch,'table')
  const target=g.goal.at.clone()
  g.press('jump')
  g.look(2.8,.5)
  step(45)
  assert.ok(g.launch && g.launch.to.equals(target))
  step(50)
  assert.ok(g.air && Math.cos(g.bodyYaw)>.999)
  step(110)
  assert.ok(g.p.distanceTo(target)<.001 && g.perch==='table')
})

test('an approach facing the near table leg stops outside the wood',()=>{
  const {g,step}=fixture()
  g.put(.22,1.2,0)
  g.press('up')
  step(320)
  assert.ok(g.p.z>.44 && g.p.z<.55 && g.pace<.001)
  g.press('up',false)
  g.press('down')
  step(140)
  assert.ok(g.p.z>.72)
})

test('the camera clears both table rails before rising on a complete crossing',()=>{
  for (const aspect of [1.6,390/844]) for (const sign of [1,-1]) {
    const {g,step,camera}=fixture()
    camera.aspect=aspect
    g.put(.7,sign*1.71,sign>0 ? 0 : Math.PI)
    g.pitch=.06
    step(30)
    const last=camera.position.clone()
    g.press('up')
    let passed=false
    for (let i=0;i<830;i++) {
      step()
      centered(g,camera)
      const hop=camera.position.distanceTo(last)
      assert.ok(hop<.08,`eye moved ${hop} m at z=${g.p.z}`)
      last.copy(camera.position)
      const near=sign>0 ? PERCHES.table.z1 : PERCHES.table.z0
      if (sign*(g.p.z-near)>.68) assert.ok(camera.position.y>.40)
      if (camera.position.z>=PERCHES.table.z0 && camera.position.z<=PERCHES.table.z1) {
        passed=true
        assert.ok(camera.position.y>0 && camera.position.y<.32)
      }
    }
    assert.ok(passed && sign*g.p.z < -2 && camera.position.y>.55)
  }
})
