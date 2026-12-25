// The picture is kept steady over time by finding every point again where it was before. For that the pieces of the cat have to
// move exactly as the shader moves the fur on them. If they do not, the fur of a moving paw smears.
import test from 'node:test'
import assert from 'node:assert/strict'
import {Group, Matrix4, Vector3} from 'three'
import {newWrist, wristed} from '../src/fur.js'
import {hand, pieces, upper} from '../src/pieces.js'
import {PARTS} from '../src/steady.js'

const leg = (bend, reach) => {
  const p = new Group(); p.userData.wrist = newWrist(); p.userData.wrist.bend.value = bend
  p.position.set(.3, .4, -.2); p.rotation.set(-.4, .8, .2); p.scale.set(.01, .01, .01 * reach); p.updateMatrixWorld(true); return p
}
const cat = () => ({paws: [leg(.5, 1.3), leg(0, 1)], hind: [leg(0, 1), leg(0, 1)], head: new Group(), body: new Group()})

test('the paw in front of the wrist goes where the shader puts it, bent and with a leg made longer', () => {
  for (const bend of [0, .55, -1.5]) for (const reach of [1, 1.6]) {
    const p = leg(bend, reach), m = hand(p, new Matrix4())
    for (const [x, y, z] of [[0, 0, 0], [.8, .3, 1.2], [-1, -.5, .4]]) {
      const drawn = wristed(new Vector3(x, y, z), p.userData.wrist, reach).applyMatrix4(p.matrixWorld), told = new Vector3(x, y, z).applyMatrix4(m)
      assert.ok(drawn.distanceTo(told) < 1e-6, `bend ${bend}, reach ${reach}, at ${[x, y, z]}: ${drawn.distanceTo(told)}`)
    }
  }
})

test('near the shoulder the leg takes all of the stretching, and it joins the part that keeps its size', () => {
  const p = leg(0, 1.5), m = upper(p, new Matrix4()), at = z => new Vector3(0, 0, z).applyMatrix4(m)
  assert.ok(at(-17).distanceTo(new Vector3(0, 0, -17).applyMatrix4(p.matrixWorld)) < 1e-6, 'the shoulder stays where the leg ends')
  assert.ok(Math.abs(at(-7).distanceTo(p.position) - .07) < 1e-6, 'seven centimetres behind the paw nothing is longer yet')
})

test('there is room for every piece, and one that is hidden does not count', () => {
  const c = cat(), all = pieces(c); assert.ok(all.length <= PARTS, `${all.length} pieces, room for ${PARTS}`)
  assert.ok(all.every(p => p.seen())); c.paws[0].visible = false; assert.equal(all.filter(p => !p.seen()).length, 3)
})
