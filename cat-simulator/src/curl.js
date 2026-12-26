// The cat asleep: its body curled up in the basket, behind the chin.
import * as T from 'three'
import {V, dice, mix, noise3, ss} from './util.js'
import {egg, limb, melt, mesh} from './sdf.js'
import {fur} from './fur.js'
import {COATS} from './coats.js'
import {flex, leg} from './legs.js'
import {rigTail} from './tail.js'
const {abs, atan2, cos, floor, hypot, max, min, round, sin, sqrt, PI} = Math
// An egg that lies in any direction: `a` is its long axis, `c` where its flat side looks.
const slab = (at, a, c, [p, q, r]) => {
  a = V(...a).normalize(); c = V(...c); c.addScaledVector(a, -c.dot(a)).normalize(); const b = V().crossVectors(a, c), [ox, oy, oz] = at
  return (x, y, z) => { x -= ox; y -= oy; z -= oz; return egg(x * a.x + y * a.y + z * a.z, x * b.x + y * b.y + z * b.z, x * c.x + y * c.y + z * c.z, p, q, r) }
}
// All of it in centimetres from the middle of the basket on the floor: x to the right of the picture, y up, z towards us.
// The thigh is one big drop from the hip down to the knee.
const thigh = slab([-7.3, 15, 6.8], [9, -1.6, 8], [-.25, .72, .65], [8.3, 6.5, 5]), KNEE = V(-.5, 13.6, 13.5)
const blade = slab([8.8, 16.2, 8], [.25, -.6, 1], [.7, .7, .1], [6, 4.8, 3.8])
const trunk = (x, y, z) => {
  // From the shoulders the back runs round behind the head to the hips.
  let d = limb(x, y, z, 7.8, 15.2, 5, 7.2, 15, -2, 5.6, 6)
  d = melt(d, limb(x, y, z, 7.2, 15, -2, -.2, 14.6, -6.5, 6, 5.7), 4)
  d = melt(d, limb(x, y, z, -.2, 14.6, -6.5, -7.6, 16, -2.6, 5.7, 7), 4)
  d = melt(d, limb(x, y, z, -7.6, 16, -2.6, -11, 13.8, 3.5, 6.6, 5.2), 3)
  d = melt(d, egg(x, y - 12, z - 4, 9.4, 6, 9), 3)
  // The upper shoulder blade, the arm folded under it, the other arm below the chin, and the neck.
  d = melt(d, blade(x, y, z), 1.6)
  d = melt(d, limb(x, y, z, 9.8, 15, 11, 11, 13.2, 20.2, 3.7, 2.6), 1.6)
  d = melt(d, limb(x, y, z, 8.6, 12.4, 14, 3.4, 12.4, 21.4, 3, 2.3), 1.2)
  return melt(d, limb(x, y, z, 6.8, 16, 9.5, 1.6, 15.2, 18, 5, 4.1), 2.4)
}
// Below the thigh the heel comes back to the tail.
const curledAt = (x, y, z) => melt(melt(trunk(x, y, z), thigh(x, y, z), 1), limb(x, y, z, -3, 13.4, 12.5, -12, 11.6, 15, 2.6, 1.9), .9)
const curve = new T.CatmullRomCurve3([[-10.4, 13, 3], [-12.9, 12.6, 7.5], [-14, 12.6, 13], [-13.2, 13.5, 19], [-10.8, 14.2, 24.8], [-8.4, 14.5, 29.2], [-6.5, 14.3, 32], [-5.2, 13.8, 33.8], [-4.6, 13, 34.5]].map(p => V(...p)))
// The tail grows out of the rump, thick as that, and thins all the way to a round end: it comes towards the camera, which makes its
// tip half as big again. It lies on the edge of the basket, and its tip hangs over.
function tailSkin(rings, sides) {
  const {tangents, normals, binormals} = curve.computeFrenetFrames(rings), pos = [], nor = [], idx = [], P = V(), N = V(), TIP = .92, tip = (1 - TIP) * curve.getLength()
  for (let i = 0; i <= rings; i++) {
    const t = i / rings, end = max(0, t - TIP) / (1 - TIP), k = sqrt(max(0, 1 - end * end)), R = .88 + 1.2 * (1 - t) ** 1.9, at = curve.getPointAt(t)
    for (let j = 0; j < sides; j++) {
      const a = j / sides * 2 * PI; N.set(0, 0, 0).addScaledVector(normals[i], cos(a)).addScaledVector(binormals[i], sin(a)); P.copy(at).addScaledVector(N, R * k); N.multiplyScalar(k).addScaledVector(tangents[i], end * R / tip).normalize(); pos.push(P.x, P.y, P.z); nor.push(N.x, N.y, N.z)
      if (i < rings) { const a = i * sides + j, b = i * sides + (j + 1) % sides; idx.push(a, b, a + sides, b, b + sides, a + sides) }
    }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return {g, tangents}
}

// Where a place on the curled body lies on the sitting one, so that every coat paints this one, too. Along the back `y` runs up and down
// between the shoulders and the hips.
const MID = {x: -1, z: 4}, SPINE = 36 * PI / 180, HIGH = 23, LOW = 11, Q = V()
const fold = l => { const w = HIGH - LOW, k = (l % (2 * w) + 2 * w) % (2 * w); return HIGH - (k < w ? k : 2 * w - k) }
const apart = (x, y, z) => trunk(x, y, z) - thigh(x, y, z) // above nought it is the thigh
// How far along the cat: round the ring for the back, up from the knee for the thigh. One is from stripe to stripe.
const along = (x, y, z, q) => { if (q > 0) { x -= KNEE.x; y -= KNEE.y; z -= KNEE.z; return 14.6 - .33 * sqrt(x * x + y * y + z * z) } return 4 * ((atan2(x - MID.x, z - MID.z) + 2 * PI) % (2 * PI)) }
function seat(x, y, z, q) {
  const v = (hypot(x - MID.x, z - MID.z) - (x < 0 ? 10.6 : 9.6)) / 6, w = (y - 15) / 6, c = (v * cos(SPINE) + w * sin(SPINE)) / (hypot(v, w) || 1), X = 6 * sqrt(max(0, 1 - c * c))
  return Q.set(w * cos(SPINE) > v * sin(SPINE) ? X : -X, fold(along(x, y, z, q) * 4.2), min(0, -6 * c))
}
// A tabby's stripes go from the spine to the belly, here stronger and there weaker.
const stripe = (x, y, z, q) => { const l = along(x, y, z, q) + .5 * noise3(x * .4, y * .4, z * .4); return ss(.62, .2, abs(l - floor(l) - .5) * 2) * (.45 + .55 * ss(.25, .55, noise3(x * .22 + 5, y * .22, z * .22))) }
// Its two colours are those of the sitting cat's flank: where that is darkest, and where it is lightest.
function flank(paint) {
  const a = new T.Color(), b = new T.Color(), N = V(1), found = [[9, 0], [-1, 0]]
  for (let y = 13; y < 21; y += .15) { paint(Q.set(5.6, y, -1), N, .5, a, b); const l = b.r + b.g + b.b; if (l < found[0][0]) found[0] = [l, y]; if (l > found[1][0]) found[1] = [l, y] }
  return (dark, rand, a, b) => paint(Q.set(5.6, found[dark ? 0 : 1][1], -1), N, rand, a, b)
}
// In the fold between flank and thigh it is dusky, and down where the cushion begins.
const dusk = (q, y) => (1 - .42 * ss(q > 0 ? 1.1 : 2.4, 0, abs(q))) * mix(.72, 1, ss(10.5, 14, y))

// Hair on a skin. `way` and `share` say for every corner of it where the hair runs and how much of it there is. Each hair takes after one
// of the three corners round it, by chance and mostly the nearest: so an edge in the coat is as ragged as on an animal. There are three
// kinds of hair: plain, with a dark tip, and that of a stripe.
function grow(g, count, r, {way, share, long, width, flat, dark = () => 0}) {
  const p = g.attributes.position.array, m = g.attributes.normal.array, ix = g.index.array, F = ix.length / 3, sum = new Float32Array(F), of = new Uint16Array(count); let all = 0
  for (let f = 0; f < F; f++) {
    const a = ix[f * 3], b = ix[f * 3 + 1], c = ix[f * 3 + 2], i = a * 3, j = b * 3, k = c * 3, ux = p[j] - p[i], uy = p[j + 1] - p[i + 1], uz = p[j + 2] - p[i + 2], vx = p[k] - p[i], vy = p[k + 1] - p[i + 1], vz = p[k + 2] - p[i + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx
    sum[f] = all += sqrt(x * x + y * y + z * z) * (share[a] + share[b] + share[c])
  }
  // It goes over the whole skin many times, so that any first part of the hairs is an even, thinner coat.
  const P = V(), N = V(), L = V(), TIMES = 25
  const coat = fur(count, hair => {
    for (let n = 0, time = 1; time <= TIMES; time++) for (let first = n, end = round(count * time / TIMES), f = 0; n < end; n++) {
      const at = (n - first + r()) / (end - first) * all; while (f < F - 1 && sum[f] < at) f++
      let u = r(), v = r(); if (u + v > 1) { u = 1 - u; v = 1 - v } const w = 1 - u - v, a = ix[f * 3], b = ix[f * 3 + 1], c = ix[f * 3 + 2], i = a * 3, j = b * 3, k = c * 3, s = r() * (u * u + v * v + w * w), o = s < u * u ? b : s < u * u + v * v ? c : a
      P.set(p[i] * w + p[j] * u + p[k] * v, p[i + 1] * w + p[j + 1] * u + p[k + 1] * v, p[i + 2] * w + p[j + 2] * u + p[k + 2] * v); N.set(m[i] * w + m[j] * u + m[k] * v, m[i + 1] * w + m[j + 1] * u + m[k + 1] * v, m[i + 2] * w + m[j + 2] * u + m[k + 2] * v).normalize()
      L.set(way[o * 3] + (r() - .5) * .3, way[o * 3 + 1] + (r() - .5) * .3, way[o * 3 + 2] + (r() - .5) * .3); L.addScaledVector(N, -L.dot(N)).normalize().multiplyScalar(flat)
      of[n] = o * 3 + (r() < dark(P, o) ? 2 : r() < .2 ? 1 : 0); hair(P, N, L, long * (.6 + r() * .6), width * (.7 + r() * .6))
    }
  }, r, {least: .121, mixed: true, cast: false}) // the shadow comes from the skin alone: single hairs would scratch it into the basket
  coat.material.uniforms.gloss.value = .45; coat.userData.of = of; return coat
}

const EYE = V(-10, 20, 86)
export function buildCurl({phone = false, skin, dyes, cat}) {
  const r = dice(31), group = new T.Group(), hairs = group.userData.fur = [], wide = phone ? 1.7 : 1, P = V(), N = V(), L = V(), BACK = V(-.62, -.45, -.62)
  // `colour(d)` gives what paints corner i with a kind of hair, root and tip.
  const part = (g, count, how, colour) => {
    const solid = new T.Mesh(g, skin), coat = grow(g, count, r, how), p = g.attributes.position, n = p.count, tint = new Float32Array(n * 18), under = new T.BufferAttribute(new Float32Array(n * 3), 3), of = coat.userData.of, a = new T.Color(), b = new T.Color()
    solid.castShadow = solid.receiveShadow = true; g.setAttribute('color', under); group.add(solid, coat); hairs.push(coat)
    dyes.push(d => {
      const paint = colour(d); for (let i = 0, j = 0; i < n; i++) { for (let kind = 0; kind < 3; kind++, j += 6) { paint(i, kind, a, b); tint[j] = a.r; tint[j + 1] = a.g; tint[j + 2] = a.b; tint[j + 3] = b.r; tint[j + 4] = b.g; tint[j + 5] = b.b } const k = how.dark ? how.dark(P.fromBufferAttribute(p, i), i) : 0, at = j - 15; for (let c = 0; c < 3; c++) under.array[i * 3 + c] = .75 * mix(tint[at + c], tint[at + 12 + c], k) }
      const {tintA: A, tintB: B} = coat.geometry.attributes; for (let i = 0, j = 0; i < of.length; i++, j += 3) { const k = of[i] * 6; A.array[j] = tint[k]; A.array[j + 1] = tint[k + 1]; A.array[j + 2] = tint[k + 2]; B.array[j] = tint[k + 3]; B.array[j + 1] = tint[k + 4]; B.array[j + 2] = tint[k + 5] } A.needsUpdate = B.needsUpdate = under.needsUpdate = true
    })
    return [solid, coat]
  }
  // The stripes are soft: no hair is much darker than its neighbours.
  const soft = (a, b, k) => { const c = COATS[cat.coat]; if (c.tabby) { const t = .18 * min(1, c.tabby); a.lerp(c.base, t); b.lerp(c.base, t) } a.multiplyScalar(k); b.multiplyScalar(k) }
  {
    const g = mesh(curledAt, [-18.4, 8.8, -14], [15.6, 24, 25], phone ? 1.3 : 1), p = g.attributes.position, n = p.count, q = new Float32Array(n), way = new Float32Array(n * 3), share = new Float32Array(n)
    for (let i = 0; i < n; i++) {
      P.fromBufferAttribute(p, i); N.fromBufferAttribute(g.attributes.normal, i); const {x, y, z} = P, dx = x - MID.x, dz = z - MID.z, far = hypot(dx, dz) || 1; q[i] = apart(x, y, z)
      // It lies flat and runs from the head to the tail. On the thigh it runs from the knee back to the rump.
      L.set(dz / far, -.3, -dx / far).lerp(BACK, ss(-.4, .8, q[i])); L.addScaledVector(N, -L.dot(N)).normalize(); L.x += (noise3(x * .9, y * .9, z * .9) - .5) * .5; L.y += (noise3(x * .9 + 20, y * .9, z * .9 + 7) - .5) * .5; L.toArray(way, i * 3)
      // Hair grows where the camera looks: not on the far side, not behind the head and not below the edge of the basket.
      const face = N.dot(L.copy(EYE).sub(P).normalize()), k = (EYE.z - 23.3) / (EYE.z - z), X = mix(EYE.x, x, k), Y = mix(EYE.y, y, k); share[i] = ss(-.4, -.1, face) * (hypot(X - .3, Y - 15) < 4.1 && z < 19 ? .05 : y < 11 ? .1 : z < -7 ? .3 : 1)
    }
    part(g, phone ? 28500 : 76000, {way, share, long: .7, width: .018 * wide, flat: 2.2, dark: (p, i) => stripe(p.x, p.y, p.z, q[i])}, d => {
      const paint = d(1), pair = COATS[cat.coat].tabby && flank(paint), hues = pair && [[0, .5], [0, .8], [1, .5]].map(([dark, rand]) => { const a = new T.Color(), b = new T.Color(); pair(dark, rand, a, b); return [a, b] })
      return (i, kind, a, b) => { const y = p.getY(i); if (pair) { a.copy(hues[kind][0]); b.copy(hues[kind][1]) } else paint(seat(p.getX(i), y, p.getZ(i), q[i]), N, kind === 1 ? .7 : .4, a, b); soft(a, b, dusk(q[i], y)) }
    })
  }
  {
    const rings = phone ? 40 : 60, sides = phone ? 8 : 10, {g, tangents} = tailSkin(rings, sides), n = g.attributes.position.count, way = new Float32Array(n * 3); for (let i = 0; i < n; i++) tangents[floor(i / sides)].toArray(way, i * 3)
    // Where the tail ends no way is along it, and hair would stand out like a star. The last ring but one covers the end.
    const tail = part(g, phone ? 6000 : 20000, {way, share: Float32Array.from({length: n}, (_, i) => i < (rings - 1) * sides ? 1 + ss(.86, .97, i / n) : 0), long: .72, width: .018 * wide, flat: 2.1}, d => (i, kind, a, b) => { const t = floor(i / sides) / rings; d(2, t)(P.fromBufferAttribute(g.attributes.position, i), N, kind === 1 ? .8 : .5, a, b); const c = COATS[cat.coat]; if (c.tabby) { const k = .12 + .6 * (1 - t) ** 3; a.lerp(c.base, k); b.lerp(c.base, k) } soft(a, b, 1.2) })
    group.userData.sway = rigTail(curve, ...tail, true)
  }
  return group
}
// The forepaw that lies over the edge beside the chin. `at` takes a place in the basket to the world, `size` is the leg's own.
const from = V(), to = V()
export function pose(cat, {at, size}) {
  const p = cat.paws[1], curl = cat.curl
  curl.userData.sway(curl.userData.tailTime || 0, curl.scale.x / curl.scale.y - 1)
  flex(p, .2, .02, .2, .6); leg(p, at(from.set(10.9, 13.5, 20.2)), at(to.set(4.4, 13.8, 30.4)), {size, roll: -.22})
}
