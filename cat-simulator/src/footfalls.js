import {strideLength} from './stride.js'
// Metres, X to the right and Z ahead of the cat. Touchdowns use the same
// distance clock as the pad sounds. Between them we keep the support in
// room coordinates, even when the player turns, brakes or hits a wall.
import {clamp, lerp, ss} from './util.js'
import {stance} from './jump.js'

export const STEP = .22
const MIN_PACE = .08
const DOWN = .55, FRONT = .24, REST = .15, WIDTH = .040, TURN = .15
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a))

// Small or sideways steps cover less ground. Count the distance actually
// travelled, including slow stick input, and sound each contact just once.
export function advanceStep(g, dx, dz) {
  const distance = Math.hypot(dx, dz)
  if (g.pace < MIN_PACE || !distance) {
    g.step = STEP * .62
    return false
  }
  const forward = -(dx * Math.sin((g.bodyYaw ?? g.yaw)) + dz * Math.cos((g.bodyYaw ?? g.yaw))) / distance
  const length = lerp(.55, 1, ss(.18, .97, g.pace))
  g.strideScale = g.bodyYaw == null ? length * lerp(.54, 1, ss(.24, .96, forward))
    : strideLength(g.pace) / (2 * STEP)
  g.step -= distance / g.strideScale
  if (g.step > 0) return false
  g.step += STEP
  g.leg = g.leg ? 0 : 1
  return true
}

export const phases = (left, leg) => {
  const s = clamp(1 - left / STEP, 0, 1) / 2
  return leg ? [.5 + s, s] : [s, .5 + s]
}

// Short acceleration and braking ramps. The toes fold under the wrist early,
// clear the floor, then reach out and level off before bearing weight.
function travel(t) {
  const ramp = .16
  if (t < ramp) return t * t / (2 * ramp * (1 - ramp))
  if (t > 1 - ramp) return 1 - travel(1 - t)
  return (t - ramp / 2) / (1 - ramp)
}

export function stride(phase) {
  const t = phase - Math.floor(phase)
  const u = ss(0, 1, clamp((t - DOWN) / (1 - DOWN), 0, 1))
  const swing = travel(Math.max(0, (t - DOWN) / (1 - DOWN)))
  const lift = Math.sin(Math.PI * u) * (1.12 - .26 * u)
  const curl = ss(0, .32, u) * ss(.88, .24, u)
  return {ahead: FRONT + (swing - t) * 2 * STEP, up: .042 * lift, curl, swing}
}

const rest = (g, side, landing = false) => {
  const c = Math.cos((g.bodyYaw ?? g.yaw)), s = Math.sin((g.bodyYaw ?? g.yaw))
  const {x, z} = landing ? stance(side > 0 ? 1 : 0, g.landing.lead) : {x: side * WIDTH, z: REST}
  return {x: (g.p.x ?? 0) + x * c - z * s, z: g.p.z - x * s - z * c, yaw: g.bodyYaw ?? g.yaw}
}

// Take a wider step around the supporting leg during tight pivots.
function beside(q, support, side, yaw) {
  const d = Math.hypot(q.x - support.x, q.z - support.z)
  const k = ss(.079, .047, d)
  q.x = lerp(q.x, support.x + side * .063 * Math.cos(yaw), k)
  q.z = lerp(q.z, support.z - side * .063 * Math.sin(yaw), k)
}

function settle(p, target, dt) {
  // Finish a lifted step before gathering the trailing foot. Retain the
  // starting height and curl if a stride was interrupted in midair.
  const start = p.gather
  start.t = Math.min(1, start.t + dt / start.duration)
  const k = ss(0, 1, start.t), lift = Math.sin(Math.PI * k)
  p.x = lerp(start.x, target.x, k)
  p.z = lerp(start.z, target.z, k)
  p.yaw = start.yaw + wrap(target.yaw - start.yaw) * k
  p.up = start.up * (1 - k) + lift * Math.max(.004, .023 - start.up * .5)
  p.curl = start.curl * (1 - k) + .38 * lift
  if (start.t === 1) Object.assign(p, target, {up: 0, curl: 0, gather: null})
}

