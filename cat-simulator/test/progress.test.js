import test from 'node:test'
import assert from 'node:assert/strict'
import {createProgress} from '../src/progress.js'

const told = calls => { const list = []; const progress = createProgress(n => list.push(n)); for (const [step, part] of calls) progress.at(step, part); return list }

test('the loading line climbs to 100 and never falls', () => {
  const list = told([['cat', 0], ['cat'], ['cat shaders', .5], ['cat shaders'], ['player', .2], ['player', .1], ['room shaders', .125], ['room shaders', .5], ['room shaders'], ['cat'], ['room'], ['dog', .7], ['dog']])
  assert.equal(list[0], 0)
  assert.equal(list.at(-1), 100)
  assert.deepEqual(list, [...list].sort((a, b) => a - b))
  assert.equal(new Set(list).size, list.length)
})

test('a missing player cat does not hold the line up', () => {
  assert.ok(told([['cat shaders'], ['room shaders', 0]]).at(-1) > told([['cat shaders']]).at(-1))
})

test('a part outside its step stays inside it', () => {
  assert.equal(told([['dog', 4]]).at(-1), 100)
  assert.equal(told([['cat', -1]]).at(-1), 0)
})

test('an unknown step is a mistake', () => {
  assert.throws(() => told([['kitchen']]), /No such step/)
})
