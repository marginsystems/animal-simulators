// Head coordinates, in centimetres. The paw offers its fur to this point
// for the middle third of a grooming stroke. Multiply x by the paw side.
import * as T from 'three'
import {V, lerp, ss} from './util.js'
import {lids} from './lids.js'
import {lit} from './light.js'

export const LICK_SPOT = {x: .32, y: -3.21, z: 5.42}

// The tongue slides along a curved guide. Only its exposed length changes.
// Its rounded end rolls over the nose, or curls back through the paw fur.
const guide = points => new T.CatmullRomCurve3(points.map(([y, z]) => V(0, y, z))).getSpacedPoints(64)
const nose = guide([[-2.42, 3.55], [-2.42, 3.96], [-2.30, 4.36], [-2, 4.58], [-1.61, 4.66], [-1.25, 4.664], [-.94, 4.52]])
const paw = guide([[-2.42, 3.55], [-2.42, 4.02], [-2.50, 4.52], [-2.60, 5.01], [-2.80, 5.42], [-3, 5.62], [LICK_SPOT.y - .06, LICK_SPOT.z + .26]])

function surface(count, triangles, material, shader) {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage))
  g.setAttribute('normal', new T.BufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage))
  g.setAttribute('uv', new T.BufferAttribute(new Float32Array(count * 2), 2))
  g.setIndex(triangles)
  const mesh = new T.Mesh(g, lit(material, {
    key: material.name, head: 'varying vec2 mouthUV;' + (shader.head || ''), vertex: 'varying vec2 mouthUV;//headmouthUV=uv;',
    colour: shader.colour, gloss: shader.gloss, bump: shader.bump
  }))
  mesh.name = material.name
  mesh.receiveShadow = true
  return mesh
}
function update(g) {
  g.attributes.position.needsUpdate = true
  g.computeVertexNormals()
  g.computeBoundingSphere()
}

function mouth() {
  const cols = 32, triangles = []
  for (let i = 0; i < cols * 2; i += 2) triangles.push(i, i + 1, i + 2, i + 2, i + 1, i + 3)
  const m = new T.MeshStandardMaterial({name: 'mouth', color: '#32171c', roughness: .54})
  const colour = `
    float x=abs(mouthUV.x),y=mouthUV.y;
    float tongue=smoothstep(.67,.73,y-.30*x*x)*(1.-smoothstep(.5,.8,x));
    diffuseColor.rgb=mix(diffuseColor.rgb*.36,vec3(.28,.042,.055)*(.74+.26*smoothstep(.0,.15,x)),tongue);
    diffuseColor.rgb*=.55+.45*smoothstep(.0,.48,y);
    diffuseColor.rgb*=1.-.75*smoothstep(.90,1.,y);`
  const mesh = surface(2 * (cols + 1), triangles, m, {colour})
  const g = mesh.geometry, {position, uv} = g.attributes
  for (let i = 0; i <= cols; i++) {
    const x = i * 2 / cols - 1
    uv.setXY(2 * i, x, 0); uv.setXY(2 * i + 1, x, 1)
  }
  // The corners stay closed. The lower lip recedes with the chin.
  function open(amount) {
    const width = lerp(.26, .72, ss(0, .23, amount))
    for (let i = 0; i <= cols; i++) {
      const u = uv.getX(2 * i), x = u * width, side = ss(.12, .56, Math.abs(x))
      const y = -2.30 - .157 * side, z = 4.068 - .114 * side
      const drop = amount * (1 - .98 * u * u) // a hairline at the corners keeps the triangles finite
      position.setXYZ(2 * i, x, y, z)
      position.setXYZ(2 * i + 1, x, y - drop, z - .37 * drop)
    }
    update(g)
  }
  return {mesh, open}
}

