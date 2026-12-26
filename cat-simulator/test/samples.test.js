import {strict as assert} from 'node:assert'
import test from 'node:test'
import {hdrSamples} from '../src/lens.js'

const formats = (colour, depth) => ({
  RGBA16F: 1, DEPTH_COMPONENT24: 2, RENDERBUFFER: 3, SAMPLES: 4,
  getInternalformatParameter(target, format, key) {
    assert.equal(target, this.RENDERBUFFER)
    assert.equal(key, this.SAMPLES)
    return new Int32Array(format === this.RGBA16F ? colour : depth)
  }
})

test('both HDR and depth attachments must support the selected MSAA count', () => {
  assert.equal(hdrSamples(formats([8, 4, 2], [4, 2])), 4)
  assert.equal(hdrSamples(formats([2, 4], [8, 2])), 2)
  assert.equal(hdrSamples(formats([4], [2])), 0)
  assert.equal(hdrSamples(formats([], [4])), 0)
  assert.equal(hdrSamples(formats([4], [4]), 0), 0)
})
