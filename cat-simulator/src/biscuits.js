// The same 54 by 10 mm body can land on either face. The crumb and the
// chocolate share a pivot and stay inside it, including the highest chips.
import * as T from 'three'
import {cookieReceiver, lit, plain} from './light.js'
import {detail, dice, join, noise3, paint, ss} from './util.js'

const flour = lit(new T.MeshStandardMaterial({vertexColors: true, color: 0xd39553, roughness: .8}), cookieReceiver)
const chips = plain({}, cookieReceiver)
let loading

// Start on first use. Boot can also await this before warming the room shaders.
export function biscuitsReady() {
  return loading ??= loadMaps()
}

async function loadMaps() {
  // Keep the baked colour while the maps arrive and in renderer-free simulations.
  if (typeof Image === 'undefined') return
  const loader = new T.TextureLoader()
  async function tile(name, space = T.NoColorSpace) {
    const t = await loader.loadAsync('./biscuits/' + detail.tiles + name + '.webp')
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.anisotropy = 16
    t.colorSpace = space
    return t
  }
  try {
    const [map, normalMap, roughnessMap] = await Promise.all([tile('crumb', T.SRGBColorSpace), tile('normal'), tile('roughness')])
    Object.assign(flour, {map, normalMap, roughnessMap, roughness: 1})
    flour.color.set(0xffffff)
    flour.needsUpdate = true
  } catch (error) {
    console.warn('Could not load the biscuit material', error)
  }
}

// Large chunks first, then little broken flecks in the gaps.
function scatter(random, face, count) {
  const pieces = []
  for (let i = 0; i < count; i++) {
    const size = i < count * .6 ? 2 + 1.5 * random() : .9 + .85 * random()
    for (let attempt = 0; attempt < 32; attempt++) {
      const a = random() * Math.PI * 2, r = Math.sqrt(random()) * (24 - size)
      const x = r * Math.cos(a), z = r * Math.sin(a)
      if (pieces.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < (size + p.size + .7) ** 2)) continue
      pieces.push({face, x, z, size})
      break
    }
  }
  return pieces
}

function chocolate({face, x, z, size}, random) {
  const g = new T.IcosahedronGeometry(1, 1)
  g.rotateX(random() * Math.PI)
  const p = g.attributes.position
  // Squash the cut faces and shear the edges of each shard a little differently.
  const skew = random() * .45 - .225
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i), v = p.getY(i), w = p.getZ(i)
    p.setXYZ(i, u * (1 + skew * w), Math.sin(v * 1.5), w * (1 + .23 * u))
  }
  g.computeVertexNormals()
  const h = face > 0 ? 1.2 : .72
  g.scale(size, h, size * (.53 + .38 * random()))
  g.rotateY(random() * Math.PI)
  g.translate(x, face * (4.98 - h - random() * .1), z)
  g.scale(.001, .001, .001)
  return paint(g, [0x39190f, 0x4b2518, 0x5b2d1c][Math.floor(random() * 3)], .35 + random() * .2)
}

// Bottom centre, toasted rim, then the crown. The third coordinate unfolds
// the crumb around the rim, keeping the texture fold under the biscuit.
// All measurements are millimetres until the mesh goes into the scene.
const rings = [
  [0, -4.82, 0], [6, -4.82, 7.5], [12, -4.82, 15], [17, -4.82, 21],
  [21, -4.8, 26], [24, -4.5, 29.5], [26, -3.6, 32], [26.8, -2.3, 30.5],
  [27, -.5, 28.7], [26.85, 1.4, 26.8], [26, 2.65, 25.3], [24.6, 3.45, 23.8],
  [22, 3.9, 22], [19, 4.05, 19], [16, 4.14, 16], [13, 4.2, 13],
  [10, 4.28, 10], [7, 4.32, 7], [4, 4.35, 4], [0, 4.35, 0]
]
const slices = 56
function dough(index, pieces) {
  const position = [], uv = [], color = [], triangles = []
  const seed = 8.75 * index, angle = 1.83 * index
  const crust = new T.Color(0xbb8763), centre = new T.Color(0xfffaf0)
  let previous
  for (const [radius, height, tex] of rings) {
    const row = []
    for (let i = 0; i < (radius ? slices : 1); i++) {
      const a = i * Math.PI * 2 / slices, c = Math.cos(a), s = Math.sin(a)
      const r = radius * (.952 + .048 * noise3(9 * c, 9 * s, seed))
      const x = c * r, z = s * r
      const n = noise3(x * .24, z * .24, seed + 2) - .5
      const toast = ss(2, 4, height) * (1 - .36 * ss(20, 26, r))
      const tint = crust.clone().lerp(centre, toast).multiplyScalar(.92 + .04 * index + n * .2)
      // Dimple the crumb and darken it where the chocolate has melted in.
      let inset = 0
      for (const p of pieces) {
        if (height * p.face < 3) continue
        const d = Math.hypot(x - p.x, z - p.z)
        inset = Math.max(inset, 1 - ss(.4 * p.size, p.size + 2.1, d))
      }
      const y = height + n * (height < -4 ? .1 : .72) - Math.sign(height) * inset * .42
      row.push(position.length / 3)
      position.push(x * .001, y * .001, z * .001)
      uv.push(.5 + index * .31 + tex * Math.cos(a + angle) / 60, .5 + tex * Math.sin(a + angle) / 60)
      tint.multiplyScalar(1 - .48 * inset).toArray(color, color.length)
    }
    // Use one vertex per pole and keep the seam welded.
    if (previous) for (let i = 0; i < slices; i++) {
      const a = previous[i % previous.length], b = previous[(i + 1) % previous.length]
      const c = row[i % row.length], d = row[(i + 1) % row.length]
      if (a !== b) triangles.push(a, c, b)
      if (c !== d) triangles.push(c, d, b)
    }
    previous = row
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(color, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(triangles)
  g.computeVertexNormals()
  return g
}

const batch = []
export function biscuitMesh(index) {
  biscuitsReady()
  if (!batch[index]) {
    const random = dice(1225 + index)
    const pieces = [...scatter(random, 1, 14 + index), ...scatter(random, -1, 9)]
    batch[index] = [dough(index, pieces), join(pieces.map(p => chocolate(p, random)))]
  }
  const [body, chunks] = batch[index]
  const cookie = new T.Mesh(body, flour)
  const filling = new T.Mesh(chunks, chips)
  cookie.add(filling)
  for (const mesh of [cookie, filling]) mesh.castShadow = mesh.receiveShadow = true
  return cookie
}
