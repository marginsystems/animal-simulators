// The paw centre is shared by the rendered wrist and the gameplay contact.
// Coordinates stay in the room throughout a gesture, including its recovery.
import {V, clamp, damp, lerp, ss} from './util.js'
import {contact} from './touch.js'
import {separate} from './clearance.js'
import {PERCHES} from './room.js'

export function newPaw() {
  return {hold: false, t: 0, side: 1, target: null, at: V(), out: 0, swipe: 0,
    dir: V(), touching: false, creep: 0, bend: 0, roll: 0, open: 0, flat: 0,
    pressure: 0, curl: 0, lift: 0, claws: 0, swing: null, queued: null, tick: 0}
}

function home(g) {
  const s = g.paw.side, c = Math.cos(g.yaw), r = Math.sin(g.yaw)
  const hand = g.mode === 'tree' ? .105 : .055
  return V(g.eye.x + s * .059 * c - .134 * r, g.eye.y - .25 + hand,
    g.eye.z - s * .059 * r - .134 * c)
}

function across(p, yaw, x) {
  p.x += Math.cos(yaw) * x
  p.z -= Math.sin(yaw) * x
  return p
}

const TOES = .0225 // same rounded contact as touch.js
const normal = V(), travel = V(), sample = V(), goal = V()

function support(g, p) {
  const ledge = PERCHES[g.perch]
  if (!ledge || p.x < ledge.x0 - .015 || p.x > ledge.x1 + .015 ||
    p.z < ledge.z0 - .015 || p.z > ledge.z1 + .015) return -Infinity
  return ledge.y + .017 // underside of the toes when swatting a low object
}

// A fast tap can cross a laptop lid in one tick. Sweep the padded paw in
// short increments, shedding only the component that pushes into a surface.
// Repeat at corners where moving off one solid can meet another.
function movePaw(g, to, hit) {
  const w = g.paw, p = w.at
  const steps = Math.max(1, Math.ceil(p.distanceTo(to) / .010))
  travel.subVectors(to, p).divideScalar(steps)
  // contact() works with the rigid body. The visible profile can protrude
  // further (tapered glasses, raised rims). Keep its chosen contact exact.
  const inset = hit && g.obstacles ? Math.max(0, separate(hit.center, TOES, w.target, normal)) : 0
  for (let j = 0; j < steps; j++) {
    sample.copy(p)
    p.add(travel)
    const floor = support(g, p)
    p.y = Math.max(p.y, floor)
    if (!g.obstacles) continue
    for (let pass = 0; pass < 4; pass++) {
      let moved = false
      for (const it of g.obstacles) {
        if (it.broken) continue
        let d = separate(p, TOES, it, normal)
        if (d <= 0) continue
        if (it === w.target && inset) d -= Math.max(0, inset - .5 * p.distanceTo(hit.center))
        if (d < .000001) continue
        if (p.y + normal.y * d < floor) p.y += d
        else p.addScaledVector(normal, d)
        moved = true
      }
      if (!moved) break
    }
    if (sample.distanceToSquared(p) < 1e-14) break // blocked squarely
  }
}

// Aiming can pick a prop behind another one, even with the toes beyond
// the obstruction. Trace back towards the shoulder before sending a force.
function canTouch(g, end) {
  if (end.y < support(g, end) - .000001) return false
  if (!g.obstacles) return true
  const from = across(g.eye.clone(), g.yaw, .04 * g.paw.side)
  from.y -= .13
  const length = travel.subVectors(from, end).length()
  travel.normalize()
  for (const it of g.obstacles) {
    if (it.broken || it === g.paw.target) continue
    let gap = -separate(end, TOES, it, normal)
    if (gap < -.000001) return false
    // The signed distance bounds how far the narrower wrist can travel
    // without meeting this item, including its rotated corners.
    for (let s = Math.max(0, gap); s < length; s += Math.max(.002, gap)) {
      sample.copy(end).addScaledVector(travel, s)
      gap = -separate(sample, .012, it, normal)
      if (gap < 0) return false
    }
  }
  return true
}

// A prop that fell away, broke or went behind the cat cannot be hit by
// holding the button. Hanging objects are supported even as the tree sways.
function surface(g) {
  const w = g.paw, it = w.target
  if (!it || it.broken || (it.gift && it.counted) || (it.body.fallT > .05 && !it.star)) return null
  const ray = V().subVectors(it.body.p, g.eye)
  if (ray.length() - it.reach * .6 > (g.mode === 'tree' ? .83 : .71) ||
      ray.normalize().dot(g.facing(V())) < .55) return null
  return contact(it, g.eye, g.yaw, w.side)
}

function empty(g) {
  return g.facing(V()).multiplyScalar(.30).add(g.eye).add(V(0, -.037, 0))
}

