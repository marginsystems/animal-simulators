import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PerspectiveCamera, Vector3} from 'three'
import {below} from '../src/below.js'

const views = [
  {from: [.57, .23, 2], to: [.57, .26, 1]}, // the mug shot
  {from: [-1.2, .1, 1.4], to: [.8, .02, -1.1]},
  {from: [1.6, 1.4, -.8], to: [-.7, .3, 1.2]},
  {from: [.4, .5, 1.2], to: [.1, .2, -1], part: [1280, 720, 300, -90, 640, 360]}
]
const things = [[.42, .02, 1.05], [.75, .4, 1], [-1.1, 1.3, -1.4], [0, .003, 0]]

test('the floor shows a thing under itself, and not under its neighbour', () => {
  const camera = new PerspectiveCamera(42, 16 / 9, .02, 30), out = new PerspectiveCamera()
  for (const {from, to, part} of views) {
    camera.position.set(...from); camera.lookAt(...to); part ? camera.setViewOffset(...part) : camera.clearViewOffset(); camera.updateProjectionMatrix(); camera.updateMatrixWorld()
    below(camera, out)
    for (const p of things) {
      const seen = new Vector3(p[0], -p[1], p[2]).project(camera), there = new Vector3(...p).project(out)
      assert.ok(Math.abs(there.x + seen.x) < 1e-6 && Math.abs(there.y - seen.y) < 1e-6, `${p} from ${from}: ${there.x} ${there.y}, not ${-seen.x} ${seen.y}`)
    }
  }
  assert.match(readFileSync(new URL('../src/room.js', import.meta.url), 'utf8'), /s\.x=1\.-s\.x/)
})

test('nothing from under the floor stands in the way', () => {
  const camera = new PerspectiveCamera(42, 16 / 9, .02, 30), out = new PerspectiveCamera()
  camera.position.set(0, .4, 2); camera.lookAt(0, .1, 0); camera.updateMatrixWorld(); below(camera, out)
  assert.ok(new Vector3(0, -.05, 0).project(out).z < -1)
  assert.ok(Math.abs(new Vector3(0, .05, 0).project(out).z) < 1)
})
