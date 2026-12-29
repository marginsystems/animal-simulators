import test from 'node:test'
import assert from 'node:assert/strict'
import {Quaternion} from 'three'
import {tableDrop} from '../src/table-jump.js'
import {separate} from '../src/clearance.js'
import {createPose, createRig} from '../src/player.js'
import {createGame} from '../src/game.js'
import {PERCHES, TREE} from '../src/room.js'
import {V} from '../src/util.js'

const {table} = PERCHES
const tick = g => g.simulate(1 / 120)

// Real input, targeting and room collisions, with no renderer or audio device.
function approach(x, z, yaw) {
  const noop = () => {}
  const tree = {group: {position: V(TREE.x, 0, TREE.z)}, state: {rate: V()}, reset: noop, step: noop}
  const props = {list: [], all: [], reset: noop, step: noop}
  const g = createGame({tree, props, on: {sound: noop}})
  g.reset()
  g.screen = 'play'
  g.put(x, z, yaw)
  tick(g)
  return g
}

function until(g, done, action) {
  for (let i = 0; i < 360 && !done(); i++) tick(g)
  assert.ok(done(), `${action} timed out at ${g.p.toArray()} in ${g.mode}`)
}

function pressJump(g) {
  g.press('jump')
  g.press('jump', false)
  assert.ok(g.noRoom <= g.time, 'a usable edge must not trigger the furniture warning')
  until(g, () => g.mode === 'air', 'takeoff')
}

function arriveOnTable(g) {
  until(g, () => g.mode === 'walk', 'table landing')
  assert.equal(g.perch, 'table')
  assert.ok(Math.abs(g.p.y - table.y) < .001)
  assert.ok(g.p.x > table.x0 && g.p.x < table.x1 && g.p.z > table.z0 && g.p.z < table.z1)
}

test('Space reaches the near edge without having to back up or aim the camera up', () => {
  for (const z of [.30, .43, .58, .76, .94]) {
    const g = approach(.7, z, 0)
    assert.equal(g.goal?.perch, 'table', `missing table prompt at z=${z}`)
    pressJump(g)
    arriveOnTable(g)
  }
})

test('the opposite edge and both short ends also accept a close approach', () => {
  const midZ = (table.z0 + table.z1) / 2
  for (const [x, z, yaw] of [
    [.7, table.z0 - .36, Math.PI],
    [table.x0 - .36, midZ, -Math.PI / 2],
    [table.x1 + .36, midZ, Math.PI / 2]
  ]) {
    const g = approach(x, z, yaw)
    assert.equal(g.goal?.perch, 'table', `missing table prompt at x=${x}, z=${z}`)
    pressJump(g)
    arriveOnTable(g)
  }
})

test('holding forward and orbiting in flight keeps the selected touchdown', () => {
  const g = approach(.7, 1.2, 0)
  g.press('up')
  until(g, () => g.p.z < .58, 'walk toward table')
  assert.equal(g.goal?.perch, 'table')
  const target = g.goal.at.clone()
  pressJump(g)
  g.look(Math.PI * .75, .37)
  arriveOnTable(g)
  g.press('up', false)
  assert.ok(g.p.distanceTo(target) < .003)
})

test('a rejected jump underneath neither queues a leap nor blocks a fresh press outside', () => {
  const g = approach(.7, .08, 0)
  assert.equal(g.goal, null)
  g.press('jump')
  g.press('jump', false)
  assert.ok(!g.launch && !g.air)
  g.press('down')
  until(g, () => g.p.z > table.z1 + .08, 'back out from underneath')
  g.press('down', false)
  assert.ok(!g.launch && !g.air && !g.perch && g.p.y === 0)
  assert.equal(g.goal?.perch, 'table')
  pressJump(g)
  arriveOnTable(g)
})

function mounted() {
  const g = approach(.7, .58, 0)
  pressJump(g)
  arriveOnTable(g)
  until(g, () => !g.landing, 'settle on table')
  return g
}

test('after a reverse turn Space jumps back toward the player, even after releasing S', () => {
  for (const held of [true, false]) {
    const g = mounted()
    g.press('down')
    until(g, () => Math.cos(g.bodyYaw) < -.99, 'turn toward camera')
    if (!held) g.press('down', false)
    tick(g)
    assert.equal(g.perch, 'table')
    pressJump(g)
    g.press('down', false)
    until(g, () => g.mode === 'walk', 'jump down')
    assert.equal(g.perch, null)
    assert.ok(g.p.z > table.z1 && g.p.y === 0, 'land on the floor on the near side')
  }
})

