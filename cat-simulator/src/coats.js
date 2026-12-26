// Eight coats. Each is a rule that says what colour a hair has at its root and at its tip, for any place on the cat.
import * as T from 'three'
import {drawn} from './lids.js'
import {beanAt, gaps} from './paws.js'
import {mix, noise3, ss} from './util.js'
const C = h => new T.Color(h), abs = Math.abs
export const COATS = {
  orange: {name: 'Orange tabby', base: C('#c4844a'), dark: C('#7c3b12'), pale: C('#f3d9b4'), white: C('#f7ead6'), nose: '#c58a80', rim: '#2c130d', eye: ['#d9a93a', '#8a8a2a'], tabby: 1, bib: .75, ear: '#d29a86', swatch: ['#d58a42', '#8a3f12']},
  grey: {name: 'Grey tabby', base: C('#8a7d6b'), dark: C('#1f1a16'), pale: C('#d9cbb4'), white: C('#efe6d8'), nose: '#a5594a', rim: '#0e0a08', eye: ['#b9c94a', '#5c8a2a'], tabby: 1.25, bib: .45, ear: '#a98274', swatch: ['#94897a', '#2b2622']},
  black: {whisker: 0.3, name: 'Black', base: C('#141519'), dark: C('#0a0a0d'), pale: C('#29282c'), white: C('#211f21'), nose: '#4a3a36', rim: '#050404', eye: ['#f0b52a', '#c06a10'], tabby: .25, bib: 0, ear: '#4a3833', swatch: ['#2a2320', '#0c0a09']},
  tuxedo: {whisker: 0.8, name: 'Tuxedo', base: C('#131418'), dark: C('#08080a'), pale: C('#18181c'), white: C('#f4eee2'), nose: '#c98479', rim: '#070505', eye: ['#cfd24a', '#6f9a2c'], tabby: 0, bib: 1, tux: 1, ear: '#5a423c', swatch: ['#17130f', '#f4eee2']},
  calico: {name: 'Calico', base: C('#f3eadb'), dark: C('#17110e'), pale: C('#f6eee0'), white: C('#f6eee0'), nose: '#d58d82', rim: '#2a1712', eye: ['#d9bf3e', '#8f8a22'], tabby: 0, bib: 1, patch: 1, ear: '#d9a595', orange: C('#bd7a42'), swatch: ['#c9702a', '#17110e']},
  tortie: {whisker: 0.45, name: 'Tortoiseshell', base: C('#1c1410'), dark: C('#0d0908'), pale: C('#5a2f14'), white: C('#4a2814'), nose: '#4a2c26', rim: '#0a0605', eye: ['#e0a92e', '#a8701a'], tabby: 0, bib: 0, mottle: 1, ear: '#5a4038', orange: C('#92603a'), swatch: ['#a9581e', '#1c1410']},
  siamese: {whisker: 0.8, name: 'Siamese', base: C('#e6d6ba'), dark: C('#241712'), pale: C('#eee2ca'), white: C('#eadcc2'), nose: '#4a322b', rim: '#120b09', eye: ['#62b4ff', '#1f62e6'], tabby: 0, bib: 0, points: 1, ear: '#5a3f38', swatch: ['#e6d6ba', '#3a261d']},
  white: {name: 'White', base: C('#efe8db'), dark: C('#e2d8c6'), pale: C('#f5efe4'), white: C('#f7f2e8'), nose: '#dc9a90', rim: '#5a3a34', eye: ['#6fbcff', '#2a6fe6'], eye2: ['#e3a834', '#a8691a'], tabby: 0, bib: 1, ear: '#e2ab9e', swatch: ['#f4eee2', '#7cbcf4']}
}
// How far a place is from the line of the lips.
// The line where the lips meet: down from the nose, then out to both sides and up at the ends.
export const lips = X => -1.48 - .46 * Math.sin(Math.min(1, X / .62) * Math.PI / 2) + .36 * Math.pow(Math.max(0, X - .62) / .8, 1.7)
export const mouth = (x, y, z) => { const X = abs(x); if (z < 1.4 || y > -.9 || X > 1.45) return 9; return Math.min(Math.hypot(Math.max(0, Math.abs(y + 1.33) - .3), X), Math.abs(y - lips(X)) + .25 * ss(.8, 1.4, X)) }
const band = (x, w) => ss(w, w * .35, abs(x))
// part: 0 head, 1 body, 2 tail, 3 ear, 4 leg (paws seen from inside). `long` runs along a tail or leg, 0 at the body.
export function dyer(coat) {
  const c = COATS[coat] || COATS.orange, t = new T.Color()
  // The bars on a leg that can grow longer are drawn in the shader, see legBars in fur.js.
  return (part, long = 0) => {
    const dye = pigment(part, long)
    if (part !== 4) return dye
    // Retain the folds even under calico and tortoiseshell markings.
    return (p, n, rand, a, b) => {
      dye(p, n, rand, a, b)
      if (p.z < -.3) return
      const crease = gaps(p.x, p.y, p.z)
      const shade = 1 - .16 * ss(.52, -.68, p.y), rim = p.y < -.4 && p.z > -2.3 ? ss(.22, .02, beanAt(p.x, p.y, p.z)) : 0
      a.multiplyScalar(shade * (1 - .34 * crease))
      b.multiplyScalar(shade * (1 - .22 * crease))
      if (rim > 0) for (const q of [a, b]) { q.r *= 1 - .30 * rim; q.g *= 1 - .46 * rim; q.b *= 1 - .52 * rim } // a warm shadow round each pad
    }
  }
  function pigment(part, long) { return (p, n, rand, a, b) => {
    const {x, z} = p, y = part === 0 ? drawn(x, p.y, z) : p.y, X = abs(x), wob = noise3(x * .9 + 9, y * .9, z * .9 + 3) - .5, fine = noise3(x * 3 + 5, y * 3, z * 3) - .5; let dark = 0, pale = 0, white = 0
    const l = typeof long === 'function' ? long(p) : long
    if (part === 0) {
      const dn = Math.hypot(x, y + .69, z - 4.1), ex = X - 1.92, ey = y - .40, eye = Math.hypot(ex, ey * 1.1) / 1.13
      if (c.tabby) {
        const over = ss(1.15, .3, abs(ex)) * ss(.6, 1.8, z), low = y - .15 * (z < 0 ? z : 0) - over * (.62 + wob * 1.1 + fine * .8), top = ss(1.35, 2.2 + .35 * over, low), back = z - 2.2 // over the eyes they fade out higher up, each at its own height
        // The M on the brow, running on over the crown as stripes.
        const w = .19 + .1 * ss(2, -2, z), sx = X + wob * .35 + fine * .22
        dark = Math.max(band(sx - .32 - .12 * ss(2.6, 1.6, y), w * 1.05), band(sx - 1.02 - .22 * ss(3, 1.4, y), w * 1.1), band(sx - 1.86 + .16 * back, w * 1.15), band(sx - 2.7 + .1 * back, w)) * top * ss(3.4, 2.6, z)
        // From the corner of the eye across the cheek, twice.
        const side = ss(2.75, 3.25, X + .12 * y), u = y + .28 * z + wob * .55 + fine * .25; dark = Math.max(dark, side * band(u - .72, .24), side * band(u + .55, .26) * ss(3, .8, z), ss(3, 3.4, X) * band(u + 1.75, .24) * ss(2, 0, z), ss(-.8, -2, z) * band(((y * .9 + z * .3) % 1.5 + 1.5) % 1.5 - .75, .3))
        dark = Math.max(dark, band(ex + 1.4 + ey * .25, .24) * ss(-.7, -.1, ey) * ss(.5, -.1, ey) * .26)
        dark *= Math.min(1, c.tabby) * (.55 + .45 * ss(.12, .5, rand + dark * .3))
        pale = Math.max(ss(1.95, 1.4, eye) * mix(.92, 1, ss(.72, 1.12, eye)) * ss(-.3, .3, Math.abs(ey) - .35 * ex) * .6, ss(1.2, .5, Math.hypot(X - 1.2, (y + .75) * 1.2)) * .3)
      }
      const stray = wob * .6 + fine * .5 + (rand - .5) * .4, chin = ss(-1.05, -1.6, y - .22 * Math.max(0, z - 1.7) - stray * .6); white = chin * ss(1.5, 2.6, z + .4) * ss(2.95, 1.95, X + stray); white = Math.max(white, ss(-2.4, -3.2, y) * ss(-2.5, .5, z)) * Math.min(1, c.bib * 1.35)
      if (c.tabby) { white = Math.max(white, ss(1.75, 1.2, Math.hypot(X - .75, (y + 1.42) * (y > -1.42 ? 1.75 : 1.15), (z - 3.5) * .8)) * .85); white *= 1 - ss(.62, .38, X + wob * .12) * ss(-.62, -.40, y) } // the bridge stays orange down to the leather
      if (c.tux) { const blaze = ss(.34 + .55 * ss(1, -1.4, y), .1 + .5 * ss(1, -1.4, y), X + wob * .3 + fine * .1) * ss(2.8, 1.4, y) * ss(.5, 1.8, z); white = Math.max(ss(1.9, 1.5, Math.hypot(X - .65, (y + 1.55) * 1.05, (z - 3.2) * .7) + wob * .4), ss(-1.4, -2, y + wob * .7) * ss(-1.5, 0, z), blaze) }
      if (c.points) { dark = ss(3.6, 1.5, dn + wob * .9 + .35 * Math.max(0, y - 1)) ; dark = Math.max(dark, ss(2.3, 1.2, eye + wob * .4) * .75) }
      if (c.patch) { white = 1; const m = noise3(x * .33 + 2.2, y * .3 + 1, z * .3 + 5) + fine * .1; dark = ss(.02, .1, x - .3 + wob * .6) * ss(.3, .9, y + .25 * wob) ; pale = 0; const o = ss(-.05, -.25, x - wob * .5 + .35) * ss(-.35, .1, y - .1 + wob); a.copy(c.white).lerp(c.orange, o).lerp(c.dark, dark * (m > .2 ? 1 : 0)); b.copy(a); a.multiplyScalar(.62); return }
      if (c.mottle) { const m = noise3(x * .9 + 40, y * .7 + 3, z * .7) * .5 + noise3(x * 3.4, y * 1.6 + 8, z * 1.6) * .35 + noise3(x * 9, y * 4, z * 4) * .2, o = ss(.50, .68, m + (x > 0 ? .05 : -.05) * ss(2.5, 0, Math.abs(y - 1)) + (rand - .5) * .22) * .85; a.copy(c.base).lerp(c.orange, o); b.copy(a).multiplyScalar(1.15); a.multiplyScalar(.5); return }
    } else if (part === 3) { dark = c.points ? 1 : c.tabby ? .35 + .4 * ss(.55, 1, l) : 0; pale = c.tabby * .3 * ss(.3, 0, l); if (c.patch || c.mottle) { a.copy(x > 0 ? c.dark : c.orange); b.copy(a); a.multiplyScalar(.6); return } }
    else {
      if (c.tabby) { const u = part === 1 ? (y * .55 + z * .35 + Math.sin(X * .5) * 1.2 + wob * 1.6) / 2.3 : l * (part === 2 ? 7 : 6) + wob * .35; dark = ss(.3, .16, abs(u - Math.floor(u) - .5)) * Math.min(1, c.tabby) * (part === 1 ? ss(2.2, 4.4, X + Math.max(0, -z) * .7) : 1); if (part === 2) { dark = Math.max(dark, ss(.86, .95, l)); if (c.tabby === 1) { dark *= .70; pale = .30 * (1 - dark) } } if (part === 4) { dark = 0; pale = Math.max(ss(.36, .7, l) * .6, ss(.12, -.6, n.y + wob * .3) * .16) * Math.min(1, c.tabby) } }
      if (part === 1) { white = ss(3.6 + wob * 2, 2.2 + wob * 2, X + (c.bib < .9 ? 2.6 * ss(18, 11.5, y + wob * 2) : 0)) * ss(0, 3, z) * Math.min(1, c.bib * 1.1) * ss(4, 9, y); if (y < (X > 4.6 ? 2.3 : 5.5 + wob * 2) && z > 1) white = Math.max(white, c.bib >= .7 ? 1 : 0) }
      if (part === 4) white = c.tux ? ss(.685, .735, l + wob * .16 + fine * .09 + (rand - .5) * .08) : c.bib >= .9 ? ss(.47, .55, l + wob * .16 + fine * .06 + (rand - .5) * .12) : c.bib >= .7 && c.tabby ? .95 * ss(.63, .76, l + wob * .13 + fine * .04 + (rand - .5) * .20) : 0
      if (c.points) dark = part === 1 ? ss(7, 2, y + wob * 2) : part === 2 ? 1 : ss(.1, .7, l)
      if (c.patch) { const m = noise3(x * .16 + 7, y * .16 + l * 3, z * .16 + 1), q = noise3(x * .18 + 27, y * .18 + 9 + l * 4, z * .18), front = part === 1 ? ss(2, 4.5, X + Math.max(0, -z)) : part === 4 ? ss(.52, .40, l + wob * .3) : 1; a.copy(c.white).lerp(c.orange, ss(.52, .56, m) * front).lerp(c.dark, ss(.58, .62, q) * front); b.copy(a); a.multiplyScalar(.62); return }
      if (c.mottle) { const m = noise3(x * .45 + 40, y * .4 + l * 3, z * .3) * .5 + noise3(x * 2.4, y * 1.1 + 8, z * .8) * .35 + noise3(x * 6, y * 3, z * 2) * .2; a.copy(c.base).lerp(c.orange, ss(.54, .70, m + (rand - .5) * .22) * .85); b.copy(a).multiplyScalar(1.15); a.multiplyScalar(.5); return }
    }
    // Ticked hair: pale near the skin, dark at the tip. That is what makes a tabby look soft.
    t.copy(c.base).lerp(c.pale, Math.min(1, pale)).lerp(c.dark, dark * .92); if (c.points && part === 4) t.multiplyScalar(1 - .45 * dark); a.copy(t); b.copy(t); a.lerp(c.pale, .22 * (1 - dark)).multiplyScalar(.7); if (c.tabby && rand > .72) b.lerp(c.dark, part === 4 ? .28 : .5); else if (c.tabby && rand < .22) b.lerp(c.pale, (part === 4 ? .18 : .45) * (1 - dark))
    if (white > 0) { a.lerp(t.copy(c.white).multiplyScalar(part === 1 && z > 0 ? .84 : .7), white); b.lerp(c.white, white) }
    if (part === 0 && c.tabby) { const k = ss(-1.8, -3.2, y) * white; for (const q of [a, b]) { q.g *= 1 - .045 * k; q.b *= 1 - .15 * k } } // the ruff goes over into the cream of the chest
    if (part === 1 && z > 1 && y < 12) { const k = 1 - .62 * ss(1.15, .35, X) * ss(12, 9.5, y); a.multiplyScalar(k); b.multiplyScalar(k) } // it is dark between the front legs
    if (part === 1 && z > 0 && y > 18) { const k = 1 - .18 * ss(20.5, 25, y + .5 * X); a.multiplyScalar(k); b.multiplyScalar(k) } // and under the chin
    if (part === 0) { const h = Math.hypot(X - .26, y + .74, (z - 4.05) * .6); if (h < .34) { const k = .30 + .70 * ss(.10, .34, h); a.multiplyScalar(k); b.multiplyScalar(k) } const m = ss(.02, .16, mouth(x, y, z)); if (m < 1) { a.multiplyScalar(.45 + .55 * m); b.multiplyScalar(.5 + .5 * m) } }
  }}
}
