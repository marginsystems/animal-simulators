// A shut lid lies deeper than an open one. If the eyeball stays where it was, it looks through the lid as a dark hole.
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createCat} from '../src/cat.js'
import {EYE, SINK, lids} from '../src/lids.js'

test('the eyeballs follow the lids, however the lids were set', async () => {
  const cat = await createCat({phone: true}).make(), at = () => cat.eyes.map(e => e.position.z), set = (open, wink) => { lids.open.value = open; lids.wink.value = wink; cat.seat(); return at() }
  assert.deepEqual(set(1, 0), [EYE.z, EYE.z])
  for (const z of set(0, 0)) assert.ok(z < EYE.z - SINK, 'both shut, both back')
  const [open, shut] = set(1, 1); assert.equal(open, EYE.z); assert.ok(shut < EYE.z - SINK, 'one eye open, only the other one back')
})
test('every picture seats the eyeballs after the last change of the lids and before the places are worked out', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), draw = main.slice(main.indexOf('function draw()'), main.indexOf('// --- hands ---')), seat = draw.indexOf('cat.seat()')
  assert.ok(seat > draw.lastIndexOf('lids.'), 'after the lids'); assert.ok(seat > 0 && seat < draw.indexOf('scene.updateMatrixWorld()'), 'before the matrices')
})
