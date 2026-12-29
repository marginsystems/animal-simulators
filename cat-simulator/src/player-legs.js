// The study rig solves the joints in metres. Make the fur in centimetres,
// where its grain, lock size and guard hair lengths match the rest of the cat.
import * as T from 'three'
import {COATS, dyer} from './coats.js'
import {fur} from './fur.js'
import {lit} from './light.js'
import {TOES, beanAt, clawGeometry, gaps, notch, padMaps, pawAt} from './paws.js'
import {egg, mesh, scatter} from './sdf.js'
import {V, clamp, dice, mix, noise3, ss} from './util.js'

// Distance down -Y, lateral and sagittal radii, sagittal displacement.
// The caudal skirt of the thigh covers the flexing knee. The calf narrows
// towards the back of the hock. The wrist and tarsus have separate cuffs.
const front = [
  [[-5.3,0,0,0],[-4,2.5,3.2,0],[-1,3.45,4.5,.1],[2,3.72,4.5,.35],
    [5.7,3.3,3.9,.47],[8.4,2.72,3,.22],[10,2.38,2.4,-.12],[11.7,1.48,1.61,-.21],[12.4,0,0,-.22]],
  [[-2.45,0,0,0],[-1.53,1.85,1.99,-.2],[.12,2.35,2.73,-.28],[2.8,2.46,2.8,-.13],
    [6.4,2.18,2.37,.07],[9.7,1.97,2.07,0],[11.2,1.72,1.78,0],[12.42,0,0,0]],
  [[-1.95,0,0,0],[-1.25,1.5,1.57,0],[.15,1.95,2.02,0],[2.49,1.86,1.94,0],
    [4.37,2.05,2.12,.12],[5.35,1.94,1.91,.19],[6.24,1.23,1.20,.23],[6.61,0,0,.22]]
]
const hind = [
  [[-6.8,0,0,-.25],[-5.29,2.79,4.12,-.59],[-2,4.03,6.21,-.91],[1.62,4.48,6.74,-1.03],
    [5.34,4.12,6.39,-.94],[8.12,3.73,5.18,-.75],[10.75,3.12,3.75,-.38],[12.79,2.06,2.23,-.25],[13.95,0,0,-.16]],
  [[-3.22,0,0,0],[-2,2.19,2.59,0],[.88,2.99,3.61,.23],[3.4,2.88,3.64,.29],
    [6.21,2.57,3.11,.15],[9.52,1.96,2.33,-.12],[11.76,1.96,2.19,-.17],[13.22,1.29,1.45,-.18],[13.95,0,0,-.15]],
  [[-2.21,0,0,0],[-1.36,1.51,1.72,-.16],[.08,1.98,2.13,-.20],[3.14,1.74,1.95,-.15],
    [6.28,1.71,1.83,0],[8.56,1.97,2.06,.12],[9.55,1.94,1.91,.19],[10.63,1.21,1.24,.23],[11.01,0,0,.22]]
]

function section(rows, phone) {
  const curve = new T.CatmullRomCurve3(rows.map(([d, x, z]) => V(x, d, z)), false, 'catmullrom', .47)
  const radial = phone ? 24 : 36, step = radial + 1, rings = (rows.length - 1) * (phone ? 3 : 5)
  const g = new T.BufferGeometry(), position = [], uv = [], index = [], s = V()
  for (let i = 0; i <= rings; i++) {
    const t = i / rings, f = t * (rows.length - 1), k = Math.min(rows.length - 2, Math.floor(f))
    const offset = mix(rows[k][3], rows[k + 1][3], ss(0, 1, f - k))
    curve.getPoint(t, s)
    for (let j = 0; j <= radial; j++) {
      const u = j / radial, a = (u * 2 - 1) * Math.PI
      position.push(Math.sin(a) * s.x, -s.y, offset + Math.cos(a) * s.z)
      uv.push(u, 1 - t)
      const p = i * step + j
      if (i < rings && j < radial) {
        if (i) index.push(p, p + step, p + 1)
        if (i < rings - 1) index.push(p + 1, p + step, p + step + 1)
      }
    }
  }
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(index)
  g.computeVertexNormals()
  // The two sides of the cylindrical UV seam and all pole copies share normals.
  const n = g.attributes.normal, a = V(), b = V()
  for (let i = 0; i <= rings; i++) {
    const l = i * step, r = l + radial
    if (!i || i === rings) {
      for (let p = l; p <= r; p++) n.setXYZ(p, 0, i ? -1 : 1, 0)
    } else {
      a.fromBufferAttribute(n, l).add(b.fromBufferAttribute(n, r)).normalize()
      n.setXYZ(l, a.x, a.y, a.z)
      n.setXYZ(r, a.x, a.y, a.z)
    }
  }
  return g
}