export function createFeet() {
  let feet, last, departure
  function live(g, dt) {
    const x = g.p.x ?? 0, z = g.p.z
    const dx = x - (last?.x ?? x), dz = z - (last?.z ?? z)
    const distance = Math.hypot(dx, dz), pace = g.pace || 0
    const landing = g.landing && last?.mode === 'air'
    const targets = [rest(g, -1, landing), rest(g, 1, landing)]
    if (g.mode === 'air' && last?.mode === 'walk') {
      departure = [0, 1].map(i => paw({...g, p: last}, i))
    } else if (g.mode !== 'air') departure = null
    if (!feet || distance > .35 || g.mode !== 'walk' || last?.mode !== 'walk') {
      feet = targets.map(q => ({...q, up: 0, curl: 0}))
    }
    last = {x, z, mode: g.mode}
    if (g.mode !== 'walk') return
    const moving = pace >= MIN_PACE
    const phase = phases(g.step, g.leg)
    const strideX = distance ? dx / distance : 0, strideZ = distance ? dz / distance : 0
    // A pivot or a final half-step must never take both feet off the floor.
    let gather = feet.findIndex(p => p.gather || p.up > 0)
    if (!moving && gather < 0) {
      let greatest = 1
      for (const [i, p] of feet.entries()) {
        const q = targets[i], twist = Math.abs(wrap((g.bodyYaw ?? g.yaw) - p.yaw))
        const need = Math.max(twist / .26, Math.hypot(q.x - p.x, q.z - p.z) / .048)
        if (need > greatest) { greatest = need; gather = i }
      }
    }
    for (const [i, p] of feet.entries()) {
      const q = targets[i], support = feet[1 - i]
      if (!moving || p.gather) beside(q, support, i ? 1 : -1, (g.bodyYaw ?? g.yaw))
      if (!moving) {
        p.lift = null
        if (i === gather) {
          p.gather ??= {x: p.x, z: p.z, yaw: p.yaw, up: p.up, curl: p.curl, t: 0,
            duration: clamp(Math.hypot(q.x - p.x, q.z - p.z) / 1.45, TURN, .23)}
          settle(p, q, dt)
        }
        continue
      }
      if (p.gather) { settle(p, q, dt); continue }
      if (support.gather) continue
      const t = phase[i] % 1
      if (t <= DOWN) {
        if (p.lift) {
          Object.assign(p, {x: p.lift.tx, z: p.lift.tz, yaw: g.bodyYaw ?? g.yaw, up: 0, curl: 0, lift: null})
        }
        continue
      }
      // Predict the chest at touchdown plus a short lead. Steer the landing
      // gradually so reversing direction cannot snap a raised paw backwards.
      const side = i ? 1 : -1, c = Math.cos((g.bodyYaw ?? g.yaw)), sn = Math.sin((g.bodyYaw ?? g.yaw))
      const scale = g.strideScale ?? 1
      const lead = ((1 - t) * 2 * STEP + FRONT - REST) * scale
      const cross = strideX * c - strideZ * sn
      const stagger = .032 * side * cross
      q.x += strideX * lead - sn * stagger
      q.z += strideZ * lead - c * stagger
      beside(q, support, side, (g.bodyYaw ?? g.yaw))
      const {x: tx, z: tz} = q
      if (!p.lift) {
        if (t > .87) continue // a pivot finished just before the next contact
        p.lift = {x: p.x, z: p.z, tx, tz, start: t > .64 ? t : DOWN}
      }
      const a = p.lift, ex = tx - a.tx, ez = tz - a.tz
      const steer = Math.min(1, 1.65 * dt / (Math.hypot(ex, ez) || 1))
      a.tx += ex * steer
      a.tz += ez * steer
      const P = stride(DOWN + (1 - DOWN) * (t - a.start) / (1 - a.start))
      const rise = P.up * lerp(.62, 1, ss(.25, 1.25, pace))
      const arc = side * rise * .21
      p.x = lerp(a.x, a.tx, P.swing) + arc * c
      p.z = lerp(a.z, a.tz, P.swing) - arc * sn
      p.yaw = (g.bodyYaw ?? g.yaw)
      p.up = rise
      p.curl = P.curl
    }
    for (const [i, p] of feet.entries()) {
      if (p.up === 0) continue
      const support = feet[1 - i]
      const gap = Math.hypot(p.x - support.x, p.z - support.z)
      p.up += Math.max(0, .042 - p.up) * ss(.075, .035, gap)
    }
  }
  function paw(g, i) {
    if (departure) return departure[i]
    const p = feet?.[i] ?? {...rest(g, i ? 1 : -1), up: 0, curl: 0}
    const x = p.x - (g.p.x ?? 0), z = p.z - g.p.z
    const c = Math.cos((g.bodyYaw ?? g.yaw)), s = Math.sin((g.bodyYaw ?? g.yaw))
    return {x: x * c - z * s, z: -x * s - z * c, up: p.up, curl: p.curl}
  }
  return {live, paw}
}
