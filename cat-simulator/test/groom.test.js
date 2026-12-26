import test from 'node:test'
import assert from 'node:assert/strict'
import {Group, PerspectiveCamera} from 'three'
import {V} from '../src/util.js'
import {LICK_SPOT} from '../src/lick.js'
import {WASH_TIME, washAt, washPosition} from '../src/groom.js'
import {createPet, touchHead} from '../src/pet.js'

test('two licks meet the same pad before one continuous closed-eye cheek wipe', () => {
  assert.equal(washAt(0), null)
  assert.equal(washAt(WASH_TIME), null)
  let last, peaks = 0, contacts = 0, high = 0
  for (let i = 1; i < WASH_TIME * 120; i++) {
    const a = washAt(i / 120)
    const p = washPosition(a, V())
    if (last) {
      assert.ok(p.distanceTo(last.p) < .45)
      assert.ok(Math.abs(a.lift - last.lift) < .035)
      if (last.taste < .95 && a.taste >= .95) peaks++
    }
    if (a.tongue >= .38 && a.tongue <= .64) {
      assert.equal(a.lift, 1)
      assert.ok(p.clone().add(V(0, 1.33, 0)).distanceTo(LICK_SPOT) < 1e-6)
      contacts++
    }
    if (p.y > 1) {
      assert.ok(a.shut > .85)
      assert.equal(a.lift, 1)
      high++
    }
    last = {...a, p}
  }
  assert.equal(peaks, 2)
  assert.ok(contacts >= 23 && high > 20)
  assert.equal(last.lift, 0)
  assert.ok(last.perch < .001)
})

test('touch follows the moving head, even when the camera is in portrait', () => {
  for (const aspect of [.56, 1.6]) {
    const camera = new PerspectiveCamera(30, aspect, .02, 5), head = new Group()
    head.position.set(.05, .025, -.61)
    head.rotation.y = .2
    head.scale.setScalar(.01)
    head.updateMatrixWorld()
    for (const side of [-1, 1]) {
      const p = head.localToWorld(V(2.6 * side, 1, 3.7)).project(camera)
      assert.ok(touchHead(camera, head, p).side * side > .45)
    }
    assert.equal(touchHead(camera, head, {x: -.92, y: .85}), null)
  }
})

test('a tap lasts long enough for a slow blink and rolls back to rest', () => {
  const pet = createPet()
  const tick = n => { for (let i = 0; i < n; i++) pet.step(1 / 120) }
  assert.equal(pet.stroke(0, {side: -.82, crown: .1}), true)
  pet.stroke(0, null)
  tick(37)
  assert.ok(pet.blink > .99 && pet.pressure > 0 && pet.side < -.7)
  assert.ok(pet.lean > .5 && pet.lean < pet.blink)
  tick(108)
  assert.equal(pet.lean + pet.blink + pet.pressure, 0)
  assert.equal(pet.at, null)
})

test('a second finger cannot steal a stroke or replay the purr', () => {
  const pet = createPet(), touch = {side: .7, crown: .6}
  pet.stroke(4, touch)
  pet.stroke(6, null)
  assert.equal(pet.id, 4)
  for (let i = 0; i < 70; i++) pet.step(1 / 120)
  assert.ok(pet.lean > .99)
  pet.stroke(4, null)
  for (let i = 0; i < 55; i++) pet.step(1 / 120)
  const prev = pet.lean
  assert.equal(pet.stroke(5, touch), false)
  pet.step(1 / 120)
  assert.ok(Math.abs(prev - pet.lean) < .13)
  pet.reset()
  assert.equal(pet.at, null)
  assert.equal(pet.id, null)
  assert.equal(pet.lean + pet.pressure + pet.blink + pet.rub, 0)
})
