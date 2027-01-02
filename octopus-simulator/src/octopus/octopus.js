// Puts the animal together: movement, shape, skin, suckers and eyes.
import * as T from 'three'
import {ARMS, createSim, LENGTH, thick} from './sim.js'
import {createFlesh, EYE} from './flesh.js'
import {eyeMaterial, fleshMaterial, partMaterial, skin, u} from './skin.js'

const {sin, cos, max, min, abs, PI} = Math, clamp = T.MathUtils.clamp, smooth = T.MathUtils.smoothstep
export const PART = 6 // the layer of everything that belongs to the animal
export function createOctopus({phone = false} = {}) {
  const sim = createSim(), flesh = createFlesh(phone ? {cols: 8, armRows: 44, bodyRows: 26} : {}), root = new T.Group(), hide = fleshMaterial()
  const mesh = new T.Mesh(flesh.geometry, hide); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; root.add(mesh)

  // A sucker: a soft ring around a deep cup. It looks along +y. Lathed, radius one.
  const cup = new T.LatheGeometry([[.0, -.30], [.20, -.28], [.36, -.10], [.52, .14], [.68, .29], [.82, .30], [.95, .18], [1.03, -.02], [1.14, -.20], [1.34, -.36]].filter((_, i) => !phone || ![1, 4, 6, 8].includes(i)).reverse().map(p => new T.Vector2(p[0] + .0001, p[1])), phone ? 9 : 14)
  const places = []; for (let s = .085, i = 0; s < .985; i++) { const r = thick(s); places.push({s, side: i % 2 ? 1 : -1, r: r * .43 * (1 + .12 * sin(i * 2.1))}); s += r * (phone ? .60 : .47) / LENGTH + .0022 }
  const n = places.length * ARMS, cups = new T.InstancedMesh(cup, partMaterial('cup'), n), rest = new Float32Array(n * 3), info = new Float32Array(n * 4)
  for (let k = 0; k < ARMS; k++) places.forEach((p, i) => { const a = (k + .5) * PI * 2 / ARMS, l = .042 + p.s * LENGTH, j = k * places.length + i; rest.set([-sin(a) * l, -.02, cos(a) * l], j * 3); info.set([p.r, p.s, .8, .12 + .88 * p.s], j * 4) })
  cup.setAttribute('rest', new T.InstancedBufferAttribute(rest, 3)); cup.setAttribute('info', new T.InstancedBufferAttribute(info, 4)); cups.instanceMatrix.setUsage(T.DynamicDrawUsage); cups.frustumCulled = false; cups.castShadow = false; cups.receiveShadow = true; root.add(cups)
  const press = new Float32Array(n)

  const ball = new T.SphereGeometry(1, phone ? 24 : 40, phone ? 16 : 28), gold = eyeMaterial(), eyes = [0, 1].map(() => { const e = new T.Mesh(ball, gold); e.scale.setScalar(EYE); e.castShadow = false; root.add(e); return e })
  // Lids: a shell around each eye with an opening that can close.
  const AROUND = phone ? 20 : 32, DEEP = 7, lids = [0, 1].map(s => {
    const g = new T.BufferGeometry(), c = (AROUND + 1) * DEEP, idx = []; for (let i = 0; i < AROUND; i++) for (let j = 0; j < DEEP - 1; j++) { const a = i * DEEP + j, b = a + DEEP; idx.push(a, a + 1, b, b, a + 1, b + 1) }
    g.setIndex(idx); g.setAttribute('position', new T.BufferAttribute(new Float32Array(c * 3), 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(c * 3), 3)); g.setAttribute('rest', new T.BufferAttribute(new Float32Array(c * 3).map((_, i) => [(s ? -1 : 1) * .05, .09, .02][i % 3]), 3)); g.setAttribute('info', new T.BufferAttribute(new Float32Array(c * 4), 4))
    const m = new T.Mesh(g, partMaterial('lid')); m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true; m.userData.open = -1; root.add(m); return m
  })
  const lidShape = (m, open) => {
    if (abs(open - m.userData.open) < .004) return; m.userData.open = open; const p = m.geometry.attributes.position, q = m.geometry.attributes.normal
    for (let i = 0; i <= AROUND; i++) for (let j = 0; j < DEEP; j++) {
      const a = i / AROUND * PI * 2, y = sin(a), x = cos(a), edge = 1 / Math.hypot(x / 1.02, y / max(.03, .66 * open * (y > 0 ? .80 : .94))), t = j / (DEEP - 1), th = edge + (2.2 - edge) * t * t * .9 + (2.2 - edge) * t * .1, r = EYE * (1.03 + .085 * sin(min(1, t * 2.6) * PI * .5) - .10 * smooth(t, .5, 1)), st = sin(th)
      p.setXYZ(i * DEEP + j, x * st * r, y * st * r, cos(th) * r); q.setXYZ(i * DEEP + j, x * st, y * st, cos(th))
    }
    p.needsUpdate = true; m.geometry.computeVertexNormals(); q.needsUpdate = true
  }
  const M = new T.Matrix4(), X = new T.Vector3(), Y = new T.Vector3(), Z = new T.Vector3(), O = new T.Vector3(), W = new T.Vector3(0, 1, 0), look = [new T.Vector3(), new T.Vector3()]
  root.traverse(o => o.layers.enable(PART))

  const suckerPlan = places.map(p => {
    const {S, armRows, M: wide} = flesh
    let lo = 0, hi = armRows - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; S[m] <= p.s ? lo = m : hi = m }
    const a = lo, t = (p.s - S[a]) / (S[a + 1] - S[a]), cf = (p.side * .33 + 1) * wide / 2, c0 = Math.min(wide - 1, cf | 0), cu = cf - c0
    return {a, t, t0: 1 - t, holdOff: Math.round(p.s * 23), cOff: c0 * 3, cu, cu0: 1 - cu, tilt0: p.side * .50 * .45, rOff: p.r * .10, sizeScale: p.r * (.62 + .38 * smooth(p.s, .06, .26)) * smooth(p.s, .10, .19) / thick(p.s)}
  })
  function suckers() {
    const {line, armRows, radius, pos, nor, under} = flesh, arr = cups.instanceMatrix.array, hole = sim.hole, nPlaces = suckerPlan.length
    for (let k = 0; k < ARMS; k++) {
      const kRow = k * armRows, kHold = k * 24, kBase = k * nPlaces
      for (let i = 0; i < nPlaces; i++) {
        const s = suckerPlan[i], a = s.a, t = s.t, t0 = s.t0, row = kRow + a, L = row * 12, L2 = L + 12, j = kBase + i
        const r = radius[row] * t0 + radius[row + 1] * t, h = sim.hold[kHold + s.holdOff]; press[j] += (h - press[j]) * .3
        const pj = press[j], tilt = s.tilt0 * (1 - .7 * pj), cu = s.cu, cu0 = s.cu0
        Z.set(line[L + 3] * t0 + line[L2 + 3] * t, line[L + 4] * t0 + line[L2 + 4] * t, line[L + 5] * t0 + line[L2 + 5] * t)
        X.set(line[L + 9] * t0 + line[L2 + 9] * t, line[L + 10] * t0 + line[L2 + 10] * t, line[L + 11] * t0 + line[L2 + 11] * t)
        // Every sucker sits on the skin as it is now, not where the skin ought to be.
        const a0 = under(k, a) + s.cOff, a1 = under(k, a + 1) + s.cOff
        Y.set(
          (nor[a0] * cu0 + nor[a0 + 3] * cu) * t0 + (nor[a1] * cu0 + nor[a1 + 3] * cu) * t,
          (nor[a0 + 1] * cu0 + nor[a0 + 4] * cu) * t0 + (nor[a1 + 1] * cu0 + nor[a1 + 4] * cu) * t,
          (nor[a0 + 2] * cu0 + nor[a0 + 5] * cu) * t0 + (nor[a1 + 2] * cu0 + nor[a1 + 5] * cu) * t
        ).normalize()
        O.set(
          (pos[a0] * cu0 + pos[a0 + 3] * cu) * t0 + (pos[a1] * cu0 + pos[a1 + 3] * cu) * t,
          (pos[a0 + 1] * cu0 + pos[a0 + 4] * cu) * t0 + (pos[a1 + 1] * cu0 + pos[a1 + 4] * cu) * t,
          (pos[a0 + 2] * cu0 + pos[a0 + 5] * cu) * t0 + (pos[a1 + 2] * cu0 + pos[a1 + 5] * cu) * t
        ).addScaledVector(Y, s.rOff)
        Y.addScaledVector(X, tilt).normalize(); X.crossVectors(Y, Z).normalize(); Z.crossVectors(X, Y)
        let size = r * s.sizeScale * (1 + .22 * pj)
        if (hole) { const {c, axis} = hole, x = O.x - c[0], y = O.y - c[1], z = O.z - c[2], d = x * axis[0] + y * axis[1] + z * axis[2], q = Math.hypot(x - axis[0] * d, y - axis[1] * d, z - axis[2] * d); if (q < .16) size *= d > 0 ? smooth(d, .035, .075) + (q > .05 && d > .012 ? smooth(q, .05, .1) : 0) : smooth(-d, .10, .16) }
        const deep = size * .78 * (1 - .35 * pj); M.makeBasis(X.multiplyScalar(size), Y.multiplyScalar(deep), Z.multiplyScalar(size)); M.setPosition(O); M.toArray(arr, j * 16)
      }
    }
    cups.instanceMatrix.needsUpdate = true
  }
  let blink = 0, nextBlink = 1.7
  function pose(watch, open = 1, wide = 0) {
    flesh.eyes.forEach((e, i) => {
      const m = lids[i]; lidShape(m, open); Z.copy(e.out); if (look[i].lengthSq()) Z.lerp(look[i], .55).normalize(); Y.copy(W).addScaledVector(Z, -W.dot(Z)); if (Y.lengthSq() < .02) Y.copy(e.up); Y.lerp(e.up, .35).addScaledVector(Z, -Y.dot(Z)).normalize(); X.crossVectors(Y, Z); M.makeBasis(X, Y, Z); m.quaternion.setFromRotationMatrix(M); m.position.copy(e.at)
      const g = look[i]; if (watch) { O.copy(watch).sub(e.at).normalize(); const d = O.dot(e.out); if (d < .80) O.addScaledVector(e.out, .80 - d + .5).normalize(); } else O.copy(e.out); g.lerp(O, g.lengthSq() ? .12 : 1).normalize()
      // However the animal lies, its pupil stays level.
      Z.copy(g); Y.copy(W).addScaledVector(Z, -W.dot(Z)); if (Y.lengthSq() < .01) Y.copy(e.up); Y.normalize(); X.crossVectors(Y, Z).normalize(); M.makeBasis(X, Y, Z); eyes[i].quaternion.setFromRotationMatrix(M); eyes[i].position.copy(e.at).addScaledVector(e.out, .012 * wide); eyes[i].scale.setScalar(EYE * (1 + .55 * wide)); m.scale.setScalar(1 + .55 * wide); m.position.addScaledVector(e.out, .012 * wide)
    })
  }
  return {
    root, sim, flesh, mesh, cups, gold, skin, lids, eyes,
    // Time passes for the skin and the eyes; the movement itself is stepped by the game.
    update(dt, watch, shown = true, peek = 0) {
      skin.time.value += dt; flesh.update(sim, shown); suckers()
      nextBlink -= dt; if (nextBlink < 0) { blink = 1; nextBlink = 3 + (sim.time * 7.3) % 4 } blink = max(0, blink - dt * 3.2)
      pose(watch, (1 - .62 * skin.hush.value * (1 - peek)) * (1 - sin(blink * PI) * .97) * (1 + .35 * peek), peek); gold.userData.dim.value = skin.hush.value * .97 * (1 - peek); skin.upward.value.set(...sim.n); { const h = sim.height * (1 - .42 * sim.flat); skin.floorAt.value.set(sim.b[0] - sim.n[0] * h, sim.b[1] - sim.n[1] * h, sim.b[2] - sim.n[2] * h) }
    },
    keep: () => ({...flesh.keep(), cups: cups.instanceMatrix.array.slice(), q: [...eyes, ...lids].map(o => [o.position.clone(), o.quaternion.clone()]), up: skin.upward.value.clone(), foot: skin.floorAt.value.clone(), f: [...sim.f], wave: skin.wave.value, hush: skin.hush.value, spike: skin.spike.value, time: skin.time.value, open: lids[0].userData.open, at: skin.groundAt.value.clone(), b: [...sim.b], n: [...sim.n]}),
    give(k) { flesh.give(k); cups.instanceMatrix.array.set(k.cups); cups.instanceMatrix.needsUpdate = true; [...eyes, ...lids].forEach((o, i) => { o.position.copy(k.q[i][0]); o.quaternion.copy(k.q[i][1]) }); lids.forEach(m => lidShape(m, k.open)); skin.upward.value.copy(k.up); skin.floorAt.value.copy(k.foot); skin.wave.value = k.wave; skin.hush.value = k.hush; skin.spike.value = k.spike; skin.time.value = k.time; skin.groundAt.value.copy(k.at) }
  }
}
