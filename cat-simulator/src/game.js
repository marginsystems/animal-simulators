// The round: walking, jumping, climbing, the paw, what falls and what it costs, the noise and the people upstairs.
// No drawing here. It runs in fixed steps, for the player and for the bot alike.
import * as T from 'three'
import {V, clamp, damp, lerp, ss} from './util.js'
import {BASKET, DOOR, PERCHES, ROOM, RUG, SOLID} from './room.js'
import {random} from './film.js'
import {STEP, createGait, press} from './gait.js'

export const EYE_UP = .25, ROUND = 75, ALARM = 9
const G = 9.81, wrap = a => Math.atan2(Math.sin(a), Math.cos(a))
export function createGame({tree, props, on}) {
  const g = {
    gait: createGait(),
    screen: 'menu', time: 0, real: 0, left: ROUND, score: 0, noise: 0, phase: 'night', alarm: 0, bill: [], slow: 1, watch: null, cards: null, bot: false, fell: null, ending: null, combo: 0,
    p: V(.55, 0, 1.75), v: V(), yaw: .34, pitch: .1, mode: 'walk', h: 0, ang: 0, eye: V(), bob: 0, lean: 0, still: 0, inBasket: false, shake: 0, step: 0, perch: null, goal: null,
    paw: {hold: false, t: 0, side: 1, target: null, at: V(), out: 0, swipe: 0, dir: V(), touching: false, creep: 0, rest: 0, bend: 0, roll: 0, open: 0, flat: 0}
  }
  const keys = {x: 0, y: 0}, look = V(), dir = V(), a = V(), b = V(), c = V()
  const facing = out => out.set(-Math.sin(g.yaw) * Math.cos(g.pitch), Math.sin(g.pitch), -Math.cos(g.yaw) * Math.cos(g.pitch))
  const groundAt = (x, z, y) => { let best = 0, on = null; for (const k in PERCHES) { const s = PERCHES[k]; if (x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1 && s.y <= y + .06 && s.y > best) { best = s.y; on = k } } return [best, on] }
  const eyeAt = () => { if (g.mode === 'tree') { const R = clamp(.27 * (2.35 - g.h) / 1.4, .1, .3); a.set(Math.cos(g.ang) * R, g.h, Math.sin(g.ang) * R); tree.toWorld(a, g.eye) } else g.eye.set(g.p.x, g.p.y + EYE_UP - g.crouch * .06, g.p.z); facing(dir); g.eye.addScaledVector(dir, g.lean); g.eye.y += Math.sin(g.bob) * .006; return g.eye }
  g.crouch = 0
  // Moves a paw to where it can be put down: on the ledge, this side of a wall, and beside what is standing there. Returns how thick the rug is under it.
  g.footing = q => {
    const y = g.p.y, s = g.perch && PERCHES[g.perch], ex = q.x - g.p.x, ez = q.z - g.p.z; let k = 1
    for (const o of SOLID) { if (o[3] < y + .04 || o[2] > y + .06) continue; const cut = (e, p, lo, hi) => Math.abs(e) < 1e-6 ? p > lo && p < hi ? [-1e9, 1e9] : [1, 0] : [(lo - p) / e, (hi - p) / e].sort((m, n) => m - n), [a0, a1] = cut(ex, g.p.x, o[0] - .02, o[1] + .02), [b0, b1] = cut(ez, g.p.z, o[4] - .02, o[5] + .02), into = Math.max(a0, b0); if (into >= 0 && into <= Math.min(a1, b1)) k = Math.min(k, into) }
    q.x = clamp(g.p.x + ex * k, (s ? s.x0 : ROOM.x0) + .022, (s ? s.x1 : ROOM.x1) - .022); q.z = clamp(g.p.z + ez * k, (s ? s.z0 : ROOM.z0) + .022, (s ? s.z1 : ROOM.z1) - .022)
    const beside = (p, r) => { const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz), R = r + .021; if (d < R && d > 1e-5) { q.x = p.x + dx / d * R; q.z = p.z + dz / d * R } }
    for (const it of props.list) { const o = it.body.shape, p = it.body.p; if (!it.broken && o.r && Math.abs(p.y - y - (o.h ?? 2 * o.r) / 2) < .05) beside(p, o.r) }
    if (y < .1 && !tree.state.gone) beside(tree.group.position, .12)
    const rise = y < .01 ? RUG.h * ss(-.004, .004, Math.min(RUG.w - Math.abs(q.x - RUG.x), RUG.d - Math.abs(q.z - RUG.z))) : 0; q.y += rise; return rise
  }

  // --- where a jump would go: the ledge you look at, or the tree ---
  function aim() {
    if (g.mode === 'air') return g.goal = null
    facing(dir); let best = null, score = 1e9; const from = g.mode === 'tree' ? g.eye : a.copy(g.p)
    const ty = tree.group.position, dx = ty.x - g.p.x, dz = ty.z - g.p.z, dt = Math.hypot(dx, dz), off = Math.abs(wrap(Math.atan2(-dx, -dz) - g.yaw))
    if (g.mode !== 'tree' && !tree.state.gone && dt < 1.75 && off < .5) { best = {tree: true, name: 'the tree', at: V(ty.x, clamp(g.p.y + .55 + g.pitch * .5, .5, 1.25), ty.z)}; score = off * 1.4 + .15 + dt * .2 }
    for (const k in PERCHES) { if (k === g.perch) continue; const s = PERCHES[k], inX = Math.min(.13, (s.x1 - s.x0) / 2), inZ = Math.min(.13, (s.z1 - s.z0) / 2)
      // The place on the ledge closest to the line of sight.
      const mx = clamp(from.x + dir.x * 1.6, s.x0 + inX, s.x1 - inX), mz = clamp(from.z + dir.z * 1.6, s.z0 + inZ, s.z1 - inZ), ex = mx - from.x, ez = mz - from.z, d = Math.hypot(ex, ez), o = Math.abs(wrap(Math.atan2(-ex, -ez) - g.yaw)), up = Math.abs(Math.atan2(s.y - g.eye.y, d) - g.pitch); if (d > 2.5 || d < .12 || o > .5 || up > .42 || s.y - g.p.y > 1.45) continue
      const q = o * 1.5 + up * .7 + d * .16; if (q < score) { score = q; best = {perch: k, name: s.name, at: V(mx, s.y, mz)} } }
    g.goal = best
  }
  function jump() {
    if (g.screen !== 'play' || g.mode === 'air' || g.ending || g.ride) return // it holds on for dear life
    facing(dir); aim(); const t = g.goal; let to
    if (g.mode === 'tree') { tree.push(-dir.x * .75, -dir.z * .75, g.h); tree.shake(g.eye, .1); on.sound('rustle'); g.p.copy(g.eye); g.p.y -= EYE_UP; to = t && !t.tree ? t.at : V(clamp(g.p.x + dir.x * 1.3, -2.7, 2.6), 0, clamp(g.p.z + dir.z * 1.3, -2.3, 2.4)) }
    else to = t ? t.at : V(clamp(g.p.x - Math.sin(g.yaw) * .75, -2.8, 2.7), 0, clamp(g.p.z - Math.cos(g.yaw) * .75, -2.4, 2.4))
    if (!t) to.y = groundAt(to.x, to.z, g.p.y)[0]
    // A true throw: rise a little above the higher of the two places, then fall.
    const land = t?.tree ? to.y - EYE_UP : to.y, top = Math.max(g.p.y, land) + (t ? .14 : .16), vy = Math.sqrt(2 * G * (top - g.p.y)), time = vy / G + Math.sqrt(2 * (top - land) / G)
    g.v.set((to.x - g.p.x) / time, vy, (to.z - g.p.z) / time); if (t?.tree) { const k = Math.max(0, 1 - .3 / Math.hypot(to.x - g.p.x, to.z - g.p.z)); g.v.x *= k; g.v.z *= k }
    g.mode = 'air'; g.air = {to, t, time, at: 0}; g.perch = null; g.paw.hold = false; on.sound('hop'); g.jumped = true
  }
  function drop(x, z) { const y = groundAt(x, z, g.p.y - .1)[0], top = g.p.y + .05, vy = Math.sqrt(2 * G * .05), time = vy / G + Math.sqrt(2 * (top - y) / G); g.v.set((x - g.p.x) / time, vy, (z - g.p.z) / time); g.mode = 'air'; g.air = {to: V(x, y, z), t: null, time, at: 0}; g.perch = null; on.sound('hop') }
  function land() {
    const {t} = g.air; if (t?.tree && !tree.state.gone) { g.mode = 'tree'; g.h = g.p.y + EYE_UP; g.ang = Math.atan2(g.p.z - tree.group.position.z, g.p.x - tree.group.position.x); const s = Math.hypot(g.v.x, g.v.z) || 1; tree.push(g.v.x / s * .62, g.v.z / s * .62, g.h); tree.shake(g.eye, .15); on.sound('rustle', 1.6); noise(3); g.v.set(0, 0, 0); return }
    const [y, k] = groundAt(g.p.x, g.p.z, g.p.y + .1); g.p.y = y; g.perch = k; g.mode = 'walk'; g.crouch = 1; g.v.set(0, 0, 0); on.sound('pad', 2)
  }

  // --- the paw ---
  function choose() {
    facing(dir); let best = null, score = 1e9
    for (const it of props.all) { if (it.broken || it.gift && it.counted) continue; const p = it.body.p; b.copy(p).sub(g.eye); const d = b.length() - it.reach * .6; if (d > (g.mode === 'tree' ? .78 : .66)) continue; const o = b.normalize().angleTo(dir); if (o > .62) continue; const q = o + d * .55 - (it.special || it.star ? .12 : 0) + (it.loose && it.bauble ? .4 : 0) + (it.counted ? .35 : 0); if (q < score) { score = q; best = it } }
    return best
  }
  const home = s => c.set(s * .062, -.135, -.15)
  function hold(down) {
    const w = g.paw; if (g.screen !== 'play' || g.ending || g.ride) { w.hold = false; return }
    if (down) { if (w.hold || g.mode === 'air') return; w.hold = true; w.t = 0; w.creep = 0; w.target = choose(); if (w.target) { b.copy(w.target.body.p).sub(g.eye); w.side = b.x * Math.cos(g.yaw) - b.z * Math.sin(g.yaw) > 0 ? 1 : -1 } on.sound('reach'); return }
    if (!w.hold) return; w.hold = false; w.swipe = 1; whack()
  }
  function whack() {
    const w = g.paw, it = w.target && !w.target.broken ? w.target : choose(); facing(dir); const flat = Math.hypot(dir.x, dir.z) || 1; on.sound('whack'); g.slaps = (g.slaps || 0) + 1
    if (g.mode === 'tree') { tree.push(dir.x / flat * .52, dir.z / flat * .52, g.h); tree.shake(a.copy(g.eye).addScaledVector(dir, .3), .13); on.sound('rustle'); noise(1.2) }
    else { const d = Math.hypot(tree.group.position.x - g.p.x, tree.group.position.z - g.p.z); if (d < 1.15 && !tree.state.gone) { tree.push(dir.x / flat * .2, dir.z / flat * .2, .8); tree.shake(a.copy(g.eye).addScaledVector(dir, .35), .12); on.sound('rustle') } }
    if (!it) return; const p = it.body.p; b.copy(p).sub(g.eye); if (b.length() - it.reach > .72) return
    b.y = 0; b.normalize(); const pow = 1.5 + Math.min(1, w.t) * .7
    if (it.bauble && !it.loose) { it.vel.x += b.x * 13; it.vel.z += b.z * 13; on.sound('tink'); it.slip += .5 + Math.min(.6, w.t * .6); if (it.slip >= .95 || it.special && it.slip >= .5) { props.free(it); it.body.v.set(b.x * pow, .5, b.z * pow) } return }
    if (it.star && !it.loose) { props.free(it); it.body.v.set(b.x * 1.3, .9, b.z * 1.3); it.body.w.set(3, 2, 5); on.sound('bell'); return }
    if (it.gift) { on.sound('rustle', 1.5); count(it); it.torn = true; props.burst(p, V(0, .6, 0), .035, '#d9c9a4', 16, random, .7) }
    const m = 1 / it.body.im, s = it.gift ? .5 : pow; it.body.hit(a.copy(p).add(V(0, it.reach * .25, 0)), b.x * m * s, m * .55, b.z * m * s); on.sound(it.ring ? 'bell' : 'tink', .6)
  }
  function pawStep(dt) {
    const w = g.paw, s = w.side; w.t += dt; w.touching = false; g.teeter = false; home(s); const cy = Math.cos(g.yaw), sy = Math.sin(g.yaw), rest = a.set(g.eye.x + c.x * cy + c.z * sy, g.eye.y + c.y + (w.hold ? .02 : 0), g.eye.z - c.x * sy + c.z * cy)
    if (w.hold && g.watch) { w.target = null; w.out = Math.max(0, w.out - dt * 9); w.at.lerp(rest, 1 - Math.exp(-dt * 60)); g.leanTo = 0 } // it takes the paw back and watches
    else if (w.hold) {
      if (!w.target || w.target.broken || w.target.body.fallT > .05 && !w.target.star) { if (w.target) w.lost = (w.lost || 0) + dt; if (!w.target || w.lost > .45) { w.target = choose(); w.lost = 0 } } else w.lost = 0
      facing(dir); const it = w.target
      if (it) {
        const p = it.body.p; b.set(p.x - g.eye.x, 0, p.z - g.eye.z); const d3 = p.distanceTo(g.eye), d = b.length() || 1; b.divideScalar(d); w.dir.copy(b)
        const near = it.body.shape.kind === 'box' && !it.star ? .5 * (Math.abs(b.x * Math.cos(it.turn || 0) - b.z * Math.sin(it.turn || 0)) * it.body.shape.w + Math.abs(b.x * Math.sin(it.turn || 0) + b.z * Math.cos(it.turn || 0)) * it.body.shape.d) : it.body.shape.r ?? .05
        // Lean in, then stretch the leg out, slowly. This is the joke, so it takes its time.
        g.leanTo = clamp(d3 - .40, 0, .3); w.out = Math.min(1, w.out + dt / .5); const y = p.y + (it.bauble ? -it.r * .45 : Math.min(it.reach * .3, .035)); const slant = it.bauble ? 1 : it.body.shape.kind === 'can' ? .6 : 0, cs = Math.cos(slant), sn = Math.sin(slant) * s, R = near + .012, want = c.set(p.x + (-b.x * cs + cy * sn) * R, y, p.z + (-b.z * cs - sy * sn) * R), k = 1 - Math.exp(-dt * (4 + 9 * ss(.2, .8, w.t))); w.at.lerp(want, k)
        if (w.at.distanceTo(want) < .03 && w.t > .35) {
          w.touching = true; w.creep += dt; const speed = .03 + .055 * ss(.3, 2.2, w.creep)
          if (it.bauble && !it.loose) { const lean = .75 * ss(0, 1.5, w.creep); it.vel.x += (b.x * lean - it.dir.x) * 60 * dt - it.vel.x * 6 * dt; it.vel.z += (b.z * lean - it.dir.z) * 60 * dt - it.vel.z * 6 * dt; if ((it.slip += dt * .62) > 1.25) { props.free(it); on.sound('tink', .4) } }
          else if (it.star && !it.loose) { if ((it.slip += dt) > 1.4) { props.free(it); it.body.v.set(b.x * .3, 0, b.z * .3); it.body.w.set(b.z * 2, 0, -b.x * 2) } }
          else if (it.body.air < .05) { const B = it.body, up = V(0, 1, 0).applyQuaternion(B.q).y; B.awake = true; B.still = 0; if (up < .988 && up > .5 && !it.gift && !it.light && (it.price > 20)) g.teeter = true; if (up > .9 && !it.gift) { const v = B.v.x * b.x + B.v.z * b.z; if (v < speed) { B.v.x += b.x * (speed - v); B.v.z += b.z * (speed - v) } } else if (it.gift) { B.v.x += b.x * .02; B.v.z += b.z * .02 } if ((w.tick = (w.tick || 0) - dt) < 0) { w.tick = .1 + random() * .08; on.sound('scrape', .8) } }
        }
      } else { g.leanTo = .05; w.out = Math.min(1, w.out + dt / .4); w.at.lerp(c.copy(g.eye).addScaledVector(dir, .31).add(V(0, -.03, 0)), 1 - Math.exp(-dt * 7)) }
    } else {
      g.leanTo = 0; w.lost = 0
      if (w.swipe > 0) { w.swipe = Math.max(0, w.swipe - dt / .3); const k = 1 - w.swipe; facing(dir); c.copy(g.eye).addScaledVector(dir, .34 + .12 * Math.sin(k * 3.14)); c.x += -s * cy * (.16 * k - .06); c.z += s * sy * (.16 * k - .06); c.y -= .04 + .14 * k * k; w.at.lerp(c, 1 - Math.exp(-dt * 38)); w.out = 1 }
      else { w.out = Math.max(0, w.out - dt / .3); w.at.lerp(rest, 1 - Math.exp(-dt * 11)); if (w.out < .1) w.at.copy(rest) }
    }
    press(w, !!w.target?.bauble, dt)
  }

  // --- money and noise ---
  function count(it, extra = {}) { if (it.counted) return; it.counted = true; g.score += it.price; g.bill.push({name: it.name, price: it.price, why: it.why, ...extra}); on.paid(it, it.price, extra) }
  function noise(n) { if (n > 4) g.alert = 1.9; if (g.phase === 'night') g.noise = Math.min(100, g.noise + n) }
  g.landed = (it, speed, floor) => {
    const b2 = it.body, drop = b2.rest - b2.p.y, air = b2.fallT; if (g.screen !== 'play') { if (speed > 1.6 && it.breaks) props.smash(it, speed, random); return }
    if (drop < .12 && speed < 1.4) { if (speed > .35) on.sound(it.light ? 'pad' : 'tink', .5); return }
    const real = {height: drop, air, speed}, loud = clamp(speed / 4, .3, 1.4) * (it.bang || 1)
    if (it.breaks && speed > 1.7) { props.smash(it, speed, random); on.sound(it.breaks === 'glass' ? 'glass' : it.breaks === 'wood' ? 'wood' : 'china', it.bauble && !it.special ? .55 : 1); noise((it.bauble ? 3.2 : 11 * (it.quiet || 1)) * loud) }
    else { on.sound(it.light ? 'pad' : it.ring ? 'bell' : 'thud', clamp(speed / 3, .2, 1)); noise(it.light ? .2 : 6 * loud) }
    g.shake = Math.max(g.shake, it.light || it.bauble ? 0 : .35 * loud); if (drop > .25) count(it, real); if (g.watch === it) { g.fell = real; g.watchHold = it.spill ? 2 : 1.45; on.fell(it, real) }
  }
  g.treeHooks = {
    // Off the table to the side from which the player sees more of the fall.
    aside(a) { if (a <= .16 || a >= 1.16) return a; const o = tree.group.position, v = Math.atan2(g.p.z - o.z, g.p.x - o.x); return Math.abs(Math.sin(v - .16)) > Math.abs(Math.sin(v - 1.16)) ? .16 : 1.16 },
    goes() { on.sound('creak'); on.treeGoes(); g.treeFall = {t0: g.time, from: tree.group.position.clone()}; if (g.screen === 'play') { g.watchTree = 1; if (g.mode === 'tree') { g.riding = g.ride = true; g.paw.hold = false; g.leanTo = 0 } } },
    hits(speed, rate) {
      on.sound('timber'); g.shake = 2.2; const first = !g.treeDown; g.treeDown = true; if (!first) return; let n = 0
      for (const it of props.baubles) if (!it.loose && !it.broken) { const low = it.body.p.y < .5; if (low && random() < .8 || random() < .45) { props.free(it); it.body.v.add(V((random() - .5) * 2.4, random() * 1.4, (random() - .5) * 2.4)); n++ } }
      if (!props.star.loose) { props.free(props.star); props.star.body.v.set(tree.state.lean.x * 1.7, 1.7, tree.state.lean.z * 1.7) } g.fizz = .55; g.freeze = .11; tree.power.value = 1.9
      { // Whatever stands where it lands goes flying, and needles hang in the air.
        const l = Math.hypot(tree.state.lean.x, tree.state.lean.z) || 1, dx = tree.state.lean.x / l, dz = tree.state.lean.z / l, base = tree.group.position
        for (const it of props.list) { if (it.star || it.broken) continue; const p = it.body.p, x = p.x - base.x, z = p.z - base.z, along = x * dx + z * dz, side = x * -dz + z * dx; if (along < .15 || along > 2.35 || Math.abs(side) > 1.15) continue; const k = it.gift ? .45 : 1, s = Math.sign(side) || 1; it.body.awake = true; it.body.still = 0; it.body.v.add(V((dx * (.5 + random()) - dz * s * .7) * k, (1.1 + random() * 1.1) * k, (dz * (.5 + random()) + dx * s * .7) * k)); it.body.w.add(V(random() - .5, random() - .5, random() - .5).multiplyScalar(14 * k)) }
        for (let i = 0; i < 6; i++) props.burst(V(base.x + dx * (.3 + i * .32), .16 + random() * .2, base.z + dz * (.3 + i * .32)), V(0, 1.2, 0), .013, '#2f6b35', 14, random, .9) }
      if (g.screen === 'play') { const it = {name: 'The tree', price: 1250, why: 'With everything on it'}; g.treeSpeed = speed; g.treeTime = g.time - g.treeFall.t0; count(it, {speed, height: 2.1}); on.treeDown(speed, g.treeTime); g.aftermath = true }
    }
  }
  // --- the end ---
  function wake(why) { if (g.phase !== 'night') return; g.phase = 'awake'; g.alarm = ALARM; g.noise = 100; g.why = why; on.wake(why) }
  // It has climbed out of the wreck: on its feet, on the floor, here.
  g.put = (x, z, yaw) => { g.p.set(x, 0, z); g.v.set(0, 0, 0); g.air = null; g.perch = null; g.mode = 'walk'; g.h = 0; g.riding = false; g.yaw = yaw; g.pitch = -.12 }
  function finish(innocent) { g.ending = {innocent, t: 0}; g.paw.hold = false; if (innocent) { g.total = g.score * 2 } else g.total = g.score; on.finish(innocent) }

  function move(dt) {
    let x = keys.x, y = keys.y; if (g.ending || g.cut > 0 || g.ride) x = y = 0; const len = Math.hypot(x, y); if (len > 1) { x /= len; y /= len }
    g.pace = 0; g.crouch = damp(g.crouch, 0, 7, dt); g.lean = damp(g.lean, g.leanTo || 0, 5, dt); if (len > .1) g.still = 0; else g.still += dt
    if (g.mode === 'tree') {
      const up = g.pitch > -.5 ? y : -y * .8; g.h = clamp(g.h + up * .62 * dt, .1, 1.98); g.ang += x * dt * 1.5 * (Math.cos(g.yaw + g.ang + Math.PI / 2) > 0 ? 1 : 1); g.p.copy(g.eye); g.p.y -= EYE_UP
      if (Math.abs(y) + Math.abs(x) > .2) { g.bob += dt * 9; if ((g.step -= dt) < 0) { g.step = .34; on.sound('rustle', .5); tree.shake(g.eye, .05); noise(.25) } tree.push(Math.cos(g.ang) * dt * .16 * len, Math.sin(g.ang) * dt * .16 * len, g.h) }
      if (g.h < .16 && up < 0 || tree.state.resting) { g.mode = 'air'; g.riding = false; g.v.set(Math.cos(g.ang) * .7, .3, Math.sin(g.ang) * .7); g.air = {to: null, t: null, at: 0} } return
    }
    if (g.mode === 'air') {
      g.v.y -= G * dt; g.p.addScaledVector(g.v, dt); g.p.x = clamp(g.p.x, ROOM.x0 + .12, ROOM.x1 - .14); g.p.z = clamp(g.p.z, ROOM.z0 + .1, ROOM.z1 - .1); g.air.at += dt; const t = g.air.t, [y2] = groundAt(g.p.x, g.p.z, g.p.y + .05)
      if (t?.tree ? g.air.at >= g.air.time : g.v.y < 0 && g.p.y <= y2) land(); return
    }
    const sp = 1.25 * (g.perch && g.perch !== 'sofa' ? .6 : 1) * (g.paw.hold ? .35 : 1), cy = Math.cos(g.yaw), sy = Math.sin(g.yaw), wx = (x * cy - y * sy) * sp, wz = (-x * sy - y * cy) * sp; g.v.x = damp(g.v.x, wx, 10, dt); g.v.z = damp(g.v.z, wz, 10, dt); let nx = g.p.x + g.v.x * dt, nz = g.p.z + g.v.z * dt
    const blocked = (px, pz) => px < ROOM.x0 + .12 || px > ROOM.x1 - .14 || pz < ROOM.z0 + .12 || pz > ROOM.z1 - .12 || SOLID.some(s => px > s[0] - .07 && px < s[1] + .07 && pz > s[4] - .07 && pz < s[5] + .07 && s[3] > g.p.y + .05 && s[2] < g.p.y + .27) || !tree.state.gone && Math.hypot(px - tree.group.position.x, pz - tree.group.position.z) < .22 || props.list.some(it => it.gift && it.body.p.y < .4 && Math.hypot(px - it.body.p.x, pz - it.body.p.z) < it.reach + .04 && g.p.y < .1 && Math.hypot(px - it.body.p.x, pz - it.body.p.z) < Math.hypot(g.p.x - it.body.p.x, g.p.z - it.body.p.z))
    if (blocked(nx, g.p.z)) { nx = g.p.x; g.v.x = 0 } if (blocked(nx, nz)) { nz = g.p.z; g.v.z = 0 }
    if (g.perch) { // walk along the edge, not over it by accident: whoever keeps walking against it for a moment hops down
      const s = PERCHES[g.perch], ax = clamp(nx, s.x0 + .05, s.x1 - .05), az = clamp(nz, s.z0 + .05, s.z1 - .05), over = Math.hypot(ax - nx, az - nz) > 1e-4 && len > .5 && !g.paw.hold; g.edge = over ? (g.edge || 0) + dt : 0; if (g.edge > .38) { g.edge = 0; const l = Math.hypot(wx, wz) || 1; drop(clamp(ax + wx / l * .42, ROOM.x0 + .2, ROOM.x1 - .3), clamp(az + wz / l * .42, ROOM.z0 + .2, ROOM.z1 - .2)); return } nx = ax; nz = az }
    const went = Math.hypot(nx - g.p.x, nz - g.p.z); g.p.x = nx; g.p.z = nz; g.pace = went / Math.max(1e-6, dt); if (went > .001) { if ((g.step -= went) < 0) { g.step = Math.max(0, g.step + STEP); g.leg = g.leg ? 0 : 1; on.sound('pad') } const beat = -6.283 * went / STEP; g.bob += beat + wrap(6.283 * Math.min(1, g.step / STEP) - g.bob - beat) * Math.min(1, went * 12) } // the head dips as a paw takes the weight
    g.inBasket = g.p.y < .1 && Math.hypot(g.p.x - BASKET.x, g.p.z - BASKET.z) < BASKET.r + .1
  }
  g.simulate = raw => {
    g.real += raw; const want = g.screen !== 'play' ? 1 : g.hold ? .006 : g.watch ? (g.watch.special ? .13 : .17) : g.cut > 0 ? .3 : g.watchTree > 0 ? g.treeDown ? .5 : tree.state.angle < .55 ? .55 : .30 : g.teeter ? .34 : 1; g.slow = damp(g.slow, want, want < g.slow ? 26 : 7, raw); let dt = raw * g.slow; if (g.freeze > 0) { g.freeze -= raw; dt *= .04 } g.time += dt
    if (g.screen === 'play') {
      if (g.bot) bot(dt); eyeAt(); move(dt); g.gait.live(g, dt); eyeAt(); aim(); pawStep(dt)
      if (g.phase === 'night') { if ((g.left -= dt) <= 0) { g.left = 0; wake('time') } g.noise = Math.max(0, g.noise - dt * .75); if (g.noise >= 99.5) wake('noise') }
      else if (!g.ending) { if (!(g.watchTree > 0) && !(g.cut > 0)) { const was = Math.ceil(g.alarm * 1.6); g.alarm -= dt; if (g.alarm < ALARM - 1.6 && Math.ceil(g.alarm * 1.6) !== was) on.sound('step', lerp(1.1, .35, g.alarm / ALARM)); if (g.alarm <= 0) finish(g.inBasket && g.still > .35); else if (g.inBasket && g.still > 1.6 && g.alarm < ALARM - 2.5) finish(true) } }
      else if ((g.ending.t += raw) > (g.ending.innocent ? 4.2 : 3.6) && g.screen === 'play') { g.screen = 'over'; on.over() }
      if (g.watch && (g.fell || g.watch.broken) || g.watch && !g.fell && g.watchAge > 5) { if ((g.watchHold = (g.watchHold ?? .9) - raw) < 0) { g.watch = null; g.fell = null } } if (g.watch) g.watchAge = (g.watchAge || 0) + raw
      if (g.watchTree > 0 && g.treeDown) { g.watchTree -= raw * .52; if (g.watchTree <= 0 && g.aftermath) { g.aftermath = false; g.ride = false; g.cut = 2.1 } }
      // The wreck, then the face of whoever did it, then the bill, then the people.
      if (g.cut > 0 && (g.cut -= raw) <= 0) { g.wakeIn = 1.3; on.bill() } if (g.wakeIn > 0 && (g.wakeIn -= raw) <= 0) noise(100)
      // Worth watching: something dear has left its ledge and is on the way down.
      if (!g.watch && !g.ending) for (const it of props.all) if (!it.broken && !it.counted && !it.gift && it.price >= 29 && (it.special || !it.bauble) && it.body.awake && it.body.v.y < -.3 && it.body.p.y < it.body.rest - .008 && it.body.p.y > .28 && !g.watchTree) { g.watch = it; g.fell = null; g.watchHold = undefined; g.watchAge = 0; on.falls(it); break }
    }
    // How fast the tree moves away from the cat: that is the moment to hit it.
    g.swing = tree.state.rate.x * -Math.sin(g.yaw) + tree.state.rate.z * -Math.cos(g.yaw); tree.step(dt, g.treeHooks); if (g.fizz !== undefined) { g.fizz -= dt; if (g.fizz > 0) tree.power.value = Math.max(1, tree.power.value - dt * 5); if (g.fizz < 0) { if (!g.fizzed) { g.fizzed = true; on.sound('fizz') } tree.power.value = Math.max(g.cut > 0 || !(g.watchTree > 0) ? 0 : Math.min(tree.power.value, .55), tree.power.value - dt * (.35 + random() * 1.4) * (g.cut > 0 ? 1.1 : 1)) } }
    props.step(dt, random, {land: g.landed}); g.shake = Math.max(0, g.shake - raw * 2.4); g.alert = Math.max(0, (g.alert || 0) - raw)
    if (g.screen === 'play' && tree.state.gone && g.mode === 'walk' && !g.treeDown) { /* stand and watch */ }
  }
  g.press = (name, down = true) => { if (name === 'jump') { if (down) jump() } else if (name === 'paw') hold(down); else if (name in {left: 1, right: 1, up: 1, down: 1}) { const v = down ? 1 : 0; if (name === 'left') g.kl = v; if (name === 'right') g.kr = v; if (name === 'up') g.ku = v; if (name === 'down') g.kd = v; g.way((g.kr || 0) - (g.kl || 0), (g.ku || 0) - (g.kd || 0)) } }
  g.way = (x, y) => { keys.x = x; keys.y = y }
  g.look = (dx, dy) => { g.yaw = wrap(g.yaw - dx); g.pitch = clamp(g.pitch - dy, -1.35, 1.35) }
  g.facing = facing; g.eyeAt = eyeAt; g.count = count; g.wake = wake; g.choose = choose
  g.reset = () => {
    Object.assign(g, {hold: false, time: 0, left: ROUND, score: 0, total: 0, noise: 0, phase: 'night', alarm: 0, bill: [], slow: 1, watch: null, fell: null, ending: null, mode: 'walk', h: 0, yaw: .955, pitch: -.29, gait: createGait(), bob: 0, step: STEP, leg: 0, lean: 0, leanTo: 0, still: 0, shake: 0, perch: 'table', treeDown: false, cut: 0, wakeIn: 0, freeze: 0, aftermath: false, alert: 0, teeter: false, treeFall: null, watchTree: 0, ride: false, fizz: undefined, fizzed: false, riding: false, slaps: 0, jumped: false, kl: 0, kr: 0, ku: 0, kd: 0, crouch: 0, inBasket: false, plan: null, why: ''}); g.p.set(.53, PERCHES.table.y, .045); g.v.set(0, 0, 0); keys.x = keys.y = 0; Object.assign(g.paw, {hold: false, t: 0, target: null, out: 0, swipe: 0, creep: 0, lost: 0}); eyeAt(); g.paw.at.copy(g.eye).add(V(.05, -.14, -.1)); tree.reset(); props.reset()
  }
  // --- the bot plays with the same buttons a person has ---
  function bot(dt) {
    const B = g.plan ??= {t: 0, i: 0, held: 0, wait: 0}, turn = (x, y, z) => { const dx = x - g.eye.x, dy = y - g.eye.y, dz = z - g.eye.z, k = 1 - Math.exp(-dt * 6), yaw = Math.atan2(-dx, -dz); g.yaw = wrap(g.yaw + wrap(yaw - g.yaw) * k); g.pitch += (Math.atan2(dy, Math.hypot(dx, dz)) - g.pitch) * k; return Math.abs(wrap(yaw - g.yaw)) }
    B.t += dt; g.way(0, 0); if (g.watch || g.ending || g.cut > 0) { if (g.paw.hold && g.watch) hold(false); return }
    const walkTo = (x, z, near) => { const d = Math.hypot(x - g.p.x, z - g.p.z), o = turn(x, g.p.y + .2, z); if (d < near) return true; if (o < .5) g.way(Math.sin(B.t * 1.3) * .1, 1); return false }
    if (g.phase !== 'night') { if (g.paw.hold) hold(false); if (g.mode === 'air') return; if (g.perch || g.mode === 'tree') { turn(BASKET.x, .1, BASKET.z); if ((B.wait += dt) > .5) { B.wait = 0; jump() } return } walkTo(BASKET.x, BASKET.z, .06); return }
    B.short ??= random() < .5; const targets = B.short ? ['milk', 'laptop', 'tree'] : ['milk', 'cookies', 'globe', 'laptop', 'nut', 'stick0', 'clock', 'stick1', 'tree'], id = targets[B.i]; if (g.mode === 'air' || !id) return
    if (id === 'tree') { if (g.mode === 'tree') { if (g.h < 1.25) { turn(tree.group.position.x + 1, 2.6, tree.group.position.z + 1.4); g.way(0, 1); return } const s = tree.state; turn(tree.group.position.x + 1.2, 1.2, tree.group.position.z + 1.2); if (!g.paw.hold && !g.paw.swipe) hold(true); else if (g.paw.hold && g.paw.t > .16 && (g.swing > .05 || s.angle < .008 && Math.abs(g.swing) < .02)) hold(false); return } if (g.perch) { turn(tree.group.position.x, .3, tree.group.position.z); g.way(0, 1); return } const dt2 = Math.hypot(tree.group.position.x - g.p.x, tree.group.position.z - g.p.z); if (dt2 > 1.5) walkTo(tree.group.position.x, tree.group.position.z, .2); else { turn(tree.group.position.x, .7, tree.group.position.z); if (g.goal?.tree && (B.wait += dt) > .5) { B.wait = 0; jump() } } return }
    const it = props.list.find(o => o.id === id); if (it.counted || it.broken || B.held > 6.5) { if (g.paw.hold) hold(false); B.i++; B.held = B.wait = 0; return }
    const s = PERCHES[it.on]; if (g.perch !== it.on) { if (g.paw.hold) hold(false); const ax = clamp(g.p.x, s.x0 - .5, s.x1 + .5), az = clamp(g.p.z, s.z0 - .55, s.z1 + .5); const d = Math.hypot(it.home.x - g.p.x, it.home.z - g.p.z); if (g.perch && !g.goal) { turn(it.home.x, s.y, it.home.z); if ((B.wait += dt) > .6) { B.wait = 0; jump() } return } if (d > 1.1 && !g.perch) { walkTo(it.home.x, it.home.z, .9); if (g.v.length() < .1) g.way(.8, .3); return } turn(it.home.x, s.y + .1, it.home.z); if ((B.wait += dt) > .55 && g.goal?.perch === it.on) { B.wait = 0; jump() } return }
    // Stand so that the edge is on the far side, then push.
    const p = it.body.p, ox = it.on === 'mantel' ? s.x1 - .06 : clamp(p.x + (p.x > (s.x0 + s.x1) / 2 ? -.3 : .3), s.x0 + .05, s.x1 - .05), oz = it.on === 'mantel' ? clamp(p.z + .22, s.z0 + .05, s.z1 - .05) : clamp(p.z + (p.z > (s.z0 + s.z1) / 2 ? -.25 : .25), s.z0 + .05, s.z1 - .05)
    if (B.held === 0 && Math.hypot(ox - g.p.x, oz - g.p.z) > .07 && (B.wait += dt) < 2.5) { const dx = ox - g.p.x, dz = oz - g.p.z, l = Math.hypot(dx, dz); turn(p.x, p.y, p.z); g.way((dx * Math.cos(g.yaw) - dz * Math.sin(g.yaw)) / l, (-dx * Math.sin(g.yaw) - dz * Math.cos(g.yaw)) / l); return }
    turn(p.x, p.y - .03, p.z); B.held += dt; if (!g.paw.hold && !g.paw.swipe) hold(true); if (g.paw.hold && g.paw.t > (it.on === 'mantel' ? 1.7 : 3.2)) hold(false); if (g.paw.hold && p.distanceTo(g.eye) > .5) g.way(0, .6)
  }
  return g
}
