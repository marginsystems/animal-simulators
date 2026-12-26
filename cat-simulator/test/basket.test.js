import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createBasket} from '../src/basket.js'
import {detail} from '../src/util.js'

const corners = m => { const p = m.geometry.attributes.position; return Array.from({length: p.count}, (_, i) => [p.getX(i), p.getY(i), p.getZ(i)]) }
const top = (list, a) => Math.max(...list.filter(([x, , z]) => { const d = Math.atan2(z, x) - a; return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) < .12 }).map(c => c[1]))

test('the edge of the basket is low where the chin lies on it, and high at the back', () => {
  const list = corners(createBasket(.27)), chin = top(list, 3.7), back = top(list, 3.7 - Math.PI)
  assert.ok(chin > .125 && chin < .135, `the edge under the chin is at ${chin.toFixed(4)} m`)
  assert.ok(back > .170 && back < .180, `the edge at the back is at ${back.toFixed(4)} m`)
})

test('the basket stands on the floor', () => {
  const low = Math.min(...corners(createBasket(.27)).map(c => c[1])); assert.ok(low >= 0 && low < .004, `its lowest corner is at ${low.toFixed(4)} m`)
})

test('a phone works out no more corners for it than for the plain basket it had before', () => {
  const was = detail.round; detail.round = .5; const n = createBasket(.27).geometry.attributes.position.count; detail.round = was
  assert.ok(n < 20520, `${n} corners`)
})
