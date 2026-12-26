import test from 'node:test'
import assert from 'node:assert/strict'
import {createIdle} from '../src/idle.js'
import {createCat} from '../src/cat.js'

const dt = 1 / 120
function advance(a, ticks, options) {
  for (let i = 0; i < ticks; i++) a.step(dt, options)
}

// Collect only complete breaths or blinks, leaving out any partial last one.
function cycles(active, mode = 'menu') {
  const a = createIdle(1), result = []
  let frames = []
  for (let i = 0; i < 15 * 120; i++) {
    a.step(dt, {mode})
    const {breath, chin, open, nod} = a
    if (active(a)) frames.push({breath, chin, open, nod})
    else if (frames.length) { result.push(frames); frames = [] }
  }
  return result
}

test('the chin follows the ribs, exhalations are longer and vary, and sleep slows breathing', () => {
  const risingOrFalling = a => a.breath > .001
  const awake = cycles(risingOrFalling), asleep = cycles(risingOrFalling, 'alibi')
  assert.ok(awake.length >= 4 && asleep.length >= 3)
  const exhalations = awake.map(frames => {
    const peak = key => frames.indexOf(frames.reduce((a, b) => a[key] >= b[key] ? a : b))
    const inhale = peak('breath'), exhale = frames.length - inhale
    assert.ok(peak('chin') > inhale && exhale > inhale)
    return exhale
  })
  assert.ok(Math.max(...exhalations) - Math.min(...exhalations) > 5)
  assert.ok(asleep.every((frames, i) => frames.length > awake[i].length * 1.1))
})

test('lids close faster than they reopen and only a slow blink brings the chin down', () => {
  const [slow, quick] = cycles(a => a.open < .9)
  function closingSpeed(frames) {
    const speeds = frames.slice(1).map((f, i) => (f.open - frames[i].open) / dt)
    const closing = -Math.min(...speeds)
    assert.ok(frames.some(f => f.open < .05) && closing > Math.max(...speeds))
    return closing
  }
  assert.ok(quick.length < slow.length / 2 && closingSpeed(quick) > 2 * closingSpeed(slow))
  assert.ok(slow.some(f => f.nod > .5) && quick.every(f => f.nod < .05))
})

test('the eyes lead the neck both toward the pointer and back to the room', () => {
  const a = createIdle(1), focus = {x: -.8, y: .55}, home = [a.x, a.y]
  advance(a, 7, {focus})
  assert.deepEqual([a.x, a.y], [focus.x, focus.y])
  assert.deepEqual([a.neckX, a.neckY], home)
  advance(a, 5 * 120 - 7, {focus})
  advance(a, 7)
  assert.deepEqual([a.x, a.y], home)
  assert.ok(Math.hypot(a.neckX - focus.x, a.neckY - focus.y) < .02)
  advance(a, 72)
  assert.ok(Math.hypot(a.neckX - a.x, a.neckY - a.y) < .02)
})

test('focus and blocked blinks leave independent ear flicks and sniffs on their own schedules', () => {
  for (const seed of [1, 7, 27]) {
    const free = createIdle(seed), busy = createIdle(seed), seen = new Set()
    for (let i = 0; i < 12 * 120; i++) {
      free.step(dt)
      busy.step(dt, {focus: {x: -.8, y: .2}, intent: 1})
      assert.equal(busy.sniff, free.sniff)
      if (free.sniff > .5) seen.add('sniff')
      for (const side of [0, 1]) {
        const flick = free.pinnae[side].flick
        assert.equal(busy.pinnae[side].flick, flick)
        if (flick > .5 && free.pinnae[1 - side].flick === 0) seen.add(side)
      }
    }
    assert.equal(seen.size, 3)
  }
})

test('moving fades out idle whisker motion and stopping eases it back in', () => {
  const a = createIdle(1), moving = {mode: 'play', active: true}, still = {mode: 'play'}
  advance(a, 12, moving)
  assert.ok(a.rest > 0 && a.rest < .5)
  advance(a, 48, moving)
  assert.ok(a.rest < .01 && a.whisk.every(x => Math.abs(x) < .001))
  advance(a, 36, still)
  assert.ok(a.rest > .5 && a.rest < .9)
  advance(a, 84, still)
  assert.ok(a.rest > .95 && a.whisk.some(x => Math.abs(x) > .01))
})

test('resetting the cat replays ear and whisker motion and clears directed lid poses', async () => {
  const cat = await createCat({phone: true}).make()
  const pose = () => ({
    open: cat.lids.open.value,
    ears: cat.ears.map(e => e.rotation.toArray()),
    tips: [cat.parts.whiskers, cat.vibrissae].map(m => m.material.uniforms.whiskTip.value.toArray())
  })
  function replay() {
    cat.resetIdle(1)
    const start = pose()
    for (let i = 0; i < 180; i++) { cat.idle.step(dt); cat.live(dt) }
    return [start, pose()]
  }
  const [start, sniff] = replay()
  assert.notDeepEqual(sniff.ears, start.ears)
  for (const tip of sniff.tips) assert.ok(tip.some(x => Math.abs(x) > .01))
  assert.ok(cat.idle.open >= .92)
  cat.face.shut = 0
  cat.live(dt)
  assert.equal(cat.lids.open.value, 0)
  assert.deepEqual(replay(), [start, sniff])
})