test('walking on after a climb takes the cat down over the far edge without Space', () => {
  const g = mounted()
  g.press('up')
  until(g, () => g.mode === 'air', 'step off')
  g.press('up', false)
  until(g, () => g.mode === 'walk', 'walk-off landing')
  assert.equal(g.perch, null)
  assert.ok(g.p.z < table.z0 && g.p.y === 0)
})

function animate(g) {
  const cat = createRig(), pose = createPose(cat)
  function sample() {
    tick(g)
    pose.update(g,g.motionDt)
    const at = name => cat.getObjectByName(name).getWorldPosition(V())
    const front = [at('FrontLeftPaw'),at('FrontRightPaw')]
    const back = [at('HindLeftPaw'),at('HindRightPaw')]
    return {front, back, chest:at('Chest'), hip:at('Pelvis')}
  }
  for (let i=0;i<15;i++) sample()
  return sample
}

test('the rendered forepaws hold the rim while the learned pose carries the hips up',()=>{
  for (const z of [.30,.67,1.10]) {
    const g = approach(.64,z,0), sample = animate(g)
    g.press('jump')
    let contact, count=0, peak=0
    for (let i=0;i<240 && !g.landing;i++) {
      const {front,back,hip,chest} = sample()
      if (!g.air) continue
      const t = g.air.at/g.air.time
      peak=Math.max(peak,chest.y-hip.y)
      for (const point of [...front,...back]) {
        if (point.z < table.z1+.024) assert.ok(point.y >= table.y+.0249,'pad under rim '+point.toArray())
      }
      if (t>=.42 && t<.54) {
        for (const foot of back) assert.ok(hip.y-foot.y>.172,'hind feet tucked into the haunches')
        contact ??= {front,hip}
        for(let j=0;j<2;j++){
          assert.ok(front[j].distanceTo(contact.front[j])<.0001,'slipped during pull')
          assert.ok(Math.abs(front[j].y-table.y-.025)<.0001)
        }
        count++
      }
      if (t>.6 && contact) assert.ok(hip.y>contact.hip.y+.065,'hindquarters did not follow')
    }
    assert.ok(count>=6 && peak>.16,'missing foreleg support phase')
    assert.equal(g.perch,'table')
  }
})

test('dismount rolls the chest down and lands on the forepaws before the hind paws',()=>{
  const g = mounted(), sample = animate(g)
  g.press('down')
  g.press('jump')
  g.press('down',false)
  let pitch=0, frame
  for (let i=0;i<240 && !g.landing;i++) {
    frame=sample()
    if (!g.air) continue
    pitch=Math.max(pitch,frame.hip.y-frame.chest.y)
    for (const point of frame.back) if (point.z<=table.z1) assert.ok(point.y>=table.y+.025)
  }
  assert.ok(g.landing && !g.perch && pitch>.12)
  assert.ok(Math.max(...frame.front.map(v=>v.y))<Math.min(...frame.back.map(v=>v.y)))
  for(let i=0;i<14;i++) frame=sample()
  assert.ok(frame.back.every(v=>v.y<.038),'hind paws did not settle')
})

test('a level gaze jumps down over the far edge instead of auto-targeting the sill',()=>{
  const g = mounted()
  g.pitch=0
  pressJump(g)
  assert.equal(g.air.tableMove.kind,'down')
  until(g,()=>!!g.landing,'land facing window')
  assert.ok(g.p.z<table.z0-.3 && !g.perch)
})

test('an oblique step off clears the next table leg',()=>{
  const g=mounted()
  g.p.set(.20,table.y,.17)
  for (const walk of [true,false]) {
    const {at}=tableDrop(g,-Math.PI/2-.10,walk)
    assert.ok(at.z>table.z1+.30 || at.x>table.x1+.30)
    assert.ok(Math.hypot(at.x-1.28,at.z-.15)>.34)
  }
})

test('the cat sidesteps the upright laptop on the window side',()=>{
  const g=approach(1.09,-.85,Math.PI)
  const laptop={id:'laptop',body:{
    p:V(1.02,.4303,-.20),q:new Quaternion().setFromAxisAngle(V(0,1,0),-.5),
    shape:{kind:'box',w:.31,d:.215,h:.02}
  }}
  g.obstacles.push(laptop)
  tick(g)
  const {rim,dir}=g.goal.tableMove
  const grip=rim.clone().addScaledVector(dir,.07).setY(.55)
  assert.ok(separate(grip,.084,laptop,V())<=0)
  pressJump(g)
  arriveOnTable(g)
})
