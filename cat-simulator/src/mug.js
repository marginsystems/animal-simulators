// The mug shot: a height chart, a flash, a board with the charges. The wrecked room stands behind it.
import * as T from 'three'
import {V, at, dice, join, paint, rbox, tube} from './util.js'
import {lit, plain} from './light.js'
export const SPOT = {x: .42, z: 1.02}
export const money = n => '$' + Math.round(n).toLocaleString('en-US')
export function createMug(scene, cat) {
  const group = new T.Group(); group.visible = false; scene.add(group); group.position.set(SPOT.x, 0, SPOT.z)
  const canvas = (w, h) => Object.assign(document.createElement('canvas'), {width: w, height: h}), tex = c => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t }
  const wall = canvas(1600, 1316), wc = wall.getContext('2d'); const wallT = tex(wall)
  function chart() { wc.fillStyle = '#d9d4c8'; wc.fillRect(0, 0, 1600, 1316); wc.fillStyle = '#1c1b1a'; const top = 1.02, py = m => 1316 * (1 - m / top); for (let cm = 5; cm <= 95; cm += 5) { const y = py(cm / 100), big = cm % 10 === 0; wc.fillRect(0, y - (big ? 2.5 : 1), 1600, big ? 5 : 2); if (big) { wc.font = '700 46px Barlow'; wc.textBaseline = 'bottom'; wc.textAlign = 'left'; wc.fillText(cm + '', 22, y - 4); wc.textAlign = 'right'; wc.fillText(cm + '', 1578, y - 4) } } wallT.needsUpdate = true }
  const panel = new T.Mesh(new T.PlaneGeometry(1.24, 1.02), lit(new T.MeshStandardMaterial({map: wallT, roughness: .9}), {key: 'chart'})); panel.position.set(.17, .51, -.335); panel.receiveShadow = true; panel.castShadow = true; group.add(panel)
  const back = new T.Mesh(join([paint(at(rbox(1.26, 1.04, .012, .004), .17, .52, -.343), '#4a2c1a', .6), ...[-.3, .64].map(x => paint(at(rbox(.02, .5, .012, .003), x, .22, -.41, .25, 0, 0), '#4a2c1a', .7))]), plain()); back.castShadow = true; group.add(back)
  const plate = canvas(1024, 600), pc = plate.getContext('2d'), plateT = tex(plate), sign = new T.Group(), board = new T.Mesh(new T.PlaneGeometry(.235, .1377), lit(new T.MeshStandardMaterial({map: plateT, roughness: .7, emissiveMap: plateT, emissive: '#fff', emissiveIntensity: .22}), {key: 'board'})); board.position.z = .0042
  const frame = new T.Mesh(join([paint(rbox(.243, .1457, .008, .003), '#121110', .5), paint(tube([[-.105, .07, 0], [-.075, .118, -.035], [-.045, .15, -.07]], .0012, 16, 5), '#c9bda5', .8), paint(tube([[.105, .07, 0], [.075, .118, -.035], [.045, .15, -.07]], .0012, 16, 5), '#c9bda5', .8)]), plain()); frame.castShadow = true; sign.add(board, frame); sign.position.set(0, .118, .112); sign.rotation.set(-.1, 0, .022); group.add(sign)
  // Tinsel over one ear, in the head's own space.
  const r = dice(8), strip = (() => { const g = new T.PlaneGeometry(.0022 * 100, .022 * 100, 1, 1), n = 230, m = new T.InstancedMesh(g, lit(new T.MeshStandardMaterial({color: '#f0cf6a', roughness: .3, metalness: .75, emissive: '#7a5210', side: T.DoubleSide}), {key: 'tinsel'}), n), c = new T.CatmullRomCurve3([[4.6, -.6, -.4], [4.3, 1.6, .2], [3.4, 3.7, .35], [2.2, 4.6, .5], [.9, 3.95, .75], [-.6, 3.75, .4], [-1.7, 3.5, -.6]].map(p => V(...p))), q = new T.Quaternion(), M = new T.Matrix4(); for (let i = 0; i < n; i++) { q.setFromEuler(new T.Euler(r() * 7, r() * 7, r() * 7)); const s = .45 + r() * .5; m.setMatrixAt(i, M.compose(c.getPointAt(i / n), q, V(1, s, 1))) } m.frustumCulled = false; m.castShadow = true; return m })(); strip.visible = false
  // On a narrow screen the dog stands on a present behind the cat, or it would not fit in.
  const box = new T.Mesh(join([paint(rbox(.34, .27, .24, .006), '#1f4a3a', .4), paint(rbox(.343, .273, .034, .004), '#d8b35c', .3), paint(rbox(.034, .273, .243, .004), '#d8b35c', .3)]), plain()); box.position.set(.045, .135, -.17); box.castShadow = box.receiveShadow = true; box.visible = false; group.add(box)
  function write({bill, total, innocent, coat, number, treeDown}) {
    const c = pc; c.textBaseline = 'alphabetic'; c.fillStyle = '#17181a'; c.fillRect(0, 0, 1024, 600); c.strokeStyle = '#e9e2d2'; c.lineWidth = 6; c.strokeRect(20, 20, 984, 560); c.fillStyle = '#f2ecdd'
    c.textAlign = 'center'; c.font = '700 42px Barlow'; c.fillText(innocent ? coat : coat + ', No. ' + number, 512, 80); c.textAlign = 'right'; c.fillRect(52, 100, 920, 3)
    const top = bill.slice().sort((a, b) => b.price - a.price), list = []; if (treeDown) list.push(top.splice(top.findIndex(b => b.name === 'The tree'), 1)[0]); list.push(...top); const show = list.slice(0, 2), rest = list.length - show.length
    c.font = '700 62px Barlow'; let y = 176; const line = (l, rr) => { c.textAlign = 'left'; let s = l; while (c.measureText(s).width > 660) s = s.slice(0, -2); c.fillText(s === l ? l : s + '…', 52, y); c.textAlign = 'right'; c.fillText(rr, 972, y); y += 74 }
    if (!show.length) line('Loitering near a tree', '$0'); show.forEach(b => line(b.name, money(b.price))); if (rest > 0) line(`and ${rest} more thing${rest > 1 ? 's' : ''}`, money(list.slice(2).reduce((s, b) => s + b.price, 0)))
    c.fillRect(52, 362, 920, 3); c.textAlign = 'left'; c.fillStyle = '#ffd98a'; c.font = '800 142px Fraunces'; c.fillText(money(bill.reduce((s, b) => s + b.price, 0)), 46, 516); c.textAlign = 'right'; c.font = '700 50px Barlow'; c.fillStyle = '#f2ecdd'; c.fillText('Remorse: none', 972, 446); c.fillText(innocent ? 'Blamed: the dog' : 'Plea: “meow”', 972, 516); c.textAlign = 'left'; plateT.needsUpdate = true
  }
  return {group, sign, strip, box, write, chart, show(on) { group.visible = on; strip.visible = on }}
}