export function beginReach(g, target) {
  const w = g.paw
  if (target) {
    const d = V().subVectors(target.body.p, g.eye)
    w.side = d.x * Math.cos(g.yaw) - d.z * Math.sin(g.yaw) > 0 ? 1 : -1
  }
  Object.assign(w, {target, hold: true, withdrawing: false, t: 0, creep: 0, tick: 0, touching: false})
  w.at.copy(home(g))
  movePaw(g, w.at)
}

export function reach(g, dt) {
  const w = g.paw, hit = surface(g), end = hit ? hit.center : empty(g)
  const high = w.target?.bauble && !w.target.loose
  const distance = g.eye.distanceTo(end)
  g.leanTo = hit ? clamp(distance + g.lean - .35, 0, .25) : .045
  const t = w.t, extend = ss(.075, .47, t)
  // Lift outside the line of sight, pause just short of the surface and
  // test it with closed toes before transferring any pressure.
  w.out = ss(0, .22, t)
  w.lift = ss(0, .145, t) * ss(.46, .17, t)
  w.curl = ss(0, .105, t) * ss(.4, .145, t)
  const want = home(g).lerp(end, extend)
  across(want, g.yaw, w.side * .038 * w.lift)
  want.y += (high ? .022 : .066) * w.lift
  if (hit) want.addScaledVector(hit.normal, .013 * extend * ss(.56, .43, t))
  // Don't teleport to a different surface when an object moves quickly.
  const delta = want.sub(w.at)
  movePaw(g, delta.clampLength(0, 1.95 * dt).add(w.at), hit)
  w.touching = !!hit && t >= .46 && w.at.distanceTo(end) <= .0025 && canTouch(g, end)
  if (w.touching) {
    w.creep += dt
    w.dir.copy(hit.dir)
    w.at.copy(end)
  }
  const press = w.touching ? ss(0, .105, w.creep) * (.83 + .17 * Math.cos(13 * w.creep)) : 0
  w.pressure = damp(w.pressure, press, 32, dt)
  if (w.touching) {
    const pressed = goal.copy(end).addScaledVector(hit.normal, -.002 * w.pressure)
    pressed.y = Math.max(pressed.y, support(g, pressed))
    const blocked = g.obstacles?.some(it => it !== w.target && !it.broken && separate(pressed, TOES, it, normal) > 0)
    if (!blocked) w.at.copy(pressed)
  }
  return w.touching ? hit : null
}

export function release(g) {
  const w = g.paw, hit = surface(g)
  movePaw(g, w.at, hit)
  w.hold = false
  w.touching = false
  w.swipe = 1
  w.swing = {age: 0, struck: false, start: w.at.clone(), startOut: w.out,
    yaw: g.yaw, end: hit ? hit.center : empty(g), aimed: !!hit,
    wind: lerp(.118, .050, ss(.08, .46, w.t)), high: !!w.target?.bauble,
    forward: g.facing(V()).setY(0).normalize()}
}

// A tap winds up from the floor. Releasing a long push only needs a short
// recoil. Lock the path on impact so the paw cannot follow a flying glass.
export function swat(g, dt, impact) {
  const w = g.paw, a = w.swing
  a.age += dt
  const t = a.age / a.wind, after = Math.max(0, a.age - a.wind)
  w.swipe = Math.max(0, 1 - a.age / (a.wind + .255))
  w.out = lerp(a.startOut, 1, ss(0, .85, t)) * ss(.255, .095, after)
  w.pressure = damp(w.pressure, 0, 35, dt)
  w.lift = ss(0, .32, t) * ss(1, .42, t)
  w.curl = .65 * w.lift + .52 * ss(.04, .14, after) * ss(.245, .15, after)
  if (!a.struck) {
    const hit = a.aimed && surface(g)
    const close = hit && hit.center.distanceTo(a.end) < .042
    if (close) a.end.lerp(hit.center, .36)
    const k = ss(.22, 1, t)
    goal.lerpVectors(a.start, a.end, k)
    across(goal, a.yaw, w.side * .046 * w.lift)
    goal.addScaledVector(a.forward, -.026 * w.lift)
    goal.y += (a.high ? -.015 : .043) * w.lift
    movePaw(g, goal, hit)
    if (t < 1) return
    a.struck = true
    w.touching = !!close && hit.center.distanceTo(w.at) <= .016 && canTouch(g, hit.center)
    if (w.touching) {
      w.at.copy(hit.center)
      a.forward.copy(hit.dir)
    }
    a.end.copy(w.at)
    impact(w.touching ? w.target : null, w.touching ? hit : null)
    return
  }
  // The flick runs inward, a little up under a hanging bauble. Then the
  // wrist folds back and the normal gait takes the paw down onto its pads.
  const flick = 1 - Math.pow(1 - clamp(after / .112, 0, 1), 3)
  goal.copy(a.end).addScaledVector(a.forward, .058 * flick)
  across(goal, a.yaw, -w.side * .086 * flick)
  goal.y += (a.high ? .067 : -.018) * flick
  movePaw(g, goal.lerp(home(g), ss(.094, .25, after)))
  if (!w.swipe) { w.swing = null; w.target = null }
}
