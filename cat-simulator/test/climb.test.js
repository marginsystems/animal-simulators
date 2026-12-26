import test from 'node:test'
import assert from 'node:assert/strict'
import {BufferGeometry, Float32BufferAttribute, Group, ShaderMaterial, Triangle} from 'three'
import {RUNG, SOLE, TILT, createClimb} from '../src/climb.js'
import {createPerch} from '../src/perch.js'
import {V} from '../src/util.js'

test('a climb and a downclimb alternate secure grips with complete reaches', () => {
  for (const direction of [1, -1]) {
    const climb = createClimb(), g = {mode: 'tree', h: 10 * RUNG}
    const dt = 1 / 240, started = [null, null], sequence = []
    for (let frame = 0; frame < 260; frame++) {
      g.h = 10 * RUNG + direction * frame * dt * .46
      climb.live(g, dt)
      const paws = [0, 1].map(i => climb.paw(g, i))
      assert.ok(paws.some(p => p.grip === 1))
      paws.forEach((p, i) => {
        if (p.grip < 1) started[i] ??= frame
        else if (started[i] !== null) {
          assert.ok((frame - started[i]) * dt >= .1)
          started[i] = null
          sequence.push(i)
        }
        if (p.off > .99) assert.ok(p.claws < .55 && p.z < .145)
      })
    }
    assert.deepEqual(sequence.slice(0, 6), direction === 1 ? [0, 1, 0, 1, 0, 1] : [1, 0, 1, 0, 1, 0])
  }
})

test('resuming in the same direction keeps a newly planted paw on its branch', () => {
  for (const direction of [1, -1]) {
    const climb = createClimb(), g = {mode: 'tree', h: 10 * RUNG}
    for (let n = 0; n <= 32; n++) {
      if ((n > 0 && n < 10) || n >= 24) g.h += direction * .45 / 120
      climb.live(g, 1 / 120)
      if (n >= 23) assert.equal(climb.paw(g, direction > 0 ? 0 : 1).grip, 1)
    }
  }
})

test('stopping anywhere between boughs settles both paws, then reversing stays continuous', () => {
  for (let stop = 1; stop <= 32; stop++) {
    const climb = createClimb(), g = {mode: 'tree', h: 6 * RUNG}, dt = 1 / 120
    let last
    for (let n = 0; n <= stop + 48; n++) {
      if (n && n <= stop) g.h += .45 * dt
      if (n > stop + 16) g.h -= .45 * dt
      climb.live(g, dt)
      const paws = [0, 1].map(i => climb.paw(g, i))
      if (n === stop + 16) assert.ok(paws.every(p => p.grip === 1 && p.off === 0))
      if (last) paws.forEach((p, i) => {
        const q = last[i]
        assert.ok(Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) < .026)
      })
      last = paws
    }
  }
})

// Test against the vertices of the actual bark, including its taper and the
// alternating branch rotations. The rest of the fir is unnecessary here.
function fixture(phone) {
  const group = new Group(), sprig = new BufferGeometry()
  for (const k of ['position', 'normal', 'stem', 'edge']) sprig.setAttribute(k, new Float32BufferAttribute([], 3))
  group.position.set(-1.15, 0, -1.45)
  const tree = {group, sprig, needles: {material: new ShaderMaterial()},
    toWorld: (point, out) => out.copy(point).applyQuaternion(group.quaternion).add(group.position)}
  return {group, perch: createPerch(tree, new Group(), {phone})}
}

test('a planted pad touches the bark and stays put in the swaying tree', () => {
  for (const phone of [false, true]) {
    const {perch, group} = fixture(phone), climb = createClimb()
    const g = {mode: 'tree', h: .72, yaw: .73, ang: 1.1, gait: {}}
    const last = [], triangle = new Triangle(), near = V()
    for (let frame = 0; frame < 100; frame++) {
      g.h += .46 / 60
      group.rotation.set(.21 * Math.sin(frame / 17), 0, -.19 * Math.cos(frame / 23))
      climb.live(g, 1 / 60)
      perch.place(g)
      for (let i = 0; i < 2; i++) {
        const p = climb.paw(g, i)
        if (p.grip !== 1) { last[i] = null; continue }
        const point = perch.target(V(), p)
        const fixed = point.clone().sub(group.position).applyQuaternion(group.quaternion.clone().invert())
        if (last[i]) assert.ok(last[i].distanceTo(fixed) < 1e-6)
        last[i] = fixed
        const bough = perch.children[p.branch % 3]
        assert.ok(bough.visible)
        point.add(V(0, -SOLE * Math.cos(TILT), -SOLE * Math.sin(TILT) - .004).applyQuaternion(perch.quaternion))
        bough.worldToLocal(point)
        const pos = bough.children[0].geometry.attributes.position
        let gap = Infinity
        for (let j = 0; j < pos.count; j += 3) {
          triangle.setFromAttributeAndIndices(pos, j, j + 1, j + 2)
          gap = Math.min(gap, triangle.closestPointToPoint(point, near).distanceTo(point))
        }
        assert.ok(gap < .0012, 'gap above the wood in metres: ' + gap)
      }
    }
  }
})
