import test from 'node:test'
import assert from 'node:assert/strict'
import {createPredictor, jumpPhase} from '../motion/predict.js'

test('local inference depends on gait, speed and flight and repeats continuously across a stride', () => {
  const predict = createPredictor()
  const rest = [...predict(0, 0)], fast = [...predict(1.2, 0)]
  assert.equal(rest.length, 27)
  assert.notDeepEqual(fast, rest)
  assert.notDeepEqual(fast, [...predict(1.2, .4)])
  assert.notDeepEqual(fast.slice(5), [...predict(1.2, 0, .5)].slice(5))
  assert.ok(predict(1.2, 1).every((x,i) => Math.abs(x - fast[i]) < 1e-6))
  for (let i = 0; i <= 100; i++) assert.ok(predict(i * .014, i / 10, i / 100).every(Number.isFinite))
})

test('jump conditioning joins the launch, actual flight and recovery clocks', () => {
  assert.equal(jumpPhase({}), null)
  assert.equal(jumpPhase({launch: {at: .17, time: .17}}), jumpPhase({air: {at: 0, time: .4}}))
  assert.ok(Math.abs(jumpPhase({air: {at: .4, time: .4}}) - jumpPhase({landing: {at: 0, duration: .5}})) < 1e-8)
})
