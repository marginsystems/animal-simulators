import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3, Euler, Vector3} from 'three'
import {createPlayerTail} from '../src/player-tail.js'
import {createPredictor} from '../motion/predict.js'
import {catSolids} from '../src/furniture.js'
import {PERCHES, ROOM} from '../src/room.js'

const boxes = catSolids.map(([x0, x1, y0, y1, z0, z1]) =>
  new Box3(new Vector3(x0, y0, z0), new Vector3(x1, y1, z1)))
const dt = 1 / 120
const ids = Array.from({length: 11}, (_, i) => i)

// Reconstruct the actual bone endpoints from the same local transforms
// consumed by the skin, including the fixed final Tail10 -> TailTip link.
function walker() {
  const solve = createPlayerTail(), predict = createPredictor()
  return (tick, x, y, z, bodyYaw, {speed = 1.25, jump, turn = 0, duck = 0, yaw = 0} = {}) => {
    const g = {p: new Vector3(x, y, z), time: tick * dt, bodyYaw, yaw, duck}
    const hip = new Vector3(0, .229 - duck * .055, -.156)
    const rotation = new Euler(0, bodyYaw + Math.PI, 0)
    const phase = tick % 50 / 50, path = []
    solve(g, dt, predict(speed, phase, jump), hip, turn, Math.min(1, speed), phase, tick === 0, ids,
      (i, x, y, z, pitch, heading, roll) => {
        const joint = new Vector3(x, y, z).applyEuler(rotation).add(g.p)
        if (i) assert.ok(joint.distanceTo(path[i]) < 1e-7, 'a bone detached')
        path[i] = joint
        path[i + 1] = new Vector3(0, 0, -.355 / 11)
          .applyEuler(new Euler(pitch, heading, roll, 'YXZ')).applyEuler(rotation).add(joint)
      })
    return path
  }
}

function checkClearance(path) {
  for (let i = 0; i < 11; i++) {
    const a = path[i], b = path[i + 1]
    for (const p of [a, a.clone().lerp(b, .5), b]) {
      assert.ok(p.y > .06 && p.x > ROOM.x0 + .06 && p.x < ROOM.x1 - .06 &&
        p.z > ROOM.z0 + .06 && p.z < ROOM.z1 - .06, 'tail through room')
      for (const box of boxes) assert.ok(box.distanceToPoint(p) >= .06, 'fur through furniture')
    }
  }
}

test('walking through the coffee table opening clears both rails and the underside', () => {
  for (const duck of [0, 1]) {
    const pose = walker()
    let last
    for (let i = 0; i < 180; i++) {
      const path = pose(i, .7, 0, .75 - .01 * i, 0, {duck})
      checkClearance(path)
      if (last) assert.ok(path[11].distanceTo(last) < .03, 'tip snapped at the lip')
      last = path[11]
    }
  }
})

test('the trailing tail bends over the lip on the short automatic step down', () => {
  const pose = walker(), table = PERCHES.table
  const height = table.y, apex = height + .05
  let last
  for (let i = 0; i <= 55; i++) {
    const t = i / 55
    const rise = Math.sqrt(.05) * (1 - t) - Math.sqrt(apex) * t
    const path = pose(i, .75, apex - rise * rise, table.z1 - .05 + .42 * t, Math.PI,
      {speed: 0, jump: .30 + .38 * t})
    checkClearance(path)
    if (last) assert.ok(path[11].distanceTo(last) < .05, 'tip snapped during landing')
    last = path[11]
  }
})

test('body turns curl around table legs and the room corners independently of camera yaw', () => {
  for (const [x, z] of [[.70, -.10], [2.65, 2.25], [-1.65, 1.25]]) {
    const pose = walker(), orbit = walker()
    for (let i = 0; i < 300; i++) {
      const body = 2 * Math.PI * i / 300
      const path = pose(i, x, 0, z, body, {turn: 2.5})
      checkClearance(path)
      assert.deepEqual(path, orbit(i, x, 0, z, body, {turn: 2.5, yaw: -body}))
    }
  }
})

test('open walking retains the learned curl without flipping upright across the camera', () => {
  const pose = walker()
  const fast = pose(0, .7, 0, 1.2, 0)
  assert.ok(fast[11].z - fast[0].z > .25)
  assert.ok(fast[11].y > fast[6].y + .05)
  pose(1, .7, 0, -.1, Math.PI)
  assert.deepEqual(pose(0, .7, 0, 1.2, 0), fast)
  assert.notDeepEqual(pose(0, .7, 0, 1.2, 0, {speed: 0}), fast)
})
