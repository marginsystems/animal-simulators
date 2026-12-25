// Just enough physics: stiff bodies that touch the floor and the furniture with a set of points on their skin.
// Everything the numbers on screen claim (height, time, speed) is read from here.
import {Matrix3, Quaternion, Vector3} from 'three'
import {SOLID, ROOM} from './room.js'
const G = 9.81, r = new Vector3(), n = new Vector3(), v = new Vector3(), a = new Vector3(), b = new Vector3(), t = new Vector3(), iq = new Quaternion()
export function touchPoints(shape) {
  const out = []
  if (shape.kind === 'ball') return [new Vector3()]
  if (shape.kind === 'can') { const {r: R, h} = shape, top = shape.top ?? R; for (const [y, q, m] of [[-h / 2, R, 12], [-h / 2, R * .5, 6], [h / 2, top, 10], [0, Math.max(R, top) * .97, 8]]) for (let i = 0; i < m; i++) out.push(new Vector3(Math.cos(i / m * 6.2832) * q, y, Math.sin(i / m * 6.2832) * q)); out.push(new Vector3(0, -h / 2, 0)); return out }
  const {w, h, d} = shape, nx = Math.min(5, Math.max(2, Math.round(w / .05) + 1)), nz = Math.min(5, Math.max(2, Math.round(d / .05) + 1)); for (const y of [-h / 2, h / 2]) for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) out.push(new Vector3((i / (nx - 1) - .5) * w, y, (k / (nz - 1) - .5) * d)); return out
}
export class Body {
  constructor(shape, mass = .3, {bounce = .18, grip = .42} = {}) {
    this.shape = shape; this.im = 1 / mass; this.bounce = bounce; this.grip = grip; this.p = new Vector3(); this.q = new Quaternion(); this.v = new Vector3(); this.w = new Vector3(); this.points = touchPoints(shape); this.R = shape.kind === 'ball' ? shape.r : 0
    const [x, y, z] = shape.kind === 'ball' ? [shape.r * .8, shape.r * .8, shape.r * .8] : shape.kind === 'can' ? [shape.r, shape.h / 2, shape.r] : [shape.w / 2, shape.h / 2, shape.d / 2], k = 1 / 3.2
    this.ii = new Vector3(1 / (mass * k * (y * y + z * z)), 1 / (mass * k * (x * x + z * z)), 1 / (mass * k * (x * x + y * y))); this.awake = false; this.air = 0; this.from = 0; this.rest = 0; this.fallT = 0; this.still = 0; this.touching = 0
  }
  turned(x, out) { iq.copy(this.q).conjugate(); return out.copy(x).applyQuaternion(iq).multiply(this.ii).applyQuaternion(this.q) }
  hit(at, x, y, z) { this.awake = true; this.still = 0; this.v.x += x * this.im; this.v.y += y * this.im; this.v.z += z * this.im; r.copy(at).sub(this.p); b.set(x, y, z); t.crossVectors(r, b); this.w.add(this.turned(t, a)) }
  // `land(speed, floor)` is called on the first touch after a flight.
  step(dt, land) {
    if (!this.awake) return
    this.v.y -= G * dt; this.v.multiplyScalar(1 - .05 * dt); this.w.multiplyScalar(1 - .35 * dt); const before = -this.v.y
    this.p.addScaledVector(this.v, dt); const s = this.w.length(); if (s > 1e-6) this.q.premultiply(iq.setFromAxisAngle(a.copy(this.w).divideScalar(s), s * dt)).normalize()
    // A fall begins when the middle has sunk below where it rested, and that is where height and time are counted from.
    if (this.p.y < this.rest - .012) this.fallT += dt; else this.fallT = 0
    let touched = 0, floor = false, hard = 0
    for (let round = 0; round < 3; round++) for (const l of this.points) {
      r.copy(l).applyQuaternion(this.q); const x = this.p.x + r.x, y = this.p.y + r.y, z = this.p.z + r.z, R = this.R; let deep = 0
      if (y < R) { deep = R - y; n.set(0, 1, 0); floor = true }
      for (const s of SOLID) if (x > s[0] - R && x < s[1] + R && y > s[2] - R && y < s[3] + R && z > s[4] - R && z < s[5] + R) { const e = [x - s[0] + R, s[1] + R - x, y - s[2] + R, s[3] + R - y, z - s[4] + R, s[5] + R - z]; let k = 0; for (let i = 1; i < 6; i++) if (e[i] < e[k]) k = i; if (e[k] > deep) { deep = e[k]; n.set(k === 0 ? -1 : k === 1 ? 1 : 0, k === 2 ? -1 : k === 3 ? 1 : 0, k === 4 ? -1 : k === 5 ? 1 : 0) } }
      for (const [d, nx, nz] of [[ROOM.x0 + R - x, 1, 0], [x - ROOM.x1 + R, -1, 0], [ROOM.z0 + R - z, 0, 1], [z - ROOM.z1 + R, 0, -1]]) if (d > deep) { deep = d; n.set(nx, 0, nz) }
      if (deep <= 0) continue
      touched++; if (R) r.copy(n).multiplyScalar(-R)
      v.crossVectors(this.w, r).add(this.v); const vn = v.dot(n); if (round === 0 && vn < 0) hard = Math.max(hard, -vn)
      if (vn < 0) {
        t.crossVectors(r, n); const kn = this.im + t.dot(this.turned(t, a)), jn = -(1 + (vn < -.5 ? this.bounce : 0)) * vn / kn / (R ? 1 : 1.6); this.push(n, jn)
        v.addScaledVector(n, -vn); const vt = v.length(); if (vt > 1e-4) { v.divideScalar(vt); t.crossVectors(r, v); const kt = this.im + t.dot(this.turned(t, a)); this.push(v, -Math.min(vt / kt / 1.6, this.grip * jn)) }
      }
      const fix = Math.max(0, deep - .0004) * (R ? .8 : .22); this.p.addScaledVector(n, fix)
    }
    if (touched) { if (this.air > .06) land?.(Math.max(hard, before), floor); this.air = 0; this.from = this.p.y; this.touching++ } else { this.air += dt; this.from = Math.max(this.from, this.p.y); this.touching = 0 }
    if (touched && this.v.lengthSq() < .0006 && this.w.lengthSq() < .02) { if ((this.still += dt) > .25) { this.awake = false; this.rest = this.p.y; this.fallT = 0; this.v.set(0, 0, 0); this.w.set(0, 0, 0) } } else this.still = 0
  }
  push(d, j) { this.v.addScaledVector(d, j * this.im); b.copy(d).multiplyScalar(j); t.crossVectors(r, b); this.w.add(this.turned(t, a)) }
}
