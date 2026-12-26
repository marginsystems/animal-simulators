import test from 'node:test'
import assert from 'node:assert/strict'
import {createPace} from '../src/pace.js'

// A picture takes `fixed` ms and `area` more at full sharpness. Every tenth is a little longer.
const play = (pace, fixed, area, pictures, q = 1) => { const seen = []; for (let n = 0; n < pictures; n++) { q = pace((fixed + area * q * q) * (n % 10 ? 1 : 1.12)); seen.push(q) } return seen }

test('without a graphics card it gives up sharpness and does not take it back, although a picture still takes most of a second', () => {
  const seen = play(createPace(), 450, 2400, 120)
  assert.ok(seen.indexOf(.35) < 8, 'it does not wait long')
  assert.ok(seen.slice(seen.indexOf(.35)).every(q => q === .35), 'from 2.9 s to .74 s is a gain')
})
test('where fewer pixels do not help, the picture gets its sharpness back', () => assert.equal(play(createPace(), 2700, 60, 60).at(-1), 1))
test('an hour in another tab changes nothing', () => {
  const pace = createPace(); play(pace, 6, 4, 300); assert.equal(pace(4e6), 1); assert.ok(play(pace, 6, 4, 600).every(q => q === 1))
})