function tongue() {
  const rings = 30, sides = 24, triangles = [], tip = rings * sides
  for (let i = 0; i < rings; i++) for (let j = 0; j < sides; j++) {
    const a = i * sides + j, b = i * sides + (j + 1) % sides
    if (i === rings - 1) triangles.push(a, tip, b)
    else triangles.push(a, a + sides, b, b, a + sides, b + sides)
  }
  const m = new T.MeshPhysicalMaterial({name: 'tongue', color: '#d67379', roughness: .38, clearcoat: .32, clearcoatRoughness: .29})
  // Short papillae, with the relief filtered out as it falls below a pixel.
  const colour = `
    vec2 q=mouthUV*vec2(10.,28.);
    papillae=(vn(q)-.5)*(1.-smoothstep(.42,1.1,length(fwidth(q))));
    float seam=1.-smoothstep(.0,.18,abs(mouthUV.x));
    diffuseColor.rgb*=(.55+.49*smoothstep(.20,.76,mouthUV.y))*(1.-.18*seam+.20*papillae);`
  const bump = `
    vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
    vec3 rx=cross(dy,normal),ry=cross(normal,dx);
    float det=dot(dx,rx);
    vec3 grad=dFdx(papillae)*rx+dFdy(papillae)*ry;
    normal=normalize(normal-.000028*grad*sign(det)/max(abs(det),1e-12));`
  const mesh = surface(tip + 1, triangles, m, {head: 'float papillae;', colour, gloss: 'roughnessFactor+=.09*papillae;', bump})
  mesh.castShadow = true
  const g = mesh.geometry, {position, uv} = g.attributes, spine = Array.from({length: rings + 1}, () => V())
  const section = Array.from({length: sides}, (_, j) => {
    const angle = 2 * Math.PI * j / sides, x = Math.cos(angle)
    return {x, height: Math.sin(angle) * (1 - .21 * Math.exp(-x * x * 52))}
  })
  for (let i = 0; i < rings; i++) for (let j = 0; j < sides; j++) uv.setXY(i * sides + j, section[j].x, i / rings)
  uv.setXY(tip, 0, 1)

  function slide(t, side, groom, jaw) {
    const path = groom ? paw : nose
    const reach = groom ? ss(.08, .40, t) * ss(.90, .62, t) : ss(.08, .51, t) * ss(.91, .54, t)
    mesh.visible = reach > .10
    if (!mesh.visible) return
    const back = ss(.40, .62, t)
    for (let i = 0; i <= rings; i++) {
      const u = i / rings * reach, at = u * (path.length - 1), k = Math.min(path.length - 2, Math.floor(at))
      const p = spine[i].lerpVectors(path[k], path[k + 1], at - k)
      p.y -= jaw * .52 * ss(.48, .10, u)
      if (groom) {
        p.x = side * LICK_SPOT.x * ss(.18, .95, u)
        p.z -= .53 * back * ss(.28, 1, u)
      } else {
        p.x = side * lerp(-.10, .33, ss(.28, .71, t)) * ss(.18, .96, u)
        p.z -= .018 * back * ss(.44, .92, u)
      }
    }
    for (let i = 0; i < rings; i++) {
      const p = spine[i], a = spine[Math.max(0, i - 1)], b = spine[i + 1]
      const dy = b.y - a.y, dz = b.z - a.z, length = Math.hypot(dy, dz)
      const u = i / rings, cap = Math.sqrt(1 - Math.max(0, (u - .79) / .21) ** 2)
      const width = cap * lerp(.36, .46, ss(.30, .75, u))
      for (let j = 0; j < sides; j++) {
        const {x, height} = section[j], h = .11 * height * cap / length
        position.setXYZ(i * sides + j, p.x + width * x, p.y - dz * h, p.z + dy * h)
      }
    }
    const end = spine[rings]
    position.setXYZ(tip, end.x, end.y, end.z)
    update(g)
  }
  return {mesh, slide}
}

// Progress comes from the fixed-step simulation. Replaying or interrupting
// a gesture requires no accumulated time, random numbers or queued events.
export function createLick(head) {
  const group = new T.Group(), lips = mouth(), tip = tongue()
  group.name = 'muzzle'; group.visible = tip.mesh.visible = false
  group.add(lips.mesh, tip.mesh)
  head.add(group)
  return (t = 0, side = 1, kind = 'nose') => {
    const meow = kind === 'meow'
    const jaw = lids.jaw.value = meow
      ? .43 * ss(0, .24, t) * ss(1, .43, t)
      : .21 * ss(0, .18, t) * ss(1, .80, t)
    group.visible = jaw > .001
    if (!group.visible) { tip.mesh.visible = false; return }
    lips.open(jaw)
    if (meow) tip.mesh.visible = false
    else tip.slide(t, side, kind === 'paw', jaw)
  }
}