// Keep the first-person cat's four toe lobes. Close the heel under the ankle
// instead of continuing into the long forearm of the first-person view.
function footShape(x, y, z) {
  const heel = egg(x, y, z + .32, 1.44, 1.07, 1.58)
  const dome = mix(heel, pawAt(x, y, z), ss(-1.22, -.18, z))
  return Math.max(-1.025 - y, dome + .115 * notch(x, y, z) * ss(-.61, -.18, y))
}

function toeFur(p, n, lean) {
  const toe = TOES.reduce((a, b) => Math.abs(p.x - a.x) < Math.abs(p.x - b.x) ? a : b)
  const t = ss(-.52, .98, p.z)
  lean.set(t * .56 * (p.x - toe.x) / toe.w, -.24 - t * (.26 + .87 * ss(.08, .71, n.z)), 1)
  const edge = 1 - .73 * notch(p.x, p.y, p.z) - .21 * gaps(p.x, p.y, p.z)
  return (.31 - .11 * t) * edge * ss(-1.01, -.51, p.y)
}

function groom(g, count, random, phone, part, rear) {
  const toes = part === 3, lean = V()
  const wide = (phone ? 1.54 : 1) * (toes ? .026 : .043)
  return fur(count, hair => scatter(g, count, random, (p, n) => {
    let len
    if (toes) {
      if (n.y < -.28 && beanAt(p.x, p.y, p.z) < .05) return
      len = toeFur(p, n, lean)
    } else {
      const skirt = ss(.45, -.6, n.z)
      const down = ss(0, rear ? 11 : 10, -p.y)
      const base = part === 0 ? mix(rear ? 2.05 : 1.68, 1.03, down)
        : part === 1 ? mix(1.01, .58, down) : mix(.57, .36, ss(0, rear ? 9 : 5, -p.y))
      len = base * (1 + (part === 0 ? .48 : .13) * skirt)
      if (part === 2) len *= ss(rear ? 10.91 : 6.53, rear ? 8.42 : 4.02, -p.y)
      lean.set(p.x * .032, -1, part === 0 ? -.53 : part === 1 ? -.16 : .15)
    }
    if (len < .02) return
    // Neighbouring hairs form locks, with a few long guard hairs outside.
    const lock = noise3(p.x * .84, p.y * .47 + 2, p.z * .88) - .5
    lean.x += .67 * lock + .26 * (random() - .5)
    lean.y += .23 * (random() - .5)
    lean.z += .18 * lock + .3 * (random() - .5)
    lean.addScaledVector(n, -lean.dot(n)).normalize().multiplyScalar(toes ? 1.68 : 1.22)
    len *= (.66 + .6 * random()) * (random() < .052 ? 1.31 : 1)
    hair(p, n, lean, len, wide * (.74 + .56 * random()))
  }), random)
}

function tint(g, hairs, paint) {
  const {position, normal, color} = g.attributes
  const a = new T.Color(), b = new T.Color(), p = V(), n = V()
  for (let i = 0; i < position.count; i++) {
    paint(p.fromBufferAttribute(position, i), n.fromBufferAttribute(normal, i), .5, a, b)
    a.lerp(b, .18)
    color.setXYZ(i, a.r, a.g, a.b)
  }
  color.needsUpdate = true
  hairs.userData.dye(paint)
}

// Count from shoulder to toes in the extended limb, so that a marking cannot
// swim across a joint as the hock folds or the shoulder rolls forward.
function colourLeg(coat, dye, lengths, i) {
  const along = lengths.slice(0, i).reduce((a, b) => a + b, 0)
  const total = lengths[0] + lengths[1] + lengths[2]
  const sample = V(), colour = dye(4, q => clamp(1 + q.z / (total + 3), 0, 1))
  return (p, n, chance, a, b) => {
    const d = along - p.y
    sample.set(p.x, p.z, Math.min(-.4, d - total - 3))
    colour(sample, n, chance, a, b)
    if (!coat.tabby) return
    const grain = noise3(p.x * .53, d * .36, p.z * .43) - .5
    const u = d / 4.25 + grain * .56 + p.z * .056 + p.x * p.x * .008 + chance * .1
    const width = .23 + .075 * Math.cos(2.5 * Math.floor(u))
    const bar = ss(width, .07, Math.abs(u - Math.floor(u) - .5))
      * ss(-3, 2, d) * ss(.73, .51, d / total) * Math.min(1, coat.tabby)
    a.lerp(coat.dark, bar * .82)
    b.lerp(coat.dark, bar * .89)
  }
}

function solid(g, material) {
  const o = new T.Mesh(g, material)
  o.castShadow = o.receiveShadow = true
  return o
}

