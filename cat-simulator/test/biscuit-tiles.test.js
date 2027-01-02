import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

// Width and height from the first bytes of a WebP file, lossless or not.
function size(path) {
  const b = readFileSync(new URL(`../public/biscuits/${path}`, import.meta.url)), kind = b.toString('latin1', 12, 16)
  if (kind === 'VP8L') { const n = b.readUInt32LE(21); return {kind, w: (n & 0x3fff) + 1, h: (n >> 14 & 0x3fff) + 1, bytes: b.length} }
  if (kind === 'VP8X') return {kind, w: b.readUIntLE(24, 3) + 1, h: b.readUIntLE(27, 3) + 1, bytes: b.length}
  return {kind, w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff, bytes: b.length}
}

test('phones get the same three biscuit pictures at half the size', () => {
  let full = 0, phone = 0
  for (const name of ['crumb', 'normal', 'roughness']) {
    const a = size(`${name}.webp`), b = size(`phone/${name}.webp`)
    assert.deepEqual([a.w, a.h], [1024, 1024])
    assert.deepEqual([b.w, b.h], [512, 512])
    assert.equal(b.kind, 'VP8L')
    full += a.bytes; phone += b.bytes
  }
  assert.ok(phone < full * .35, `${phone} of ${full} bytes`)
})
