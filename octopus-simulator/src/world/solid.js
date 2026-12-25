// What the octopus can feel: the world as simple solids with exact distances. It walks on the distance to the
// nearest of them, so floors, walls, glass, chair legs and ceilings are all the same thing to it.
const list = []
let active = list
// A prim gives the signed distance and the direction away from its surface.
const SMALL = new Set(['leg', 'chairs', 'sign', 'bucket', 'bench', 'glass', 'perch'])
export const solid = {
  list,
  clear() { list.length = 0; active = list },
  // Box with rounded edges, turned about the upright axis.
  box(x, y, z, hx, hy, hz, turn = 0, tag = '') { const o = {kind: 0, x, y, z, hx, hy, hz, c: Math.cos(turn), s: Math.sin(turn), reach: Math.hypot(hx, hy, hz), tag, on: true}; list.push(o); return o },
  // Upright cylinder.
  tube(x, y, z, r, hy, tag = '') { const o = {kind: 1, x, y, z, r, hy, reach: Math.hypot(r, hy), tag, on: true}; list.push(o); return o },
  ball(x, y, z, r, tag = '') { const o = {kind: 2, x, y, z, r, reach: r, tag, on: true}; list.push(o); return o },
  // The room itself: solid outside of these walls.
  room(x0, y0, z0, x1, y1, z1, tag = '') { const o = {kind: 3, x0, y0, z0, x1, y1, z1, reach: 1e9, x: 0, y: 0, z: 0, tag, on: true}; list.push(o); return o },
  // Only what is near the animal is looked at until the next call.
  focus(x, y, z, r = 2.2) { active = list.filter(o => o.on && Math.hypot(o.x - x, o.y - y, o.z - z) - o.reach < r) },
  // What stands in the way of a camera: walls and large things, not chair legs.
  large() { active = list.filter(o => o.on && !SMALL.has(o.tag)) },
  everything() { active = list.filter(o => o.on) }
}
const g = [0, 0, 0]
function one(o, x, y, z) {
  if (o.kind === 0) {
    const dx = x - o.x, dy = y - o.y, dz = z - o.z, lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c
    const qx = Math.abs(lx) - o.hx, qy = Math.abs(dy) - o.hy, qz = Math.abs(lz) - o.hz; let gx = 0, gy = 0, gz = 0, d
    if (qx <= 0 && qy <= 0 && qz <= 0) { d = Math.max(qx, qy, qz); if (d === qx) gx = lx < 0 ? -1 : 1; else if (d === qy) gy = dy < 0 ? -1 : 1; else gz = lz < 0 ? -1 : 1 }
    else { const ax = Math.max(qx, 0), ay = Math.max(qy, 0), az = Math.max(qz, 0); d = Math.sqrt(ax * ax + ay * ay + az * az); gx = lx < 0 ? -ax / d : ax / d; gy = dy < 0 ? -ay / d : ay / d; gz = lz < 0 ? -az / d : az / d }
    g[0] = gx * o.c + gz * o.s; g[1] = gy; g[2] = -gx * o.s + gz * o.c; return d
  }
  if (o.kind === 1) {
    const dx = x - o.x, dy = y - o.y, dz = z - o.z, h = Math.hypot(dx, dz) || 1e-6, qr = h - o.r, qy = Math.abs(dy) - o.hy, sy = dy < 0 ? -1 : 1
    if (qr <= 0 && qy <= 0) { if (qr > qy) { g[0] = dx / h; g[1] = 0; g[2] = dz / h; return qr } g[0] = g[2] = 0; g[1] = sy; return qy }
    const ar = Math.max(qr, 0), ay = Math.max(qy, 0), d = Math.hypot(ar, ay); g[0] = dx / h * ar / d; g[1] = sy * ay / d; g[2] = dz / h * ar / d; return d
  }
  if (o.kind === 2) { const dx = x - o.x, dy = y - o.y, dz = z - o.z, h = Math.hypot(dx, dy, dz) || 1e-6; g[0] = dx / h; g[1] = dy / h; g[2] = dz / h; return h - o.r }
  const a = x - o.x0, b = o.x1 - x, c = y - o.y0, d = o.y1 - y, e = z - o.z0, f = o.z1 - z, m = Math.min(a, b, c, d, e, f)
  g[0] = g[1] = g[2] = 0; if (m === a) g[0] = 1; else if (m === b) g[0] = -1; else if (m === c) g[1] = 1; else if (m === d) g[1] = -1; else if (m === e) g[2] = 1; else g[2] = -1
  return m
}
export const hit = {d: 0, x: 0, y: 1, z: 0, o: null}
// The nearest surface: distance and the direction away from it.
export function near(x, y, z) {
  let best = 1e9
  for (let i = 0; i < active.length; i++) { const o = active[i]; if (o.kind < 3 && best < 1e8) { const dx = x - o.x, dy = y - o.y, dz = z - o.z, far = best + o.reach; if (far > 0 && dx * dx + dy * dy + dz * dz > far * far) continue } const d = one(o, x, y, z); if (d < best) { best = d; hit.x = g[0]; hit.y = g[1]; hit.z = g[2]; hit.o = o } }
  hit.d = best; return hit
}
// The direction away from everything close by, nearer things counting for more. Turns smoothly in corners.
export const lean = {x: 0, y: 1, z: 0}
export function feel(x, y, z, k = .05) {
  let sx = 0, sy = 0, sz = 0; const low = near(x, y, z).d
  for (let i = 0; i < active.length; i++) { const d = one(active[i], x, y, z), w = Math.exp((low - d) / k); if (w > .001) { sx += g[0] * w; sy += g[1] * w; sz += g[2] * w } }
  const l = Math.hypot(sx, sy, sz); if (l > .05) { lean.x = sx / l; lean.y = sy / l; lean.z = sz / l } else { lean.x = hit.x; lean.y = hit.y; lean.z = hit.z } return lean
}
// How far one can see from a towards b (0 to 1), feeling the way along.
export function clearTo(ax, ay, az, bx, by, bz, r = .02) {
  const dx = bx - ax, dy = by - ay, dz = bz - az, l = Math.hypot(dx, dy, dz) || 1e-6; let t = 0
  for (let i = 0; i < 48 && t < l; i++) { const d = near(ax + dx / l * t, ay + dy / l * t, az + dz / l * t).d - r; if (d < .002) return t / l; t += Math.max(d, .01) }
  return 1
}