export function createPlayerLegs(cat, {phone = false, maps = {}} = {}) {
  const random = dice(823), pieces = [], dyes = [], links = [], feet = []
  const skin = lit(new T.MeshStandardMaterial({...maps, vertexColors: true, roughness: .94}), {key: 'playerLeg'})
  const toe = mesh(footShape, [-2, -1.4, -2.3], [2, 1.4, 2.55], phone ? .144 : .103)
  const vertex = toe.attributes.position, uv = []
  for (let i = 0; i < vertex.count; i++) uv.push(.5 + vertex.getX(i) / 4, .49 + vertex.getZ(i) / 5)
  toe.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  const pad = mesh(beanAt, [-1.8, -1.6, -1.8], [1.8, 0, 2.3], phone ? .093 : .071)
  const leather = lit(new T.MeshStandardMaterial({...padMaps(pad), normalScale: new T.Vector2(.6, .6), roughness: 1.12}),
    {key: 'playerPads', colour: 'diffuseColor.rgb*=.84+.32*vn(lp.xz*9.);'})
  const claw = clawGeometry()
  const ivory = lit(new T.MeshStandardMaterial({vertexColors: true, roughness: .34}), {key: 'playerClaws'})
  const trace = (bone, a, b, r) => pieces.push({at: () => bone.matrixWorld, seen: () => cat.visible, a, b, r})
  for (const rear of [false, true]) {
    const lengths = rear ? [11.2, 11.7, 9.5] : [9.9, 10.6, 5.1]
    const sections = (rear ? hind : front).map(rows => section(rows, phone))
    for (const side of [1, -1]) {
      const prefix = (rear ? 'Hind' : 'Front') + (side === 1 ? 'Left' : 'Right')
      const bones = ['Upper', 'Lower', rear ? 'Hock' : 'Wrist', 'Paw'].map(n => cat.getObjectByName(prefix + n))
      for (let i = 0; i < 4; i++) {
        const bone = bones[i], group = new T.Group()
        group.name = prefix + ['ShoulderCoat', 'ShinCoat', 'Cuff', 'Toes'][i]
        bone.add(group)
        const g = i === 3 ? toe : sections[i]
        if (!g.attributes.color) g.setAttribute('color', new T.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3))
        const count = Math.round((phone ? .42 : 1) * (rear ? [8400, 5200, 3700, 4500] : [6900, 4700, 2500, 4500])[i])
        const hairs = groom(g, count, random, phone, i, rear)
        group.add(solid(g, skin), hairs)
        dyes.push((coat, dye) => {
          const paint = i === 3 ? dye(4, p => clamp(.945 + p.z * .026, .87, 1)) : colourLeg(coat, dye, lengths, i)
          if (side === 1 && (!rear || i !== 3)) tint(g, hairs, paint)
          else hairs.userData.dye(paint)
        })
        if (i < 3) {
          group.scale.setScalar(.01)
          links.push({group, child: bones[i + 1], length: lengths[i]})
          if (rear && !i) trace(bone, V(0, .017, 0), V(0, -.103, 0), .076)
        } else {
          // The joint is 25 mm above the contact patch. Keep the sole fixed
          // while the four toes spread slightly under load.
          group.position.z = .014
          group.scale.set(.0182, .020, .017)
          group.add(solid(pad, leather))
          const claws = rear ? [] : TOES.map(t => {
            const c = solid(claw, ivory)
            c.visible = false
            c.rotation.y = t.x * .06
            group.add(c)
            return c
          })
          const high = V(0, .068, 0)
          trace(bone, high, V(0, 0, .038), .045)
          feet.push({group, bone, low: bones[1], mid: bones[2], high, side, rear, claws})
        }
      }
    }
  }
  let last
  function dress(name) {
    if (name === last) return
    const coat = COATS[name] || COATS.orange, dye = dyer(name)
    for (const apply of dyes) apply(coat, dye)
    leather.color.set(name === 'black' || coat.points || coat.mottle ? '#51373b' : name === 'grey' ? '#a5736f' : '#d29a90')
    last = name
  }
  const inverse = new T.Matrix4(), knee = V()
  function update(g) {
    for (const {group, child, length} of links) group.scale.y = child.position.length() / length
    for (const {group, bone, low, mid, high, side, rear, claws} of feet) {
      // Keep temporal reprojection local to the moving leg, including the
      // lower shin. All four matrices were updated by the stride solver.
      inverse.copy(bone.matrixWorld).invert()
      high.setFromMatrixPosition(mid.matrixWorld).lerp(knee.setFromMatrixPosition(low.matrixWorld), .49).applyMatrix4(inverse)
      const load = g.mode === 'air' ? 0 : ss(.052, .025, bone.matrixWorld.elements[13] - g.p.y)
      group.scale.x = (rear ? .0176 : .0182) * (1 + .061 * load)
      const extend = g.paw?.side === -side ? clamp(g.paw.claws || 0, 0, 1) : 0
      for (let i = 0; i < claws.length; i++) {
        const t = TOES[i], c = claws[i]
        c.visible = extend > .17
        if (c.visible) c.position.set(t.x * .96, t.y + .21, t.z + t.l - 1.52 + 1.01 * extend)
      }
    }
  }
  return {dress, update, pieces}
}
