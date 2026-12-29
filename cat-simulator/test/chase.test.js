import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera, Vector3} from 'three'
import {createChase} from '../src/chase.js'
import {ROOM, TREE} from '../src/room.js'

function visible(camera, world) {
  const {x, y, z} = world.clone().project(camera)
  assert.ok(Math.abs(x) < 1 && Math.abs(y) < 1 && Math.abs(z) < 1, `out of frame at ${x}, ${y}, ${z}`)
}

test('the nose, paws, and lifted tail fit in landscape and portrait, including near the wall', () => {
  const chase = createChase()
  for (const aspect of [16 / 9, 9 / 19.5]) {
    const camera = new PerspectiveCamera(42, aspect, .02, 14)
    for (const [x, y, z, yaw] of [[.53, .42, .045, .955], [.1, 0, 2.35, 0], [2.5, 1.18, -.4, 1.5]]) {
      const p = new Vector3(x, y, z)
      chase(camera, {p, yaw, pitch: -.12}, 0, true)
      const eye = camera.position
      assert.ok(eye.x > ROOM.x0 && eye.x < ROOM.x1 && eye.z > ROOM.z0 && eye.z < ROOM.z1)
      assert.ok(eye.y > y && eye.y < ROOM.h)
      for (const [forward, height] of [[.45, .34], [-.6, .15], [-.6, .6], [.27, 0], [-.26, 0]]) {
        visible(camera, new Vector3(x - forward * Math.sin(yaw), y + height, z - forward * Math.cos(yaw)))
      }
    }
  }
})

test('the lens drops below the table when the cat crawls underneath', () => {
  const camera = new PerspectiveCamera()
  const chase = createChase()
  const g = {p: new Vector3(.75, .42, -.1), yaw: 0, pitch: 0}
  chase(camera, g, 0)
  g.p.y = 0
  chase(camera, g, 1 / 60)
  assert.ok(camera.position.y > 0 && camera.position.y < .32)
  visible(camera, g.p)
})

test('the sightline goes around the tree when the preferred orbit points through it', () => {
  const camera = new PerspectiveCamera(42, 1.6, .02, 14)
  const g = {p: new Vector3(TREE.x, 0, TREE.z + 1.25), yaw: Math.PI - .6, pitch: 0}
  createChase()(camera, g, 0)
  const center = g.p.clone().setY(.205)
  for (let i = 1; i <= 20; i++) {
    const v = center.clone().lerp(camera.position, i / 20)
    assert.ok(Math.hypot(v.x - TREE.x, v.z - TREE.z) > .9 - .44 * v.y)
  }
})

test('turning across the yaw seam is continuous and leaves the locked jump intact', () => {
  const camera = new PerspectiveCamera(42, 16 / 9, .02, 14)
  const chase = createChase()
  const g = {p: new Vector3(.1, 0, .7), yaw: Math.PI - .01, pitch: .05, launch: {to: new Vector3(.1, 0, 1.8)}}
  const to = g.launch.to.clone()
  chase(camera, g, 0)
  const before = camera.position.clone()
  g.yaw = -Math.PI + .01
  chase(camera, g, 1 / 60)
  assert.ok(before.distanceTo(camera.position) < .04)
  assert.deepEqual(to, g.launch.to)
  visible(camera, to)
  const reset = new PerspectiveCamera(42, 16 / 9, .02, 14)
  createChase()(reset, g, 0)
  chase(camera, g, 0, true)
  assert.deepEqual(camera.position, reset.position)
  assert.deepEqual(camera.quaternion.toArray(), reset.quaternion.toArray())
  assert.equal(camera.fov, reset.fov)
})

test('side and front views show the same player without changing the heading',()=>{
  const camera = new PerspectiveCamera(42, 1.6, .02, 14)
  const g = {p:new Vector3(.45,0,1.85),yaw:0,pitch:0}
  const follow = createChase()
  follow(camera,g,0,true,1)
  assert.ok(Math.abs(camera.position.x-g.p.x) > .9)
  follow(camera,g,0,true,2)
  assert.ok(camera.position.z < g.p.z-.8)
  visible(camera,g.p)
  visible(camera,new Vector3(.45,.32,1.5))
  assert.equal(g.yaw,0)
})
