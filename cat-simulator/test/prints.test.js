import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createPrints} from '../src/prints.js'
import {TOES, beanAt} from '../src/paws.js'
import {RUG} from '../src/room.js'
import {MAX_PRINTS} from '../src/tracks.js'

const milk = {x: .3, y: 0, z: -1.4, yaw: 0, side: 1, amount: .9, age: 1, colour: '#f6f1e6'}
const tea = {x: .5, y: RUG.h, z: .2, yaw: Math.PI / 2, side: -1, amount: .5, age: 0, colour: '#b66028'}

test('wet steps sit on their surfaces and turn with the feet without flipping their normals', () => {
  const mesh = createPrints(), matrix = new T.Matrix4(), tint = new T.Color()
  assert.ok(mesh.isInstancedMesh && mesh.material.isMeshStandardMaterial && mesh.receiveShadow)
  assert.ok(mesh.material.transparent && mesh.material.depthTest && !mesh.material.depthWrite)
  assert.ok(mesh.material.polygonOffset && mesh.material.polygonOffsetUnits < 0)
  mesh.userData.update([milk, tea])
  const stamp = mesh.geometry.attributes.stampData
  for (const [i, mark] of [milk, tea].entries()) {
    mesh.getMatrixAt(i, matrix)
    mesh.getColorAt(i, tint)
    assert.ok(new T.Vector3().setFromMatrixPosition(matrix).distanceTo(mark) < 1e-6)
    const forward = new T.Vector3(0, 0, -1).transformDirection(matrix)
    assert.ok(forward.distanceTo(i ? new T.Vector3(-1, 0, 0) : new T.Vector3(0, 0, -1)) < 1e-6)
    assert.ok(matrix.determinant() > 0 && mesh.geometry.attributes.normal.getY(0) > .999)
    assert.equal(tint.getHex(), new T.Color(mark.colour).getHex())
    assert.equal(stamp.getX(i), mark.side)
    assert.equal(stamp.getY(i), Math.fround(mark.amount))
    assert.equal(stamp.getZ(i), mark.age)
  }
})

test('each impression centres on a real toe pad, with the inside middle toe leading', () => {
  const shader = {...T.ShaderLib.standard, uniforms: {}}
  createPrints().material.onBeforeCompile(shader)
  const toes = shader.uniforms.toes.value
  assert.equal(toes.length, 4)
  for (const [i, p] of toes.entries()) {
    assert.ok(beanAt(p.x, -.96, p.y) < 0)
    assert.ok(Math.abs(p.x - TOES[i].x) < .15)
  }
  assert.ok(toes[1].y > toes[2].y && toes[2].y > Math.max(toes[0].y, toes[3].y))
  assert.equal(shader.uniforms.rugBounds.value.x, RUG.x)
})

test('spots stay attached through fades and compaction, with no draw on reset', () => {
  const mesh = createPrints(), {update} = mesh.userData
  assert.equal(mesh.count, 0)
  update([milk, tea])
  const data = mesh.geometry.attributes.stampData, original = data.getW(1)
  assert.notEqual(data.getW(0), original)
  update([{...milk, amount: 0}, {...tea, age: 3, amount: .14}])
  assert.ok(mesh.visible && mesh.count === 1)
  assert.equal(data.getW(0), original)
  assert.equal(data.getZ(0), 3)
  update(Array(MAX_PRINTS + 1).fill(milk))
  assert.equal(mesh.count, MAX_PRINTS)
  update([])
  assert.ok(!mesh.visible && !mesh.count)
})
