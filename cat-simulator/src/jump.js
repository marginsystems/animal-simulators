// Body compression is measured in units of 6 cm. Keep anticipation and
// recovery on the simulation clock, so slow motion also slows the wrists.
import {clamp, lerp, ss} from './util.js'

export function gather(g, to, target, dir, stepOff = false) {
  const rise = target?.tree ? to.y - g.eye.y : to.y - g.p.y
  const effort = ss(0, .9, rise)
  const running = ss(.2, 1.1, g.pace || 0)
  const tree = g.mode === 'tree'
  const time = stepOff ? .092 : tree ? .132 : .158 + .044 * effort - .034 * running
  g.launch = {at: 0, time, to, target, dir, stepOff, lead: g.leg,
    initial: g.crouch, depth: stepOff ? .30 : tree ? .46 : .71 + .33 * effort - .10 * running}
  g.landing = null
  g.leanTo = g.edge = 0
  g.v.set(0, 0, 0)
  g.paw.hold = g.paw.touching = false
  g.paw.swing = g.paw.target = g.paw.queued = null
  g.paw.swipe = 0
}

// Sink with the pads still planted. The hind legs extend faster and faster
// through the end of the stroke, carrying that speed into the free arc.
export function pushOff(g, dt) {
  const a = g.launch
  a.at = Math.min(a.time, a.at + dt)
  const t = a.at / a.time
  const push = clamp((t - .56) / .44, 0, 1)
  g.crouch = lerp(a.initial, a.depth, ss(0, .56, t)) * (1 - push * push)
  return a.at >= a.time
}

export function touchDown(g) {
  const tree = g.mode === 'tree'
  const hard = ss(1.55, 4.85, -g.v.y)
  g.landing = {at: 0, lead: g.air.lead, tableMove: g.air.tableMove, depth: tree ? .46 : .62 + .59 * hard,
    peak: tree ? .092 : .061 + .019 * hard, duration: .345 + .085 * hard}
  g.air = null
  g.crouch = 0
}

export function absorb(g, dt) {
  const a = g.landing
  a.at += dt
  // The front legs catch the weight first. The haunches settle a beat
  // later, then both straighten without a second upward bounce.
  const front = Math.min(a.at / a.peak, 1)
  const rear = ss(.025, a.peak + .048, a.at)
  g.crouch = a.depth * (.82 * front * (2 - front) + .18 * rear) *
    ss(a.duration, a.peak, a.at)
  if (a.at >= a.duration) g.landing = null
}

// Both the last few centimetres in flight and the first walking stance use
// these same offsets. The lead paw stays slightly ahead after it touches.
export function stance(i, lead) {
  return {x: i ? .048 : -.048, z: i === lead ? .166 : .140}
}

export function forepaw(g, i, walk) {
  const a = g.air, first = i === a.lead, side = i ? 1 : -1
  const t = a.at + (first ? .012 : 0)
  const tree = a.t?.tree
  // Fold the wrist as the forearm clears the lip. Open the toes near the
  // apex. A tall jump keeps them tucked longer than an easy hop down.
  const high = ss(.08, .85, a.rise || 0)
  const reach = ss(.045, .185 + .06 * high, t)
  const tuck = ss(-.025, .064, t) * (1 - reach)
  const open = ss(.22, .93, reach)
  const blend = ss(-.012, .095, t)
  const left = Number.isFinite(a.time) ? Math.max(0, a.time - a.at) : Infinity
  const approach = tree ? 0 : ss(.137, .005, left) * ss(.1, -.8, g.v.y)
  const plant = stance(i, a.lead)
  // Let the body travel over the extended paw. Just short of touchdown
  // compensate for horizontal travel, even when looking across the jump.
  const c = Math.cos(g.yaw), s = Math.sin(g.yaw)
  const ahead = Math.min(left, .043) * ss(.103, .018, left)
  const dx = g.v.x * ahead, dz = g.v.z * ahead
  const x = plant.x + clamp(dx * c - dz * s, -.052, .052)
  const z = plant.z + clamp(-dx * s - dz * c, -.084, .084)
  const loose = first ? 0 : .015
  const end = {x, y: .014 + loose, z, bend: .46, roll: .018, splay: .16, claws: 0}
  const out = (from, air, to) => lerp(lerp(from, air, blend), to, approach)
  const lift = .097 + .04 * high + .04 * Math.sin(Math.PI * reach)
  const reachY = tree ? .179 : .131 + .030 * high
  return {
    x: out(walk.x, side * (.036 + .020 * reach + .008 * tuck), end.x),
    y: out(walk.y + (a.start ? .009 : 0), lerp(lift, reachY, reach) + (first ? .004 : -.004), end.y),
    z: out(walk.z, lerp(.145, first ? .265 : .244, reach), end.z),
    bend: out(walk.bend, -.54 * tuck + .105 * reach, end.bend),
    curl: lerp(walk.curl, tuck, blend) * (1 - approach),
    roll: out(walk.roll, .28 * tuck + .075 * reach, end.roll),
    splay: out(walk.splay, -.082 * tuck + .22 * open, end.splay),
    claws: out(0, (tree ? .93 : .10) * open, end.claws),
    forward: out(walk.forward, .012 + .048 * reach, .027),
    sag: out(walk.sag, 1.68 - 1.18 * reach, .68),
    ground: 0, up: 0, load: 0, plant: approach,
    peel: a.start ? ss(.104, 0, a.at) : 0,
    level: ss(.14, .98, approach)
  }
}
