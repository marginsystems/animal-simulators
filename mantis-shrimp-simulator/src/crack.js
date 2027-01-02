// How a pane breaks. Cracks grow side by side in small steps and see each other. The rules, all from how glass behaves:
//   a crack never crosses a crack, because an open crack is an edge and nothing pulls across it;
//   near an edge it turns until it meets it at a right angle;
//   two cracks that come towards each other pass a little, then each hooks into the other and they cut out a sliver;
//   what is cut off on all sides is a loose piece.
// Lengths are in decimetres, times in whatever the caller's clock counts.
const {sin, cos, PI, abs, min, max, hypot, atan2, sqrt} = Math, wrap = a => atan2(sin(a), cos(a))
const SEE = .36, TURN = 1 / .13, ASIDE = .095, CELL = .2
export function createCracks({width, height, random, most = 5200, mini = false}) {
  const X = width / 2, segs = [], tips = [], breaks = [], grid = new Map(), key = (i, j) => i * 4096 + j
  let ids = 0
  const inside = (x, y) => abs(x) < X && y > 0 && y < height
  function put(s) { const n = segs.push(s) - 1, a = Math.floor(min(s.x0, s.x1) / CELL), b = Math.floor(max(s.x0, s.x1) / CELL), c = Math.floor(min(s.y0, s.y1) / CELL), d = Math.floor(max(s.y0, s.y1) / CELL); s.n = n; for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) { const k = key(i + 64, j + 64), l = grid.get(k); l ? l.push(n) : grid.set(k, [n]) } return s }
  let stamp = 0
  const near1 = []; let found = 0 // `around` fills near1 and says how many: this runs thousands of times in one blow
  function around(x, y, r) { stamp++; found = 0; const i1 = Math.floor((x + r) / CELL), j0 = Math.floor((y - r) / CELL), j1 = Math.floor((y + r) / CELL); for (let i = Math.floor((x - r) / CELL); i <= i1; i++) for (let j = j0; j <= j1; j++) { const l = grid.get(key(i + 64, j + 64)); if (l) for (let q = 0; q < l.length; q++) { const s = segs[l[q]]; if (s.seen !== stamp) { s.seen = stamp; near1[found++] = s } } } return found }
  // Which pieces a tip has to mind. At its own root it may touch what it sprang from.
  const minds = (tip, s, far) => s.tip !== tip ? tip.web && far < .1 || !(s.tip === tip.from && tip.len < far) && !(s.tip.from === tip && tip.len - s.tip.forkAt < far) && !(s.tip.from && s.tip.from === tip.from && abs(s.tip.forkAt - tip.forkAt) < .004 && tip.len < far) && !(s.tip.star === tip.star && s.tip.root === tip.root && tip.root !== null && tip.len < far) : tip.pieces.length - s.at > 6
  const tipOf = (x, y, dir, brk, o = {}) => { const t = {id: ids++, x, y, dir, brk, star: null, root: null, from: null, bend: (random() - .5) * .8, len: 0, done: false, side: false, pieces: [], lean: (random() < .5 ? -1 : 1) * (.45 + .55 * random()), ...o}; tips.push(t); return t }
  // Lets all `runs` = [{tip, left, t, forks}] grow together, the one that is earliest first. Gives back where cracks met.
  function grow(runs, pace) {
    const met = [], touched = new Set(), step = mini ? .016 : .042
    while (runs.length && segs.length < most) {
      let k = 0; for (let i = 1; i < runs.length; i++) if (runs[i].t < runs[k].t) k = i
      const run = runs[k], tip = run.tip, end = () => runs.splice(runs.indexOf(run), 1); if (tip.done || !(run.left > 1e-4)) { end(); continue }
      if (!inside(tip.x, tip.y) || !Number.isFinite(tip.dir)) { tip.done = true; end(); continue } // one that began on the rim has nowhere to go
      touched.add(tip); let ds = min(run.left, step * (.8 + .5 * random()))
      // the nearest edge of another crack
      let d = SEE, qx = 0, qy = 0, who = null, atTip = false
      if (!mini && !tip.hair) for (let nn = 0, mm = around(tip.x, tip.y, SEE); nn < mm; nn++) {
        const s = near1[nn]; if (s.tip.brk === tip.brk || !minds(tip, s, .42)) continue; const vx = s.x1 - s.x0, vy = s.y1 - s.y0, u = max(0, min(1, ((tip.x - s.x0) * vx + (tip.y - s.y0) * vy) / (vx * vx + vy * vy || 1))), x = s.x0 + vx * u, y = s.y0 + vy * u, ex = x - tip.x, ey = y - tip.y, e = sqrt(ex * ex + ey * ey)
        if (e < d) { d = e; qx = x; qy = y; who = s; atTip = u > .98 && !s.tip.done && s.at === s.tip.pieces.length - 1 }
      }
      if (!mini && (tip.web || who && tip.turning > .8)) ds *= .5 // small steps wherever it turns, so that no corner shows
      const was0 = tip.dir
      if (tip.web) tip.dir += tip.web * ds * .9
      tip.dir += (random() - .5) * (mini ? .10 : random() < .06 ? .5 : .06) + tip.bend * ds * .35
      if (who && d < .075 && !atTip) { const to = wrap(atan2(qy - tip.y, qx - tip.x) - tip.dir); if (abs(to) < 1.9) tip.dir += max(-ds * TURN * 2.6, min(ds * TURN * 2.6, to * ds / .05)) }
      else if (who && abs(tip.turned || 0) < (tip.side ? .7 : 1.9) && (!tip.side || d < .24)) {
        const was = tip.dir
        const to = atan2(qy - tip.y, qx - tip.x), off = wrap(to - tip.dir), k1 = 1 - d / SEE
        if (atTip && abs(off) < 1.25 && cos(who.tip.dir - tip.dir) < -.2) { if (d * abs(sin(off)) < ASIDE * 1.5 && off > -.9) tip.dir -= ds * TURN * .35 * k1 } // both keep to their right, so they miss each other's tip
        else if (abs(off) < 2.4) { tip.dir += max(-ds * TURN, min(ds * TURN, off * ds / .07 * k1)) } // past it, each is drawn to the other's side, no tighter than glass bends
        tip.turned = (tip.turned || 0) + tip.dir - was
      }
      let x = tip.x + cos(tip.dir) * ds, y = tip.y + sin(tip.dir) * ds, u = 1, hit = null
      if (who && tip.len > .03 && d > .002 && d < ds * 1.15 && abs(wrap(atan2(qy - tip.y, qx - tip.x) - tip.dir)) < 1.1) { x = qx + (qx - tip.x) * .02; y = qy + (qy - tip.y) * .02 }
      // cut the step at the first crack in its way
      for (let nn = 0, mm = around(tip.x, tip.y, ds * 1.6 + .02); nn < mm; nn++) {
        const s = near1[nn]; if (!minds(tip, s, .012)) continue; const ax = x - tip.x, ay = y - tip.y, bx = s.x1 - s.x0, by = s.y1 - s.y0, det = ax * by - ay * bx; if (abs(det) < 1e-12) continue
        const cx = s.x0 - tip.x, cy = s.y0 - tip.y, p = (cx * by - cy * bx) / det, q = (cx * ay - cy * ax) / det; if (p > 1e-6 && p <= u && q >= -1e-6 && q <= 1 + 1e-6) { u = p; hit = s }
      }
      x = tip.x + (x - tip.x) * u; y = tip.y + (y - tip.y) * u; let out = false
      if (!inside(x, y)) { out = true; const ax = x - tip.x, ay = y - tip.y; let v = 1; if (abs(x) > X) v = min(v, (Math.sign(x) * X - tip.x) / ax); if (y < 0) v = min(v, -tip.y / ay); if (y > height) v = min(v, (height - tip.y) / ay); v = v > 0 ? min(1, v) : 0; x = tip.x + ax * v; y = tip.y + ay * v; hit = null }
      tip.turning = abs(wrap(tip.dir - was0)) / ds
      const l = hypot(x - tip.x, y - tip.y), dur = l / pace; if (l > 1e-6) { const s = put({x0: tip.x, y0: tip.y, x1: x, y1: y, tip, at: tip.pieces.length, birth: run.t, dur, s0: tip.len, len: l, rem: 0, last: tip.last ?? tip.dir}); tip.last = atan2(y - tip.y, x - tip.x); s.dir = tip.last; tip.pieces.push(s); tip.x = x; tip.y = y; tip.len += l }
      run.t += dur; run.left -= max(l, .012)
      if (out) { tip.done = true; end(); continue }
      if (hit) { tip.done = true; const other = hit.tip.brk; met.push({x, y, t: run.t, between: other !== tip.brk, angle: abs(wrap(atan2(hit.y1 - hit.y0, hit.x1 - hit.x0) - tip.dir))}); if (other !== tip.brk) { tip.brk.links.add(other); other.links.add(tip.brk) } end(); continue }
      if (run.forks > 0 && run.left > .12 && tip.len > (mini ? .05 : .16) && random() < (mini ? .10 : .085)) { const f = tipOf(tip.x, tip.y, tip.dir + (random() < .5 ? -1 : 1) * (.44 + .26 * random()), tip.brk, {from: tip, forkAt: tip.len, side: true}); run.forks--; runs.push({tip: f, left: run.left * (.25 + .45 * random()), t: run.t, forks: run.forks - 1}) }
    }
    for (const t of touched) { let r = 0; for (let i = t.pieces.length - 1; i >= 0; i--) { const s = t.pieces[i]; s.end = r; r += s.len; s.rem = r; s.done = t.done } }
    return {met, touched}
  }
  // The break that a blow at x, y would reach for, if there is one that is not joined to a break right here already.
  const REACH = 1.75
  function partner(x, y) { let best = null, d = REACH; const here = breaks.find(b => hypot(b.x - x, b.y - y) < .16); for (const b of breaks) { const e = hypot(b.x - x, b.y - y); if (e < .30 || e >= d || here?.links.has(b)) continue; d = e; best = b } return best }
  function strike(x, y, power, birth, pace, {near = [], hot = null} = {}) {
    const old = breaks.find(b => hypot(b.x - x, b.y - y) < .05), me = old || {x, y, links: new Set(), id: breaks.length}, runs = [], mate = mini ? null : partner(x, y); if (!old) breaks.push(me)
    const n = mini ? old ? 2 : 10 : 8 + Math.floor(random() * 5), a0 = mate ? atan2(mate.y - y, mate.x - x) : random() * 6.283, root = {}, long = Math.floor(random() * n)
    for (let i = 0; i < n; i++) {
      const dir = a0 + (i + (i ? (random() - .5) * .5 : 0)) / n * 2 * PI; let left = (.10 + .32 * random() ** 1.6 + (i % 4 === long % 4 ? .35 + .75 * random() : 0)) * (.45 + .65 * power); if (mini) left = (.045 + .085 * random() ** 1.5) * (.8 + .4 * power)
      const t = tipOf(x, y, dir, me, {root, star: me, side: i !== 0}); if (mate && i === 0) { const d = hypot(mate.x - x, mate.y - y); t.dir = a0 - ASIDE / d; t.bend = 0; left = d * .80 }
      runs.push({tip: t, left, t: birth, forks: mini ? 0 : 2}); if (mini) t.bend = 0
    }
    // around the blow itself the glass is full of hairs that go nowhere
    if (!mini) for (let i = 0, m = 9 + Math.floor(random() * 7); i < m; i++) runs.push({tip: tipOf(x, y, random() * 2 * PI, me, {root, star: me, side: true, hair: true}), left: .035 + .10 * random() ** 2, t: birth, forks: 0})
    // short cracks across, from spoke to spoke, a little later: the start of a web
    const late = []; if (!mini) for (let i = 0, m = 4 + Math.floor(random() * 5); i < m; i++) late.push(.05 + .17 * random() ** 1.3 + .02 * i * random())
    if (mate) { // and the old break answers: with the crack that already points here, or with a new one
      const back = atan2(y - mate.y, x - mate.x), d = hypot(mate.x - x, mate.y - y), own = tips.filter(t => t.brk === mate && !t.done && abs(wrap(atan2(y - t.y, x - t.x) - t.dir)) < .75 && hypot(t.x - x, t.y - y) < d + .1).sort((a, b) => hypot(a.x - x, a.y - y) - hypot(b.x - x, b.y - y))[0], t = own || tipOf(mate.x, mate.y, back - ASIDE / d, mate, {root: {}, star: mate})
      if (own) { const e = hypot(x - t.x, y - t.y); t.dir += wrap(atan2(y - t.y, x - t.x) - ASIDE / max(e, .2) - t.dir) * .8 } t.bend = 0; runs.push({tip: t, left: (own ? hypot(t.x - x, t.y - y) : d) * .82, t: birth + d * .25 / pace, forks: 1})
    }
    for (const {tip, len, forks} of near) if (!tip.done && !runs.some(r => r.tip === tip)) runs.push({tip, left: len, t: birth + hypot(tip.x - x, tip.y - y) * .5 / pace, forks})
    const from = segs.length, r = grow(runs, pace), spokes = tips.filter(t => t.root === root && t.len > .1), web = []
    for (const q of late) { const own = spokes.filter(t => t.len > q + .01 && !tips.some(f => f.from === t && abs(f.forkAt - q) < .012)); if (!own.length) continue; const t = own[Math.floor(random() * own.length)], s = t.pieces.find(s => s.s0 + s.len >= q), way = random() < .5 ? 1 : -1, u = (q - s.s0) / s.len, cx = s.x0 + (s.x1 - s.x0) * u, cy = s.y0 + (s.y1 - s.y0) * u; const out = s.dir + way * (PI / 2 + .12); web.push({tip: tipOf(cx + cos(out) * .0006, cy + sin(out) * .0006, out, me, {from: t, forkAt: q, side: true, web: way / q}), left: q * (.5 + .7 * random()), t: s.birth + (30 * .015) / pace, forks: 0}) }
    const w = grow(web, pace); r.met.push(...w.met); for (const t of w.touched) r.touched.add(t); return {...r, from, mate, me}
  }
  // ---- what is cut off. The pane is laid out in small squares, cracks are walls, and what cannot be reached is a piece.
  const W = 640, H = Math.round(W * height / width), S = width / W
  let label = null, stack = null
  function regions() {
    if (!label) { label = new Int16Array(W * H); stack = new Int32Array(W * H) }
    label.fill(-1); const wall = (x, y) => { const i = Math.floor((x + X) / S), j = Math.floor(y / S); if (i >= 0 && j >= 0 && i < W && j < H) label[j * W + i] = -2 }
    for (const s of segs) { const n = Math.ceil(s.len / S * 2) + 1; for (let k = 0; k <= n; k++) { const u = k / n; wall(s.x0 + (s.x1 - s.x0) * u, s.y0 + (s.y1 - s.y0) * u) } }
    const list = []
    for (let c = 0; c < W * H; c++) if (label[c] === -1) {
      const id = list.length, r = {id, cells: 0, sx: 0, sy: 0}; let top = 0; stack[top++] = c; label[c] = id
      while (top) { const q = stack[--top], i = q % W, j = (q - i) / W; r.cells++; r.sx += i; r.sy += j; if (i > 0 && label[q - 1] === -1) { label[q - 1] = id; stack[top++] = q - 1 } if (i < W - 1 && label[q + 1] === -1) { label[q + 1] = id; stack[top++] = q + 1 } if (j > 0 && label[q - W] === -1) { label[q - W] = id; stack[top++] = q - W } if (j < H - 1 && label[q + W] === -1) { label[q + W] = id; stack[top++] = q + W } }
      r.x = (r.sx / r.cells + .5) * S - X; r.y = (r.sy / r.cells + .5) * S; r.area = r.cells * S * S; list.push(r)
    }
    // squares under a crack, and crumbs too small to be a piece, go to a neighbour
    const crumb = list.map(r => r.cells < 40); for (let round = 0; round < 12; round++) { let open = 0; for (let c = 0; c < W * H; c++) { const v = label[c]; if (v >= 0 && !crumb[v]) continue; const i = c % W; let to = -9; for (const q of [i > 0 ? c - 1 : -1, i < W - 1 ? c + 1 : -1, c - W, c + W]) if (q >= 0 && q < W * H && label[q] >= 0 && !crumb[label[q]]) { to = label[q]; break } if (to >= 0) label[c] = to; else open++ } if (!open) break }
    for (let c = 0; c < W * H; c++) if (label[c] < 0) label[c] = 0
    const real = list.filter((r, i) => !crumb[i]); let main = real[0]; for (const r of real) if (r.area > main.area) main = r; return {list: real, main, label, W, H, S, count: list.length + 1}
  }
  function clear() { segs.length = tips.length = breaks.length = 0; grid.clear(); ids = 0 }
  return {segs, tips, breaks, strike, partner, regions, clear, REACH}
}
// The outline of every region as a closed line of corners, simplified. Used for pieces that fall and for the last wave.
export const outlines = (...a) => { const g = tracing(...a); for (;;) { const r = g.next(); if (r.done) return r.value } }
// The same in small bites, for the moment that must not stutter.
export function* tracing({label, W, H, S}, X, keep = () => true, slack = .010) {
  const next = new Map(), C = W + 1, add = (id, a, b) => { let m = next.get(id); if (!m) next.set(id, m = new Map()); const l = m.get(a); l ? l.push(b) : m.set(a, [b]) }
  for (let j = 0; j < H; j++) { if (j % 24 === 23) yield; for (let i = 0; i < W; i++) { const v = label[j * W + i]; if (!keep(v)) continue; const a = j * C + i
    if (j === 0 || label[(j - 1) * W + i] !== v) add(v, a, a + 1); if (i === W - 1 || label[j * W + i + 1] !== v) add(v, a + 1, a + 1 + C); if (j === H - 1 || label[(j + 1) * W + i] !== v) add(v, a + 1 + C, a + C); if (i === 0 || label[j * W + i - 1] !== v) add(v, a + C, a) } }
  const out = []; let bite = 0
  for (const [id, m] of next) { if (++bite % 16 === 0) yield
    let best = null; while (m.size) { const start = m.keys().next().value, loop = []; let at = start; for (;;) { loop.push(at); const l = m.get(at); if (!l) break; const to = l.pop(); if (!l.length) m.delete(at); at = to; if (at === start) break } if (!best || loop.length > best.length) best = loop }
    const pts = best.map(c => [(c % C) * S - X, Math.floor(c / C) * S]), far = pts.reduce((k, p, i) => hypot(p[0] - pts[0][0], p[1] - pts[0][1]) > hypot(pts[k][0] - pts[0][0], pts[k][1] - pts[0][1]) ? i : k, 0)
    const thin = (a, b) => { const [x0, y0] = pts[a], [x1, y1] = pts[b % pts.length], l = hypot(x1 - x0, y1 - y0) || 1; let k = -1, d = slack; for (let i = a + 1; i < b; i++) { const e = abs((pts[i][0] - x0) * (y1 - y0) - (pts[i][1] - y0) * (x1 - x0)) / l; if (e > d) { d = e; k = i } } return k < 0 ? [pts[a]] : [...thin(a, k), ...thin(k, b)] }
    const poly = far ? [...thin(0, far), ...thin(far, pts.length)] : pts; if (poly.length > 2) out.push({id, poly})
  }
  return out
}
