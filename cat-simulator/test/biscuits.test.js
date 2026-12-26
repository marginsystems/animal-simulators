import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {biscuitMesh, biscuitsReady} from '../src/biscuits.js'

test('both faces and all the chocolate fit the same 54 × 10 mm collision body', () => {
  for (let i = 0; i < 5; i++) {
    const cookie = biscuitMesh(i)
    let radius = 0
    cookie.traverse(mesh => {
      const {position, normal} = mesh.geometry.attributes
      assert.ok(mesh.castShadow && mesh.receiveShadow)
      let top = -Infinity, bottom = Infinity
      for (let j = 0; j < position.count; j++) {
        radius = Math.max(radius, Math.hypot(position.getX(j), position.getZ(j)))
        top = Math.max(top, position.getY(j))
        bottom = Math.min(bottom, position.getY(j))
        assert.ok(Math.abs(new Vector3().fromBufferAttribute(normal, j).length() - 1) < 1e-5)
      }
      assert.ok(bottom >= -.005 && top <= .005)
      assert.ok(bottom < -.00475 && top > .0043)
    })
    assert.ok(radius > .0264 && radius <= .027)
    const {position, uv, normal} = cookie.geometry.attributes
    assert.equal(uv.count, position.count)
    assert.ok(normal.getY(0) < -.95 && normal.getY(position.count - 1) > .95)
  }
})

test('the five biscuits are distinct and a reset reuses the batch with independent transforms', async () => {
  await biscuitsReady()
  const batch = Array.from({length: 5}, (_, i) => biscuitMesh(i))
  const again = biscuitMesh(2)
  assert.equal(new Set(batch.map(cookie => cookie.geometry.attributes.position.getX(1))).size, 5)
  assert.notEqual(again, batch[2])
  assert.equal(again.geometry, batch[2].geometry)
  assert.equal(again.material, batch[0].material)
})
