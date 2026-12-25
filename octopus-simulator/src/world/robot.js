// The one who cleans the floor at night. She does her round, waits for people, and does not mind passengers.
import * as T from 'three'
import {light, stuff} from './light.js'
import {solid} from './solid.js'
const {sin, cos, PI, hypot, atan2, max, min, abs} = Math, R = .285, H = .13
const WAY = [[-1.0, -2.5], [-.75, -6.4], [-.25, -9.9], [1.55, -11.7], [.9, -14.6], [-1.1, -14.4], [-.95, -9.4], [-1.55, -7.2], [-1.6, -3.4]]
const LONG = WAY.map((p, i) => { const q = WAY[(i + 1) % WAY.length]; return hypot(q[0] - p[0], q[1] - p[1]) }), ALL = LONG.reduce((a, b) => a + b)
export function createRobot(root) {
  const g = new T.Group(), put = (geo, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o }, lathe = (pts, n = 56) => new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), n)
  const c = document.createElement('canvas'); c.width = c.height = 512; { const k = c.getContext('2d'); k.fillStyle = '#d9dcd6'; k.fillRect(0, 0, 512, 512); k.strokeStyle = '#b4b9b4'; k.lineWidth = 5; k.beginPath(); k.arc(256, 256, 176, 0, 7); k.stroke()
    k.save(); k.translate(256, 350); k.rotate(-.05); k.fillStyle = '#f6efd8'; k.fillRect(-112, -40, 224, 78); k.fillStyle = '#16323d'; k.font = '800 58px Fraunces, serif'; k.textAlign = 'center'; k.fillText('Mavis', 0, 17); k.restore()
  }
  const top = new T.CanvasTexture(c); top.colorSpace = T.SRGBColorSpace; top.anisotropy = 8
  const shell = stuff({color: '#c9cdc8', roughness: .34}), dark = stuff({color: '#14181a', roughness: .5}), face = stuff({color: '#fff', map: top, roughness: .36})
  put(lathe([[0, .018], [R - .02, .018], [R - .004, .030], [R, .055], [R - .002, .092], [R - .014, .100]]), dark); put(lathe([[R - .014, .100], [R - .009, .110], [R - .017, H - .004], [R - .030, H], [R - .034, H]]), shell); put(new T.CircleGeometry(R - .033, 56).rotateX(-PI / 2).rotateY(PI), face, 0, H - .001, 0)
  const glow = new T.MeshBasicMaterial({color: new T.Color(.4, 3.4, 2.6)}), ring = put(new T.TorusGeometry(R - .012, .0035, 8, 64).rotateX(PI / 2), glow, 0, .104, 0); ring.castShadow = false
  for (const s of [-1, 1]) { const b = put(new T.CylinderGeometry(.004, .004, .012, 6), dark, s * .17, .012, .20), arm = new T.Group(); b.add(arm); for (let i = 0; i < 3; i++) { const q = new T.Mesh(new T.CylinderGeometry(.0015, .003, .085, 5).rotateZ(PI / 2).translate(.045, 0, 0), dark); q.rotation.y = i * PI * 2 / 3; arm.add(q) } b.userData.arm = arm }
  // Somebody glued two eyes on her front.
  const white = stuff({color: '#f4f1e6', roughness: .2}), black = stuff({color: '#0c0d0e', roughness: .15}), pupils = [-1, 1].map(s => { put(new T.SphereGeometry(.034, 24, 16).scale(1, 1, .55), white, s * .058, .158, R - .030); return put(new T.SphereGeometry(.017, 16, 12).scale(1, 1, .5), black, s * .058, .158, R - .0135) })
  root.add(g); const body = solid.tube(0, H / 2, 0, R - .008, H / 2, 'robot'), arms = g.children.filter(o => o.userData.arm)
  const me = {
    root: g, body, x: 0, z: 0, yaw: 0, at: 0, leg: 0, speed: 0, wait: 0, time: 0, moved: [0, 0, 0],
    set(x, z, yaw) { me.x = x; me.z = z; me.yaw = yaw; body.x = x; body.z = z; g.position.set(x, 0, z); g.rotation.y = yaw },
    // How far round she is when the night begins, 0 to 1.
    start(t) { let s = t * ALL, i = 0; while (s > LONG[i]) s -= LONG[i++]; const p = WAY[i], q = WAY[(i + 1) % WAY.length], k = s / LONG[i]; me.leg = (i + 1) % WAY.length; me.speed = me.wait = 0; me.set(p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, atan2(q[0] - p[0], q[1] - p[1])) },
    move(dt, guard) {
      me.time += dt; const [tx, tz] = WAY[me.leg], dx = tx - me.x, dz = tz - me.z, d = hypot(dx, dz); if (d < .12) me.leg = (me.leg + 1) % WAY.length
      let turn = (atan2(dx, dz) - me.yaw + PI * 5) % (PI * 2) - PI; const gx = guard.x - me.x, gz = guard.z - me.z, far = hypot(gx, gz), ahead = (gx * sin(me.yaw) + gz * cos(me.yaw)) / (far || 1); if (far < .95 && ahead > .2) me.wait = .8; me.wait = max(0, me.wait - dt)
      const w = me.wait > 0 ? 0 : min(1.5 * dt, max(-1.5 * dt, turn)), want = me.wait > 0 || abs(turn) > .35 ? 0 : .44; me.speed += (want - me.speed) * min(1, dt * 3.5); const mx = sin(me.yaw) * me.speed * dt, mz = cos(me.yaw) * me.speed * dt; me.moved[0] = mx; me.moved[1] = mz; me.moved[2] = w; me.set(me.x + mx, me.z + mz, me.yaw + w)
      pupils.forEach((p, i) => { p.position.x = (i ? .058 : -.058) + .010 * sin(me.time * 7.3 + i * 2) * min(1, me.speed * 2.5) + .008 * (w > .001 ? 1 : w < -.001 ? -1 : 0); p.position.y = .152 + .006 * abs(sin(me.time * 9.1 + i)) * min(1, me.speed * 2.5) }); for (const a of arms) a.userData.arm.rotation.y += dt * 9 * (a.position.x < 0 ? 1 : -1); const b = .75 + .25 * sin(me.time * 2.6); glow.color.setRGB(.4 * b + (me.wait > 0 ? 2.6 : 0), 3.4 * b * (me.wait > 0 ? .5 : 1), 2.6 * b * (me.wait > 0 ? .1 : 1))
    },
    // Whoever sits on her goes where she goes.
    carry(sim) {
      sim.shy = [me.x + sin(me.yaw) * (R - .01), .175, me.z + cos(me.yaw) * (R - .01), .115] // arms keep off her eyes
      const [mx, mz, w] = me.moved, c0 = cos(w), s0 = sin(w), ox = me.x - mx, oz = me.z - mz, go = (a, j) => { const x = a[j] - ox, z = a[j + 2] - oz; a[j] = me.x + x * c0 + z * s0; a[j + 2] = me.z - x * s0 + z * c0 }, turn = a => { const x = a[0], z = a[2]; a[0] = x * c0 + z * s0; a[2] = -x * s0 + z * c0 }
      for (let i = 0; i < sim.P.length; i += 3) { go(sim.P, i); go(sim.Q, i) } go(sim.b, 0); go(sim.m, 0); turn(sim.f); turn(sim.n); turn(sim.r); for (const a of sim.arms) { go(a.grip, 0); go(a.from, 0); go(a.to, 0) }
    }
  }
  me.start(0); return me
}
