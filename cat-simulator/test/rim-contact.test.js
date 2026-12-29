import assert from 'node:assert/strict'
import test from 'node:test'
import {separate} from '../src/clearance.js'
import {reseed} from '../src/film.js'
import {createGame} from '../src/game.js'
import {china, RIM, stripe} from '../src/plate.js'
import {PERCHES} from '../src/room.js'
import {V} from '../src/util.js'
import {room} from './table.js'

const dt = 1 / 120
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

// Probe the rendered profiles against each cookie in the opposite direction
// to the solver's disc samples. Include both faces of the lip and its stripe.
function probe(dish) {
  const rings = [], spokes = []
  for (const profile of [china, stripe]) {
    for (let i = 1; i < profile.length; i++) {
      const [r, y] = profile[i - 1], [r1, y1] = profile[i]
      const steps = Math.ceil(Math.hypot(r1 - r, y1 - y) / .001)
      for (let j = i === 1 ? 0 : 1; j <= steps; j++) {
        rings.push({r: r + (r1 - r) * j / steps, y: y + (y1 - y) * j / steps - dish.shape.h / 2})
      }
    }
  }
  for (let i = 0; i < 192; i++) spokes.push(V(Math.cos(i * Math.PI / 96), 0, Math.sin(i * Math.PI / 96)))
  const p = V(), normal = V(), center = V(), axis = V(), inverse = dish.q.clone()
  return cookie => {
    const {body} = cookie, {r, h} = body.shape
    inverse.copy(dish.q).invert()
    center.subVectors(body.p, dish.p).applyQuaternion(inverse)
    axis.set(0, 1, 0).applyQuaternion(body.q).applyQuaternion(inverse)
    const height = Math.abs(axis.y) * h / 2 + Math.hypot(axis.x, axis.z) * r
    const radius = Math.hypot(center.x, center.z), bound = r * r + h * h / 4
    let depth = 0
    for (const ring of rings) {
      const dy = ring.y - center.y
      if (Math.abs(dy) > height || (ring.r - radius) ** 2 + dy * dy > bound) continue
      for (const spoke of spokes) {
        p.set(spoke.x * ring.r, ring.y, spoke.z * ring.r)
        if (p.distanceToSquared(center) > bound) continue
        depth = Math.max(depth, separate(p.applyQuaternion(dish.q).add(dish.p), 0, cookie, normal))
      }
    }
    return depth
  }
}

function shove(hold, byRemote) {
  const {props, tree} = room()
  const g = createGame({tree, props, on: {sound() {}, falls: assert.fail, paid: assert.fail}})
  const plate = props.list.find(it => it.id === 'cookies'), dish = plate.body
  const depth = probe(dish)
  function advance(seconds) {
    for (let i = 0; i < Math.round(seconds / dt); i++) g.simulate(dt)
  }
  reseed(1)
  g.reset()
  g.screen = 'play'
  const remote = props.list.find(it => it.id === 'remote')
  if (byRemote) {
    // Reproduce the narrow approach where a loose cookie reaches the
    // end of the remote just as the plate runs into it from behind.
    g.p.set(.2605628793095238, PERCHES.table.y, .09964436259446666)
    advance(dt)
  } else {
    advance(.6)
    const x = -.29, z = .107
    g.look(g.yaw - Math.atan2(x, z), 0)
    g.press('down')
    // The cat now turns to face the requested direction before advancing.
    // Stop at the same approach to the rim, independent of pivot time.
    for (let i=0; i<180 && g.p.x>.275; i++) advance(dt)
    assert.ok(g.p.x<=.275)
    g.press('down', false)
    advance(.64)
  }
  const yaw = Math.atan2(g.eye.x - dish.p.x, g.eye.z - dish.p.z)
  const pitch = Math.atan2(dish.p.y - .0045 - g.eye.y, distance(g.eye, dish.p) - RIM)
  g.look(g.yaw - yaw, g.pitch - pitch)
  advance(.4)
  g.press('paw')
  assert.equal(g.paw.target?.id, plate.id)
  let worst = 0, where, remoteDepth = -Infinity
  const p = V(), normal = V()
  for (let tick = 0; tick < 540; tick++) {
    if (tick === hold) g.press('paw', false)
    if (tick > 36) {
      const follow = Math.atan2(dish.p.y - g.eye.y, distance(g.eye, dish.p) + .032)
      g.look(0, (g.pitch - follow) * .15)
    }
    g.simulate(dt)
    for (const cookie of props.cookies) {
      if (byRemote) {
        const b = cookie.body
        for (const point of b.points) {
          p.copy(point).applyQuaternion(b.q).add(b.p)
          remoteDepth = Math.max(remoteDepth, separate(p, 0, remote, normal))
        }
      }
      const overlap = depth(cookie)
      if (overlap > worst) {
        worst = overlap
        where = cookie.id + ' on tick ' + (tick + 1)
      }
    }
  }
  assert.ok(worst <= .0015, `${where} penetrated the china by ${(worst * 1000).toFixed(2)} mm`)
  assert.ok(!plate.broken && distance(dish.p, plate.home) > .03)
  assert.ok(props.cookies.some(({body}) => distance(body.p, dish.p) > RIM + body.shape.r))
  if (byRemote) {
    assert.ok(remoteDepth >= -.0002 && remoteDepth < .001, `remote contact depth ${remoteDepth}`)
    assert.ok(!remote.body.awake && props.cookies.every(c => !c.body.awake))
  }
}

test('cookies clear the moving lip during a hard rim shove and settle without clipping', () => shove(218, false))
test('a cookie squeezed against the remote clears both it and the rim', () => shove(227, true))
