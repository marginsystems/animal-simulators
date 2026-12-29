// The round: walking, jumping, climbing, the paw, what falls and what it costs, the noise and the people upstairs.
// No drawing here. It runs in fixed steps, for the player and for the bot alike.
import * as T from 'three'
import {V, clamp, damp, lerp, ss} from './util.js'
import {BASKET, DOOR, PERCHES, ROOM, RUG} from './room.js'
import {bodyBlocked, duckAt, flightTop, jumpTurn, steer, turnTo} from './steering.js'
import {approachStep, prepareTable, startTableFlight, tableDrop, tableFlight, tableTarget, underTable} from './table-jump.js'
import {catSolids} from './furniture.js'
import {random} from './film.js'
import {absorb, gather, pushOff, touchDown} from './jump.js'
import {advanceStep} from './footfalls.js'
import {createTracks} from './tracks.js'
import {supportPaw} from './clearance.js'
import {climbRadius} from './climb.js'
import {beginReach, newPaw, reach, release, swat} from './stroke.js'
import {cookieRay, cookieVisible} from './touch.js'
import {drivePaw} from './tabletop.js'
import {STEP, createGait, press} from './gait.js'

export const EYE_UP = .25, ROUND = 75, ALARM = 9
const G = 9.81, wrap = a => Math.atan2(Math.sin(a), Math.cos(a))
export function createGame({tree, props, on}) {
  const g = {
    gait: createGait(), tracks: createTracks(), obstacles: props.list,
    screen: 'menu', time: 0, real: 0, left: ROUND, score: 0, noise: 0, phase: 'night', alarm: 0, bill: [], slow: 1, watch: null, cards: null, bot: false, fell: null, ending: null, combo: 0,
    p: V(.55, 0, 1.75), v: V(), yaw: .34, bodyYaw: .34, fast: false, duck: 0, pitch: .1, mode: 'walk', h: 0, ang: 0, eye: V(), lean: 0, still: 0, inBasket: false, shake: 0, step: 0, perch: null, goal: null,
    paw: newPaw()
  }
  const keys = {x: 0, y: 0}, look = V(), dir = V(), a = V(), b = V(), c = V()
  const facing = out => out.set(-Math.sin(g.yaw) * Math.cos(g.pitch), Math.sin(g.pitch), -Math.cos(g.yaw) * Math.cos(g.pitch))
  const groundAt = (x, z, y) => { let best = 0, on = null; for (const k in PERCHES) { const s = PERCHES[k]; if (x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1 && s.y <= y + .06 && s.y > best) { best = s.y; on = k } } return [best, on] }
  const eyeAt = () => { if (g.mode === 'tree') { const R = climbRadius(g.h); a.set(Math.cos(g.ang) * R, g.h, Math.sin(g.ang) * R); tree.toWorld(a, g.eye) } else g.eye.set(g.p.x, g.p.y + EYE_UP, g.p.z); g.eye.y -= g.crouch * .06; facing(dir); g.eye.addScaledVector(dir, g.lean); return g.eye }
  g.crouch = 0
  g.launch = g.landing = g.air = null
  // Moves a paw to where it can be put down: on the ledge, this side of a wall, and beside what is standing there. Returns how thick the rug is under it.
  g.footing = (q, support = g) => {
    const y = support.p.y, s = support.perch && PERCHES[support.perch], ex = q.x - support.p.x, ez = q.z - support.p.z; let k = 1
    for (const o of catSolids) { if (o[3] < y + .04 || o[2] > y + .06) continue; const cut = (e, p, lo, hi) => Math.abs(e) < 1e-6 ? p > lo && p < hi ? [-1e9, 1e9] : [1, 0] : [(lo - p) / e, (hi - p) / e].sort((m, n) => m - n), [a0, a1] = cut(ex, support.p.x, o[0] - .02, o[1] + .02), [b0, b1] = cut(ez, support.p.z, o[4] - .02, o[5] + .02), into = Math.max(a0, b0); if (into >= 0 && into <= Math.min(a1, b1)) k = Math.min(k, into) }
    q.x = clamp(support.p.x + ex * k, (s ? s.x0 : ROOM.x0) + .022, (s ? s.x1 : ROOM.x1) - .022); q.z = clamp(support.p.z + ez * k, (s ? s.z0 : ROOM.z0) + .022, (s ? s.z1 : ROOM.z1) - .022)
    const beside = (p, r) => { const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz), R = r + .021; if (d < R && d > 1e-5) { q.x = p.x + dx / d * R; q.z = p.z + dz / d * R } }
    const lift = supportPaw(q, y, props.list, support.p, s, g.bodyYaw)
    if (s) {
      q.x = clamp(q.x, s.x0 + .022, s.x1 - .022)
      q.z = clamp(q.z, s.z0 + .022, s.z1 - .022)
    }
    if (y < .1 && !tree.state.gone) beside(tree.group.position, .12)
    const rise = y < .01 ? RUG.h * ss(-.004, .004, Math.min(RUG.w - Math.abs(q.x - RUG.x), RUG.d - Math.abs(q.z - RUG.z))) : 0; q.y += rise; return rise + lift
  }

  // --- where a jump would go: the ledge you look at, or the tree ---
  function travelYaw() {
    return Math.hypot(keys.x,keys.y) > .03 ? g.yaw - Math.atan2(keys.x,keys.y) : g.bodyYaw
  }
  function aim() {
    if (g.mode === 'air') return g.goal = null
    if (g.launch) return g.goal = g.launch.target
    if (g.mode === 'walk') {
      if (underTable(g.p)) return g.goal = null
      const edge = tableTarget(g,g.yaw) || (Math.hypot(keys.x,keys.y) > .03 && tableTarget(g,travelYaw()))
      if (edge) {
        g.noRoom = 0
        return g.goal = edge
      }
      if (g.duck > .18) return g.goal = null
      // At a level or downward gaze, Space on the table means a drop.
      // Only target the sill or mantel when looking up toward it.
      if (g.perch === 'table' && !g.bot &&
          (g.pitch <= .02 || Math.abs(wrap(travelYaw()-g.yaw)) > 1.1)) return g.goal = null
    }
    facing(dir); let best = null, score = 1e9; const from = g.mode === 'tree' ? g.eye : a.copy(g.p)
    const ty = tree.group.position, dx = ty.x - g.p.x, dz = ty.z - g.p.z, dt = Math.hypot(dx, dz), off = Math.abs(wrap(Math.atan2(-dx, -dz) - g.yaw))
    if (g.mode !== 'tree' && !tree.state.gone && dt < 1.75 && off < .5) { best = {tree: true, name: 'the tree', at: V(ty.x, clamp(g.p.y + .55 + g.pitch * .5, .5, 1.25), ty.z)}; score = off * 1.4 + .15 + dt * .2 }
    for (const k in PERCHES) { if (k === g.perch) continue; const s = PERCHES[k], inX = Math.min(.225, (s.x1 - s.x0) / 2), inZ = Math.min(.225, (s.z1 - s.z0) / 2)
      // The place on the ledge closest to the line of sight.
      const mx = clamp(from.x + dir.x * 1.6, s.x0 + inX, s.x1 - inX), mz = clamp(from.z + dir.z * 1.6, s.z0 + inZ, s.z1 - inZ), ex = mx - from.x, ez = mz - from.z, d = Math.hypot(ex, ez), o = Math.abs(wrap(Math.atan2(-ex, -ez) - g.yaw)), up = Math.abs(Math.atan2(s.y - g.eye.y, d) - g.pitch); if (d > 2.5 || d < .12 || o > .5 || up > .42 || s.y - g.p.y > 1.45) continue
      const q = o * 1.5 + up * .7 + d * .16; if (q < score) {
        const at = V(mx, s.y, mz)
        if (g.mode !== 'tree' && flightTop(from,at,.14) == null) continue
        score = q; best = {perch: k, name: s.name, at}
      } }
    g.goal = best
  }
  function jump() {
    if (g.screen !== 'play' || g.launch || g.mode === 'air' || g.ending || g.ride) return
    // Commit to what was under the reticle at the press, even if the
    // player looks down at the paws during the crouch.
    aim()
    const t = g.goal, direction = facing(V()), treeStart = g.mode === 'tree'
    const from = treeStart ? g.eye : g.p
    const distance = g.perch ? 1.17 : .75
    const dx = treeStart ? direction.x * 1.3 : -Math.sin(g.yaw) * distance
    const dz = treeStart ? direction.z * 1.3 : -Math.cos(g.yaw) * distance
    const down = !t && g.perch === 'table' ? tableDrop(g,travelYaw(),false) : null
    if (!t && g.perch === 'table' && !down) { g.noRoom = g.time + 1.35; return }
    const move = t?.tableMove ?? down?.tableMove
    const to = down ? down.at : t ? t.at : V(clamp(from.x + dx, treeStart ? -2.7 : -2.8, treeStart ? 2.6 : 2.7),
      0, clamp(from.z + dz, treeStart ? -2.3 : -2.4, 2.4))
    if (!t && !down) to.y = groundAt(to.x, to.z, g.p.y)[0]
    const top = move || treeStart || t?.tree ? undefined : flightTop(from,to,t ? .14 : .16)
    if (!treeStart && !move && (g.duck > .18 || underTable(from) || top === null)) {
      g.noRoom = g.time + 1.35
      return
    }
    g.noRoom = 0
    gather(g, to, t, direction)
    g.launch.top = top
    jumpTurn(g)
    if (move) prepareTable(g,move)
  }
  function launch() {
    const {target: t, to, dir, lead, stepOff, tableMove, top: planned} = g.launch
    g.launch = null
    g.crouch = 0
    if (g.mode === 'tree') {
      tree.push(-dir.x * .75, -dir.z * .75, g.h)
      tree.shake(g.eye, .1)
      on.sound('rustle')
      g.p.copy(eyeAt())
      g.p.y -= EYE_UP
    }
    const land = t?.tree ? to.y - EYE_UP : to.y
    const top = planned ?? Math.max(g.p.y, land) + (stepOff ? .05 : t ? .14 : .16)
    const vy = Math.sqrt(2 * G * (top - g.p.y))
    const time = vy / G + Math.sqrt(2 * (top - land) / G)
    g.v.set((to.x - g.p.x) / time, vy, (to.z - g.p.z) / time)
    if (t?.tree) {
      const k = Math.max(0, 1 - climbRadius(to.y) / Math.hypot(to.x - g.p.x, to.z - g.p.z))
      g.v.x *= k
      g.v.z *= k
    }
    const support = {p: to, perch: t?.perch ?? groundAt(to.x, to.z, land)[1]}
    const start = g.mode === 'walk' ? {p: g.p.clone(), perch: g.perch} : null
    g.air = {to, t, time, at: 0, lead, rise: land - g.p.y, support, start, tableMove}
    g.mode = 'air'
    g.perch = null
    if (tableMove) startTableFlight(g)
    on.sound('hop')
    if (!stepOff) g.jumped = true
  }
  function drop(x, z) {
    if (g.perch === 'table') {
      const down = tableDrop(g,g.bodyYaw,true)
      if (!down) return
      gather(g,down.at,null,facing(V()),true)
      jumpTurn(g)
      prepareTable(g,down.tableMove)
      return
    }
    const to = V(x, groundAt(x, z, g.p.y - .1)[0], z)
    const top = flightTop(g.p,to,.05)
    if (top === null) return
    gather(g, to, null, facing(V()), true)
    g.launch.top = top
    jumpTurn(g)
  }
  function land() {
    if (g.air.t?.tree && !tree.state.gone) {
      g.mode = 'tree'
      g.h = g.p.y + EYE_UP
      g.ang = Math.atan2(g.p.z - tree.group.position.z, g.p.x - tree.group.position.x)
      const speed = Math.hypot(g.v.x, g.v.z) || 1
      tree.push(g.v.x / speed * .62, g.v.z / speed * .62, g.h)
      tree.shake(g.eye, .15)
      on.sound('rustle', 1.6)
      noise(3)
    } else {
      const [y, k] = groundAt(g.p.x, g.p.z, g.p.y + .1)
      g.p.y = y
      g.duck = 0
      g.perch = k
      g.mode = 'walk'
      g.step = STEP
      on.sound('pad', 1.1 + .9 * ss(1.5, 4.4, -g.v.y))
    }
    touchDown(g)
    g.v.set(0, 0, 0)
  }

  // --- the paw ---
  function choose() {
    facing(dir); let best = null, score = 1e9
    let biscuit = null, nearest = Infinity
    for (const it of props.all) {
      if (it.broken || it.gift && it.counted) continue
      b.subVectors(it.body.p, g.eye)
      const d = b.length() - it.reach * .6
      if (d > (g.mode === 'tree' ? .78 : .66)) continue
      // Small targets share the dish's aim cone. Only pick a cookie
      // under the reticle, leaving the exposed rim easy to push.
      if (it.cookie) {
        const t = cookieRay(it.body, g.eye, dir)
        if (t < nearest) { biscuit = it; nearest = t }
        continue
      }
      const o = b.normalize().angleTo(dir)
      if (o > .62) continue
      const q = o + d * .55 - (it.special || it.star ? .12 : 0) + (it.loose && it.bauble ? .4 : 0) + (it.counted ? .35 : 0)
      if (q < score) { score = q; best = it }
    }
    return biscuit && cookieVisible(g.eye, dir, nearest, g.obstacles) ? biscuit : best
  }
  function hold(down) {
    const w = g.paw
    if (g.screen !== 'play' || g.ending || g.ride || g.launch || g.mode === 'air') return
    if (w.swing) {
      // Buffer a quick second tap without cutting off the first impact.
      if (down) w.queued = 'hold'
      else if (w.queued) w.queued = 'tap'
      return
    }
    if (down && !w.hold) {
      beginReach(g, choose())
      on.sound('reach')
    } else if (!down && w.hold) release(g)
  }
  function whack(it, hit) {
    const w = g.paw
    facing(dir)
    const flat = Math.hypot(dir.x, dir.z) || 1
    on.sound('whack')
    g.slaps = (g.slaps || 0) + 1
    if (g.mode === 'tree') { tree.push(dir.x / flat * .52, dir.z / flat * .52, g.h); tree.shake(a.copy(g.eye).addScaledVector(dir, .3), .13); on.sound('rustle'); noise(1.2) }
    else { const d = Math.hypot(tree.group.position.x - g.p.x, tree.group.position.z - g.p.z); if (d < 1.15 && !tree.state.gone) { tree.push(dir.x / flat * .2, dir.z / flat * .2, .8); tree.shake(a.copy(g.eye).addScaledVector(dir, .35), .12); on.sound('rustle') } }
    if (!it) return
    if (it.body.table) {
      const impulse = drivePaw(it.body, hit, w)
      if (impulse) on.sound(it.cookie ? 'pad' : it.ring ? 'bell' : 'tink', clamp(impulse * 3, .18, .8))
      return
    }
    const p = it.body.p, pow = 1.5 + Math.min(1, w.t) * .7
    // A short inward component gives a glancing blow a little spin.
    b.copy(hit.dir)
    b.x -= w.side * Math.cos(w.swing.yaw) * .125
    b.z += w.side * Math.sin(w.swing.yaw) * .125
    b.normalize()
    if (it.bauble && !it.loose) { it.vel.x += b.x * 13; it.vel.z += b.z * 13; on.sound('tink'); it.slip += .5 + Math.min(.6, w.t * .6); if (it.slip >= .95 || it.special && it.slip >= .5) { props.free(it); it.body.v.set(b.x * pow, .5, b.z * pow) } return }
    if (it.star && !it.loose) { props.free(it); it.body.v.set(b.x * 1.3, .9, b.z * 1.3); it.body.w.set(3, 2, 5); on.sound('bell'); return }
    if (it.gift) { on.sound('rustle', 1.5); count(it); it.torn = true; props.burst(p, V(0, .6, 0), .035, '#d9c9a4', 16, random, .7) }
    const m = 1 / it.body.im, s = it.gift ? .5 : pow; it.body.hit(hit.point, b.x * m * s, m * .55, b.z * m * s); on.sound(it.ring ? 'bell' : 'tink', .6)
  }
  function pawStep(dt) {
    const w = g.paw
    g.teeter = w.touching = false
    if (g.ending || g.ride || g.launch || g.mode === 'air' || (w.hold && g.watch)) {
      w.hold = false
      w.swing = w.target = w.queued = null
      w.swipe = 0
    }
    if (w.hold) {
      w.t += dt
      if (!w.target) {
        const found = choose()
        // Finish withdrawing an empty reach before switching sides. Recheck
        // the aim at the end so a passing target cannot pull the paw back.
        if (found || w.withdrawing) {
          w.out = Math.max(0, w.out - dt / .14)
          w.withdrawing = w.out > 0
          if (w.withdrawing) { press(w, false, dt); return }
          beginReach(g, found)
        }
      }
      const hit = reach(g, dt)
      if (hit) {
        const it = w.target
        b.copy(hit.dir)
        // A tentative test first, then small pulses as the toes press in.
        const speed = (.03 + .055 * ss(.3, 2.2, w.creep)) * (.22 + .78 * w.pressure)
        if (it.body.table) {
          const body = it.body
          if (body.air < .05) {
            const up = a.set(0, 1, 0).applyQuaternion(body.q).y
            if (!it.cookie && up < .988 && up > .5) g.teeter = true
            const push = drivePaw(body, hit, w, dt)
            w.tick -= dt
            if (push && w.tick < 0 && body.v.lengthSq() > .0003) {
              w.tick = .1 + random() * .08
              on.sound('scrape', it.cookie ? .12 : .3 + .5 * w.pressure)
            }
          }
        }
        else if (it.bauble && !it.loose) { const lean = .75 * ss(0, 1.5, w.creep); it.vel.x += (b.x * lean - it.dir.x) * 60 * dt - it.vel.x * 6 * dt; it.vel.z += (b.z * lean - it.dir.z) * 60 * dt - it.vel.z * 6 * dt; if ((it.slip += dt * .62) > 1.25) { props.free(it); on.sound('tink', .4) } }
        else if (it.star && !it.loose) { if ((it.slip += dt) > 1.4) { props.free(it); it.body.v.set(b.x * .3, 0, b.z * .3); it.body.w.set(b.z * 2, 0, -b.x * 2) } }
        else if (it.body.air < .05) { const B = it.body, up = V(0, 1, 0).applyQuaternion(B.q).y; B.awake = true; B.still = 0; if (up < .988 && up > .5 && !it.gift && !it.light && (it.price > 20)) g.teeter = true; if (up > .9 && !it.gift) { const v = B.v.x * b.x + B.v.z * b.z; if (v < speed) { B.v.x += b.x * (speed - v); B.v.z += b.z * (speed - v) } } else if (it.gift) { B.v.x += b.x * .02; B.v.z += b.z * .02 } if ((w.tick = (w.tick || 0) - dt) < 0) { w.tick = .1 + random() * .08; on.sound('scrape', .8) } }
      }
    } else if (w.swing) {
      swat(g, dt, whack)
      if (!w.swing && w.queued) {
        const next = w.queued
        w.queued = null
        hold(true)
        if (next === 'tap') hold(false)
      }
    } else {
      w.out = Math.max(0, w.out - dt * 7)
      w.lift = w.curl = w.pressure = 0
    }
    if (!w.hold && !w.swing) g.leanTo = 0
    press(w, !!w.target?.bauble, dt)
  }

  // --- money and noise ---
  function count(it, extra = {}) { if (it.counted) return; it.counted = true; g.score += it.price; g.bill.push({name: it.name, price: it.price, why: it.why, ...extra}); on.paid(it, it.price, extra) }
  function noise(n) { if (n > 4) g.alert = 1.9; if (g.phase === 'night') g.noise = Math.min(100, g.noise + n) }
  g.landed = (it, speed, floor) => {
    if (it.cookie) return
    const b2 = it.body, drop = b2.rest - b2.p.y, air = b2.fallT; if (g.screen !== 'play') { if (speed > 1.6 && it.breaks) props.smash(it, speed, random); return }
    if (drop < .12 && (speed < 1.4 || b2.table && b2.p.y >= PERCHES.table.y)) { if (speed > .35) on.sound(it.light ? 'pad' : 'tink', .5); return }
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
  g.put = (x, z, yaw) => { g.launch = g.air = g.landing = null; g.crouch = 0; g.p.set(x, 0, z); g.v.set(0, 0, 0); g.perch = null; g.mode = 'walk'; g.h = 0; g.riding = false; g.yaw = g.bodyYaw = yaw; g.duck = duckAt(g.p,g.bodyYaw); g.pitch = -.12; g.noRoom = 0; g.pace = 0; g.edge = 0 }
  function finish(innocent) { g.ending = {innocent, t: 0}; g.paw.hold = false; if (innocent) { g.total = g.score * 2 } else g.total = g.score; on.finish(innocent) }

  function move(dt) {
    let x = keys.x, y = keys.y; if (g.ending || g.cut > 0 || g.ride) x = y = 0; const len = Math.hypot(x, y); if (len > 1) { x /= len; y /= len }
    g.pace = 0; g.lean = damp(g.lean, g.leanTo || 0, g.launch ? 26 : 5, dt); if (len > .1) g.still = 0; else g.still += dt
    if (g.launch) {
      if (g.ending || g.ride) { g.launch = null; g.crouch = 0 }
      else {
        if (g.launch.heading != null) turnTo(g,g.launch.heading,dt)
        if (g.launch.pivot > 0) g.launch.pivot -= dt
        else if (g.launch.adjust) approachStep(g,dt)
        else if (pushOff(g, dt)) launch()
        else if (g.launch.tableMove) g.duck = duckAt(g.p,g.bodyYaw)*(1-ss(0,.68,g.launch.at/g.launch.time))
        return
      }
    }
    if (g.landing) { absorb(g, dt); eyeAt() }
    if (g.mode === 'tree') {
      g.bodyYaw = g.yaw
      // Keep one secure grip while the other paw is reaching or swatting.
      if (g.paw.hold || g.paw.out > .1) y = 0
      const up = g.pitch > -.5 ? y : -y * .8
      g.h = clamp(g.h + up * .46 * dt, .1, 1.98)
      g.ang += x * dt * 1.5
      g.p.copy(g.eye); g.p.y -= EYE_UP - g.crouch * .06
      if (Math.abs(y) + Math.abs(x) > .2) { if ((g.step -= dt) < 0) { g.step = .34; on.sound('rustle', .5); tree.shake(g.eye, .05); noise(.25) } tree.push(Math.cos(g.ang) * dt * .16 * len, Math.sin(g.ang) * dt * .16 * len, g.h) }
      if (g.h < .16 && up < 0 || tree.state.resting) {
        g.mode = 'air'
        g.riding = false
        g.v.set(Math.cos(g.ang) * .7, .3, Math.sin(g.ang) * .7)
        g.landing = null
        g.crouch = 0
        g.air = {to: null, t: null, at: 0, lead: g.leg}
      }
      return
    }
    if (g.mode === 'air') {
      const air = g.air
      if (air.tableMove) {
        if (tableFlight(g,dt)) land()
        return
      }
      if (air.t?.tree && tree.state.gone) { air.t = null; air.time = undefined }
      // Integrate the parabola exactly. Stop at a scheduled catch rather
      // than overshooting a narrow ledge by up to a full simulation tick.
      const step = air.time > air.at ? Math.min(dt, air.time - air.at) : dt
      g.p.addScaledVector(g.v, step)
      g.p.y -= .5 * G * step * step
      g.v.y -= G * step
      g.p.x = clamp(g.p.x, ROOM.x0 + .12, ROOM.x1 - .14)
      g.p.z = clamp(g.p.z, ROOM.z0 + .1, ROOM.z1 - .1)
      air.at += step
      const [y2] = groundAt(g.p.x, g.p.z, g.p.y + .05)
      if (air.t?.tree ? air.at >= air.time : g.v.y < 0 && g.p.y <= y2 + 1e-7) land()
      return
    }
    steer(g,x,y,dt)
    const wx = -Math.sin(g.bodyYaw), wz = -Math.cos(g.bodyYaw)
    let nx = g.p.x + g.v.x * dt, nz = g.p.z + g.v.z * dt
    const blocked = (px, pz) => bodyBlocked(g,px,pz) || !tree.state.gone && Math.hypot(px - tree.group.position.x, pz - tree.group.position.z) < .22 || props.list.some(it => it.gift && it.body.p.y < .4 && Math.hypot(px - it.body.p.x, pz - it.body.p.z) < it.reach + .04 && g.p.y < .1 && Math.hypot(px - it.body.p.x, pz - it.body.p.z) < Math.hypot(g.p.x - it.body.p.x, g.p.z - it.body.p.z))
    if (blocked(nx, g.p.z)) { nx = g.p.x; g.v.x = 0 } if (blocked(nx, nz)) { nz = g.p.z; g.v.z = 0 }
    if (g.perch) { // walk along the edge, not over it by accident: whoever keeps walking against it for a moment hops down
      const s = PERCHES[g.perch], ax = clamp(nx, s.x0 + .05, s.x1 - .05), az = clamp(nz, s.z0 + .05, s.z1 - .05), over = Math.hypot(ax - nx, az - nz) > 1e-4 && len > .5 && !g.paw.hold; g.edge = over ? (g.edge || 0) + dt : 0; if (g.edge > .38) { g.edge = 0; const l = Math.hypot(wx, wz) || 1; drop(clamp(ax + wx / l * .42, ROOM.x0 + .2, ROOM.x1 - .3), clamp(az + wz / l * .42, ROOM.z0 + .2, ROOM.z1 - .2)); return } nx = ax; nz = az }
    const dx = nx - g.p.x, dz = nz - g.p.z
    g.pace = Math.hypot(dx, dz) / Math.max(1e-6, dt)
    if (advanceStep(g, dx, dz)) on.sound('pad')
    g.p.x = nx; g.p.z = nz
    g.duck = duckAt(g.p,g.bodyYaw) * (g.landing ? ss(0,.15,g.landing.at) : 1)
    g.inBasket = g.p.y < .1 && Math.hypot(g.p.x - BASKET.x, g.p.z - BASKET.z) < BASKET.r + .1
  }
  g.simulate = raw => {
    g.real += raw; const want = g.screen !== 'play' ? 1 : g.hold ? .006 : g.watch ? (g.watch.special ? .13 : .17) : g.cut > 0 ? .3 : g.watchTree > 0 ? g.treeDown ? .5 : tree.state.angle < .55 ? .55 : .30 : g.teeter ? .34 : 1; g.slow = damp(g.slow, want, want < g.slow ? 26 : 7, raw); let dt = raw * g.slow; if (g.freeze > 0) { g.freeze -= raw; dt *= .04 } g.time += dt
    g.motionDt = dt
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
      if (!g.watch && !g.ending) for (const it of props.all) {
        const body = it.body
        if (it.broken || it.counted || it.gift || !(it.price >= 29) || (!it.special && it.bauble) || !body.awake || g.watchTree) continue
        // A tipping glass descends several centimetres around its foot.
        // Keep control until the prop really leaves the wood.
        if (body.table && body.p.y >= PERCHES.table.y) continue
        if (body.v.y < -.3 && body.p.y < body.rest - .008 && body.p.y > .28) {
          g.watch = it; g.fell = null; g.watchHold = undefined; g.watchAge = 0; on.falls(it); break
        }
      }
    }
    // How fast the tree moves away from the cat: that is the moment to hit it.
    g.swing = tree.state.rate.x * -Math.sin(g.yaw) + tree.state.rate.z * -Math.cos(g.yaw); tree.step(dt, g.treeHooks); if (g.fizz !== undefined) { g.fizz -= dt; if (g.fizz > 0) tree.power.value = Math.max(1, tree.power.value - dt * 5); if (g.fizz < 0) { if (!g.fizzed) { g.fizzed = true; on.sound('fizz') } tree.power.value = Math.max(g.cut > 0 || !(g.watchTree > 0) ? 0 : Math.min(tree.power.value, .55), tree.power.value - dt * (.35 + random() * 1.4) * (g.cut > 0 ? 1.1 : 1)) } }
    props.step(dt, random, {land: g.landed, sound: on.sound}); g.shake = Math.max(0, g.shake - raw * 2.4); g.alert = Math.max(0, (g.alert || 0) - raw)
    if (g.screen === 'play') g.tracks.step(g, props.pools, dt)
  }
  g.press = (name, down = true) => { if (name === 'jump') { if (down) jump() } else if (name === 'paw') hold(down); else if (name in {left: 1, right: 1, up: 1, down: 1}) { const v = down ? 1 : 0; if (name === 'left') g.kl = v; if (name === 'right') g.kr = v; if (name === 'up') g.ku = v; if (name === 'down') g.kd = v; g.way((g.kr || 0) - (g.kl || 0), (g.ku || 0) - (g.kd || 0)) } }
  g.way = (x, y) => { keys.x = x; keys.y = y }
  g.look = (dx, dy) => { g.yaw = wrap(g.yaw - dx); g.pitch = clamp(g.pitch - dy, -1.35, 1.35) }
  g.centerCamera = () => { g.yaw = g.bodyYaw; g.pitch = -.08 }
  g.facing = facing; g.eyeAt = eyeAt; g.count = count; g.wake = wake; g.choose = choose
  g.reset = () => {
    g.tracks = createTracks()
    Object.assign(g, {hold: false, time: 0, left: ROUND, score: 0, total: 0, noise: 0, phase: 'night', alarm: 0, bill: [], slow: 1, watch: null, fell: null, ending: null, mode: 'walk', h: 0, yaw: .955, bodyYaw: .955, fast: false, pace: 0, duck: 0, noRoom: 0, pitch: -.29, gait: createGait(), step: STEP, leg: 0, lean: 0, leanTo: 0, still: 0, shake: 0, perch: 'table', treeDown: false, cut: 0, wakeIn: 0, freeze: 0, aftermath: false, alert: 0, teeter: false, treeFall: null, watchTree: 0, ride: false, fizz: undefined, fizzed: false, riding: false, slaps: 0, jumped: false, kl: 0, kr: 0, ku: 0, kd: 0, crouch: 0, launch: null, landing: null, air: null, edge: 0, inBasket: false, plan: null, why: ''}); g.p.set(.53, PERCHES.table.y, .045); g.v.set(0, 0, 0); keys.x = keys.y = 0; g.paw = newPaw(); eyeAt(); g.paw.at.copy(g.eye).add(V(.05, -.14, -.1)); tree.reset(); props.reset()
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
