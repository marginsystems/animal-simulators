import test from 'node:test'
import assert from 'node:assert/strict'
import {fur} from '../src/fur.js'
import {V, dice} from '../src/util.js'

const pair = options => fur(2, hair => {
  for (const s of [-1, 1]) hair(V(s, -1, 4), V(s, 0, 0), V(s, -.3, -.5), 5, .02)
}, dice(73), options)

test('the face and first-person whiskers have independent neutral pads and trailing tips', () => {
  const face = pair({whiskers: 'face', soft: true, seg: 12, cast: false})
  const self = pair({whiskers: 'self', soft: true, seg: 9, cast: false})
  const coat = pair({})
  for (const {material} of [face, self]) {
    assert.equal(material.defines.SOFT_WHISKER, 1)
    for (const name of ['whisk', 'whiskTip']) {
      assert.deepEqual(material.uniforms[name].value.toArray(), [0, 0, 0, 0])
      assert.equal(coat.material.uniforms[name], undefined)
    }
  }
  const {whisk, whiskTip} = face.material.uniforms
  whisk.value.set(.15, -.05, 0, .04)
  assert.deepEqual(whiskTip.value.toArray(), [0, 0, 0, 0])
  assert.deepEqual(self.material.uniforms.whisk.value.toArray(), [0, 0, 0, 0])
  assert.doesNotMatch(coat.material.vertexShader, /fanWhisker/)
  assert.notEqual(face.material.vertexShader, self.material.vertexShader)
})

test('a whisker and its shadow use the same pose without moving another cat', () => {
  const a = pair({whiskers: 'face'}), b = pair({whiskers: 'face'})
  for (const name of ['whisk', 'whiskTip']) {
    assert.equal(a.material.uniforms[name], a.customDepthMaterial.uniforms[name])
    assert.notEqual(a.material.uniforms[name].value, b.material.uniforms[name].value)
  }
})
