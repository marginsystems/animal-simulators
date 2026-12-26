// Whoever sits in the tree when it goes, rides it down. From inside there is nothing to see of that, so it is shown from the
// floor in front of the tree: the whole tree comes down towards us, with a cat round the top of it.
import * as T from 'three'
import {wrist} from './fur.js'
import {flex, leg} from './legs.js'
import {LEGS} from './lowview.js'
import {PERCHES, ROOM, SOLID} from './room.js'
import {REST} from './tree.js'
import {V, clamp, damp, lerp, ss} from './util.js'

export const LURCH = .3, TIP = 2.2, SEAT = 2.08 // seconds inside, height of the tree, height of the cat's head on it
// A free place on the floor, on the line of the fall and a little beyond the tip. Turned aside where the room does not allow it.
export function rideSpot(base, lean, things = []) {
  const l = Math.hypot(lean.x, lean.z) || 1, dx = lean.x / l, dz = lean.z / l, tx = base.x + dx * TIP * Math.sin(REST), tz = base.z + dz * TIP * Math.sin(REST), Y = .66, low = 1.9 * Math.sin(REST); let best = null, least = 1e9
  for (let x = ROOM.x0 + .2; x < ROOM.x1 - .15; x += .08) for (let z = ROOM.z0 + .2; z < ROOM.z1 - .15; z += .08) {
    const px = x - tx, pz = z - tz, far = Math.hypot(px, pz); if (far < .5 || Math.hypot(x - base.x, z - base.z) < 1.5) continue
    const turned = Math.abs(Math.atan2(px * dz - pz * dx, px * dx + pz * dz)), cost = turned * 1.6 + Math.abs(far - .78) * 1.5; if (cost >= least) continue
    if (SOLID.some(b => x > b[0] - .14 && x < b[1] + .14 && z > b[4] - .14 && z < b[5] + .14 && b[2] < .6) || things.some(o => Math.hypot(x - o.x, z - o.z) < o.r + .1)) continue
    // Nothing may stand between us and where the cat comes down, nor where it starts.
    const seen = (qx, qy, qz) => [.12, .24, .36, .48, .6, .72, .84, .96].every(k => { const u = x + (qx - x) * k, v = Y + (qy - Y) * k, w = z + (qz - z) * k; return !SOLID.some(b => u > b[0] - .04 && u < b[1] + .04 && v > b[2] - .05 && v < b[3] + .05 && w > b[4] - .04 && w < b[5] + .04) && !(v < .4 && LEGS.some(l => Math.hypot(u - l[0], w - l[1]) < .06)) })
    if (!seen(base.x + dx * low, .58, base.z + dz * low) || !seen(base.x, .75, base.z)) continue
    least = cost; best = {x, y: Y, z}
  }
  return best || {x: 0, y: .9, z: .9}
}
const UP = V(0, 1, 0), lie = V(), M = new T.Matrix4(), q = new T.Quaternion(), yaw = new T.Quaternion(), a = V(), b = V(), c = V(), HEAD = V(0, 27.8, 3.3), LONG = V(-1.6, 31.6, -.6), neck = V(), up = V(), way = V(), toes = V(), ahead = V(), aside = V(), c2 = V(), TRUNK = {x: -5.5, z: 7}
// Where the trunk has come down on the table, a foot that would stand in the wood of it stands on it.
export const ontop = (p, t = PERCHES.table, m = .02) => { if (p.x > t.x0 - m && p.x < t.x1 + m && p.z > t.z0 - m && p.z < t.z1 + m && p.y < t.y + .0125 && p.y > t.y - .25) p.y = t.y + .0125; return p }
export function createRide({cat, root, tree}) {
  const R = {back: 1, t: 0, down: 0, spot: null, nod: 0, up: 0, under: 0, look: V(), eye: V(), head: V()}
  // The top of the tree makes room for a cat: no needles, no boughs and no wire where it sits, only the trunk that it holds on to.
  const top = tree.needles.geometry.attributes.spot, gone = [], BARE = 1.76, STICK = 120, sticks = tree.boughs.filter(b => b.y > BARE).length * STICK, lampsUp = tree.bulbs.filter(b => b.y > BARE).length * 4 * 24, all = tree.trunk.geometry.index?.count ?? tree.trunk.geometry.attributes.position.count
  const M4 = tree.lamps.instanceMatrix, few = tree.bulbs.filter(b => b.y > BARE).length * 16, kept = M4.array.slice(0, few)
  R.clear = () => { R.back = 1; if (!gone.length) return; M4.array.set(kept); M4.needsUpdate = true; tree.trunk.geometry.setDrawRange(0, Infinity); tree.wire.geometry.setDrawRange(0, Infinity); for (const [i, w] of gone) top.setW(i, w); gone.length = 0; top.needsUpdate = true }
  R.start = (aside, things) => { const l = tree.state.lean, at = aside(Math.atan2(l.z, l.x)); R.spot = rideSpot(tree.group.position, {x: Math.cos(at), z: Math.sin(at)}, things); R.t = R.down = 0; R.nod = R.up = 0; { const back = R.back; R.clear(); R.back = back } for (let i = 0; i < top.count; i++) if (top.getY(i) > BARE - .02) { gone.push([i, top.getW(i)]); top.setW(i, 0) } top.needsUpdate = true; M4.array.fill(0, 0, few); M4.needsUpdate = true; tree.trunk.geometry.setDrawRange(0, all - sticks); tree.wire.geometry.setDrawRange(lampsUp, Infinity) }
  // What the face does: eyes as wide as they go, ears flat. Down there it hides its nose in the needles, and then looks up at us.
  R.live = (dt, down) => { R.t += dt; if (down) R.down += dt; const f = cat.face; f.want.set(0, .02, 1).normalize(); f.wish = down ? .78 : .9; f.squint = 0; f.shut = down && R.down < .5 ? 1 - .92 * ss(.02, .10, R.down) * ss(.5, .36, R.down) : 1; const flat = down ? 1 - .6 * ss(.9, 1.5, R.down) : 1; f.ears[0] = -1.15 * flat; f.ears[1] = 1.15 * flat; R.nod = damp(R.nod, down ? .5 * ss(.62, .30, R.down) : 0, 12, dt) }
  // The body keeps to the tree, belly to the trunk on the side that ends up on top. The head keeps to us.
  R.place = real => {
    const s = R.spot, l = tree.state.lean, k = Math.hypot(l.x, l.z) || 1, dx = l.x / k, dz = l.z / k, shiver = Math.sin(real * 47) * .02 * (R.down > .5 ? .3 : 1)
    yaw.setFromAxisAngle(UP, Math.atan2(dx, dz)); root.quaternion.copy(tree.group.quaternion).multiply(yaw); a.set(-dx * .07 + dz * .055, SEAT - .278, -dz * .07 - dx * .055); tree.toWorld(a, root.position); root.updateMatrixWorld(true)
    // Lying, it stretches its neck: a head turned to us must not sink into its own shoulder.
    neck.copy(HEAD).lerp(LONG, ss(.55, 1.15, tree.state.angle)); R.head.copy(neck); root.localToWorld(R.head); { // It lies on things, not in them: chin and chest stay above the table, or the floor.
      const t = PERCHES.table, m = .05, on = R.head.x > t.x0 - m && R.head.x < t.x1 + m && R.head.z > t.z0 - m && R.head.z < t.z1 + m, up = Math.max(0, (on ? t.y : 0) + .068 - R.head.y); R.under = on ? t.y : 0; R.up = damp(R.up, up, up > R.up ? 60 : 8, 1 / 60); root.position.y += R.up; R.head.y += R.up; root.updateMatrixWorld(true) }
    R.eye.set(s.x, s.y, s.z); M.lookAt(R.eye, R.head, UP); q.setFromRotationMatrix(M); cat.head.position.copy(neck); cat.head.quaternion.copy(root.quaternion).invert().multiply(q); cat.head.rotateX(R.nod + shiver * .5); cat.head.rotateZ(.16 + shiver)
  }
  // Arms and legs round the trunk, all claws in it. The trunk runs beside the middle of the body, at TRUNK in the cat's own
  // centimetres, so one arm crosses the chest. `side` is how far round the trunk the paw lies, from where it faces the floor.
  // Down on the table it lets go, `k` of the way: the arms flop out in front of it, and the hind feet come up and stand on the
  // trunk, toes towards the head. Each of the two says where its paw comes to lie, in `c2`, where the back of it looks, and how far it bends.
  const flop = s => { ahead.set(0, 1, 0).applyQuaternion(root.quaternion); ahead.y = 0; ahead.normalize(); aside.set(s, 0, 0).applyQuaternion(root.quaternion); aside.y = 0; aside.addScaledVector(ahead, -aside.dot(ahead)).normalize(); c2.copy(R.head).addScaledVector(ahead, s > 0 ? .07 : .02).addScaledVector(aside, .075); c2.y = R.under + .0125; lie.copy(UP); return .3 }
  const stand = s => { ontop(root.localToWorld(c2.set(TRUNK.x + s * Math.sin(1.05) * 2.7, s > 0 ? 3 : 6, TRUNK.z - Math.cos(1.05) * 2.7))); lie.set(0, 1, 0).applyQuaternion(root.quaternion); return 1.35 }
  const grip = (p, s, from, y, side, out, close, size, sag, k, rest, sags) => {
    b.set(TRUNK.x - Math.sin(side) * out, y, TRUNK.z + Math.cos(side) * out); way.copy(b).sub(from).normalize(); toes.set(-s * Math.cos(side), 0, -s * Math.sin(side)); const d = toes.dot(way); let bend
    // On our side of the trunk a paw lies flat on it and shows us its back. On the far side it hooks round it.
    if (s > 0) { up.set(-Math.sin(side), 0, Math.cos(side)); up.addScaledVector(way, -up.dot(way)).normalize(); bend = Math.atan2(toes.dot(up), d) - close * .5 } else { up.copy(way).multiplyScalar(d).sub(toes).normalize(); bend = -Math.acos(d) - close }
    up.applyQuaternion(root.quaternion); root.localToWorld(b); if (k > 0) { bend = lerp(bend, rest(s), k); b.lerp(c2, k); b.y += .05 * Math.sin(k * Math.PI); up.lerp(lie, k).normalize() }
    flex(p, bend, .1, lerp(sag, sags, k), k); leg(p, root.localToWorld(a.copy(from)), b, {up, claws: 1 - k, size})
  }
  R.hands = () => {
    wrist.tuck.value = cat.lids.neck.value = 1; const k = R.head.y - R.under < .16 ? ss(.02, .20, R.down) : 0
    cat.paws.forEach((p, i) => { const s = i ? 1 : -1; p.userData.wrist.flare.value = 1 + .1 * k; grip(p, s, c.set(s * (5.2 - 1.7 * k), 16.8 + 5.4 * k, 2.6 + .4 * k), 21 - i * 3, s > 0 ? -1.15 : .5, 2.3, .6, .0096, .3, k, flop, 1.1) })
    cat.hind.forEach((p, i) => { const s = i ? 1 : -1; grip(p, s, c.set(s * 5.2, 5.5 - 2 * k, -1), i ? -2.5 : 6.3, s > 0 ? -1.25 : .05, 2.5, i ? .35 : .6, .0108, i ? -1.6 : .3, k, stand, .8) })
  }
  // The whole tree at first, the cat at the end.
  R.aim = (to, tall) => { const near = ss(.55, REST, tree.state.angle), h = R.down > 0 ? ss(0, 1.1, R.down) : 0; tree.toWorld(a.set(0, lerp(1.12, 1.55, near), 0), to); to.lerp(b.copy(R.head).lerp(root.position, .22 * h), .25 + .45 * near + .28 * h); return lerp(tall ? 54 : 44, (tall ? 25 : 18) * R.back, near * .45 + h * .55) }
  return R
}
