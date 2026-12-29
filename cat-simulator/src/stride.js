// Cat study rig, metres. Local +Z is forward, +X is the cat's left.
// Only the four limb chains are written. The caller owns the body and root.
import {Matrix4, Quaternion, Vector3, MathUtils} from 'three'

const {clamp, lerp, smoothstep} = MathUtils
const V = () => new Vector3()
const up = new Vector3(0, 1, 0), xAxis = new Vector3(1, 0, 0)
const pad = .025002 // centre of the joint above the lowest toe on this skin
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a))
const unit = x => x - Math.floor(x)
const ease = x => smoothstep(x, 0, 1)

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
    pole.copy(forward).multiplyScalar(rear ? 1 : -1).addScaledVector(left, side * (rear ? .31 : .15))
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

function begin(p, type, time, progress = 0) {
  p.step = type
  p.elapsed = progress
  p.time = time
  p.from.copy(p.at)
  p.to.copy(p.rest)
  p.fromYaw = p.yaw
  p.fromRise = p.rise
  p.fromPitch = p.pitch
}

function swing(p, yaw, height, left) {
  const u = ease(p.elapsed), arc = Math.sin(Math.PI * u)
  p.at.lerpVectors(p.from, p.to, u).addScaledVector(left, p.side * height * .28 * arc)
  p.rise = p.fromRise * (1 - u) + height * arc
  p.pitch = p.fromPitch * (1 - u) + (p.rear ? .43 : .32) * arc * (1 - u) * 1.6
  p.yaw = p.fromYaw + wrap(yaw - p.fromYaw) * u
  if (p.elapsed >= 1) {
    p.at.copy(p.to)
    p.rise = p.pitch = 0
    p.step = null
  }
}

export function createStride(cat) {
  const solve = solver()
  const pairs = [false, true].map(rear => [limb(cat, rear, 1), limb(cat, rear, -1)])
  const legs = pairs.flat()
  const centre = V(), last = V(), left = V(), forward = V(), travel = V(), goal = V(), change = V()
  const target = V(), hand = V()
  let lastPhase, lastYaw, airborne = false
  return function stride(g, dt, phase, speed, pose = {}) {
    cat.updateWorldMatrix(true, true)
    centre.setFromMatrixPosition(cat.matrixWorld)
    forward.setFromMatrixColumn(cat.matrixWorld, 2).setY(0).normalize()
    left.crossVectors(up, forward)
    const yaw = Math.atan2(forward.x, forward.z)
    const air = g.mode === 'air', flight = g.air
    const grounded = !air && !g.launch
    travel.subVectors(centre, last).setY(0)
    const distance = travel.length()
    const reset = pose.reset || lastPhase === undefined || distance > .34 || (!air && !airborne && Math.abs(centre.y - last.y) > .16)
    const moving = grounded && speed > .065 && !reset && !airborne
    const advance = reset || dt <= 0 ? 0 : unit(phase - lastPhase)
    const duty = clamp(pose.duty ?? .6, .5, .73)
    const lift = clamp(pose.lift ?? .042, .015, .075)
    const cycle = .44 * clamp(g.strideScale ?? 1, .26, 1.08)
    const floor = centre.y
    const landing = !air && airborne
    travel.normalize()
    for (const p of legs) {
      p.floor = floor
      p.rest.copy(centre).addScaledVector(left, .069 * p.side).addScaledVector(forward, p.rear ? -.148 : .167)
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
      let p = pair.find(a => a.step)
      if (p && !moving && p.step === 'travel') begin(p, 'settle', g.launch ? .066 : .12)
      if (!p && moving && advance > 0) {
        // Four beats at a walk, nearly diagonal pairs at a trot.
        const lag = pair[0].rear ? lerp(.24, .47, smoothstep(speed, .30, 1.13)) : 0
        for (const leg of pair) {
          const t = unit(phase + lag + (leg.side === 1 ? 0 : .5))
          if (t < duty || t > .89) continue
          begin(leg, 'travel', 1 - t + advance)
          p = leg
          break
        }
      }
      if (!p && grounded && !moving && !landing) {
        // Finish a held step before the opposite paw lifts during a pivot.
        let need = 1
        for (const leg of pair) {
          const drift = Math.max(leg.at.distanceTo(leg.rest) / .036, Math.abs(wrap(yaw - leg.yaw)) / .215)
          if (drift > need) { need = drift; p = leg }
        }
        if (p) begin(p, 'settle', .125)
      }
      if (!p) continue
      const walking = p.step === 'travel'
      p.elapsed = Math.min(1, p.elapsed + (walking ? advance : dt) / p.time)
      if (walking) {
        const lead = cycle * ((1 - p.elapsed) * p.time + duty * .45)
        goal.copy(p.rest).addScaledVector(travel, lead)
        const lateral = change.subVectors(goal, centre).dot(left) * p.side
        if (lateral < .033) goal.addScaledVector(left, (.033 - lateral) * p.side)
        if (p.elapsed <= advance / p.time) p.to.copy(goal)
        else p.to.add(change.subVectors(goal, p.to).clampLength(0, 2.15 * dt))
      } else p.to.copy(p.rest)
      swing(p, yaw, walking ? lift : .019, left)
    }

    for (const p of legs) {
      const rear = p.rear, side = p.side
      let pitch = p.pitch, facing = p.yaw
      target.copy(p.at).setY(floor + pad + p.rise)
      if (air) {
        const t = flight?.at ?? .15
        const remaining = Number.isFinite(flight?.time) ? flight.time - t : 1
        const peel = ease(t / (rear ? .115 : .09))
        const approach = ease(1 - remaining / (rear ? .135 : .16))
        const tuck = clamp(pose.tuck ?? 1, 0, 1)
        const reach = rear ? -.118 + .17 * tuck : .143 - .058 * tuck
        const height = rear ? .049 + .045 * tuck : .067 + .052 * tuck
        goal.copy(p.rest).addScaledVector(forward, reach).setY(floor + pad + height)
        goal.lerp(change.copy(p.rest).setY(floor + pad + (rear ? .034 : 0)), approach)
        target.copy(p.departure).applyAxisAngle(up, yaw).add(centre)
        target.y += pad + p.departRise
        target.lerp(goal, peel)
        pitch = lerp(p.departPitch, (rear ? .54 : .26 * tuck) * (1 - approach), peel)
        facing = yaw
      } else if (g.landing && rear) {
        target.y += .034 * (1 - ease(g.landing.at / (side > 0 ? .068 : .086)))
      } else if (g.launch && !rear) {
        const extension = ease((g.launch.at / g.launch.time - .60) / .40)
        target.y += .027 * extension
        target.addScaledVector(forward, .021 * extension)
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
      target.y = Math.max(target.y, floor + pad + .052 * Math.max(0, Math.sin(pitch)))
      p.previous.copy(target)
      p.previousPitch = pitch
      solve(p, target, facing, pitch, forward, left, clamp(g.crouch || 0, 0, 1))
    }
    last.copy(centre)
    lastPhase = phase
    lastYaw = yaw
    airborne = air
  }
}
