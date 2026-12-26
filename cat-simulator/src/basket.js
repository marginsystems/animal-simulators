// The cat's basket: willow rods over and under upright stakes, and a twisted edge for the chin to lie on.
import * as T from 'three'
import {V, clamp, cut, join, lerp, ss} from './util.js'
import {plain} from './light.js'

const TAU = Math.PI * 2, ROWS = 17, STAKES = 40, TWISTS = 34, WILLOW = ['#735132', '#806140', '#5f4229', '#8a6d49', '#694a2f']
// The wall is lower on the side the cat looks over. `u` goes from the floor (0) to just below the edge (1), `a` around.
const dip = a => Math.max(0, Math.cos(a - 3.7)) ** 3, edge = a => .167 * (1 - .27 * dip(a))
const wall = (r, u, a, out = 0) => { const R = r + .03 + .032 * u + out; return V(Math.cos(a) * R, lerp(.006, edge(a) - .0125, u), Math.sin(a) * R) }

// One rod along a line, `t` from 0 to 1. `light(t, x, y)` says how much light reaches the side of it that looks out by x and up by y:
// this close together, that is most of what the eye sees of a weave.
function rod(line, n, sides, thick, colour, light) {
  const c = new T.Color(colour), p = [], normals = [], uv = [], tint = [], surface = [], index = [], along = V(), out = V(), up = V(), q = V(), e = .2 / n
  for (let i = 0; i <= n; i++) {
    const t = i / n, m = line(t); along.copy(line(t + e)).sub(line(t - e)).normalize(); out.set(m.x, 0, m.z).addScaledVector(along, -(m.x * along.x + m.z * along.z)).normalize(); up.crossVectors(along, out)
    for (let j = 0; j <= sides; j++) {
      const b = (j / sides + .5) * TAU, x = Math.cos(b), y = Math.sin(b), k = light(t, x, y); q.copy(out).multiplyScalar(x).addScaledVector(up, y)
      p.push(m.x + q.x * thick, m.y + q.y * thick, m.z + q.z * thick); normals.push(q.x, q.y, q.z); uv.push(t, j / sides); tint.push(c.r * k, c.g * k, c.b * k); surface.push(.62, 0)
      if (i < n && j < sides) { const s = i * (sides + 1) + j, z = s + sides + 1; index.push(s, s + 1, z, z, s + 1, z + 1) }
    }
  }
  const g = new T.BufferGeometry(); for (const [name, list, size] of [['position', p, 3], ['normal', normals, 3], ['uv', uv, 2], ['color', tint, 3], ['surface', surface, 2]]) g.setAttribute(name, new T.Float32BufferAttribute(list, size))
  g.setIndex(index); return g
}

export function createBasket(r) {
  const rods = [], half = STAKES / 2, long = cut(half * 12, 80)
  for (let k = 0; k < ROWS; k++) {
    // Where a rod goes behind a stake, its neighbours stand out above and below it. Seen from inside the basket it is the other way round.
    const over = t => Math.sin(t * TAU * half + k * Math.PI)
    rods.push(rod(t => wall(r, k / (ROWS - 1), t * TAU, .0053 * over(t)), long, cut(k > 7 ? 10 : 6, 4), .0055, WILLOW[(k * 3 + 1) % 5], (t, x, y) => lerp(.36, 1, .5 + .5 * over(t) * clamp(x * 3, -1, 1)) * (1 - .55 * y * y)))
  }
  for (let i = 0; i < STAKES; i++) { const a = (i + .5) / STAKES * TAU; rods.push(rod(t => wall(r, t, a, .0012), cut(8, 5), cut(6, 4), .0052, WILLOW[2], (t, x) => lerp(.35, .8, Math.abs(x)))) }
  // Two straight rods, the foot and one behind the gap below the edge, so that no daylight comes through it. Then the edge itself:
  // three rods just as thick as they can be to lie against each other without cutting in.
  rods.push(rod(t => wall(r, 0, t * TAU, .0065), long, cut(8, 4), .0058, WILLOW[4], (t, x, y) => .45 + .4 * ss(-.2, .8, x) * ss(-.9, .3, y)))
  rods.push(rod(t => wall(r, 1, t * TAU, -.0062).add(V(0, .0035, 0)), long, cut(6, 4), .0055, WILLOW[2], () => .4))
  for (let s = 0; s < 3; s++) {
    const turn = t => (t * TWISTS + (s + .5) / 3) * TAU, thick = .0044, round = .0051
    rods.push(rod(t => { const a = t * TAU, R = r + .062 + Math.cos(turn(t)) * round; return V(Math.cos(a) * R, edge(a) + Math.sin(turn(t)) * round, Math.sin(a) * R) }, cut(TWISTS * 12, 150), cut(12, 5), thick, WILLOW[[1, 3, 0][s]],
      (t, x, y) => lerp(.28, 1, ss(.4, .95, Math.hypot(round * Math.cos(turn(t)) + thick * x, round * Math.sin(turn(t)) + thick * y) / (round + thick)))))
  }
  // Fine fibres along every rod, and no two hands' breadths of willow in quite the same colour. Far away the fibres run into one.
  const willow = plain({}, {key: 'willow', head: 'varying vec2 vRod;', vertex: 'varying vec2 vRod;//headvRod=uv;', colour: 'float y=vRod.y*14.,f=vn(vec2(vRod.x*150.,y));f=mix(f,.5,smoothstep(.35,1.1,fwidth(y)));diffuseColor.rgb*=(.68+.62*f)*(.78+.44*vn(vec2(lp.y*160.,atan(lp.z,lp.x)*5.)));'})
  const m = new T.Mesh(join(rods), willow); m.castShadow = m.receiveShadow = true; return m
}
