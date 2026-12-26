import assert from 'node:assert/strict'
import test from 'node:test'
import {Body} from '../src/bodies.js'
import {cookieMotion, makeCookies} from '../src/cookiePhysics.js'
import {china, RIM, WELL} from '../src/plate.js'
import {PERCHES, ROOM, RUG} from '../src/room.js'
import {drivePaw} from '../src/tabletop.js'
import {V} from '../src/util.js'

const dt = 1 / 120, table = PERCHES.table

// Use the actual stack, or take away cookies to isolate one contact.
// As in the game, record the dish pose before advancing it on the wood.
function setup(count = 5) {
  const shape = {kind: 'can', r: .075, h: .045, top: RIM}
  const plate = {broken: false, home: V(.55, table.y + shape.h / 2, -.10),
    body: new Body(shape, .4, {prop: 'cookies'})}
  const items = makeCookies(plate).slice(0, count)
  for (const {home, body, turn} of [plate, ...items]) {
    body.p.copy(home)
    body.from = body.rest = home.y
    body.q.setFromAxisAngle(V(0, 1, 0), turn || 0)
  }
  const motion = cookieMotion(items, plate)
  function step() {
    motion.begin()
    if (!plate.broken) plate.body.step(dt)
    motion.step(dt)
  }
  return {plate, items, bodies: items.map(it => it.body), step}
}

test('the flared underside stops a cookie sliding back in, even between its spokes', () => {
  const stops = []
  for (const degrees of [0, 5, 10, 15]) {
    const {plate, bodies: [cookie], step} = setup(1)
    const dish = plate.body
    // A level biscuit's upper edge meets the *slope*, below the stripe.
    const [[x0, y0], [x1, y1]] = china.slice(3, 5)
    const contact = x0 + (cookie.shape.h - y0) * (x1 - x0) / (y1 - y0) + cookie.shape.r
    cookie.p.set(dish.p.x + contact + .0003, table.y + cookie.shape.h / 2, dish.p.z)
    cookie.q.setFromAxisAngle(V(0, 1, 0), degrees * Math.PI / 180)
    cookie.hit(cookie.p, -.2 / cookie.im, 0, 0)
    for (let i = 0; i < 60; i++) {
      step()
      assert.ok(cookie.p.x - dish.p.x > contact - .001)
    }
    stops.push(cookie.p.x - dish.p.x)
    assert.ok(Math.abs(stops.at(-1) - contact) < .0006)
  }
  assert.ok(Math.max(...stops) - Math.min(...stops) < .00015)
})

test('a cookie can sleep on the remote and a new impact wakes the remote', () => {
  const {plate, items, bodies: [cookie]} = setup(1)
  const remote = new Body({kind: 'box', w: .048, h: .018, d: .17}, .15, {prop: 'remote'})
  remote.p.set(.84, table.y + .009, .14)
  const motion = cookieMotion(items, plate, [{id: 'remote', body: remote}])
  function tick() {
    motion.begin()
    remote.step(dt)
    motion.step(dt)
  }
  // The raised buttons extend 3 mm above the case.
  cookie.p.copy(remote.p).add(V(.008, .017, 0))
  cookie.awake = true
  tick()
  assert.equal(remote.awake, false, 'the resting load alone must not wake the remote')
  for (let i = 0; i < 180; i++) tick()
  assert.ok(!cookie.awake && !remote.awake)
  assert.ok(Math.abs(cookie.p.y - remote.p.y - .017) < .0005)
  assert.equal(remote.v.lengthSq() + remote.w.lengthSq(), 0)

  cookie.p.copy(remote.p).add(V(-.064, -.004, 0))
  cookie.q.identity()
  cookie.hit(cookie.p, .72 / cookie.im, 0, 0)
  let struck = false
  for (let i = 0; i < 180; i++) {
    tick()
    if (remote.awake && remote.v.x > .01) struck = true
  }
  assert.ok(struck && !cookie.awake && !remote.awake)
})

test('a faster plate carries a cookie along but slips farther under it', () => {
  function push(speed) {
    const {plate, bodies: [cookie], step} = setup(1)
    const dish = plate.body
    cookie.p.set(dish.p.x, cookie.p.y, dish.p.z)
    dish.hit(dish.p, speed / dish.im, 0, 0)
    let lag = 0
    for (let i = 0; i < 120; i++) {
      step()
      lag = Math.max(lag, dish.p.x - cookie.p.x)
    }
    assert.ok(!dish.awake && !cookie.awake)
    assert.ok(Math.abs(cookie.p.y - (table.y + WELL + cookie.shape.h / 2)) < .0005)
    return {lag, carried: cookie.p.x - plate.home.x}
  }
  const gentle = push(.08), strong = push(.34)
  assert.ok(gentle.lag < .002 && strong.lag > .006)
  assert.ok(strong.carried > gentle.carried + .004)
})

