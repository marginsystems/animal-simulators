// A wash starts after the bauble has rolled away and its replacement has
// settled. Distances in this guide are centimetres in the head's own frame.
import {CatmullRomCurve3} from 'three'
import {V, ss, lerp, clamp} from './util.js'
import {LICK_SPOT} from './lick.js'
import {flex, leg} from './legs.js'

export const WASH_TIME = 3.38
const pad = V(LICK_SPOT.x, LICK_SPOT.y - 1.33, LICK_SPOT.z)
const rise = new CatmullRomCurve3([pad, V(2.8, -2.7, 6.8), V(4.6, .36, 4.5), V(4.2, 2.9, 2.54)])
const wipe = new CatmullRomCurve3([rise.points.at(-1), V(3.66, 1.7, 2.95), V(3.25, -.25, 3.58), V(2.89, -1.8, 4.72), V(1.23, -3.4, 5.75), pad])
const scratch = V()

export function washAt(t) {
  if (t <= 0 || t >= WASH_TIME) return null
  const perch = ss(0, .56, t) * ss(WASH_TIME, 2.68, t)
  const lift = ss(.17, .61, t) * ss(3.12, 2.55, t)
  const brush = ss(1.46, 1.97, t) * ss(2.65, 2, t)
  const tongue = t < 1.055 ? clamp((t - .62) / .42, 0, 1) : clamp((t - 1.055) / .39, 0, 1)
  const taste = Math.sin(Math.PI * tongue) ** 2
  const shut = ss(.48, .74, t) * ss(1.60, 1.37, t) * .69 + ss(1.62, 1.88, t) * ss(2.68, 2.45, t)
  return {t, perch, lift, brush, tongue, taste, shut}
}

export function washPosition(a, out) {
  if (a.t < 1.97) return rise.getPointAt(ss(1.46, 1.97, a.t), out)
  return wipe.getPointAt(ss(1.97, 2.55, a.t), out)
}

// The palm belongs to the shoulder until the cat licks it. It then follows
// the chin through both licks and arcs over the cheek before touching down.
export function washPaw(a, paw, head, shoulder, target, size) {
  const {lift, brush, taste} = a, w = paw.userData.wrist
  const point = head.localToWorld(washPosition(a, scratch))
  target.lerp(point, lift)
  target.y += .009 * Math.sin(Math.PI * lift)
  shoulder.x += .005 * lift
  shoulder.y += .009 * lift
  shoulder.z += .027 * lift
  const bend = lerp(.02, -.34 - .35 * brush + .045 * taste, lift)
  flex(paw, bend, .03 - .09 * lift, 1.1 + .29 * lift, .85 * (1 - lift))
  w.thin.value = .74 + .16 * lift
  w.flare.value = 1 + .12 * lift
  leg(paw, shoulder, target, {size, roll: -.10 - .30 * lift - .57 * brush, least: .61})
}
