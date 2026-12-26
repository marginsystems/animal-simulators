import test from 'node:test'
import assert from 'node:assert/strict'
import {RUNG, STEP, createGait, phases, press, rung, stride} from '../src/gait.js'

const walker = (speed = 1.25) => ({mode: 'walk', yaw: 0, pitch: -.8, bob: 0, step: STEP, leg: 0, pace: speed, v: {x: 0, y: 0, z: -speed}, p: {z: 0}})
const walk = (g, gait, dt = 1 / 60) => { const went = -g.v.z * dt; g.p.z -= went; g.pace = Math.abs(g.v.z); let heard = false; if ((g.step -= went) < 0) { g.step += STEP; g.leg = g.leg ? 0 : 1; heard = true } gait.live(g, dt); return heard }
const inRoom = p => { const c = Math.cos(p.yaw), s = Math.sin(p.yaw); return [p.x * c - p.z * s, -p.x * s - p.z * c] }

test('a paw that is down stays where it is while the cat walks over it', () => {
  const g = walker(), gait = createGait(); for (let i = 0; i < 90; i++) walk(g, gait)
  for (const i of [0, 1]) { let was = null, held = 0
    for (let n = 0; n < 120; n++) { walk(g, gait); const p = gait.paw(g, i), at = -g.p.z + p.z; if (was && p.up < 1e-6 && was.up < 1e-6) { assert.ok(Math.abs(at - was.at) < .0012, `paw ${i} slid ${at - was.at} m`); held++ } was = {up: p.up, at} }
    assert.ok(held > 40, 'it stands often enough to be checked: ' + held) }
})
test('one paw at least is always on the ground', () => { for (let left = 0; left <= STEP; left += .005) assert.ok(phases(left, 0).some(p => stride(p).up === 0)) })
test('a paw comes down when the step is heard, as far ahead as it ever gets', () => {
  const g = walker(), gait = createGait(); for (let i = 0; i < 90; i++) walk(g, gait)
  for (let n = 0, heard = 0; heard < 6; n++) if (walk(g, gait)) { heard++; const p = gait.paw(g, g.leg); assert.ok(p.up < 1e-6 && p.z > .21, `down ${p.up}, ahead ${p.z}`) }
})
test('no paw jumps from one picture to the next', () => {
  const g = walker(), gait = createGait(), was = [null, null]
  for (let n = 0; n < 400; n++) { if (n === 200) g.v.z = 0; if (n === 300) { g.mode = 'air'; g.v.y = 2 } if (n > 300) g.v.y -= .16; if (n === 340) g.mode = 'tree'; walk(g, gait)
    for (const i of [0, 1]) { const p = gait.paw(g, i); if (was[i]) assert.ok(Math.hypot(p.x - was[i].x, p.y - was[i].y, p.z - was[i].z) < .05, `picture ${n}, paw ${i}`); was[i] = p; for (const k of ['x', 'y', 'z', 'bend', 'splay', 'claws', 'roll']) assert.ok(Number.isFinite(p[k]), k) } }
})
test('standing still both paws lie side by side on the ground', () => { const g = walker(0), gait = createGait(); g.v.z = 0; for (let i = 0; i < 60; i++) gait.live(g, 1 / 60); const [a, b] = [gait.paw(g, 0), gait.paw(g, 1)]; assert.equal(a.z, b.z); assert.equal(a.y, b.y); assert.equal(a.x, -b.x); assert.equal(a.up, 0) })
test('a cat that is held up by a wall stands still', () => { const g = walker(), gait = createGait(); for (let i = 0; i < 90; i++) walk(g, gait); g.pace = 0; for (let i = 0; i < 60; i++) gait.live(g, 1 / 60); for (const i of [0, 1]) assert.ok(gait.paw(g, i).up < 1e-3) })
test('turning on the spot the paws stay down and step round one at a time', () => {
  const g = walker(0), gait = createGait(); g.v.z = 0; gait.live(g, 1 / 60); let was = null, steps = 0, still = 0
  for (let n = 0; n < 240; n++) { g.yaw += .02; gait.live(g, 1 / 60); const P = [0, 1].map(i => gait.paw(g, i)); assert.ok(!P.every(p => p.up > .002), 'never both up'); P.forEach((p, i) => { const at = inRoom(p); if (was && p.up === 0 && was[i].up === 0) { assert.ok(Math.hypot(at[0] - was[i].at[0], at[1] - was[i].at[1]) < .001, 'it stays down'); still++ } if (was && p.up > 0 && was[i].up === 0) steps++; assert.ok(Math.abs(Math.atan2(Math.sin(g.yaw - p.yaw), Math.cos(g.yaw - p.yaw))) < .61) }); was = P.map(p => ({up: p.up, at: inRoom(p)})) }
  assert.ok(steps > 12 && still > 150, `${steps} steps, ${still} times still`)
})
test('climbing, one paw always holds its bough, and a paw that holds stays where it is', () => {
  const was = [null, null]
  for (let h = .3; h < .8; h += .0005) { const P = [0, 1].map(i => rung(h, i)); assert.ok(P.some(p => p.off < 1e-9), 'both off at ' + h)
    P.forEach((p, i) => { const at = h + p.up; if (was[i]) { assert.ok(Math.abs(p.up - was[i].up) < .003, `paw ${i} jumps at ${h}`); if (p.off < 1e-9 && was[i].off < 1e-9) assert.ok(Math.abs(at - was[i].at) < 1e-9, `paw ${i} slides at ${h}`) } was[i] = {...p, at} }) }
  for (const i of [0, 1]) assert.ok(Math.abs(rung(.999 * RUNG, i).up) < .0002, 'at the end of a rung it holds the next one')
})
test('pushing, the paw goes on where the leg points, whacks with its toes, and no picture shows a jump', () => {
  for (const ball of [false, true]) {
    const w = {hold: true, swipe: 0, out: 0, bend: 0, roll: 0, open: 0, flat: 0}, dt = 1 / 60; let was = {...w}, lowest = 9
    for (let n = 0; n < 200; n++) {
      if (n === 90) { w.hold = false; w.swipe = 1 } if (w.hold) w.out = Math.min(1, w.out + dt / .5); else if (w.swipe > 0) w.swipe = Math.max(0, w.swipe - dt / .3); else w.out = Math.max(0, w.out - dt / .3)
      press(w, ball, dt); for (const k of ['bend', 'roll', 'open']) assert.ok(Math.abs(w[k] - was[k]) < .24, `${k} jumps by ${w[k] - was[k]} at ${n}`); was = {...w}; if (n > 90) lowest = Math.min(lowest, w.bend)
      if (n === 89) assert.ok(Math.abs(w.bend - (ball ? .20 : .24)) < .01 && w.flat > (ball ? -1 : .99))
    }
    assert.ok(lowest < -.15 && lowest > -.5, 'the toes come down, but the paw does not hang like a hook: ' + lowest); assert.ok(Math.abs(w.bend) < .01 && w.open < .01 && w.flat < .01)
  }
})