test('edge contact transfers speed to the next cookie without crossing or acting at a distance', () => {
  const {plate, bodies: [a, b], step} = setup(2)
  a.p.set(plate.home.x - .03, a.p.y, plate.home.z)
  b.p.set(plate.home.x + .03, b.p.y, plate.home.z)
  const start = b.p.clone(), diameter = a.shape.r + b.shape.r
  a.hit(a.p, .28 / a.im, 0, 0)
  let transferred = false
  for (let i = 0; i < 12; i++) {
    const gap = b.p.x - a.p.x - diameter
    const speed = a.v.x
    step()
    if (!transferred && gap > .003) assert.ok(b.p.distanceTo(start) < .0001)
    assert.ok(b.p.x - a.p.x > diameter - .001)
    if (!transferred && b.v.x > .07) {
      assert.ok(gap < .003 && b.v.x > a.v.x)
      assert.ok(a.v.x + b.v.x <= speed + .005)
      transferred = true
    }
  }
  assert.ok(transferred && b.p.x > start.x + .001)
})

test('a level swat can lift a cookie over the rim and leave it on the wood', () => {
  const {plate, bodies: [cookie], step} = setup(1)
  cookie.p.set(plate.home.x, cookie.p.y, plate.home.z)
  const y = cookie.p.y
  cookie.hit(cookie.p, 1.4 / cookie.im, 0, 0)
  let rise = 0
  for (let i = 0; i < 240; i++) {
    step()
    if (Math.abs(cookie.p.x - plate.home.x - RIM) < cookie.shape.r) {
      rise = Math.max(rise, cookie.p.y - y)
    }
  }
  assert.ok(rise > .006)
  assert.ok(cookie.p.x > plate.home.x + RIM + cookie.shape.r && cookie.p.x < table.x1)
  assert.ok(Math.abs(cookie.p.y - (table.y + cookie.shape.h / 2)) < .001)
  assert.ok(!cookie.awake && plate.body.p.equals(plate.home))
})

test('a cookie sliding off the wood loses support and lands on the rug', () => {
  const {bodies: [cookie], step} = setup(1)
  cookie.p.set(.75, table.y + cookie.shape.h / 2, table.z1 - .045)
  cookie.rest = cookie.from = cookie.p.y
  cookie.hit(cookie.p, 0, 0, .85 / cookie.im)
  let fall = 0
  for (let i = 0; i < 240; i++) {
    step()
    fall = Math.max(fall, cookie.fallT)
  }
  assert.ok(fall > .1 && cookie.p.z > table.z1 + cookie.shape.r)
  assert.ok(Math.abs(cookie.p.y - (RUG.h + cookie.shape.h / 2)) < .001)
  assert.ok(!cookie.awake && !cookie.fallT)
})

test('a fast floor swat rebounds from all four room walls', () => {
  for (const axis of ['x', 'z']) for (const sign of [-1, 1]) {
    const {bodies: [b], step} = setup(1)
    const limit = ROOM[axis + (sign > 0 ? 1 : 0)]
    b.p.set(0, b.shape.h / 2, -1.6)
    b.p[axis] = limit - sign * .12
    b.hit(b.p, axis === 'x' ? sign * 2 / b.im : 0, 0, axis === 'z' ? sign * 2 / b.im : 0)
    let nearest = Infinity
    for (let i = 0; i < 120; i++) {
      step()
      nearest = Math.min(nearest, sign * (limit - b.p[axis]))
    }
    assert.ok(Math.abs(nearest - b.shape.r) < .002, 'turn at the wall')
    assert.ok(sign * (limit - b.p[axis]) > nearest + .004 && !b.awake)
  }
})

test('a long press keeps the original two-second release curve for the glass', () => {
  const glass = new Body({kind: 'can', r: .033, h: .125}, .3, {prop: 'milk'})
  const j = drivePaw(glass, {point: glass.p, dir: V(1, 0, 0)}, {t: 1.5})
  assert.ok(Math.abs(j - (.65 + .87 + .12 * .5) / (5 + glass.im)) < 1e-8)
})

test('breaking the plate wakes the entire sleeping stack and removes its support', () => {
  const {plate, items, step} = setup()
  assert.equal(items.length, 5)
  step()
  for (const {body, home} of items) assert.ok(!body.awake && body.p.equals(home))
  plate.broken = true
  step()
  step()
  for (const {body, home} of items) {
    assert.ok(body.awake && body.v.y < -.06 && body.p.y < home.y - .0007)
  }
  for (let i = 0; i < 120; i++) step()
  for (const {body, home} of items) {
    assert.ok(Math.abs(body.p.y - (home.y - WELL)) < .001)
    assert.ok(!body.awake && body.v.lengthSq() + body.w.lengthSq() === 0)
  }
})
