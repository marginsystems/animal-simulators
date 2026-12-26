// A shut lid lies deeper than an open one. If the eyeball stays where it was, it looks through the lid as a dark hole.
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createCat} from '../src/cat.js'
import {EYE, SINK, lids} from '../src/lids.js'

test('the eyeballs follow the lids, however the lids were set', async () => {
  const cat = await createCat({phone: true}).make(), at = () => cat.eyes.map(e => e.position.z), set = (open, wink) => { lids.open.value = open; lids.wink.value = wink; cat.seat(); return at() }
  assert.deepEqual(set(1, 0), [EYE.z, EYE.z])
  for (const z of set(0, 0)) assert.ok(z < EYE.z - SINK + 1e-6, 'both shut, both back')
  const [open, shut] = set(1, 1); assert.equal(open, EYE.z); assert.ok(shut < EYE.z - SINK + 1e-6, 'one eye open, only the other one back')
})
test('no eyeball comes through its lid on the way down', async () => {
  const cat = await createCat({phone: true}).make(), g = cat.parts.headFur.geometry, A = g.attributes.root.array, B = g.attributes.shutRoot.array; lids.wink.value = 0
  cat.eyes[0].geometry.computeBoundingSphere(); const r = EYE.r
  for (const open of [1, .8, .6, .4, .2, .1, 0]) {
    lids.open.value = open; cat.seat(); const k = (1 - open) ** 3, back = cat.eyes[0].position.z; let least = 9
    for (let i = 0; i < A.length; i += 3) { const at = [0, 1, 2].map(j => A[i + j] + (B[i + j] - A[i + j]) * k); if (at[2] < back) continue; least = Math.min(least, Math.hypot(Math.abs(at[0]) - EYE.x, at[1] - EYE.y, at[2] - back)) }
    assert.ok(least > r - .01, `open ${open}: ${least.toFixed(3)} from the middle of an eyeball of ${r}`)
  }
  lids.open.value = 1
})
test('every picture seats the eyeballs after the last change of the lids and before the places are worked out', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), draw = main.slice(main.indexOf('function draw()'), main.indexOf('// --- hands ---')), seat = draw.indexOf('cat.seat()')
  assert.ok(seat > draw.lastIndexOf('lids.'), 'after the lids'); assert.ok(seat > 0 && seat < draw.indexOf('scene.updateMatrixWorld()'), 'before the matrices')
})
