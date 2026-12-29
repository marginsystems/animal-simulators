// Cat study rig, metres. Local +Z is forward, +X is the cat's left.
// Only the four limb chains are written. The caller owns the body and root.
import {createTablePaws} from './table-paws.js'
import {Matrix4, Quaternion, Vector3, MathUtils} from 'three'

const {clamp, lerp, smoothstep} = MathUtils
const V = () => new Vector3()
const up = new Vector3(0, 1, 0), xAxis = new Vector3(1, 0, 0)
const pad = .025002 // centre of the joint above the lowest toe on this skin
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a))
const unit = x => x - Math.floor(x)
const ease = x => smoothstep(x, 0, 1)

// Metres from one contact to the next by the same paw. Measure travelled
// distance, independent of where the camera happens to be pointing.
export const strideLength = speed => .24 + .26 * smoothstep(speed, .04, 1.07)

// The study's limb bones point down local -Y. Transport their lateral axis
// along each link, then convert the result into the animated parent's frame.
function solver() {
  const A = V(), B = V(), C = V(), ray = V(), pole = V(), trial = V()
  const basis = new Matrix4(), x = V(), y = V(), z = V()
  const rotation = new Quaternion(), inverse = new Quaternion()
  function put(bone, point, next, left) {
    const parent = bone.parent
    inverse.setFromRotationMatrix(parent.matrixWorld).invert()
    bone.position.copy(point).sub(x.setFromMatrixPosition(parent.matrixWorld)).applyQuaternion(inverse)
    if (next) {
      y.subVectors(point, next).normalize()
      z.crossVectors(left, y)
      if (z.lengthSq() < 1e-8) z.crossVectors(up, y)
      z.normalize()
      x.crossVectors(y, z)
      rotation.setFromRotationMatrix(basis.makeBasis(x, y, z))
    }
    bone.quaternion.multiplyQuaternions(inverse, rotation).normalize()
    bone.updateWorldMatrix(false, false)
  }
  return (leg, target, yaw, pitch, forward, left, crouch) => {
    const {rear, side, bones} = leg
    A.setFromMatrixPosition(bones[0].parent.matrixWorld)
    A.addScaledVector(left, side * (rear ? .055 : .052))
    A.y += rear ? .022 : .021
    const reach = trial.subVectors(target, A).dot(forward)
    const proximal = rear ? .112 : .099, middle = rear ? .117 : .106
    if (!rear) A.addScaledVector(forward, clamp(.50 * reach, -.045, .060))

    // The tarsus leans back from the toes, folding further in a crouch.
    // The shorter front wrist follows the reach of the moving scapula.
    const incline = rear
      ? clamp(.59 + .38 * crouch + 3.1 * reach - .48 * pitch, -.32, 1.24)
      : clamp(.72 * Math.atan2(.5 * reach, Math.max(.04, A.y - target.y)) + pitch * .39, -.77, 1.16)
    const distal = rear ? .095 : .051
    trial.copy(up).multiplyScalar(Math.cos(incline)).addScaledVector(forward, -Math.sin(incline))
    C.copy(target).addScaledVector(trial, distal)
    // Roll onto the line of extension before the knee could straighten.
    const total = proximal + middle
    const extend = smoothstep(C.distanceTo(A), total - .035, total + .023)
    ray.subVectors(A, target).normalize()
    trial.lerp(ray, extend * .70).normalize()
    C.copy(target).addScaledVector(trial, distal)
    ray.subVectors(C, A)
    const length = ray.length()
    if (length < 1e-6) ray.copy(up).negate()
    else ray.divideScalar(length)
    const d = clamp(length, .034, total - .003)
    A.copy(C).addScaledVector(ray, -d)

    // The stifle points forward and the elbow points back. A small outward
    // component leaves room for the rib cage when the feet come together.
    pole.copy(forward).multiplyScalar(rear ? 1 : -1).addScaledVector(left, side * (rear ? .16 : .12))
    pole.addScaledVector(ray, -pole.dot(ray))
    if (pole.lengthSq() < 1e-7) pole.crossVectors(ray, left)
    pole.normalize()
    const along = (proximal * proximal - middle * middle + d * d) / (2 * d)
    const bend = Math.sqrt(Math.max(0, proximal * proximal - along * along))
    B.copy(A).addScaledVector(ray, along).addScaledVector(pole, bend)
    // Prevent deep compression from driving the elbow or knee through the floor.
    B.y = Math.max(B.y, leg.floor + (rear ? .074 : .054))
    put(bones[0], A, B, left)
    put(bones[1], B, C, left)
    put(bones[2], C, target, left)
    rotation.setFromAxisAngle(up, yaw).multiply(inverse.setFromAxisAngle(xAxis, pitch))
    put(bones[3], target, null, left)
  }
}

