// The pieces of the cat that each move as one: head, body, and every leg in three, the paw, the leg behind its wrist and the part
// near the shoulder that stretches. The pass that keeps the picture steady is told where each piece was in the picture before, so
// it finds a hair again where that went. Without this the fur of a paw that moves melts into something smooth, and a cat that
// flies past on a falling tree has no face.
import {Matrix4, Vector3} from 'three'
import {wristed} from './fur.js'

const zero = new Vector3(), fit = new Matrix4()
// The place of a leg that keeps its size: what `leg` makes longer is taken back, as `wristed` does it for the paw.
const firm = (p, out) => out.multiplyMatrices(p.matrixWorld, fit.makeScale(1, 1, p.scale.x / p.scale.z))
// In front of the wrist: that place, and on top of it the bend.
export function hand(p, out) {
  const w = p.userData.wrist, c = Math.cos(w.bend.value), s = Math.sin(w.bend.value); wristed(zero.set(0, 0, 0), w)
  return firm(p, out).multiply(fit.set(1, 0, 0, 0, 0, c, s, zero.y, 0, -s, c, zero.z, 0, 0, 0, 1))
}
// Seven centimetres behind the paw and further up, where all the stretching happens.
export function upper(p, out) { const k = (17 * p.scale.z / p.scale.x - 7) / 10; return firm(p, out).multiply(fit.set(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, k, 7 * k - 7, 0, 0, 0, 1)) }
const shown = o => { for (; o; o = o.parent) if (!o.visible) return false; return true }
// `at` gives its place in the world, `a` to `b` is its middle line and `r` how far it reaches around that, both in its own measure.
export function pieces(cat) {
  const piece = (of, a, b, r, how) => { const m = new Matrix4(); return {at: how ? () => how(of, m) : () => of.matrixWorld, seen: () => shown(of), a: new Vector3(...a), b: new Vector3(...b), r} }
  return [
    ...[...cat.paws, ...cat.hind].flatMap(p => [piece(p, [0, -.1, 1.2], [0, 0, -1.4], 2.4, hand), piece(p, [0, .2, -4.6], [0, .2, -7], 2.6, firm), piece(p, [0, .2, -7.6], [0, .3, -17], 2.8, upper)]),
    piece(cat.head, [0, -.5, .5], [0, 2.8, -.6], 5.6), piece(cat.head, [-6, -1.5, 3], [6, -1.5, 3], 2), piece(cat.body, [0, 4, -1], [0, 20, 0], 15), ...(cat.curl ? [piece(cat.curl, [-9, 14, 4], [9, 14, 4], 17)] : [])
  ]
}
