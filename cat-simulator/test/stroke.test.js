import assert from 'node:assert/strict'
import test from 'node:test'
import {Body} from '../src/bodies.js'
import {createGame} from '../src/game.js'
import {glassMass, milkMass} from '../src/milk.js'
import {contact, pawAim} from '../src/touch.js'
import {V} from '../src/util.js'

// The round and impulses are real. The test holds the prop still between
// ticks so we can inspect exactly when the paw first transfers momentum.
function table() {
  const body = new Body({kind: 'can', r: .033, h: .125, top: .037}, glassMass + milkMass, {prop: 'milk'})
  body.p.set(.225, .4825, -.17)
  const milk = {id: 'milk', body, reach: .065, price: 85}
  const noop = () => {}, sounds = []
  const tree = {group: {position: V(-1.15, 0, -1.45)}, state: {rate: V()}, step: noop, reset: noop}
  const props = {all: [milk], list: [milk], step: noop, reset: noop}
  const game = createGame({tree, props, on: {sound: name => sounds.push(name)}})
  game.reset()
  game.screen = 'play'
  const frames = n => { for (let i = 0; i < n; i++) game.simulate(1 / 120) }
  frames(1)
  game.press('paw')
  assert.equal(game.paw.target, milk)
  return {game, frames, body, milk, sounds}
}

test('a quick tap strikes once, only after the rendered paw reaches the glass', () => {
  const {game, frames, body, milk, sounds} = table()
  game.press('paw', false)
  frames(10)
  assert.equal(body.v.length(), 0)
  assert.ok(game.paw.out > .5 && !game.paw.touching)
  while (!game.paw.touching && game.time < .2) frames(1)
  const w = game.paw
  assert.ok(w.touching && w.out === 1 && body.v.length() > .1 && body.v.length() < .25)
  assert.equal(body.v.y, 0)
  const aim = pawAim(milk, game.eye, game.yaw, game.pitch, w.sight)
  assert.ok(w.at.distanceTo(contact(milk, game.eye, game.yaw, w.side, aim).center) < .001)
  const v = body.v.clone()
  frames(60)
  assert.ok(v.equals(body.v))
  assert.equal(sounds.filter(s => s === 'whack').length, 1)
  assert.equal(w.out, 0)
  assert.equal(w.target, null)
})

test('the wrist curls on lift and the toe load builds only after a soft touch', () => {
  const {game, frames, body} = table(), w = game.paw
  frames(18)
  assert.ok(w.curl > .8 && w.lift > .8 && !body.awake)
  frames(30)
  assert.ok(w.curl < .01 && !body.awake && !w.pressure)
  frames(25)
  assert.ok(w.touching && w.pressure > .2)
  assert.ok(body.v.length() > 0 && body.v.length() < .04)
  const speed = body.v.length()
  frames(140)
  assert.ok(body.v.length() > speed)
  const loaded = w.at.clone()
  game.press('paw', false)
  frames(3)
  assert.ok(w.at.distanceTo(loaded) < .032, 'a loaded paw only recoils a short way')
  frames(5)
  assert.ok(body.v.length() > .3 && body.v.length() < .65 && body.w.length() > 1)
  assert.equal(body.v.y, 0)
})

test('an escaping prop, a broken target and a jump during windup cannot take a hit', () => {
  for (const change of ['move', 'break', 'jump']) {
    const {game, frames, body, milk} = table()
    game.press('paw', false)
    frames(4)
    if (change === 'move') body.p.x += .9
    if (change === 'break') milk.broken = true
    if (change === 'jump') game.press('jump')
    frames(27)
    assert.equal(body.v.length(), 0)
  }
})

test('two fast taps complete in order and resetting discards a pending stroke', () => {
  const {game, frames} = table()
  game.press('paw', false)
  frames(4)
  game.press('paw')
  game.press('paw', false)
  frames(100)
  assert.equal(game.slaps, 2)
  assert.equal(game.paw.out, 0)
  game.press('paw')
  game.press('paw', false)
  game.reset()
  frames(30)
  assert.equal(game.slaps, 0)
  assert.equal(game.paw.out, 0)
})

test('a target acquired mid-hold gets a fresh lift from the nearer paw', () => {
  const {game, frames, body, milk} = table()
  game.reset()
  game.yaw += 1.35
  game.press('paw')
  frames(95)
  const w = game.paw
  assert.equal(w.target, null)
  assert.equal(w.out, 1)
  assert.equal(w.side, 1)
  game.yaw = .78
  frames(1)
  assert.ok(w.out > .8 && !w.touching)
  for (let i = 0; i < 30 && !w.target; i++) frames(1)
  assert.equal(w.target, milk)
  assert.equal(w.side, -1)
  assert.ok(w.t < .02 && !w.touching)
  frames(18)
  assert.ok(w.lift > .8 && w.curl > .8 && !body.awake)
  frames(60)
  assert.ok(w.touching && body.awake)
})