function limb(cat, rear, side) {
  const name = (rear ? 'Hind' : 'Front') + (side === 1 ? 'Left' : 'Right')
  const bones = ['Upper', 'Lower', rear ? 'Hock' : 'Wrist', 'Paw'].map(s => cat.getObjectByName(name + s))
  if (bones.some(b => !b)) throw Error('Missing cat limb ' + name)
  return {rear, side, bones, at: V(), rest: V(), from: V(), to: V(), departure: V(), previous: V(),
    yaw: 0, rise: 0, pitch: 0, elapsed: 0, step: null}
}

function begin(p, type, time) {
  p.step = type
  p.elapsed = 0
  p.time = time
  p.from.copy(p.at)
  p.to.copy(p.rest)
  p.fromYaw = p.yaw
  p.fromRise = p.rise
  p.fromPitch = p.pitch
}

function swing(p, yaw, height, left) {
  // Fold the toes early, then reach with a level wrist before taking weight.
  // A braking step continues from its current height without a second lift.
  const u = ease(p.elapsed), arc = Math.sin(Math.PI * u) * (1.17 - .34 * u)
  p.at.lerpVectors(p.from, p.to, u).addScaledVector(left, p.side * height * .19 * arc)
  p.rise = p.fromRise * (1 - u) + Math.max(0, height - p.fromRise) * arc
  const fold = ease(u * 3) * (1 - ease((u - .29) / .58))
  p.pitch = p.fromPitch * (1 - u) + (p.rear ? .41 : .31) * fold * Math.min(1, height / .04)
  p.yaw = p.fromYaw + wrap(yaw - p.fromYaw) * u
  if (p.elapsed >= 1) {
    p.at.copy(p.to)
    p.rise = p.pitch = 0
    p.step = null
  }
}

// Rotate the attachment point while the centre travels along the arc.
// A turning cat can have considerable paw speed even when its centre is still.
function predictContact(goal, leg, centre, travel, omega, sec, h, scratch) {
  const angle = omega * sec
  goal.subVectors(leg.rest, centre).applyAxisAngle(up, angle).add(centre)
  const half = angle / 2
  const arc = Math.abs(half) < .001 ? 1 : Math.sin(half) / half
  goal.addScaledVector(scratch.copy(travel).applyAxisAngle(up, half), arc * h)
}

