// A spine in centimetres, following the original tube. Angles are offsets
// from its resting tangents, so the curved tail can uncurl without stretching.
import {BufferAttribute, BufferGeometry, DynamicDrawUsage, Quaternion} from 'three'
import {V, clamp, ss} from './util.js'

const count = 20, up = V(0, 1, 0)
const stroke = (t, start, rise, fall) => ss(start, start + rise, t) * ss(start + rise + fall, start + rise, t)

// A swish starts behind the feet and works its way out along the floor.
// The tip hooks back and settles a little later.
function sitting(t, u, angle) {
  const time = t % 12.8 - .46 * u
  const sweep = stroke(time, .14, .45, .78) + .65 * stroke(time, 4.75, .67, 1.24) + .93 * stroke(time, 9.4, .33, .85)
  const hook = stroke(time, .89, .3, .53) + .68 * stroke(time, 6.34, .24, .48) + .8 * stroke(time, 9.97, .3, .54)
  const twitch = stroke(time, 2.37, .12, .34) + .5 * stroke(time, 2.79, .09, .23) + .82 * stroke(time, 7.37, .15, .42)
  const end = ss(.68, .97, u)
  angle.yaw = .157 * sweep * ss(.28, .89, u) + end * (.18 * sweep - .34 * hook + .28 * twitch)
  angle.lift = end * (.21 * sweep + .31 * hook + .25 * twitch)
}

// A pair of little flicks as one ear turns towards the door, and a last one
// as the eye closes. The part draped around the basket doesn't shift.
function sleeping(t, u, angle) {
  const time = t - .42 * (u - .76)
  const tap = stroke(time, .27, .105, .27) + .57 * stroke(time, .56, .09, .21) + .66 * stroke(time, 2.14, .17, .36)
  const settle = stroke(time, .72, .12, .28) + .66 * stroke(time, 2.5, .11, .23)
  const end = ss(.74, .985, u)
  angle.yaw = end * (.09 * settle - .22 * tap)
  angle.lift = end * (.17 * tap + .04 * settle)
}

// Interpolate neighbouring joints at the same distance for the skin, the
// hair roots and the directions of their strands. Keep the original buffers
// for dyeing, so changing coats during a flick cannot shift the markings.
function bind(geometry, keys, rest, tangent) {
  const source = keys.map(key => geometry.attributes[key])
  const targets = source.map((a, i) => {
    const copy = a.clone().setUsage(DynamicDrawUsage)
    geometry.setAttribute(keys[i], copy)
    return copy
  })
  const [points] = source, location = new Float32Array(points.count)
  const p = V(), n = V(), turn = new Quaternion()
  // Distance to the planes cutting the spine at each joint. The ring and
  // all hairs rooted on it should bend together, even on the inside curve.
  const plane = i => n.subVectors(p, rest[i]).dot(tangent[i])
  for (let v = 0; v < points.count; v++) {
    p.fromBufferAttribute(points, v)
    let near = 0, distance = Infinity
    for (let i = 0; i <= count; i++) {
      const d = p.distanceToSquared(rest[i])
      if (d < distance) { near = i; distance = d }
    }
    const i = clamp(plane(near) < 0 ? near - 1 : near, 0, count - 1), a = plane(i), b = plane(i + 1)
    location[v] = i + clamp(a / (a - b), 0, 1)
  }
  return (path, rotations, support) => {
    if (!path) {
      for (let k = 0; k < targets.length; k++) targets[k].array.set(source[k].array)
    } else {
      for (let v = 0; v < points.count; v++) {
        const t = location[v], i = Math.min(count - 1, Math.floor(t)), f = t - i
        turn.slerpQuaternions(rotations[i], rotations[i + 1], f)
        p.fromBufferAttribute(points, v).sub(n.lerpVectors(rest[i], rest[i + 1], f)).applyQuaternion(turn)
        p.add(n.lerpVectors(path[i], path[i + 1], f))
        // Keep the root breathing with the rump, but cancel the vertical
        // stretch by the time the sleeping tail comes to rest on the rim.
        if (support) p.y *= 1 + support * ss(.06, .64, t / count)
        targets[0].setXYZ(v, p.x, p.y, p.z)
        for (let k = 1; k < targets.length; k++) {
          n.fromBufferAttribute(source[k], v).applyQuaternion(turn)
          targets[k].setXYZ(v, n.x, n.y, n.z)
        }
      }
    }
    for (const a of targets) a.needsUpdate = true
  }
}

export function rigTail(curve, skin, coat, asleep = false) {
  const rest = curve.getSpacedPoints(count), path = rest.map(p => p.clone())
  const tangent = rest.map((_, i) => curve.getTangentAt(i / count))
  const axis = tangent.map(d => V(-d.z, 0, d.x).normalize())
  const rotations = rest.map(() => new Quaternion()), lift = new Quaternion()
  const angle = {yaw: 0, lift: 0}, motion = asleep ? sleeping : sitting
  skin.name = 'tail skin'; coat.name = 'tail fur'
  const original = skin.geometry
  // Skin and its rest copy share the same paint and indices.
  if (!original.attributes.color) original.setAttribute('color', new BufferAttribute(new Float32Array(original.attributes.position.count * 3), 3))
  skin.geometry = new BufferGeometry().setIndex(original.index)
  for (const [key, attr] of Object.entries(original.attributes)) skin.geometry.setAttribute(key, attr)
  skin.geometry.computeBoundingSphere()
  skin.geometry.boundingSphere.radius += asleep ? 2 : 5 // include the tip throughout a swish
  const flesh = bind(skin.geometry, ['position', 'normal'], rest, tangent)
  const hair = bind(coat.geometry, ['root', 'normalDir', 'lean'], rest, tangent)
  let last = 0, lastSupport = 0, bent = false
  return (time, support = 0) => {
    if (last === time && lastSupport === support) return
    last = time; lastSupport = support
    let moving = support !== 0
    for (let i = 0; i < count; i++) {
      motion(time, (i + .5) / count, angle)
      if (angle.yaw || angle.lift) moving = true
      const q = rotations[i].setFromAxisAngle(up, angle.yaw).multiply(lift.setFromAxisAngle(axis[i], angle.lift))
      path[i + 1].subVectors(rest[i + 1], rest[i]).applyQuaternion(q).add(path[i])
    }
    if (moving) {
      rotations[count].copy(rotations[count - 1])
      for (let i = count - 1; i > 0; i--) rotations[i].slerp(rotations[i - 1], .5)
      flesh(path, rotations, support)
      hair(path, rotations, support)
    } else if (bent) {
      flesh()
      hair()
    }
    bent = moving
  }
}