export function createStride(cat) {
  const solve = solver(), tablePaw = createTablePaws(pad)
  const pairs = [false, true].map(rear => ({feet: [limb(cat, rear, 1), limb(cat, rear, -1)], last: null}))
  const legs = pairs.flatMap(pair => pair.feet)
  const centre = V(), last = V(), left = V(), forward = V(), travel = V(), goal = V(), change = V()
  const target = V(), hand = V()
  let lastPhase, lastYaw, airborne = false, lastPivot = 0
  return function stride(g, dt, phase, speed, pose = {}) {
    cat.updateWorldMatrix(true, true)
    centre.setFromMatrixPosition(cat.matrixWorld)
    forward.setFromMatrixColumn(cat.matrixWorld, 2).setY(0).normalize()
    left.crossVectors(up, forward)
    const yaw = Math.atan2(forward.x, forward.z)
    const air = g.mode === 'air', flight = g.air
    const grounded = !air && (!g.launch || !!g.launch.adjust)
    travel.subVectors(centre, last).setY(0)
    const distance = travel.length()
    const reset = pose.reset || lastPhase === undefined || distance > .34 || (!air && !airborne && Math.abs(centre.y - last.y) > .16)
    const moving = grounded && speed > .065 && !reset && !airborne
    const advance = reset || dt <= 0 ? 0 : unit(phase - lastPhase)
    const duty = clamp(pose.duty ?? .6, .5, .73)
    const duck = clamp(g.duck || 0, 0, 1)
    const lift = clamp(pose.lift ?? .042, .015, .052) * (1 - duck * .38)
    const cycle = strideLength(speed)
    const omega = reset || dt <= 0 ? 0 : clamp(wrap(yaw - lastYaw) / dt, -7, 7)
    const pivot = !air && !airborne && Math.abs(omega) > Math.max(.55, .65 * speed / cycle)
    const turnTime = clamp(.48 / Math.max(Math.abs(omega), speed * 3.3), .083, .19)
    const floor = centre.y
    const landing = !air && airborne
    travel.normalize()
    for (const p of legs) {
      p.floor = floor
      const width = (p.rear ? .052 : .049) + .02 * smoothstep(Math.abs(omega), .3, 3.5)
      p.rest.copy(centre).addScaledVector(left, width * p.side).addScaledVector(forward, p.rear ? -.148 : .167)
      if (reset || landing) {
        p.at.copy(p.rest)
        p.yaw = yaw
        p.pitch = p.rise = 0
        p.step = null
      }
      if (air && (!airborne || reset)) {
        p.departure.copy(reset ? p.at : p.previous).sub(reset ? centre : last).applyAxisAngle(up, -(reset ? yaw : lastYaw))
        p.departRise = reset ? 0 : p.departure.y - pad
        p.departure.y = 0
        p.departPitch = reset ? 0 : p.previousPitch
        p.step = null
      }
    }

    if (!air) for (const pair of pairs) {
      const feet = pair.feet
      if (reset || landing) pair.last = null
      let p = feet.find(a => a.step)
      if (pivot) {
        // Step out with the inside forepaw and outside hind paw. Keep the
        // opposite diagonal planted through the weight transfer.
        const lead = (feet[0].rear ? -1 : 1) * Math.sign(omega)
        const entering = Math.sign(omega) !== lastPivot
        if (!p) {
          p = pair.last && !entering ? feet.find(leg => leg !== pair.last) : feet[lead > 0 ? 0 : 1]
        }
        if (p.step !== 'pivot') {
          // If the other diagonal was already in flight when steering
          // changed, bring it down early so the inside foot can step out.
          const plant = entering && p.side !== lead
          begin(p, 'pivot', plant ? clamp(p.rest.distanceTo(p.at) / 2.1, .029, turnTime) : turnTime)
        }
      } else if (p && !moving && p.step !== 'settle') {
        begin(p, 'settle', g.launch ? .066 : .105)
      }
      if (!p && moving && advance > 0) {
        // Four beats at a walk, nearly diagonal pairs at a trot.
        const lag = feet[0].rear ? lerp(.24, .47, smoothstep(speed, .72, 1.24)) : 0
        let behind = .156
        for (const leg of feet) {
          const drift = change.subVectors(leg.rest, leg.at).dot(travel)
          if (drift > behind) { behind = drift; p = leg }
        }
        if (!p) for (const leg of feet) {
          const t = unit(phase + lag + (leg.side === 1 ? 0 : .5))
          if (t < duty || t > .89 || leg === pair.last) continue
          p = leg
          break
        }
        if (p) {
          // A pivot may have left both feet under the shoulder. Shorten
          // this first step before the planted leg runs out of reach.
          const other = feet[0] === p ? feet[1] : feet[0]
          const room = .15 + change.subVectors(other.at, other.rest).dot(travel)
          const t = unit(phase + lag + (p.side === 1 ? 0 : .5))
          const duration = Math.min(pair.last ? .49 : .24, room / cycle, 1 - t + advance)
          begin(p, 'travel', Math.max(.20, duration))
        }
      }
      if (!p && grounded && !moving && !landing) {
        // Finish a held step before the opposite paw lifts during a pivot.
        let need = 1
        for (const leg of feet) {
          const drift = Math.max(leg.at.distanceTo(leg.rest) / .036, Math.abs(wrap(yaw - leg.yaw)) / .215)
          if (drift > need) { need = drift; p = leg }
        }
        if (p) begin(p, 'settle', .125)
      }
      if (!p) {
        if (!moving) pair.last = null
        continue
      }
      const walking = p.step === 'travel'
      const first = p.elapsed === 0
      p.elapsed = Math.min(1, p.elapsed + (walking ? Math.max(advance, dt * .9) : dt) / p.time)
      let heading = yaw
      if (walking || p.step === 'pivot') {
        const period = walking ? Math.min(1 / .9, cycle / speed) : 1
        const support = walking ? duty * period : p.time
        const ahead = (1 - p.elapsed) * p.time * period + .5 * support
        predictContact(goal, p, centre, travel, omega, ahead, speed * ahead, change)
        heading += omega * support * .5
        // At full lock the inner paw would otherwise land directly on the
        // outer paw. Leave room for its toes before taking its weight.
        const other = feet[0] === p ? feet[1] : feet[0]
        hand.copy(left).applyAxisAngle(up, omega * (ahead - .5 * support))
        const span = change.subVectors(goal, other.at).dot(hand) * p.side
        if (span < .07) goal.addScaledVector(hand, p.side * (.07 - span))
        if (first) p.to.copy(goal)
        else p.to.add(change.subVectors(goal, p.to).clampLength(0, 2.4 * dt))
      } else p.to.copy(p.rest)
      swing(p, heading, walking ? lift : pivot ? .028 : .018, left)
      if (!p.step) pair.last = p
    }

    for (const p of legs) {
      const rear = p.rear, side = p.side
      let pitch = p.pitch, facing = p.yaw
      target.copy(p.at).setY(floor + pad + p.rise)
      const lead = (flight || g.landing || g.launch)?.lead
      const first = lead === undefined || (side === 1 ? 0 : 1) === lead
      const catchHeight = rear ? (first ? .034 : .046) : (first ? 0 : .013)
      if (air && flight?.tableMove) {
        pitch = tablePaw(g,p,target,left,yaw,first,catchHeight,pose.tuck ?? 1)
        facing = yaw
      } else if (air) {
        const t = flight?.at ?? .15
        const remaining = Number.isFinite(flight?.time) ? Math.max(0, flight.time - t) : 1
        const peel = ease(t / (rear ? .103 : .082))
        const approach = ease(1 - remaining / (rear ? .126 : .155))
        const tuck = clamp(pose.tuck ?? 1, 0, 1)
        // The hind paws trail the push, then fold under the belly. The
        // leading wrist unfolds sooner and reaches out to take the landing.
        const fold = ease((t - .077) / .124) * (.55 + .45 * tuck)
        const open = ease((t - (first ? .046 : .065)) / .123)
        const reach = rear ? -.114 + .163 * fold : .043 + .095 * open
        const height = rear ? .033 + .074 * fold : .076 + .041 * tuck + .015 * open
        goal.copy(p.rest).addScaledVector(forward, reach).setY(floor + pad + height)
        if (approach) {
          change.copy(p.rest).setY(floor + pad + catchHeight)
          if (flight?.support && g.footing) {
            // Sample the destination before impact. At touchdown this must
            // be exactly the same support as the first standing pose.
            hand.subVectors(flight.support.p, centre).setY(0).clampLength(0, rear ? .044 : .083)
            change.add(hand)
            g.footing(change, flight.support)
          }
          goal.lerp(change, approach)
        }
        target.copy(p.departure).applyAxisAngle(up, yaw).add(centre)
        target.y += pad + p.departRise
        target.lerp(goal, peel)
        pitch = lerp(p.departPitch, (rear ? .73 - .39 * fold : .46 * tuck * (1 - open)) * (1 - approach), peel)
        facing = yaw
      } else if (g.landing) {
        const settle = rear ? (first ? .067 : .086) : .03
        target.y += catchHeight * (1 - ease(g.landing.at / settle))
      } else if (g.launch && !rear) {
        const extension = ease((g.launch.at / g.launch.time - (first ? .56 : .65)) / (first ? .44 : .35))
        target.y += .041 * extension
        target.addScaledVector(forward, .033 * extension)
        pitch += .19 * extension
      }
      // Resolve against the same ledges, rug, plate and props as the game.
      // The interaction hand can then leave that contact to reach its target.
      if (!air && g.footing) g.footing(target)
      const w = g.paw
      if (grounded && !rear && w?.at && w.side === -side && w.out > 0) {
        const out = ease(w.out)
        // The gameplay contact tracks the palm. The rig's joint sits behind it.
        hand.copy(w.at).addScaledVector(forward, -.024)
        goal.setFromMatrixPosition(p.bones[0].parent.matrixWorld).addScaledVector(left, .052 * side)
        hand.sub(goal).clampLength(0, .29).add(goal)
        target.lerp(hand, out)
        pitch = lerp(pitch, clamp(w.bend || 0, -.36, .42), out)
        facing += wrap(yaw - facing) * out
      }
      target.y = Math.max(target.y, p.floor + pad + .052 * Math.max(0, Math.sin(pitch)))
      p.previous.copy(target)
      p.previousPitch = pitch
      solve(p, target, facing, pitch, forward, left, clamp((g.crouch || 0) + duck, 0, 1))
    }
    last.copy(centre)
    lastPhase = phase
    lastYaw = yaw
    lastPivot = pivot ? Math.sign(omega) : 0
    airborne = air
  }
}
