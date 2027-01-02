// Puts the room, the tree and the cat together, looks through the right eye at the right time, and keeps the score on screen.
import './style.css'
import * as T from 'three'
import {WASH_TIME, washAt, washPaw} from './groom.js'
import {createPet, touchHead} from './pet.js'
import {createLens} from './lens.js'
import {below} from './below.js'
import {flex, leg, soleBend} from './legs.js'
import {cookiePress, fitForeleg} from './foreleg.js'
import {reachShoulder} from './stroke.js'
import {createAudio} from './audio.js'
import {FILM, film, random} from './film.js'
import {field} from './light.js'
import {V, clamp, detail, damp, lerp, ss} from './util.js'
import {BASKET, DOOR, PERCHES, ROOM, SOLID, TREE, createRoom} from './room.js'
import {underTable} from './table-jump.js'
import {lowSpot} from './lowview.js'
import {portraitSpot} from './portrait.js'
import {createRide, LURCH} from './ride.js'
import {arms, createTree} from './tree.js'
import {SOLE, TILT} from './climb.js'
import {FOLD} from './gait.js'
import {createPerch} from './perch.js'
import {createProps} from './props.js'
import {biscuitsReady} from './biscuits.js'
import {createPrints} from './prints.js'
import {insideWalls, pawCentre} from './tracks.js'
import {createCat} from './cat.js'
import {createPlayer} from './player.js'
import {bindPortraitHead} from './portrait-head.js'
import {createChase} from './chase.js'
import {pose as fold} from './curl.js'
import {COATS} from './coats.js'
import {createGame, ROUND, ALARM} from './game.js'
import {createDog} from './dog.js'
import {createProgress} from './progress.js'
import {createFestive} from './festive.js'
import {FACTS} from './facts.js'
import {createMug, money, SPOT} from './mug.js'
import {wrist, breeze, castSize, screen as furScreen, turn} from './fur.js'
import {pieces} from './pieces.js'

{ // the arcade's own button needs the top left corner, and on a squat upright screen the cat needs the top
  const fitMenu = () => document.body.classList.toggle('arcade', !!window.OWA || innerHeight > innerWidth && innerHeight < 700); fitMenu(); addEventListener('resize', fitMenu)
}
const $ = s => document.querySelector(s), STEP = 1 / 120, coarse = matchMedia('(pointer:coarse)').matches, phone = new URLSearchParams(location.search).get('phone') === '1' || coarse
const store = {get(k) { try { return localStorage.getItem(k) } catch { return null } }, set(k, v) { try { localStorage.setItem(k, v) } catch {} }}
const pause = () => new Promise(r => setTimeout(r))
const scene = new T.Scene(), camera = new T.PerspectiveCamera(42, 1, .02, 14), audio = createAudio(new URLSearchParams(location.search).get('muted') === '1'); scene.background = new T.Color('#010204')

// Moon through the window, fire from the side. In the portraits the second one plays the tree.
const moon = new T.DirectionalLight('#7ea6ff', 1.5), fire = new T.SpotLight('#ff8a3c', 6, 7, 1.15, .8, 1.6), fill = new T.SpotLight('#ffb067', 0, 5, .5, .8, 1.4)
moon.position.set(2.5, 4.7, -6.6); moon.target.position.set(.55, 0, -.55); moon.castShadow = true; moon.shadow.mapSize.setScalar(phone ? 1024 : 2048); moon.shadow.bias = -.0006; moon.shadow.normalBias = .004; moon.shadow.radius = 2
Object.assign(moon.shadow.camera, {left: -3.2, right: 3.2, top: 2.9, bottom: -2.6, near: 1, far: 12})
fire.castShadow = true; fire.shadow.mapSize.setScalar(phone ? 512 : 1024); fire.shadow.bias = -.002; fire.shadow.normalBias = .006; fire.shadow.radius = 4.5; fire.shadow.camera.near = .06
scene.add(moon, moon.target, fire, fire.target, fill, fill.target)

if (phone) Object.assign(detail, {round: .5, hair: 2, tiles: 'phone/'})
const room = createRoom(scene, {phone}), tree = createTree(scene, {x: -1.15, z: -1.45}, {phone}), props = createProps(scene, tree, {phone}), perch = createPerch(tree, scene, {phone})
const festive = createFestive(scene, tree, {phone})
const spots = new Float32Array(tree.bulbs.length * 4); tree.bulbs.forEach((b, i) => spots.set([b.x, b.y, b.z, tree.lots[i]], i * 4))
const grow = {value: .7}
const lens = createLens($('#world'), scene, camera, {sun: moon, dpr: phone ? 1.5 : 1.75, reach: 4.5, haze: [.42, .6, 1], bloom: .07, bloomFrom: [1, 4], discs: {spots, matrix: {value: tree.group.matrixWorld}, power: tree.power, strength: {value: 45}, grow}}), {renderer} = lens

// --- the cat ---
const root = new T.Group(), cat = createCat({phone, tick: pause}); root.scale.setScalar(.01); scene.add(root); const paws = new T.Group(); scene.add(paws)
let player, portraitHead, playerPieces, chasing = false, cameraView = 0, lastCamera = 0
const followEye = new T.Vector3()
const chase = createChase()
const makePlayer = () => createPlayer(scene,renderer,phone,pause).then(actor => {
  portraitHead = bindPortraitHead(cat,actor.cat,mug.strip)
  playerPieces = [...portraitHead.pieces,...actor.pieces]
  actor.dress(coat)
  player = actor
  if (FILM && window.cat3) window.cat3.player = player
}).catch(error => console.error('Cat motion unavailable', error))
const mug = createMug(scene, cat), ride = createRide({cat, root, tree})
const PEEK = V(.365, .478, -.475) // the menu: behind the coffee table, chin just over the edge
const HEAD = V(0, 27.8, 3.3)

// --- the game and what it says ---
const saidEl = new Map(), say = (sel, text) => { let e = saidEl.get(sel); if (!e) saidEl.set(sel, e = $(sel)); if (e.textContent !== text) e.textContent = text }
const verdict = (a, b) => { const v = $('#verdict'); v.innerHTML = a ? `${a}<em>${b}</em>` : ''; v.classList.toggle('on', !!a) }
let dog = null, factAt = Math.floor(Math.random() * 10), shownScore = 0, best = Number(store.get('cat-best')) || 0, coat = store.get('cat-coat') || 'orange', watched = V(), view = {mode: 'menu', t: 0}, mugNo = 1 + Math.floor(Math.random() * 8999), said = {}
const project = V(), pop = (p, text) => { // a price where the thing fell, clear of the thumbs and of the last price
  project.copy(p).project(camera); if (project.z > 1) return; const s = document.createElement('span'), W = innerWidth, H = innerHeight, low = coarse ? H - 190 : H * .86, now = game.real, wide = k => (k + text.length) * 9 + 8; s.textContent = text
  let x = clamp(project.x * .5 + .5, .14, .86) * W, y = clamp((.5 - project.y * .5) * H, 118, Math.max(130, low)); pops = pops.filter(o => now - o.t < 1.4 && o.t <= now); for (let n = 0; n < 6 && pops.some(o => Math.abs(o.x - x) < wide(o.k) && Math.abs(o.y - y) < 36); n++) { y -= 35; if (y < 90) { y = Math.max(130, low); x = x > W / 2 ? x - 110 : x + 110 } }
  if (pops.some(o => Math.abs(o.x - x) < wide(o.k) && Math.abs(o.y - y) < 36)) return // no room: the score has it anyway
  pops.push({x, y, t: now, k: text.length}); s.style.left = x + 'px'; s.style.top = y + 'px'; $('#paid').append(s); setTimeout(() => s.remove(), 1300) }; let pops = []

const prints = createPrints()
scene.add(prints)
const game = createGame({tree, props, on: {
  sound: (...a) => audio.play(...a),
  paid(it, price) { audio.play('cash', price > 100 ? 2 : 0); $('#score').classList.remove('up'); void $('#score').offsetWidth; $('#score').classList.add('up'); pop(it.body?.p || tree.group.position, '+' + money(price)) },
  falls(it) { if (game.watchTree > 0) return; say('#fTn', 'In the air'); $('#fall').classList.add('on'); say('#fallName', it.name); $('#fallPrice').textContent = ''; audio.hush(true) },
  fell(it, r) { $('#fallPrice').innerHTML = `${money(it.price)}${it.why ? `<small>${it.why}</small>` : ''}` },
  treeGoes() { audio.hush(true) }, bill() { audio.play('cash', 2) }, treeDown(v, t) { $('#fall').classList.add('on'); say('#fallName', 'The tree'); $('#fallPrice').innerHTML = '$1,250<small>With everything on it</small>'; say('#fH', '2.12 m'); say('#fT', t.toFixed(2) + ' s'); say('#fTn', 'From tipping'); say('#fV', v.toFixed(1) + ' m/s') },
  wake(why) { audio.play('click'); audio.tense = 1; said.wake = game.real },
  finish(innocent) { audio.hush(true); $('#hud').classList.add('film'); verdict(innocent ? 'The dog was blamed.' : 'Caught in the act.', innocent ? `Not a paw out of place. ${money(game.score)} × 2` : 'They saw everything.'); if (innocent) { audio.play('purr', 1, 3); audio.later(1.5, 'woof') } else audio.later(.5, 'meow') },
  over() { showMug() }
}})
const pet = createPet()
const setScreen = name => {
  const was = game.screen
  pet.reset()
  $('#world').classList.remove('pet')
  game.screen = name
  document.body.dataset.screen = name
  for (const [id, on] of [['#hud', 'play'], ['#over', 'over'], ['#rest', 'pause']]) $(id).inert = name !== on
  $('#menu').inert = name !== 'menu' && name !== 'loading'
  if (name === 'pause') { pauseDirty = true; startLoop() }
  else if (was === 'pause') { pauseDirty = false; startLoop() }
}
function begin() { if ($('#play').disabled) return; player?.reset(); cameraView = 0; chasing = false; props.baubles.forEach(b => { b.r = b.r0 ?? b.r }); view.dawn = 1; view.mode = 'play'; document.body.classList.remove('act'); dressSet(); audio.wake(); audio.tense = 0; audio.hush(false); game.reset(); mug.show(false); view.mode = 'play'; develop(); setScreen('play'); verdict(''); $('#fall').classList.remove('on'); $('#paid').textContent = ''; shownScore = 0; said = {}; PEER.on = false; ride.clear(); lens.forget(); if (!coarse && !FILM) lock() }
function menu() { document.body.classList.remove('act'); game.reset(); { act.t = 0; act.n = 0; act.wash = null; act.paw.set(0, 0, 0); act.lean = act.bend = act.show = 0; act.eyes = null; act.shut = undefined; lay(); for (const id of ['milk', 'cookies', 'remote', 'laptop', 'globe']) item(id).body.p.y = -2; for (const it of props.cookies) it.body.p.y = -2 } mug.show(false); view.mode = 'menu'; setScreen('menu'); verdict('') }
function showMug() {
  const innocent = game.ending?.innocent, bill = game.bill; if (document.pointerLockElement) document.exitPointerLock(); view.mode = 'mug'; view.t = 0; view.said = false; setScreen('over'); let trimmed = false; for (const b of props.bits) if (b && Math.hypot(b.p.x - SPOT.x, b.p.z - SPOT.z - .06) < .24) { b.s = 0; trimmed = true } if (trimmed) props.dirtyShards() // no shard sticks out from under its feet
  verdict(''); $('#fall').classList.remove('on')
  mugNo = 1000 + Math.floor(random() * 8999); if (dog) dog.root.visible = !!innocent; mug.write({bill, total: game.total, innocent, coat: COATS[cat.coat].name, number: mugNo, treeDown: game.treeDown}); mug.show(true); audio.play('flash'); view.flash = 1; lens.forget()
  say('#charge', innocent ? 'The dog was blamed' : 'Guilty. Obviously.'); const total = game.total || 0, record = total > best; if (record) { best = total; store.set('cat-best', String(best)) }
  $('#sum').textContent = innocent ? `Doubled for a perfect alibi: ${money(total)}${record ? '. Your best yet' : `. Best ${money(best)}`}` : `${money(total)} of damage${record ? '. Your best yet' : `. Best ${money(best)}`}`
  if (!game.score) { say('#charge', 'Not guilty?'); $('#sum').textContent = 'A whole night, a whole tree, and nothing broken. Are you sure you are a cat?' }
  factAt = (factAt + 1) % FACTS.length; const [a, b, c] = FACTS[factAt]; $('#known').innerHTML = `<b>${a}${/\?$/.test(a) ? "" : "."}</b> ${b} <i>${c}</i>`
  try { window.OWA?.score?.(total, {unit: 'pts', board: 'damage'}) } catch {}
}
function wear(k) { coat = COATS[k] ? k : 'orange'; store.set('cat-coat', coat); cat.dress(coat); player?.dress(coat); const c = COATS[coat]; say('#coatName', c.name); document.querySelectorAll('#coats button').forEach(b => b.setAttribute('aria-checked', b.dataset.k === coat)) }
for (const k in COATS) { const b = document.createElement('button'), [x, y] = COATS[k].swatch; b.dataset.k = k; b.setAttribute('role', 'radio'); b.setAttribute('aria-label', COATS[k].name); b.style.backgroundImage = `linear-gradient(135deg,${x} 52%,${y} 52%)`; b.onclick = () => { wear(k); audio.wake(); audio.play('chirp') }; $('#coats').append(b) }

// --- where we look from ---
const aim = {near: .3, far: .4, aperture: 1.2, exposure: 1}, eye = V(), to = V(), q1 = new T.Quaternion(), point = {x: -.35, y: -.3, at: -9}, M = new T.Matrix4(), UP = V(0, 1, 0), tmp = V(), tmp2 = V(), tmp3 = V()
const lookFrom = (p, at, fov) => { camera.position.copy(p); camera.quaternion.setFromRotationMatrix(M.lookAt(p, at, UP)); if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix() } }
function pose(headTurn, x, y, z, yaw) { root.position.set(x, y, z); root.rotation.set(0, yaw, 0); cat.head.position.copy(HEAD); cat.head.rotation.set(headTurn.x, headTurn.y, headTurn.z, 'YXZ') }
// Left alone, the cat does what cats do. It looks at the bauble, looks at you, and pushes. Slowly.
const act = {t: 0, n: 0, paw: V(), bend: 0, eyes: null, shut: undefined, x: 0, v: 0, y: 0, vy: 0, wide: 0, limp: 0, hang: 0}, DARLINGS = ['bauble2', 'bauble17', 'bauble7', 'bauble22'], LIP = PERCHES.table.x0
// The bauble's cap starts at the top and rolls over to the front. It never comes under the paw.
function lay() { const b = act.b = item(DARLINGS[act.n % DARLINGS.length]) || item('bauble2'); for (const k of DARLINGS) { const o = item(k); if (o) { o.r0 ??= o.r; o.loose = true; if (o !== b) o.body.p.set(0, -3, 0) } } b.r = .027; b.broken = false; b.body.q.setFromUnitVectors(UP, new T.Vector3(.50, .60, .62).normalize()); act.x = act.v = act.y = act.vy = 0; act.off = act.crash = act.drop = false }
const roll = new T.Quaternion(), ZED = V(0, 0, 1)
// Two taps to see whether anybody minds. Then all the way to the edge, looking at you. A pause. A flick.
// The arm comes down on the table with its toes over the edge, and stays until the crash is heard.
function perform(dt) {
  let t = act.t; const b = act.b, busy = game.real - point.at < 2.5, REST = -.100, live = view.mode === 'menu'; if (!b) return
  pet.step(dt)
  if (!view.idle && !(busy && t > 4 && t < 5) && !(pet.at && (t < 1.55 || t >= 2.05 && t < 5))) t = act.t += dt
  act.eyes = null; act.shut = undefined; act.wide = 0
  const travel = PEEK.x + REST - LIP - .004, tap = (at, d) => ss(at, at + .16, t) * d, goal = -(tap(5.7, .010) + tap(6.8, .010) + ss(7.7, 10.1, t) * (travel - .020)) + (t > 10.1 && t < 10.9 ? .0016 * Math.sin(t * 9) : 0), was = act.x
  if (t < 10.9) act.x = goal; else if (!act.drop) { if (!act.v) { act.v = -.42; if (live) audio.play('whack') } act.x += act.v * dt; if (PEEK.x + REST + act.x < LIP) { act.off = true; act.vy -= 9.81 * dt; act.y += act.vy * dt } if (act.y < -.42 && !act.crash) { act.crash = t; if (live) audio.play('glass', .9) } }
  b.body.q.premultiply(roll.setFromAxisAngle(ZED, -(act.x - was) / b.r))
  if (t > 15 && !act.drop) { act.n++; lay(); act.drop = true; act.y = .30 } // the tree provides
  if (act.drop) { act.vy -= 9.81 * dt; act.y += act.vy * dt; if (act.y < 0) { act.y = 0; if (act.vy < -.25 && live) audio.play('tink', .8); act.vy *= -.42; if (Math.abs(act.vy) < .2) act.vy = 0 } if (t > 17 + (act.n % 2) * WASH_TIME) { act.t = 0; act.drop = false } }
  b.body.p.set(PEEK.x + REST + act.x, act.y < -1.2 ? -3 : .42 + b.r + act.y, PEEK.z + .082)
  const reach = ss(5.0, 5.5, t) * (1 - ss(11.65, 12.3, t)), back = .012 * (1 - ss(5.66, 5.72, t) + ss(5.95, 6.2, t) * (1 - ss(6.72, 6.8, t)) + ss(7.05, 7.3, t) * (1 - ss(7.55, 7.7, t)) + ss(10.4, 10.8, t) * (1 - ss(10.86, 10.92, t))), limp = act.limp = ss(10.97, 11.2, t), hand = t < 10.92 ? act.x : Math.max(act.x, -travel - .035) + .004 * limp; act.hang = limp * ss(11.85, 11.65, t)
  act.paw.set((REST + hand + .043 + .044 + back) * reach, .012 * reach * (1 - limp), .012 * reach); act.bend = .5 * reach; act.lean = ss(0, 1, -hand / travel) * reach; act.show = ss(4.2, 5.7, t) * (1 - ss(11.6, 13.2, t))
  act.wash = washAt(act.t - 17)
  const at = t - (act.crash || 99)
  // Find the bauble before each tap, then look straight at the witness for
  // the final push. The reaching shoulder carries the eyes along with it.
  if (t >= 4.4 && t < 16.6) {
    const tall = camera.aspect < 1, lean = act.lean
    const watching = t >= 4.83 && t < 5.96 || t >= 6.39 && t < 9.38 || t >= 15.1
    if (watching) {
      const dx = b.body.p.x - PEEK.x + .070 * lean, dz = b.body.p.z - PEEK.z
      const dy = PEEK.y - .010 * lean - b.body.p.y, yaw = (tall ? .1 : -.10) - .16 * lean
      const x = (Math.atan2(dx, dz) - yaw) / .51
      const y = (Math.atan2(dy, Math.hypot(dx, dz)) - .07 * lean) / .43
      act.eyes = {x: clamp(x, -1.95, 1), y: clamp(y, -.84, .9)}
    } else if (t >= 10.86 && t < 12.7) act.eyes = {x: -1.43, y: 1.25}
    else act.eyes = {x: (tall ? .06 : .24) + .44 * lean, y: -.09}
  }
  if (t > 7.7 && t < 11 || t > 15.1 && t < 16.6) act.wide = 1; if (t > 9.7 && t < 11) act.shut = 1 - .5 * ss(9.8, 10.15, t) * ss(10.95, 10.87, t); if (t > 12.9 && t < 15) act.shut = 1 - .30 * ss(12.9, 13.2, t) * ss(15, 14.66, t) - .70 * ss(13.7, 14, t) * ss(14.7, 14.35, t); act.twitch = at > 0 && at < .5 ? Math.sin(at * 6.28) : 0
  if (live) document.body.classList.toggle('act', t > 5 && t < 15 && !busy)
}
// THE STARE. The first small thing that falls in a round is also seen from where it lands: it comes down, and over
// the edge above it is a face. It looks at the thing, and then at you.
const PEER = {on: false, at: V(), eye: V(), dir: V(), edge: V(), t: 0}
function peering() {
  const g = game, it = g.watch; if (!it || it.broken || g.fell || g.watchTree > 0 || g.ending || g.mode !== 'walk' || !g.perch || g.perch === 'mantel' || view.mode === 'face') return false
  if (PEER.on && PEER.it === it) return true
  const b = it.body, drop = b.rest - b.p.y; if (said.no === it || drop < .05 || said.stare || it.reach > .13) return false; said.no = it
  const s = PERCHES[g.perch], fall = (b.v.y + Math.sqrt(b.v.y * b.v.y + 19.62 * Math.max(.01, b.p.y - .06))) / 9.81, d = PEER.dir.set(b.p.x - g.p.x, 0, b.p.z - g.p.z).normalize()
  PEER.at.set(b.p.x + b.v.x * fall, 0, b.p.z + b.v.z * fall) // where it will land
  // Along the line from the cat to the thing, the place where the ledge ends.
  let k = 9; if (d.x) k = Math.min(k, ((d.x > 0 ? s.x1 : s.x0) - g.p.x) / d.x); if (d.z) k = Math.min(k, ((d.z > 0 ? s.z1 : s.z0) - g.p.z) / d.z); PEER.edge.set(g.p.x + d.x * k, s.y, g.p.z + d.z * k)
  const free = p => p.x > ROOM.x0 + .1 && p.x < ROOM.x1 - .1 && p.z > ROOM.z0 + .1 && p.z < ROOM.z1 - .1 && !SOLID.some(b => p.x > b[0] - .05 && p.x < b[1] + .05 && p.y > b[2] - .05 && p.y < b[3] + .05 && p.z > b[4] - .05 && p.z < b[5] + .05) && !props.list.some(o => o.gift && Math.hypot(p.x - o.body.p.x, p.z - o.body.p.z) < o.reach + .06)
  const w = .06 + it.reach * 1.05; for (const [out, side] of [[.14, w], [.14, -w], [.05, w + .03], [.05, -w - .03], [.24, w * .6], [.24, -w * .6]]) { PEER.eye.set(PEER.at.x + d.x * out - d.z * side, .055, PEER.at.z + d.z * out + d.x * side); if (free(PEER.eye) && PEER.eye.clone().sub(PEER.edge).dot(d) > .16) { PEER.it = it; PEER.t = 0; PEER.out = undefined; said.stare = true; return true } }
  return false
}
const CURL = {x: Math.cos(3.7), z: Math.sin(3.7)} // the low side of the basket
const turnNow = {x: -.12, y: -.2, z: 0}
function live(dt) {
  const f = cat.face; if (!cat.head) return
  const mode = view.study === undefined ? view.mode : 'study', idle = cat.idle
  const fresh = mode === 'menu' && game.real - point.at < 5
  if (mode === 'menu') perform(dt)
  const wash = mode === 'menu' && act.wash
  const scripted = mode === 'menu' && !!(act.eyes || wash)
  const focus = wash ? {x: .38, y: .66} : fresh ? point : scripted ? act.eyes : null
  const active = mode === 'play' && (game.mode !== 'walk' || game.still < .25 || game.paw.out > 0 || game.crouch > 0)
  const touch = wash ? ss(1.48, 1.68, wash.t) * ss(2.59, 2.38, wash.t)
    : pet.side * pet.pressure * (1 - pet.crown)
  idle.step(dt, {mode, focus, active, scripted, intent: scripted ? act.show : 0, touch})
  if (mode === 'study') { turnNow.x = turnNow.y = turnNow.z = 0; f.want.set(0, 0, 1); f.wish = .52; f.ears[0] = f.ears[1] = 0; f.shut = 1 } else
  if (mode === 'menu') {
    const {x, y, neckX, neckY, interest, tilt, sniff, chin} = idle
    turnNow.y = damp(turnNow.y, -.02 + (act.eyes ? neckX : Math.max(neckX, -.75)) * .30, 6.6, dt)
    turnNow.x = damp(turnNow.x, neckY * .16 - .012 * chin - .014 * sniff + .047 * idle.nod, 6, dt)
    turnNow.z = damp(turnNow.z, .045 - neckX * .055 + tilt, 4.5, dt)
    // The eyes get there first and counter-rotate as the head catches up.
    f.want.set(clamp(x * .51 - turnNow.y, -.37, .37), clamp(-y * .43 + turnNow.x + .02, -.31, .31), 1).normalize()
    f.wish = act.t > 12.7 && act.t < 15 ? .5 : act.wide ? (act.t > 9.7 && act.t < 10.9 ? .5 : .95) : (fresh ? .83 : .69) + .11 * interest
    f.shut = act.shut; f.squint = act.t > 12.9 && act.t < 15 ? .3 : 0; f.ears[0] = -.1 - act.twitch * .9; f.ears[1] = .1
    if (wash) {
      const {perch, shut, brush} = wash
      f.shut = idle.open * (1 - shut)
      f.squint = .20 * perch; f.ears[1] += .42 * brush
    } else if (pet.at) {
      f.shut = idle.open * (1 - pet.blink)
      f.squint = .34 * pet.lean
      for (let i = 0; i < 2; i++) {
        const contact = (.5 + (i - .5) * pet.side) * pet.pressure
        f.ears[i] += .44 * contact + .07 * pet.rub
      }
    }
  } else if (view.mode === 'face') { // it has seen what it has done
    const t = 2.1 - game.cut, side = ss(1.25, 1.4, t); turnNow.x = damp(turnNow.x, -.04, 8, dt); turnNow.y = damp(turnNow.y, -.16 * side, 7, dt); turnNow.z = damp(turnNow.z, .03, 6, dt); f.want.set(-.42 * side, -.04, 1).normalize(); f.wish = .82; f.squint = 0; f.ears[0] = -.55 * ss(.1, .3, t); f.ears[1] = .55 * ss(.1, .3, t); f.shut = 1 - ss(.72, .82, t) * ss(1.07, .88, t)
  } else if (view.mode === 'ride') { ride.live(dt, game.treeDown)
  } else if (view.mode === 'alibi') { // fast asleep, all night, ask anybody
    const t = view.a = (view.a || 0) + dt, peek = ss(.75, .95, t) * ss(2.35, 2.15, t); f.shut = .95 * peek; cat.lids.wink.value = 1; f.squint = 0; f.wish = .72; f.ears[0] = -.1 - .7 * ss(.30, .42, t) * ss(.75, .55, t); f.ears[1] = -.35
    turnNow.x = .16 + .014 * idle.chin; turnNow.y = .10; turnNow.z = -.20; tmp.copy(camera.position); const s = ss(1.25, 1.4, t); cat.head.worldToLocal(tmp).normalize(); f.want.set(lerp(-.4, clamp(tmp.x, -.4, .4), s), lerp(.02, clamp(tmp.y, -.3, .3), s), 1).normalize()
  } else if (view.mode === 'stare') {
    PEER.t += dt; const b = PEER.it.body.p
    if (PEER.out === undefined) { // Once the thing has left the picture, time all but stops. The eyes come up. Yes?
      project.copy(b).project(camera); const r = PEER.it.reach / (camera.position.distanceTo(b) * Math.tan(camera.fov * .00873)); if (b.y < .10 || Math.abs(project.y) > 1 + r || Math.abs(project.x) > 1 + r / camera.aspect) { PEER.out = PEER.t; PEER.said = false }
    }
    const since = PEER.out === undefined ? -1 : PEER.t - PEER.out, last = ss(0, .10, since); game.hold = since >= 0 && since < .95; if (since > .32 && !PEER.said) { PEER.said = true; audio.play('chirp', .7) } tmp.copy(b).lerp(camera.position, last); root.worldToLocal(tmp2.copy(tmp)).sub(HEAD); const yaw = Math.atan2(tmp2.x, tmp2.z), pitch = Math.atan2(-tmp2.y, Math.hypot(tmp2.x, tmp2.z)); cat.head.worldToLocal(tmp).normalize(); f.want.set(clamp(tmp.x, -.42, .42), clamp(tmp.y, -.34, .34), 1).normalize(); turnNow.x = damp(turnNow.x, clamp(pitch * .72, .3, .75), 7, dt); turnNow.y = damp(turnNow.y, clamp(yaw * (.35 + .5 * last), -.7, .7), 8, dt); turnNow.z = damp(turnNow.z, .10 + .12 * last, 5, dt); f.wish = .86; f.squint = 0; f.ears[0] = -.1; f.ears[1] = .1; f.shut = 1
  } else if (view.mode === 'mug') {
    const guilty = game.ending?.innocent === false, glance = ss(1.55, 2.4, view.t)
    turnNow.x = damp(turnNow.x, .05 + glance * .07 * idle.neckY, 6, dt)
    turnNow.y = damp(turnNow.y, glance * .11 * idle.neckX, 6, dt)
    turnNow.z = damp(turnNow.z, .055 + glance * idle.tilt * .6, 6, dt)
    f.want.set(glance * .15 * idle.x, .03 - glance * .12 * idle.y, 1).normalize()
    f.wish = view.t < .5 ? .1 : .3; f.squint = guilty ? .2 : .75; f.ears[0] = -.35; f.ears[1] = .35
    f.shut = guilty ? .56 * idle.open : undefined
  } else if (mode === 'play') {
    f.ears[0] = f.ears[1] = 0; f.shut = undefined; f.squint = 0
    portraitHead?.express(game,dt)
  }
  cat.live(dt, mode)
}
let moonFor = '', roomShade = null
// From the cat to the middle of the wreck, on the level.
const facingTree = out => { out.set(0, 1.1, 0).applyMatrix4(tree.group.matrixWorld).sub(game.p); out.y = 0; return out.lengthSq() < .04 ? out.set(0, 0, 1) : out.normalize() }
// For its portrait the cat has the tree right behind it. In the room the tree stands in its corner.
function dressSet() {
  { // A coarse picture cannot show fine hair, so a slow device draws a third of it: that is where its time goes, not into pixels.
    const far = view.mode, few = lens.quality() < .6 ? .3 : 1; if ((view.far !== far || view.few !== few) && cat.fur) { view.far = far; view.few = few; for (const f of cat.fur) if (f !== cat.parts.whiskers) { const head = f === cat.parts.headFur, ear = cat.ears?.includes(f.parent); if (far === 'mug') f.userData.thin(few * (ear ? 1 : head ? .7 : .42) * (phone ? .75 : 1), (ear ? 2.2 : head ? 1.7 : 1.9) * (phone ? .75 : 1)); else f.userData.thin(few * (f.parent === cat.curl ? 1 : f.parent !== cat.body ? phone ? far === 'ride' ? .4 : .70 : 1 : phone ? far === 'ride' ? .3 : .38 : .6), phone && f.parent !== cat.body && f.parent !== cat.curl ? 1.12 : 1) } cat.paws[1].children[2].userData.thin(few * (far === 'mug' ? .85 : far === 'ride' ? phone ? .25 : .6 : phone ? far === 'play' ? .62 : .78 : 1), phone && far !== 'mug' ? 1.12 : 1) } } const sparse = view.mode + (lens.quality() < .6); if (view.needles !== sparse) { view.needles = sparse; const g = tree.needles.geometry, all = g.attributes.spot.count; g.instanceCount = Math.round(all * (phone && view.mode !== 'play' && view.mode !== 'ride' ? view.mode === 'alibi' ? .1 : .4 : 1) * (lens.quality() < .6 ? .5 : 1)) } const m = view.mode === 'menu', x = m ? -.29 : TREE.x, z = m ? -1.72 : TREE.z; if (tree.group.position.x !== x) { for (const o of [tree.group, tree.foot]) o.position.set(x, 0, z); tree.group.updateMatrixWorld(true); tree.set(0, 0); moonFor = '' } }
function setLights() {
  // The moon's shadows only move when the room does. In the portraits nothing does.
  { const still = view.mode !== 'play' && view.mode !== 'ride', key = view.mode + (view.study ?? '') + (view.mode === 'mug' ? Math.min(3, Math.floor(view.t)) : ''); moon.shadow.autoUpdate = !still; if (still && key !== moonFor) moon.shadow.needsUpdate = true; if (phone) { // one shadow map per picture: they take turns
    const now = turn.value % 2, fresh = key !== moonFor; if (!still) { moon.shadow.autoUpdate = false; moon.shadow.needsUpdate = fresh || !now } fire.shadow.autoUpdate = false; fire.shadow.needsUpdate = fresh || !!now
    // In a portrait only the animal stands in its own light. The room throws its shadow once, for the moon.
    roomShade ??= [room.group, tree.group, tree.foot, props.group, festive.group].flatMap(g => { const l = []; g.traverse(o => { if (o.isMesh && o.castShadow) l.push(o) }); return l }); const cast = !still || fresh; if (cast !== view.cast) { view.cast = cast; roomShade.forEach(o => { o.castShadow = cast }) } }
    moonFor = key }
  { const o = game.phase === 'awake' && view.mode === 'play' ? game.ending ? (game.ending.innocent ? ss(.1, .9, game.ending.t) * .92 : ss(0, .5, game.ending.t)) : .03 * ss(0, 1, ALARM - game.alarm) : 0; room.leaf.rotation.y = o * 1.75; room.guest.here.value = o; room.figure.visible = room.beam.visible = o > .02; room.shine.shineOn.value = tree.state.gone ? 0 : tree.power.value }
  const rides = view.mode === 'ride'; if (rides) view.mode = 'play' // the light of the room, and a little more on the face
  const flick = .86 + .09 * Math.sin(game.time * 9.1) * Math.sin(game.time * 5.3) + .05 * Math.sin(game.time * 23), dawn = view.mode === 'mug'; field.time.value = game.time; field.ember.value.w = dawn ? .25 : flick; field.glowPower.value = dawn ? .55 : 1
  grow.value = view.mode === 'menu' ? .75 : .2
  if (view.mode === 'play') { fire.position.set(2.62, .3, -.5); fire.shadow.radius = 3; fire.target.position.set(-.6, .12, -.1); fire.color.set('#ffa562'); fire.intensity = 7.5 * flick; fire.angle = 1.2; fire.distance = 7; fire.shadow.camera.near = .06; { // A little light over the cat's own shoulder, so that what is near can always be read, on a phone in daylight too.
    game.facing(tmp2); fill.position.copy(game.eye).addScaledVector(tmp2, -.12); fill.position.y += .3; fill.position.x += .12; fill.target.position.copy(game.eye).addScaledVector(tmp2, .4).y -= .08; fill.color.set('#ffc690'); fill.angle = .95; fill.distance = 2.2; fill.intensity = .32 } castSize.value.setScalar(fire.shadow.mapSize.x) }
  else if (view.mode === 'menu') { // low and warm from the fire on the right, a cold edge from the window behind
    fire.position.set(PEEK.x + .62, .60, PEEK.z + .50); fire.target.position.set(PEEK.x - .02, .47, PEEK.z); fire.color.set('#ffc48a'); fire.intensity = 2.7 * (.94 + .06 * flick) * ({black: 2.1, tortie: 1.5, tuxedo: 1.2}[cat.coat] || 1); fire.angle = .42; fire.distance = 4; fire.shadow.camera.near = .2; fire.shadow.radius = 9; fill.position.set(PEEK.x + .10, .92, PEEK.z - .66); fill.target.position.set(PEEK.x, .47, PEEK.z); fill.color.set('#7ea8ff'); fill.angle = .24; fill.distance = 5; fill.intensity = .7 * ({black: 12, tortie: 6, tuxedo: 5, siamese: 1.6}[cat.coat] || 1) }
  else if (view.mode === 'mug') { fire.position.set(SPOT.x - .55, .95, SPOT.z + 1.15); fire.shadow.radius = 3; fire.target.position.set(SPOT.x, .2, SPOT.z); fire.color.set('#fff0dc'); fire.intensity = 8.5; fire.angle = .5; fire.distance = 6; fire.shadow.camera.near = .3; fill.position.set(SPOT.x + 1.1, .7, SPOT.z - .3); fill.target.position.set(SPOT.x, .25, SPOT.z); fill.color.set('#ffa865'); fill.angle = .5; fill.distance = 5; fill.intensity = 5 }
  if (view.mode === 'face') { const P = tree.power.value, z = .45 + .55 * Math.max(0, Math.sin(game.real * 31) * Math.sin(game.real * 17.3)), f = facingTree(tmp2); fire.position.set(game.p.x + f.x * .8 - f.z * .25, game.p.y + .12, game.p.z + f.z * .8 + f.x * .25); fire.target.position.set(game.p.x, game.p.y + .27, game.p.z); fire.color.set('#ffb566'); fire.intensity = 1.5 + 4.2 * P * z; fire.angle = .5; fire.distance = 4; fire.shadow.camera.near = .2; fire.shadow.radius = 6; fill.position.set(game.p.x - f.x * .6 + .25, game.p.y + .46, game.p.z - f.z * .6); fill.target.position.set(game.p.x, game.p.y + .27, game.p.z); fill.color.set('#7ea8ff'); fill.angle = .5; fill.distance = 5; fill.intensity = .9 * ({black: 4, tortie: 2.5, tuxedo: 2.5}[cat.coat] || 1); cat.E.wetPower.value = P * (.6 + z) * 1.7 } else cat.E.wetPower.value = 1
  if (rides) { view.mode = 'ride'; fill.position.copy(camera.position).y += .35; fill.target.position.copy(ride.head); fill.color.set('#ffc690'); fill.angle = .3; fill.distance = 5; fill.intensity = 4.5 }
  if (view.mode === 'alibi') { const o = CURL; fire.position.set(BASKET.x - 1.15, .62, BASKET.z + .42); fire.target.position.set(BASKET.x + o.x * .2, .13, BASKET.z + o.z * .2); fire.color.set('#ffd9a0'); fire.intensity = 5.5; fire.angle = .42; fire.distance = 4; fire.shadow.camera.near = .2; fire.shadow.radius = 5; fill.position.set(BASKET.x + .37, .74, BASKET.z - .62); fill.target.position.set(BASKET.x, .12, BASKET.z); const dark = {black: 2.4, tortie: 1.8, tuxedo: 2}[cat.coat]; fill.color.set(dark ? '#c3cff2' : '#ffe0c4'); fill.angle = .5; fill.distance = 5; fill.intensity = 1.3 * (dark || 1) }
  if (view.mode === 'stare') { const E = PEER.edge, f = PEER.dir; fire.position.set(E.x + f.x * .75 - f.z * .45, E.y + .16, E.z + f.z * .75 + f.x * .45); fire.target.position.set(E.x, E.y + .04, E.z); fire.color.set('#ffbe80'); fire.intensity = 4.2; fire.angle = .6; fire.distance = 4; fire.shadow.camera.near = .2; fire.shadow.radius = 5; fill.position.set(E.x - f.x * .5 + .2, E.y + .7, E.z - f.z * .5); fill.target.position.copy(E); fill.color.set('#7ea8ff'); fill.angle = .5; fill.distance = 5; fill.intensity = .6 * ({black: 8, tortie: 2.5, tuxedo: 2.5}[cat.coat] || 1) }
  if (view.study !== undefined) { fire.color.set('#fff'); fire.intensity = 3.4; fire.position.set(root.position.x + Math.sin(view.study - .5) * .8, .75, root.position.z + Math.cos(view.study - .5) * .8); fill.color.set('#fff'); fill.intensity = 1.6 }
  document.body.classList.toggle('study', view.study !== undefined)
  props.look.keyAt.value.copy(fire.position); props.look.keyC.value.copy(fire.color).multiplyScalar(fire.intensity)
  moon.color.set(dawn ? '#ffc59a' : '#7ea6ff'); moon.intensity = dawn ? 3.2 : view.mode === 'menu' ? .8 : 1.5; field.sky.value.setRGB(...(dawn ? [.34, .30, .31] : view.mode === 'menu' ? [.075, .072, .085] : [.085, .125, .21])); field.ground.value.setRGB(...(view.mode === 'menu' ? [.30, .165, .085] : [.05, .028, .016])); room.night.material.uniforms.power.value = dawn ? 3.2 : 1
  { const k = view.dawn ?? 1; if (k < 1) { const e = k * k * (3 - 2 * k); field.glowPower.value *= e; moon.intensity *= e; field.ember.value.w *= e; field.sky.value.multiplyScalar(.25 + .75 * e); tree.power.value = e; room.night.material.uniforms.power.value *= e } else if (view.mode === 'menu') tree.power.value = 1 }
  field.moonPower.value = moon.intensity / 1.5
  const up = game.phase === 'awake' && view.mode === 'play' ? ss(0, 1.2, ALARM - game.alarm) : 0; field.hall.value.w = up * 1.1; room.hall.material.color.setRGB(2.4 * up, 1.7 * up, .95 * up)
}
function follow(dt) {
  const g = game, w = g.watch && !(g.watchTree > 0) ? g.watch.broken && g.watch.burst || g.watch.body.p : null; view.follow = damp(view.follow || 0, w ? 1 : g.watchTree > 0 && !g.riding ? .85 : g.ending ? .92 : 0, w ? 11 : g.ending ? 3.2 : 5, dt); view.at ??= V()
  if (g.ending && !w) view.at.lerp(tmp.set(DOOR.x + .12, .82, 2.6), 1 - Math.exp(-dt * 9)); else if (w) view.at.copy(w); else if (g.watchTree > 0) tree.toWorld(view.at.set(0, 1.42, 0), view.at)
  view.flash = Math.max(0, (view.flash || 0) - dt * 1.8)
}
const spotLow = V()
// As near as the thing is small, and slowly nearer. The place is chosen once, where the thing comes down.
function floorView(at, it) {
  if (tree.state.gone) return false
  if (view.lowFor !== it) { view.lowFor = it; (view.lowAt ??= V()).copy(at); view.lowSpot = lowSpot(at, tree.group.position, clamp(.23 + (it.reach || .05) * 1.7, .31, .50), props.list.filter(o => o.gift && o !== it).map(o => ({x: o.body.p.x, z: o.body.p.z, r: o.reach}))) }
  const p = view.lowSpot, from = view.lowAt, near = 1 - .14 * ss(2, 0, game.watchHold ?? 2); return p && (p.clear || it.broken) ? spotLow.set(lerp(from.x, p.x, near), lerp(.06, p.y, near), lerp(from.z, p.z, near)) : false
}
function look(dt) {
  const tall = camera.aspect < 1
  if (view.mode === 'menu') {
    const wash = view.study === undefined && act.wash
    const into = view.study === undefined ? act.lean || 0 : 0; pose(turnNow, PEEK.x - .034 * into, PEEK.y - .278 - .010 * into, PEEK.z - .03, (tall ? .1 : -.10) - .16 * into); root.rotation.z = .13 * into; cat.head.rotation.z -= .06 * into; // the whole cat goes with the paw
    if (view.study === undefined) {
      cat.head.position.y += .25 * cat.idle.chin + .045 * cat.idle.sniff - .105 * cat.idle.nod
      cat.head.position.z += .14 * cat.idle.chest + .16 * cat.idle.sniff
    }
    const sitUp = wash ? wash.perch : 0
    if (wash) {
      const {brush, taste} = wash
      root.position.y += .036 * sitUp
      root.position.x -= .008 * sitUp
      cat.head.position.y += .24 * brush - .19 * taste
      cat.head.rotation.x += .052 * taste - .175 * brush
      cat.head.rotation.z += .135 * brush - .055 * sitUp
    } else if (pet.at && view.study === undefined) {
      const {side, crown, lean, rub, pressure} = pet
      root.position.x += .004 * side * lean
      cat.head.position.x += .45 * side * lean
      cat.head.position.y += .42 * lean - .22 * crown * pressure + .12 * rub
      cat.head.position.z += .48 * lean
      cat.head.rotation.z -= side * (.26 * lean + .055 * rub)
      cat.head.rotation.x -= (.24 - .12 * crown) * lean + .054 * rub
      cat.head.rotation.y -= .13 * side * lean
    }
    const hx = PEEK.x, hy = PEEK.y + .022 * sitUp, hz = PEEK.z
    // A long lens at the height of its eyes, the way one photographs a face.
    if (tall) { const low = .088 * ss(.5, .72, camera.aspect); const show = view.study === undefined ? act.show || 0 : 0, go = -.050 * show - .038 * into; eye.set(hx + .10 - .04 * show + go, hy + .045 - low, hz + .80 + .22 * show); to.set(hx - .012 + go, hy + .012 - low, hz); lookFrom(eye, to, 24) }
    else { const w = clamp((camera.aspect - 1) / .78, 0, 1); eye.set(hx + .015, hy + .035, hz + .62 + .038 * sitUp); to.set(hx - .072 * w - .004, hy + .006, hz); lookFrom(eye, to, 20) }
    if (view.study !== undefined) { eye.set(hx + Math.sin(view.study - .12) * .5, hy - .01, hz + Math.cos(view.study - .12) * .5); to.set(hx, hy - .01, hz); if (view.close) to.set(root.position.x + .018, HEAD.y * .01 + .003, root.position.z + .05); lookFrom(eye, to, view.close ? 8 : 24) }
    const d = camera.position.distanceTo(tmp.set(hx, hy, hz + .035)); aim.near = d - .035 - .025 * sitUp; aim.far = d + .025; aim.aperture = 2.6; aim.exposure = 1.3
  } else if (view.mode === 'face') {
    const f = facingTree(tmp2).clone(), P = game.p; pose(turnNow, P.x, P.y, P.z, Math.atan2(f.x, f.z)); const z = tall ? .62 : .40; eye.set(P.x + f.x * z + f.z * .04, P.y + .272, P.z + f.z * z - f.x * .04); to.set(P.x + f.x * .03, P.y + .289, P.z + f.z * .03); if (game.shake > 0) to.y += Math.sin(game.real * 73) * .004 * game.shake; lookFrom(eye, to, 22 - 2.5 * ss(2.1, 0, game.cut)); const d = z - .06; aim.near = d - .035; aim.far = d + .03; aim.aperture = 2.2; aim.exposure = 1.75
  } else if (view.mode === 'ride') { // from the floor, in front of the falling tree
    ride.place(game.real); eye.copy(ride.eye); const fov = ride.aim(to, tall); if (game.shake > 0) { to.x += Math.sin(game.real * 61) * .02 * game.shake; to.y += Math.sin(game.real * 73) * .025 * game.shake } lookFrom(eye, to, fov); const d = eye.distanceTo(ride.head); aim.near = d * .7; aim.far = d + 1.4; aim.aperture = .8; aim.exposure = 2.15
  } else if (view.mode === 'alibi') { // its chin on the low side of the basket
    const o = CURL, y = .154 + .0028 * cat.idle.chin; pose(turnNow, BASKET.x + o.x * .20, y - .278, BASKET.z + o.z * .20, Math.atan2(o.x, o.z)); const z = tall ? .95 : .62; eye.set(BASKET.x + o.x * (.24 + z) - o.z * .10, .20, BASKET.z + o.z * (.24 + z) + o.x * .10); const m = tall ? .008 : 0; to.set(BASKET.x + o.x * .15 - o.z * m, .143, BASKET.z + o.z * .15 + o.x * m); lookFrom(eye, to, (tall ? clamp(15.6 / camera.aspect, 20, 32) : 17.5) - 1.5 * ss(0, 2.6, view.a || 0)); const d = eye.distanceTo(tmp2.set(BASKET.x + o.x * .25, .13, BASKET.z + o.z * .25)); aim.near = d - .06; aim.far = d + .08; aim.aperture = 1.6; aim.exposure = 1.9
  } else if (view.mode === 'stare') { // flat on the floor, looking up
    const E = PEER.edge, f = PEER.dir, up = E.y + .052; pose(turnNow, E.x - f.x * .012, up - .278, E.z - f.z * .012, Math.atan2(f.x, f.z)); eye.copy(PEER.eye); tmp.copy(PEER.it.body.p); to.set(E.x, up, E.z).lerp(tmp, .10); lookFrom(eye, to, Math.atan((tall ? .172 : .103) / eye.distanceTo(tmp2.set(E.x, up, E.z))) * 114.6); { tmp2.set(-f.z, 0, f.x).applyQuaternion(q1.copy(camera.quaternion).invert()); const a = Math.atan2(tmp2.y, tmp2.x); camera.rotateZ(clamp(Math.atan(Math.tan(a)), -1, 1) * .62); const v = camera.fov * .01745; camera.rotateY(-v * camera.aspect * (tall ? .10 : .13)); camera.rotateX(v * (tall ? -.06 : .05)) } /* clear of the numbers */; const d = eye.distanceTo(tmp2.set(E.x, up, E.z)); aim.near = d * .62; aim.far = d + .08; aim.aperture = 1.1; aim.exposure = 2.3
  } else if (view.mode === 'mug') {
    let wideLens = 0; pose(turnNow, SPOT.x, 0, SPOT.z, 0); cat.head.position.y += .24 * cat.idle.chin; const two = !tall && dog?.root.visible, k = clamp((camera.aspect - 1) / .78, 0, 1), z = tall ? .98 : two ? 1.02 : .86, side = two ? .17 * k : 0; eye.set(SPOT.x + side, .235, SPOT.z + z); to.set(SPOT.x + side, tall ? .12 : two ? .185 : .165, SPOT.z);
    if (dog?.root.visible) { const stack = camera.aspect < .7, both = tall && !stack; mug.box.visible = stack; stack ? dog.root.position.set(.045, .27, -.14) : dog.root.position.set(.33, 0, -.02); if (stack) { const q = ss(.47, .62, camera.aspect); wideLens = 7 * q; eye.set(SPOT.x + .025, .33 - .11 * q, SPOT.z + 1.56); to.set(SPOT.x + .02, .262 - .13 * q, SPOT.z) } else if (both) { const q = view.photo ? 0 : 1; wideLens = 7 * q; eye.set(SPOT.x + .165, .25 - .12 * q, SPOT.z + 1.36); to.set(SPOT.x + .165, .20 - .155 * q, SPOT.z) } else { eye.z = SPOT.z + Math.max(.98, 1.4 / camera.aspect); eye.x = to.x = SPOT.x + .155 } } else mug.box.visible = false
    lookFrom(eye, to, 33 + wideLens); const d = eye.z - SPOT.z - .06; aim.near = d - .06; aim.far = d + .3; aim.aperture = 1.6; aim.exposure = 1.2
  } else {
    const g = game; g.eyeAt(); eye.copy(g.eye); g.facing(tmp)
    // A small transfer across the supporting paw. Keep aiming and the branch
    // frame independent of the movement of the head.
    const sway = g.gait.sway * (1 - (view.follow || 0))
    eye.x += Math.cos(g.yaw) * sway
    eye.z -= Math.sin(g.yaw) * sway
    eye.y += g.gait.dip * (1 - (view.follow || 0))
    // Looking down between the arms, draw the head back just enough to see
    // the high grip too. Move along the sight line to keep the aim centred.
    const back = .036 * g.gait.hang * ss(-.3, -.77, g.pitch) * (1 - g.paw.out)
    // Rock back over the hindquarters, then carry the head slightly
    // past the pads as the elbows flex. Keep the reticle on its heading.
    const rock = g.crouch * (g.launch ? -.024 : .013) * (1 - (view.follow || 0))
    eye.addScaledVector(tmp, rock - back)
    // A cat watches what it has pushed all the way to the floor.
    const w = g.watch
    { // While it pushes, it leans its head to the other side to see the edge.
      const W = g.paw, target = W.target
      const watching = target && !w && g.mode !== 'tree' && target.body.p.y > g.p.y - .05
      const on = W.hold && watching
      view.peep = damp(view.peep || 0, on ? 1 : 0, on ? 2.6 : 5, dt || .1)
      if (on) view.peepSide = W.side
      // A tap directly under the chin needs room at the bottom of the
      // picture. Ease the head back until impact, without moving the rig.
      const at = target?.body.p
      const near = watching && (W.hold || W.swing && !W.swing.struck)
        ? ss(.22, .065, Math.hypot(at.x - eye.x, at.z - eye.z) - target.reach) * ss(-.28, -.76, g.pitch)
        : 0
      view.drawBack = damp(view.drawBack || 0, near, near ? 10 : 5, dt || .1)
      if (view.peep > .002 || view.drawBack > .002) {
        const k = view.peep, side = view.peepSide || 1, cy = Math.cos(g.yaw), sy = Math.sin(g.yaw)
        const forward = at ? clamp(at.distanceTo(eye) - target.reach * .6 - .24, 0, .07) * k : 0
        view.lean = damp(view.lean || 0, forward, 6, dt || .1)
        const across = side * (.115 - .064 * view.drawBack) * k
        const lean = view.lean - .084 * view.drawBack
        eye.x -= cy * across + sy * lean
        eye.z += sy * across - cy * lean
        eye.y -= .035 * k + .02 * lean / .07
        if (at) { view.peepAt ??= V(); view.peepAt.copy(at) }
        if (view.peepAt) {
          tmp2.copy(view.peepAt).sub(eye).normalize()
          tmp.lerp(tmp2, .75 * k).normalize()
        }
      }
    }
    if (view.follow > .01 && view.at) { tmp2.copy(view.at).sub(eye).normalize(); tmp.lerp(tmp2, view.follow).normalize() }
    if (view.follow > .3 && w && view.at) { const over = ss(.2, .9, view.follow), dx = view.at.x - eye.x, dz = view.at.z - eye.z, l = Math.hypot(dx, dz) || 1, k = Math.min(g.mode === 'tree' ? .42 : .55, Math.max(0, l - .06)) * over; eye.x += dx / l * k; eye.z += dz / l * k; eye.y += .03 * over; tmp.copy(view.at).sub(eye).normalize() }
    // Where it bursts we are down on the floor with it, and the tree is behind.
    const down = w && view.at && (view.lowFor === w || (w.broken || g.fell) && view.at.y < Math.max(.12, (w.reach || 0) * 1.5)), low = down && !(g.watchTree > 0) ? floorView(view.at, w) : (view.lowFor = null, false); if (low) { eye.copy(low); tmp.copy(view.at).setY(Math.max(.062, w.broken ? 0 : view.at.y * .85)).sub(eye).normalize() } if (!!low !== !!view.low) { view.low = !!low; view.zoom = low ? 45 : 58; lens.forget() }
    to.copy(eye).add(tmp); if (g.shake > 0) { to.x += Math.sin(g.real * 61) * .02 * g.shake; to.y += Math.sin(g.real * 73) * .025 * g.shake }
    const size = low ? 45 : w ? Math.atan((g.watch.broken ? .15 : g.watch.reach * 3.4) / Math.max(.1, view.at.distanceTo(eye))) * 114.6 : g.watchTree > 0 ? 56 : 46; view.zoom = damp(view.zoom || 58, clamp(size, 13, 58), 5, dt || .1); lookFrom(eye, to, view.zoomed ? 24 : lerp(tall ? 66 : 58, view.zoom * (tall ? 1.25 : 1), view.follow))
    // Focus: on what is held, pushed or watched, else a comfortable distance.
    let d = view.follow > .4 && view.at ? view.at.distanceTo(eye) : g.paw.target && g.paw.hold ? g.paw.target.body.p.distanceTo(eye) : 0; if (!d) { const c = g.mode === 'tree' ? .45 : g.choose()?.body.p.distanceTo(eye) || 1.7; d = c } if (view.follow > .4 && !w) d = g.ending ? view.at.distanceTo(eye) : 2; view.d = damp(view.d || d, d, 7, dt || .1); const wide = ss(.7, 1.4, view.d); aim.near = view.d * lerp(.55, .42, wide); aim.far = view.d * 1.6 + 2.2 * wide; aim.aperture = lerp(1.4, .55, wide); if (g.mode === 'tree' && !w && view.follow < .4) { aim.near = Math.min(view.d * .55, .24); aim.far = Math.max(view.d * 1.5, .95); aim.aperture = .75 } if (!w && view.follow < .4) { const paws = Math.max(g.gait.fly, g.gait.hang, g.launch || g.landing ? ss(0, .55, g.crouch) : 0, ss(-.3, -.6, g.pitch)); aim.near = lerp(aim.near, Math.min(aim.near, .10), paws); if (g.paw.out > 0) aim.near = lerp(aim.near, Math.min(aim.near, .10), g.paw.out) } aim.exposure = 2.15 * (low ? 1 + .4 * ss(1.1, 2.2, view.at.x) : 1) // by the mantelpiece the lights of the tree are far away
  }
  camera.updateMatrixWorld()
}
const quat = new T.Quaternion(), shoulder = V(), foot = V(), self = new T.Group(); self.scale.setScalar(.01); scene.add(self)
function showSelf() {
  const g = game, on = view.mode === 'play' && !(g.ending?.innocent); self.visible = on && !view.low; if (!cat.shade) return; cat.shade.visible = on && g.mode !== 'tree'; if (!on) return
  self.position.copy(camera.position); self.quaternion.copy(camera.quaternion); self.translateY(.0006 * cat.idle.chin * cat.idle.rest); self.position.y += g.gait.dip * .16
  cat.shade.position.set(g.p.x + Math.sin(g.yaw) * .09, g.p.y - .02, g.p.z + Math.cos(g.yaw) * .09); cat.shade.rotation.y = g.yaw + Math.PI; cat.shade.userData.head.position.y = 27.8 + .24 * cat.idle.chin * cat.idle.rest; cat.shade.userData.head.rotation.x = -g.pitch * .6
}
const SIDES = [-1, 1], inBasket = v => v.set(BASKET.x + .01 * (v.x * CURL.z + v.z * CURL.x), v.y * .01, BASKET.z + .01 * (v.z * CURL.z - v.x * CURL.x))
const inView = (p, size) => { const q = tmp2.copy(p).applyMatrix4(camera.matrixWorldInverse), h = -q.z * Math.tan(camera.fov * .00873); return q.z < 0 && Math.abs(q.y) < h + size && Math.abs(q.x) < h * camera.aspect + size }
// The soft dark spot under a paw that stands on something.
const blots = SIDES.map(() => { const m = new T.Mesh(new T.CircleGeometry(.06, 24).rotateX(-Math.PI / 2), new T.ShaderMaterial({transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, uniforms: {dark: {value: 0}}, vertexShader: 'varying vec2 q;void main(){q=position.xz/.06;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 q;uniform float dark;void main(){float d=length(q*vec2(1.25,1.));gl_FragColor=vec4(.008,.005,.004,dark*pow(1.-smoothstep(.1,1.,d),1.2));}'})); m.visible = false; m.renderOrder = 2; paws.add(m); return m })
// The shadow of an arm that walks or reaches out: narrow and dark under the paw, wide and faint under the elbow, and it ends with the table.
const shades = SIDES.map(() => { const m = new T.Mesh(new T.PlaneGeometry(1.2, 1.2).rotateX(-Math.PI / 2), new T.ShaderMaterial({transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, uniforms: {dark: {value: 0}, a: {value: V()}, b: {value: V()}, off: {value: new T.Vector2()}, box: {value: new T.Vector4()}}, vertexShader: 'varying vec2 p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xz;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: `varying vec2 p;uniform float dark;uniform vec3 a,b;uniform vec2 off;uniform vec4 box;
  void main(){vec2 e=b.xy-a.xy,q=min(p-box.xz,box.yw-p);float t=clamp(dot(p-a.xy,e)/(dot(e,e)+1e-6),0.,1.),h=max(0.,mix(a.z,b.z,t)),d=distance(p,a.xy+e*t+off*h)/(.034+.42*h);
  gl_FragColor=vec4(.008,.005,.004,min(.85,dark*exp(-h*7.))*pow(max(0.,1.-smoothstep(0.,1.,d)),1.1)*smoothstep(0.,.004,min(q.x,q.y)));}`})); m.visible = false; m.renderOrder = 2; paws.add(m); return m })
function shadeUnder(m, at, from, much) {
  const g = game, s = g.perch && PERCHES[g.perch], y = g.p.y + (s ? 0 : g.footing(tmp3.copy(at), g)), h = at.y - .012 - y; m.visible = much > .05 && g.mode !== 'tree' && h < .20; if (!m.visible) return
  const u = m.material.uniforms; m.position.set(at.x, y + .0018, at.z); u.dark.value = 1.05 * much; u.a.value.set(at.x, at.z, h); u.b.value.set(from.x, from.z, from.y - y); u.off.value.set(Math.cos(g.yaw), -Math.sin(g.yaw)).multiplyScalar(.80)
  if (s) u.box.value.set(s.x0, s.x1, s.z0, s.z1); else u.box.value.set(-99, 99, -99, 99)
}
// How a paw is lit and drawn: `calm` takes the colour out of the light on white fur, `lift` is more of the light that comes from all sides,
// `key` a soft lamp up on the left that lets the hairs of a leg stand out, `thin` a slimmer leg. `flare`, set after this, widens it into a shoulder.
const tone = (p, calm = 0, lift = 1, thin = 1, key = 0, lines = .75) => { const w = p.userData.wrist; w.lines.value = lines; w.calm.value = calm; w.lift.value.setScalar(lift); w.thin.value = thin; w.flare.value = 1; w.bow.value = 0; w.key.value.set(1, .82, .60).multiplyScalar(key); w.keyAt.value.set(-.86, .50, .13).applyQuaternion(camera.quaternion) }
function showPaws() {
  field.reachAt.value.w = 0
  for (const paw of cat.paws) paw.userData.wrist.arch.value = 0
  // Keep the mouth in phase with the original sound cues, even with audio off.
  if (view.mode === 'menu' && view.study === undefined && !view.idle) {
    if (act.wash) cat.lick(act.wash.tongue, 1, 'paw')
    else cat.lick((act.t - 1.56) / .48, act.n % 2 ? 1 : -1)
  } else if (view.mode === 'mug' && !view.photo) cat.lick((view.t - 1.25) / .62, 1, 'meow')
  else if (view.mode === 'stare' && PEER.out !== undefined) cat.lick((PEER.t - PEER.out - .32) / .62, 1, 'meow')
  else cat.lick(0)
  if (view.mode !== 'play') [...blots, ...shades].forEach(b => { b.visible = false })
  { const l = item('laptop'); l.object.visible = (view.mode === 'play' || view.mode === 'stare' || view.mode === 'ride') && !l.broken }
  const g = game, on = view.mode === 'play' && !(g.ending?.innocent); if (perch.visible = on && g.mode === 'tree') perch.place(g); paws.visible = on || view.mode !== 'play' && view.mode !== 'face'; wrist.tuck.value.set(0, 0, 0); cat.lids.neck.value = 0; if (!on) arms.value.forEach(a => { a.w = 0 }); if (!on) [...cat.paws, ...cat.hind].forEach(p => tone(p, .8, 1, view.mode === 'menu' ? .74 : view.mode === 'ride' ? .92 : .88, 0, view.mode === 'menu' ? .5 : .75)); cat.paws.forEach(p => { p.userData.pads.visible = view.mode !== 'menu' }) // seen from in front, a thick arm behind a paw is a sleeve. And from the side a pad is a red cut
  for (const p of cat.hind) p.visible = view.mode === 'ride'; cat.frighten?.(view.mode === 'ride'); cat.swish?.(view.mode, view.mode === 'alibi' ? view.a || 0 : view.t) // beside the feet, so that both show under the board
  if (view.mode === 'ride') ride.hands()
  else if (view.mode === 'alibi') { cat.curl.scale.y = .01 * (1 + .031 * cat.idle.chest); cat.paws[0].visible = false; tone(cat.paws[1], .7, 1, .9, 0, .5); fold(cat, {at: inBasket, size: .0092}) }
  else if (view.mode === 'stare') { // both paws on the edge, one of them still out
    const E = PEER.edge, f = PEER.dir, a = Math.atan2(f.x, f.z); cat.paws.forEach((p, i) => {
      // The one that did it shows its open palm and waves, clear of the whiskers, the elbow behind the edge. Then it lies down beside the other.
      const s = SIDES[i], did = s === (view.peepSide || 1), out = did ? 1 - ss(.45, .95, PEER.t - (PEER.out ?? 9)) : 0, w = p.userData.wrist, side = s * lerp(.060, .074, out), on = did ? lerp(-.026, .032, out) : .012
      flex(p, .95 * out, .16 * out, .8, 1 - out); w.thin.value = lerp(.88, .95, out); w.flare.value = lerp(1, 1.35, out)
      p.visible = true; p.scale.setScalar(.0086); p.position.set(E.x + f.z * side + f.x * on, E.y + .0105, E.z - f.x * side + f.z * on); p.rotation.set(lerp(.30, .04, out), a + s * lerp(.12, .30, out), 0, 'YXZ')
      if (out > 0) p.rotateZ(out * (.26 * Math.sin(PEER.t * 11) - .14 * s)); p.userData.unsheathe(0); p.traverse(o => { if (o.isMesh) o.castShadow = true })
    })
  } else if (view.mode === 'mug') cat.paws.forEach((p, i) => { const s = SIDES[i], h = cat.hind[i]; wrist.tuck.value.set(1, 1, 0) // it holds them up or on the board, so it does not stand on them as well
    h.visible = true; tone(h, .1, 1, 1.1, 0, .4); h.userData.wrist.lift.value.set(1.85, 2.05, 2.2); flex(h, 1.5, -.06, .8, 1); leg(h, shoulder.set(SPOT.x + s * .066, .070, SPOT.z + .056), tmp.set(SPOT.x + s * .071, .0120, SPOT.z + .082), {size: .0114, up: tmp3.set(0, 0, 1)}) // straight down to the floor, and far enough in front to stand in the light. White they stay, although the floor is orange
    if (game.ending?.innocent) { flex(p, -1.5, .05, .3); leg(p, shoulder.set(SPOT.x + s * .056, .117, SPOT.z + .055), tmp.set(SPOT.x + s * .053, .1995 + s * .0013, SPOT.z + .106), {size: .0085}) } // up from behind the board, toes over its edge: it holds its own sign, and it is not sorry
    else { const w = Math.sin(view.t * 1.6 + i) * .004; tone(p, .5, 1.35, 1.06); p.userData.wrist.flare.value = 1.5; p.userData.wrist.bow.value = s * 1.6; flex(p, .2, .2, .8); leg(p, shoulder.set(SPOT.x + s * .041, .168, SPOT.z + .006), tmp.set(SPOT.x + s * ((view.photo ? .080 : lerp(.069, .080, ss(.46, .85, camera.aspect))) + w), .314, SPOT.z + .053), {size: .0092, up: tmp3.set(0, 0, -1)}) }
  })
  else if (view.mode === 'menu') cat.paws.forEach((p, i) => { // two paws on the edge of the table, the legs up to the shoulders behind them
    const breath = view.study === undefined ? cat.idle.chest : 0
    const s = SIDES[i], knead = .5 + .24 * breath + s * .32 * cat.idle.neckX, lean = act.lean || 0, out = i ? 0 : act.bend * 2, hold = ss(0, .3, out), limp = out * act.limp, w = p.userData.wrist
    // It leans on its elbow. When it reaches, the elbow comes up beside the chest. Once the bauble is gone the arm is long and slim, wider at the shoulder and at the paw.
    flex(p, lerp(.02, .1, hold) - .46 * act.hang, .03, lerp(1.1, 2.2, out) - limp, lerp(.7 + .3 * knead, .62, hold)); w.thin.value = lerp(.74, 1, out) - .25 * limp; w.flare.value = lerp(1, 1.55, out) + .25 * limp
    tmp.set(PEEK.x + s * .046 + .003, .4292 + .0017 * out * (1 - limp), PEEK.z + .066 + i * .006); if (!i) tmp.add(act.paw); else tmp.x -= .040 * lean
    shoulder.set(PEEK.x + s * .036 - .050 * lean, .4300 + .0018 * breath - .012 * (i ? lean : 0) + .020 * out - .032 * limp, PEEK.z - .050 + .020 * (out - limp))
    if (pet.at) {
      shoulder.x += .003 * pet.side * pet.lean
      const press = .5 * (pet.lean + s * pet.rub)
      flex(p, .02, .03 + .08 * press, 1.1, .76 + .24 * press)
      w.flare.value += .09 * press
    }
    if (act.wash && view.study === undefined) {
      shoulder.y += .017 * act.wash.perch
      if (i) { washPaw(act.wash, p, cat.head, shoulder, tmp, .0086); return }
    }
    leg(p, shoulder, tmp, {size: .0086, least: .82, roll: -s * .10 - out * .34})
  })
  { // what rests on the table darkens the wood under it, and on the menu the bauble is mirrored in it
    const n = room.shine.near.value, off = v => v.set(0, -9, 0, .01); if (view.mode === 'menu') { const b = act.b; b && b.body.p.y > .3 && b.body.p.x > LIP - b.r ? n[0].set(b.body.p.x, b.body.p.y, b.body.p.z, b.r) : off(n[0]); if (b) room.shine.ball.value.set(b.tint || '#8a0f14'); cat.paws.forEach((p, i) => { const q = p.userData.at; n[1 + i].set(q.x, q.y + .004, q.z + .006, .0135) }); off(n[3]) }
    else {
      off(n[0])
      off(n[1])
      for (const [i, id] of [[2, 'cookies'], [3, 'globe']]) {
        const it = item(id), pos = it.body.p, r = id === 'cookies' ? .062 : .036
        if (!it.broken && pos.y > .41 && pos.x > LIP) n[i].set(pos.x, .42 + r * .8, pos.z, r)
        else off(n[i])
      }
    }
    const glass = item('milk'), {p, q, shape} = glass.body
    const base = field.glassBase.value, axis = field.glassAxis.value
    axis.set(0, shape.h, 0).applyQuaternion(q)
    const visible = !glass.broken && view.mode !== 'menu' && p.y >= PERCHES.table.y
    base.set(p.x - axis.x / 2, p.y - axis.y / 2, p.z - axis.z / 2, visible ? .45 + .55 * glass.level : 0)
  }
  // Stretched out on the trunk it is slimmer than sitting.
  root.visible = view.mode !== 'play'; if (cat.body) { const lie = view.mode === 'alibi'; cat.parts.headFur.material.uniforms.gloss.value = lie ? .4 : 1; cat.body.visible = view.mode !== 'stare' && !lie; cat.curl.visible = lie; cat.body.rotation.x = 0; cat.body.position.set(0, 0, 0); cat.body.scale.set(1, 1, 1); if (view.mode === 'ride') { cat.body.scale.set(.93, 1.03, .80); cat.body.position.y = -.4 } if (!lie) cat.lids.wink.value = 0 }
  if ((view.mode === 'menu' && view.study === undefined) || view.mode === 'mug') {
    const b = cat.idle.chest
    cat.body.scale.set(1 + .016 * b, 1 + .012 * b, 1 + .022 * b)
  }
  if (!on) return
  const cy = Math.cos(g.yaw), sy = Math.sin(g.yaw), w = g.paw, hang = g.gait.hang; cat.paws.forEach((p, i) => {
    const s = SIDES[i], me = w.side === s, out = me ? w.out : 0, busy = out, f = g.gait.paw(g, i), blot = blots[i]; blot.visible = false
    const load = f.ground * (1 - busy) * f.load
    const beside = s * .046 + g.gait.sway, behind = .06 - f.forward
    shoulder.set(g.eye.x + beside * cy + behind * sy,
      g.eye.y - .15 + .008 * f.curl + g.crouch * .018 + .0026 * cat.idle.chest * cat.idle.rest,
      g.eye.z - beside * sy + behind * cy)
    pawCentre(tmp, g, f, cy, sy, load)
    // Constrain an incoming paw to the actual ledge before contact. It
    // must see the same rim, rug and nearby props as the first stance.
    // On short drops the two corrections can overlap. Sample both
    // surfaces from the free paw before blending, so rug height adds once.
    const contact = f.plant ?? f.ground
    const rise = contact > 0 ? g.footing(foot.copy(tmp), f.plant ? g.air.support : g) : 0
    if (f.peel > 0) {
      g.footing(tmp2.copy(tmp), g.air.start)
      tmp.lerp(tmp2, f.peel)
    }
    if (contact > 0) tmp.lerp(foot, contact)
    insideWalls(tmp)
    if (perch.visible) tmp.lerp(perch.target(foot, f.climb), f.hang)
    if (!(out > .02 || inView(tmp, .06))) { p.visible = false; for (const a of [0, 2, 4]) arms.value[a + i].w = 0; shades[i].visible = false; return }
    { const dark = .50 * f.ground * (1 - busy) * ss(.034, 0, f.up); if (dark > .02) { blot.visible = true; blot.material.uniforms.dark.value = dark; blot.position.set(tmp.x + .006 * cy, g.p.y + rise + .0016, tmp.z - .006 * sy); blot.rotation.y = f.yaw } }
    tone(p, .78, lerp(1.05, lerp(1.5, 1.25, hang), busy), lerp(lerp(.95, .92, hang), .88, busy), lerp(lerp(1.08, 1.58, busy), .5, hang), 1)
    p.userData.wrist.bow.value = s * lerp(.35, .30 + .12 * w.lift, busy)
    // The centre already includes the toe clearance used by the simulation.
    if (busy > 0) {
      tmp.lerp(w.at, busy)
      shoulder.lerp(reachShoulder(tmp2, g, tmp), busy)
    }
    // A paw on the bough before its face would look twice as big as the one below, like a mitten. It is drawn a little smaller, and still lies on the wood.
    const near = 1 - (1 - clamp(tmp.distanceTo(camera.position) / .25, .66, 1)) * hang * (1 - busy), closer = (1 - near) * SOLE; tmp.y -= closer * Math.cos(TILT); tmp.x -= closer * Math.sin(TILT) * sy; tmp.z -= closer * Math.sin(TILT) * cy
    const size = lerp(.0105, .0116, busy) * near
    const pat = busy > 0 ? cookiePress(w, shoulder, tmp, size) : 0
    const flat = soleBend(shoulder, tmp, size, -FOLD * f.curl)
    const grip = .36 * f.climb.grip * f.hang * (1 - busy)
    // Seen from above the toes lie close together. Spread, they make a hand of it.
    const curl = pat ? lerp(w.bend + .12, soleBend(shoulder, tmp, size, -.60), pat) : w.bend + .12
    flex(p, lerp(lerp(f.bend, flat, f.level || f.ground), curl, busy),
      lerp(f.splay - .07, w.open * .42 - .235, busy), lerp(f.sag, .32 + .24 * w.curl, busy),
      load + grip + busy * w.pressure * .47)
    const hit = me && w.touching && busy > .99 ? w.target : null
    fitForeleg(p, shoulder, tmp,
      {size, roll: lerp(-s * f.roll, s * w.roll * (1 - pat), busy), casts: false, claws: lerp(f.claws, w.claws, busy), reach: busy},
      props.list, hit, load, g.mode === 'walk' ? g.p.y : 0)
    if (busy > 0) field.reachAt.value.set(tmp.x, tmp.y, tmp.z, busy)
    if (blot.visible) blot.position.set(tmp.x + .006 * cy, g.p.y + rise + .0016, tmp.z - .006 * sy)
    const clear = Math.max(hang * (1 - busy), ss(.1, .5, busy)); for (const a of [0, 1, 2]) { tmp2.copy(tmp).lerp(shoulder, .30 * a); arms.value[2 * a + i].set(tmp2.x, tmp2.y, tmp2.z, .031 * clear) }
    shadeUnder(shades[i], tmp, shoulder, Math.max(busy, .82 * f.ground))
  })
}
// --- pictures that are drawn once: what a wet eye and a bauble see, and the soft light of the room ---
const cube = new T.WebGLCubeRenderTarget(phone ? 256 : 512, {type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter}), cubeCam = new T.CubeCamera(.05, 14, cube), wetCube = new T.WebGLCubeRenderTarget(256, {type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter}), wetCam = new T.CubeCamera(.05, 14, wetCube); scene.add(cubeCam, wetCam)
let envTarget = null
// Which way the tree lies for the eyes. In the picture they were given it is at -.60, -1.00.
function aimWet(x, z) { cat.E.wetTurn.value.setFromMatrix4(M.makeRotationY(Math.atan2(-.6, -1) - Math.atan2(x, z))) }
function survey() {
  const was = {root: root.visible, paws: paws.visible, player: player?.cat.visible, mode: view.mode, dawn: view.dawn}, hide = [root, paws, mug.group, self, cat.shade, ...(player ? [player.cat] : [])]; view.mode = 'play'; view.dawn = 1; tree.power.value = 1; dressSet(); tree.shine(); setLights(); hide.forEach(o => { o.visible = false }); props.ball.visible = false; room.mirror.mirrorOn.value = 0; lens.focusAll(); tree.group.updateMatrixWorld(true)
  const pm = new T.PMREMGenerator(renderer); const env = pm.fromScene(scene, .02, .05, 14, {size: 128, position: V(.3, .8, .3)}); envTarget?.dispose(); envTarget = env; scene.environment = env.texture; scene.environmentIntensity = .55; pm.dispose()
  // No picture may be looked at while it is being taken, so each of the two is taken with the other one in the baubles.
  room.shine.scenery.value = props.look.scenery.value = wetCube.texture; cubeCam.position.set(-.75, .95, -.85); cubeCam.update(renderer, scene); // The eyes get the tree right in front of them, lamps a little large: that is what the picture is about.
  cat.E.wet.value = room.shine.scenery.value = props.look.scenery.value = cube.texture; tree.big.value = 2.6; wetCam.position.set(-.55, .62, -.45); wetCam.update(renderer, scene); tree.big.value = 1
  aimWet(-.42, 1)
  props.look.scenery.value = cube.texture; cat.E.wet.value = room.shine.scenery.value = wetCube.texture; props.ball.visible = true; view.mode = was.mode; view.dawn = was.dawn; root.visible = was.root; paws.visible = was.paws; if (player) player.cat.visible = was.player
}
// The photograph of the night outside is .6 MB, and the start does not wait for it. Until it is there the night is plain
// blue. It is hung when nobody plays, because the eyes, the baubles and the floor have to look at the room again then.
let photograph = null; room.photograph.then(t => { photograph = t || null })
function develop() { if (!photograph) return; room.hang(photograph); photograph = null; survey(); moonFor = '' }
// What the baubles mirror: the cat itself, sitting, from the front. One picture, taken again whenever it changes its coat.
const FRAME = V(.28, .42, .312), selfie = new T.WebGLRenderTarget(phone ? 192 : 384, phone ? 288 : 576, {type: T.HalfFloatType, samples: lens.samples, resolveDepthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter}), selfieCam = new T.PerspectiveCamera(); let sat = ''
function sit() {
  if (sat === coat || !cat.body) return; cat.lick(0); sat = coat; const f = cat.face, was = {gaze: f.gaze.clone(), pupil: f.pupil, open: cat.lids.open.value, wink: cat.lids.wink.value, squint: cat.lids.squint.value, strip: mug.strip.visible}, others = scene.children.filter(o => o !== root && !o.isLight && o.visible), eyes = HEAD.y * .01 + .004, far = 1.1, low = .10, n = .3, k = n / far, up = FRAME.y - FRAME.z
  others.forEach(o => { o.visible = false }); root.visible = cat.body.visible = cat.head.visible = true; mug.strip.visible = false; pose({x: 0, y: 0, z: 0}, 0, 0, 0, 0); cat.body.rotation.x = 0; cat.body.position.set(0, 0, 0); cat.body.scale.set(1, 1, 1); cat.lids.neck.value = 0; f.gaze.set(0, 0, 1); cat.E.gaze.value.copy(f.gaze); cat.E.pupil.value = .85; cat.lids.open.value = 1; cat.lids.wink.value = cat.lids.squint.value = 0
  fire.position.set(-.08, .86, .78); fire.target.position.set(0, .2, 0); fire.color.set('#fff'); fire.intensity = 3; fire.angle = .6; fire.distance = 5; fire.shadow.needsUpdate = true; fill.position.set(.8, .7, -.5); fill.target.position.set(0, .2, 0); fill.color.set('#fff'); fill.angle = .5; fill.distance = 5; fill.intensity = 2; moon.intensity = field.moonPower.value = 0; field.glowPower.value = field.ember.value.w = field.hall.value.w = 0; field.sky.value.setRGB(.34, .34, .36); field.ground.value.setRGB(.24, .20, .18)
  // It sits on real legs with real paws, and the ones that the body only hints at are drawn in.
  wrist.tuck.value.set(1, 1, -.55); paws.visible = true; [...blots, ...shades].forEach(b => { b.visible = false });
  cat.paws.forEach((p, i) => { const s = SIDES[i]; tone(p, .6, 1, .74); flex(p, 1.35, -.02, .2, 1); leg(p, shoulder.set(s * .0240, .150, .034), tmp.set(s * .0225, .0135, .085), {size: .0128, up: tmp3.set(0, 0, 1)}) })
  cat.hind.forEach((p, i) => { const s = SIDES[i]; tone(p, .6); flex(p, 1.35, -.02, .8, 1); leg(p, shoulder.set(s * .056, .060, -.006), tmp.set(s * .071, .0120, .052), {size: .0118, up: tmp3.set(0, 0, 1)}) })
  selfieCam.position.set(0, eyes - low, .046 + far); selfieCam.projectionMatrix.makePerspective(-FRAME.x / 2 * k, FRAME.x / 2 * k, (up + low) * k, (low - FRAME.z) * k, n, 3); selfieCam.projectionMatrixInverse.copy(selfieCam.projectionMatrix).invert(); furScreen.value.set(selfie.width, selfie.height); cat.seat(); scene.updateMatrixWorld(); cat.before(cat.head)
  const alpha = renderer.getClearAlpha(), back = scene.background; scene.background = null; renderer.setClearAlpha(0); renderer.setRenderTarget(selfie); renderer.clear(); renderer.render(scene, selfieCam); renderer.setRenderTarget(null); renderer.setClearAlpha(alpha); scene.background = back
  paws.visible = false; others.forEach(o => { o.visible = true }); mug.strip.visible = was.strip; f.gaze.copy(was.gaze); cat.E.gaze.value.copy(was.gaze); cat.E.pupil.value = was.pupil; cat.lids.open.value = was.open; cat.lids.wink.value = was.wink; cat.lids.squint.value = was.squint; moonFor = ''; props.look.selfie.value = selfie.texture; props.look.catFrame.value.copy(FRAME)
}
// The waxed floor shows the room upside down: a second full-resolution view from below.
const mirrorTarget = new T.WebGLRenderTarget(4, 4, {type: T.HalfFloatType, samples: lens.samples, resolveDepthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter}), under = new T.PerspectiveCamera()
function mirror() {
  // Keep one reflection texel per screen pixel. The finish of the boards
  // controls the spread of highlights, independently of the display size.
  const [w, h] = lens.size()
  mirrorTarget.setSize(w, h)
  below(camera, under)
  const feet = view.mode === 'play' ? cat.paws : view.mode === 'mug' ? cat.hind : []
  const low = feet.some(p => p.visible && p.position.y < .12)
  const coats = low ? feet.map(p => p.children[2]) : []
  const hide = [room.floor, self, room.rug, prints, ...(low ? cat.fur.filter(f => !coats.includes(f)) : [...cat.fur, paws])].filter(o => o.visible)
  const auto = renderer.shadowMap.autoUpdate, target = renderer.getRenderTarget()
  const n = tree.needles.geometry.instanceCount
  try {
    hide.forEach(o => { o.visible = false })
    renderer.shadowMap.autoUpdate = false
    tree.needles.geometry.instanceCount = n >> (phone ? 2 : 1)
    room.mirror.mirrorOn.value = 0
    renderer.setRenderTarget(mirrorTarget)
    renderer.render(scene, under)
    room.mirror.mirrorMap.value = mirrorTarget.texture
    room.mirror.mirrorSize.value.set(w, h)
  } finally {
    renderer.setRenderTarget(target)
    hide.forEach(o => { o.visible = true })
    renderer.shadowMap.autoUpdate = auto
    tree.needles.geometry.instanceCount = n
    room.mirror.mirrorOn.value = 1
  }
}

// --- what is on the glass ---
// The climb and authored close-ups continue to use the original camera.
function showPlayer(dt) {
  if (!player) return
  const on = view.mode === 'play' && game.mode !== 'tree' &&
    !game.watch && !(game.watchTree > 0) && !game.ending && !view.low && !view.zoomed
  player.show(on)
  if (on) {
    player.dress(coat)
    paws.visible = self.visible = cat.shade.visible = false
    if (chasing) camera.position.copy(followEye)
    if (lastCamera !== cameraView) lens.forget()
    chase(camera,game,game.screen === 'pause' ? 0 : dt,!chasing || lastCamera !== cameraView,cameraView)
    lastCamera = cameraView
    // Keep the soft, warm gameplay fill over the visible shoulder.
    fill.position.lerpVectors(game.p,camera.position,.48)
    fill.position.y = game.p.y+.72
    fill.target.position.copy(game.p).y += .17
    fill.intensity = .67
    fill.angle = 1.05
    followEye.copy(camera.position)
    aim.near=.1
    aim.far=5
    aim.aperture=.12
  }
  if (chasing !== on) lens.forget()
  chasing = on
}
const ui = {
  hint: $('#hint'), action: $('#action'), target: $('#target'), hud: $('#hud'), sleep: $('#sleep'),
  meterI: $('#meter i'), dot: $('#dot'), fall: $('#fall'), swing: $('#swing'), swingI: $('#swing i'),
  arrow: $('#arrow'), arrowIcon: $('#arrow').firstElementChild, lidA: $('#lidA'), lidB: $('#lidB'), flash: $('#flash'),
  meter: '', dotL: '', dotT: '', dotO: '', swingT: '', arrowT: '', arrowR: '', lid: '', flashO: ''
}
function hint(html, item) {
  const h = ui.hint
  h.classList.toggle('on', !!(html || item))
  if (!html && !item) return
  const action = ui.action, target = ui.target
  if (html && action.innerHTML !== html) action.innerHTML = html
  action.hidden = !html
  target.hidden = !item
  if (item) say('#target', item.name + (item.counted || item.cookie ? '' : '  ·  ' + money(item.price)))
}
function hud(dt) {
  const g = game, up = g.phase === 'awake', film = g.watchTree > 0 || g.cut > 0 || !!g.ending || view.mode === 'stare'; if (film && view.mode !== 'stare') said.tree = g.real; ui.hud.classList.toggle('film', film); if (g.screen !== 'play') return; shownScore = g.score - shownScore < 1 ? g.score : shownScore + (g.score - shownScore) * Math.min(1, dt * 7); say('#points', money(shownScore)); say('#time', String(Math.ceil(up ? Math.max(0, g.alarm) : g.left)))
  ui.sleep.classList.toggle('up', up); say('#sleepText', up ? 'They are coming!' : g.alert > 0 ? 'Noise: “What was that?”' : g.noise > 70 ? 'Noise: somebody turned over' : g.noise > 35 ? 'Noise: the snoring stopped' : 'Noise: all asleep')
  const mt = `scaleX(${(up ? g.alarm / ALARM : g.noise / 100).toFixed(3)})`; if (ui.meter !== mt) { ui.meter = mt; ui.meterI.style.transform = mt }
  const t = !g.paw.hold && !g.paw.swing && !g.launch && g.mode !== 'air' && !up ? g.choose() : null
  // Project the point selectable from the cat’s eye into the orbit view.
  const dot = ui.dot
  if (chasing) {
    const where = t?.body.p ?? g.paw.target?.body.p ?? g.launch?.to ?? g.air?.to ?? g.goal?.at
    if (where) project.copy(where)
    else g.facing(project).multiplyScalar(1.1).add(g.eye)
    project.project(camera)
    const dl = clamp(50+50*project.x,3,97)+'%', dt2 = clamp(50-50*project.y,5,95)+'%'
    if (ui.dotL !== dl) { ui.dotL = dl; dot.style.left = dl }
    if (ui.dotT !== dt2) { ui.dotT = dt2; dot.style.top = dt2 }
  } else {
    if (ui.dotL !== '') { ui.dotL = ''; dot.style.left = '' }
    if (ui.dotT !== '') { ui.dotT = ''; dot.style.top = '' }
  }
  dot.classList.toggle('on', !!t)
  const dotO = g.watch || g.ending ? '0' : '1'; if (ui.dotO !== dotO) { ui.dotO = dotO; dot.style.opacity = dotO }
  if (g.watch && !(g.watchTree > 0)) { const it = g.watch, r = g.fell || {height: Math.max(0, it.body.rest - it.body.p.y), air: it.body.fallT, speed: Math.max(0, -it.body.v.y)}; say('#fH', r.height.toFixed(2) + ' m'); say('#fT', r.air.toFixed(2) + ' s'); say('#fV', r.speed.toFixed(1) + ' m/s') } else if (!(g.treeDown && g.real - (said.tree ??= g.real) < 2.4)) { if (ui.fall.classList.contains('on') && !(g.watchTree > 0)) { ui.fall.classList.remove('on'); if (!up) audio.hush(false) } }
  { const s = ui.swing, on = g.mode === 'tree' && !tree.state.gone && !g.ending && !g.watch && (g.slaps > 0 || tree.state.angle > .03); s.classList.toggle('on', on); if (on) { const k = tree.state.angle / .3, away = g.swing > .04, st = `scaleX(${Math.max(.02, view.peak = Math.max(k, (view.peak || 0) - dt * .12)).toFixed(3)})`; if (ui.swingT !== st) { ui.swingT = st; ui.swingI.style.transform = st } s.classList.toggle('now', away); say('#swing span', away ? 'Now!' : 'Wait') } }
  const b = ui.arrow, show = up && !g.ending && !g.inBasket && !film && !ui.fall.classList.contains('on'); b.classList.toggle('on', show); if (show) { const a = Math.atan2(-(BASKET.x - g.p.x), -(BASKET.z - g.p.z)) - g.yaw, R = Math.min(innerWidth, innerHeight) * .3, at = `translate(${(-Math.sin(a) * R).toFixed(0)}px,${(-Math.cos(a) * R).toFixed(0)}px)`, ar = `rotate(${(-a).toFixed(2)}rad)`; if (ui.arrowT !== at) { ui.arrowT = at; b.style.transform = at } if (ui.arrowR !== ar) { ui.arrowR = ar; ui.arrowIcon.style.transform = ar } }
  const paw = coarse ? 'Hold <b>Paw</b>' : '<b>Hold click</b>', leap = coarse ? '<b>Jump</b>' : '<b>Space</b>'
  const held = g.paw.hold && g.paw.target
  if (g.ending || g.watch || film || g.wakeIn > 0 || up && !g.inBasket && g.alarm < ALARM - 3) hint('')
  else if (up) hint(g.inBasket ? 'Hold still. Look innocent.' : 'Get to your basket. Look innocent.')
  else if (held && !held.broken) {
    const cue = held.body.table && g.paw.t < .82 ? 'Hold for a harder <b>whack</b>' : 'Let go to <b>whack</b>'
    hint(g.paw.touching && g.bill.length < 2 ? cue : '', held)
  }
  else if (g.launch || g.air) hint('')
  else if (g.goal?.tableMove) hint(leap + ' to climb onto the coffee table')
  else if (g.noRoom > g.time && g.mode === 'walk') hint(underTable(g.p) ? 'Move out from under the table first' : 'Step clear of the furniture to jump')
  else if (g.perch === 'table' && !g.goal && !t) hint(leap + ' to jump down')
  else if (g.goal && g.mode !== 'tree' && !(said.jumps > 3) && !g.paw.hold && !(t && g.bill.length < 1))
    hint(leap + (g.goal.tree ? ' to climb the tree' : ' to jump onto ' + g.goal.name))
  else if (t) {
    let cue = paw + ' to push'
    if (t.id === 'milk' && t.body.q.x ** 2 + t.body.q.z ** 2 < .15)
      cue = '<b>Aim low</b> to slide · <b>high</b> to tip'
    if (t.id === 'cookies') cue = 'Tap to nudge · ' + paw + ' to push'
    if (t.cookie) cue = 'Tap to swat · Aim at the rim to push the plate'
    hint(g.bill.length < 1 ? cue : '', t)
  }
  else if (g.mode === 'tree' && g.h > .9 && !tree.state.gone && !g.paw.hold)
    hint(coarse ? 'Tap <b>Paw</b> as the tree swings away' : '<b>Click</b> as the tree swings away')
  else hint('')
  if (g.jumped) { g.jumped = false; said.jumps = (said.jumps || 0) + 1 }
  const e = g.ending, shut = e ? e.innocent ? ss(1.4, 3.4, e.t) * .9 : 0 : up && g.inBasket && g.still > .3 ? .42 : 0; view.shut = damp(view.shut || 0, shut, 6, dt)
}
function glass(dt) {
  const s = view.mode === 'play' ? view.shut || 0 : 0, lid = (86 * s).toFixed(1), flash = (view.flash || 0).toFixed(3)
  if (ui.lid !== lid) { ui.lid = lid; ui.lidA.style.transform = `translateY(${(-104 + Number(lid)).toFixed(1)}%)`; ui.lidB.style.transform = `translateY(${(104 - Number(lid)).toFixed(1)}%)` }
  if (ui.flashO !== flash) { ui.flashO = flash; ui.flash.style.opacity = flash }
}

let spare = 0, frameDt = 0
const advance = seconds => { spare += seconds; while (spare > STEP * .5) { if (game.screen !== 'pause') { view.play?.(); game.simulate(STEP); if (player && view.mode === 'play' && game.mode !== 'tree') player.update(game,game.motionDt); view.t += STEP; if (view.mode === 'mug' && view.t >= 1.25 && !view.said) { view.said = true; audio.play('meow', .7) } live(STEP); follow(STEP); audio.now += STEP } spare -= STEP; frameDt += STEP } }
let moving = [] // the pieces of the cat, for the pass that keeps the picture steady
function draw() {
  prints.userData.update(game.tracks.marks)
  sit(); const dt = Math.min(.1, frameDt); frameDt = 0; if (view.mode === 'play' && game.ride && game.watchTree > 0 && (view.lurch = (view.lurch || 0) + dt) > LURCH) { view.mode = 'ride'; ride.start(game.treeHooks.aside, props.list.filter(o => o.gift).map(o => ({x: o.body.p.x, z: o.body.p.z, r: o.reach}))); cat.face.pupil = .82; aimWet(-.42, 1); lens.forget() } else if (view.mode === 'ride' && !(game.watchTree > 0)) { view.mode = 'play'; view.lurch = 0; lens.forget() } else if (!game.ride) view.lurch = 0
  if (game.cut > 0 && view.mode === 'play') { const s = portraitSpot(game.p, tree.group.position, tree.state.lean, camera.aspect < 1 ? .62 : .40, props.list.filter(o => o.gift).map(o => ({x: o.body.p.x, z: o.body.p.z, r: o.reach}))); if (s) game.put(s.x, s.z, s.yaw); view.mode = 'face'; lens.forget(); turnNow.x = turnNow.y = turnNow.z = 0; cat.face.pupil = .80; const f = facingTree(tmp2); aimWet(f.x, f.z) } else if (view.mode === 'face' && !(game.cut > 0)) { view.mode = 'play'; lens.forget(); aimWet(-.42, 1) } { const on = (view.mode === 'play' || view.mode === 'stare') && peering(); if (on !== (view.mode === 'stare') && view.mode !== 'face' && (on || view.mode === 'stare')) { view.mode = on ? 'stare' : 'play'; PEER.on = on; game.hold = false; lens.forget(); if (on) { turnNow.x = .5; turnNow.y = 0; turnNow.z = .1; cat.face.pupil = .84 } } } if ((view.mode === 'play' || view.mode === 'alibi') && (game.screen === 'play' && !!game.ending?.innocent && game.ending.t > 1.3) !== (view.mode === 'alibi')) { view.mode = view.mode === 'play' ? 'alibi' : 'play'; view.a = 0; lens.forget(); if (view.mode === 'alibi') { cat.lids.open.value = 0; cat.lids.wink.value = 1; turnNow.x = .16; turnNow.y = .10; turnNow.z = -.20; cat.face.pupil = .72; cat.face.gaze.set(-.4, .02, 1).normalize() } } dressSet(); tree.shine(); setLights(); look(dt); if (!view.alone && view.dawn < 1) view.dawn = Math.min(1, view.dawn + dt / 1.6); showPaws(); showSelf(); showPlayer(dt); if (FILM) window.cat3?.after?.(); props.look.catAt.value.copy(view.mode === 'play' ? camera.position : tmp.copy(HEAD).multiplyScalar(.01).add(root.position)); props.draw(); cat.seat(); portraitHead?.sync(chasing); scene.updateMatrixWorld(); if (cat.head) cat.before(chasing ? portraitHead.head : cat.head)
  turn.value++; furScreen.value.set(...lens.size()); hud(dt); glass(dt); if (!view.alone && view.mode !== 'menu' && view.mode !== 'stare' && !(phone && view.mode === 'mug' && view.t > .5 && turn.value % 8)) mirror(); lens.render({time: game.time, pieces: chasing ? playerPieces : moving, near: aim.near, far: aim.far, aperture: aim.aperture, exposure: aim.exposure, corners: view.mode !== 'mug', mist: view.alone ? 0 : view.mode === 'play' || view.mode === 'stare' ? .7 : .5})
}

// --- hands ---
function lock() { try { $('#world').requestPointerLock?.()?.catch?.(() => {}) } catch {} }
const isPlay = () => game.screen === 'play', stop = () => { if (isPlay()) { game.press('paw', false); game.way(0, 0); game.fast=false; keys.clear(); setScreen('pause'); if (document.pointerLockElement) document.exitPointerLock() } }, resume = () => { setScreen('play'); if (!coarse) lock() }, keys = new Set()
const soundButton = on => { $('#sound').setAttribute('aria-pressed', on); $('#sound').setAttribute('aria-label', on ? 'Turn sound off' : 'Turn sound on') }
const steer = () => { game.fast = keys.has('ShiftLeft') || keys.has('ShiftRight'); const k = (a, b) => keys.has(a) || keys.has(b) ? 1 : 0; game.way(k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'), k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown')) }
soundButton(audio.on)
const mute = () => soundButton(audio.toggle())
addEventListener('keydown', e => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && isPlay()) e.preventDefault(); if (e.repeat) return; keys.add(e.code); audio.wake()
  if (e.code === 'KeyM') mute(); else if (e.code === 'KeyP' || e.code === 'Escape') { if (isPlay()) stop(); else if (game.screen === 'pause') resume() } else if (e.code === 'KeyR' && ['play', 'pause', 'over'].includes(game.screen)) begin()
  else if (isPlay() && e.code === 'KeyC') { cameraView = 0; game.centerCamera(); lens.forget() }
  else if (isPlay() && e.code === 'KeyV') cameraView = (cameraView+1)%3
  else if (isPlay()) { if (e.code === 'Space') game.press('jump'); else if (e.code === 'KeyE' || e.code === 'KeyF') game.press('paw'); else steer() }
  else if ((e.code === 'Enter' || e.code === 'Space') && (game.screen === 'menu' || game.screen === 'over') && !document.activeElement?.matches('button')) { e.preventDefault(); begin() }
})
addEventListener('keyup', e => { keys.delete(e.code); if (isPlay()) { if (e.code === 'KeyE' || e.code === 'KeyF') game.press('paw', false); else if (e.code !== 'Space') steer() } })
addEventListener('blur', () => { if (!FILM) stop() })
document.addEventListener('visibilitychange', () => {
  hidden = document.hidden
  if (hidden) { stopLoop(); if (!FILM) stop() }
  else { pauseDirty = true; startLoop() }
})
addEventListener('pagehide', () => { hidden = true; stopLoop(); if (!FILM) stop(); audio.sleep(true) })
addEventListener('pageshow', () => { hidden = document.hidden; if (!hidden) { pauseDirty = true; startLoop(); if (game.screen !== 'pause') audio.sleep(false) } })
addEventListener('resize', () => { if (game.screen === 'pause') { pauseDirty = true; startLoop() } })
renderer.domElement.addEventListener('webglcontextlost', e => {
  e.preventDefault(); contextLost = true; stopLoop(); if (!FILM && isPlay()) stop(); audio.sleep(true)
})
renderer.domElement.addEventListener('webglcontextrestored', () => {
  contextLost = false; lens.forget(); sat = ''; moonFor = ''; photograph = null; envTarget = null
  const reloading = room.reload(true)
  if (!view.alone) survey()
  reloading.then(t => { if (t && !contextLost && !view.alone) { survey(); moonFor = ''; if (game.screen === 'pause') { pauseDirty = true; startLoop() } } })
  pauseDirty = true; if (!FILM && !hidden) startLoop()
  if (!hidden && game.screen !== 'pause') audio.sleep(false)
})
document.addEventListener('pointerlockchange', () => { view.locked = !!document.pointerLockElement; if (!view.locked && view.hadLock && isPlay()) stop(); view.hadLock = view.locked })
let drag = null
function petAt(e) {
  if (game.screen !== 'menu' || view.study !== undefined || !cat.head) return
  const canvas = $('#world')
  const at = act.t < 5 && touchHead(camera, cat.head, {
    x: e.clientX / innerWidth * 2 - 1, y: 1 - e.clientY / innerHeight * 2
  })
  canvas.classList.toggle('pet', !!at)
  if (e.type === 'pointerdown' && e.button === 0 && at) {
    audio.wake()
    if (pet.stroke(e.pointerId, at)) audio.play('purr', .44, 1.3)
  } else if (pet.id === e.pointerId) pet.stroke(e.pointerId, at)
}
// On a narrow screen the transparent middle of the menu covers the cat.
for (const event of ['pointerdown', 'pointermove']) addEventListener(event, e => {
  if (pet.id === e.pointerId || e.target === $('#world') || e.target === $('#menu')) petAt(e)
})
for (const event of ['pointerup', 'pointercancel', 'pointerout']) addEventListener(event, e => {
  if (pet.id === e.pointerId && !e.relatedTarget) pet.stroke(e.pointerId, null)
})
addEventListener('blur', () => pet.stroke(pet.id, null))
addEventListener('pointermove', e => {
  point.x = e.clientX / innerWidth * 2 - 1; point.y = e.clientY / innerHeight * 2 - 1; point.at = game.real; if (!isPlay()) return
  if (drag?.id === e.pointerId || document.pointerLockElement && Math.hypot(e.movementX, e.movementY) > 2) cameraView = 0
  if (document.pointerLockElement) { if (Math.abs(e.movementX) < 150 && Math.abs(e.movementY) < 150) game.look(e.movementX * .0023, e.movementY * .0023) } // some browsers report one huge jump when they take the mouse
  else if (drag && drag.id === e.pointerId) { game.look((e.clientX - drag.x) * (coarse ? .0062 : .004), (e.clientY - drag.y) * (coarse ? .0062 : .004)); drag.x = e.clientX; drag.y = e.clientY }
})
$('#world').addEventListener('pointerdown', e => { audio.wake(); if (!isPlay()) return; if (coarse) { drag = {id: e.pointerId, x: e.clientX, y: e.clientY}; return } if (!document.pointerLockElement) { lock(); drag = {id: e.pointerId, x: e.clientX, y: e.clientY} } game.press('paw') })
for (const k of ['pointerup', 'pointercancel']) addEventListener(k, e => { if (drag?.id === e.pointerId) drag = null; if (!coarse) game.press('paw', false) })
const pad = $('#stick'), nub = pad.firstElementChild, tilt = e => { const r = pad.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / 44, y = -(e.clientY - r.top - r.height / 2) / 44; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l } game.way(x, y); nub.style.transform = `translate(${x * 34}px,${-y * 34}px)` }
pad.addEventListener('pointerdown', e => { pad.setPointerCapture(e.pointerId); tilt(e) }); pad.addEventListener('pointermove', e => { if (pad.hasPointerCapture(e.pointerId)) tilt(e) }); pad.addEventListener('lostpointercapture', () => { game.way(0, 0); nub.style.transform = '' })
$('#bPaw').addEventListener('pointerdown', e => { e.preventDefault(); $('#bPaw').setPointerCapture(e.pointerId); $('#bPaw').classList.add('down'); game.press('paw') }); $('#bPaw').addEventListener('lostpointercapture', () => { $('#bPaw').classList.remove('down'); game.press('paw', false) }); $('#bJump').addEventListener('pointerdown', e => { e.preventDefault(); game.press('jump') })
$('#maker').onclick = e => { if (window.OWA?.open?.($('#maker').href)) e.preventDefault() }
$('#play').onclick = begin; $('#again').onclick = begin; $('#restart').onclick = begin; $('#resume').onclick = resume; $('#pause').onclick = stop; $('#sound').onclick = mute
// The sandbox this runs in may not start downloads, so the picture is shown as a picture: any browser can save that.
// It is drawn again for the purpose, upright, without buttons, signed, and never in the middle of a blink.
$('#save').onclick = async () => {
  const w = 1080, h = 1350, c = document.createElement('canvas'), x = c.getContext('2d'); c.width = w; c.height = h; view.photo = true; cat.lids.open.value = game.ending?.innocent === false ? .56 : 1; lens.hold(w, h); for (let i = 0; i < 10; i++) draw(); x.drawImage($('#world'), 0, 0, w, h); view.photo = false; lens.release(); draw()
  const g = x.createLinearGradient(0, h - 200, 0, h); g.addColorStop(0, '#05070c00'); g.addColorStop(1, '#05070ce0'); x.fillStyle = g; x.fillRect(0, h - 200, w, 200); x.textBaseline = 'alphabetic'; x.fillStyle = '#fff6e6'; x.font = '800 64px Fraunces'; x.fillText('Cat', 48, h - 48); const l = x.measureText('Cat ').width; x.fillStyle = '#ffd98a'; x.font = 'italic 600 64px Fraunces'; x.fillText('Simulator', 48 + l, h - 48); x.fillStyle = '#fff6e6d9'; x.font = '700 28px Barlow'; x.textAlign = 'right'; x.fillText('openwebarcade.com/games/cat-simulator', w - 48, h - 48)
  $('#photo img').src = c.toDataURL('image/jpeg', .92); $('#photo').hidden = false
}
$('#shut').onclick = () => { $('#photo').hidden = true }

// --- opening ---
let last = 0, rafId = 0, started = false, hidden = document.hidden, contextLost = false, pauseDirty = false
let frames = 0, busy = false
const stopLoop = () => { if (rafId) { cancelAnimationFrame(rafId); rafId = 0 } }
const startLoop = () => {
  if (FILM || !started || rafId || hidden || contextLost) return
  if (game.screen === 'pause' && !pauseDirty) return
  last = performance.now()
  rafId = requestAnimationFrame(loop)
}
const loop = now => {
  rafId = 0
  if (hidden || contextLost) return
  const ms = now - last; last = now
  if (game.screen === 'pause') {
    if (pauseDirty) { pauseDirty = false; draw() }
    return
  }
  rafId = requestAnimationFrame(loop)
  advance(Math.min(.05, ms / 1000)); draw(); frames++; for (let i = waitFrames.length - 1; i >= 0; i--) { const w = waitFrames[i]; progress.at('awake', frames / w.n); if (frames >= w.n) { waitFrames.splice(i, 1); w.r() } } if (!busy) lens.adapt(ms); if (!busy && view.mode === 'menu') develop()
}
const progress = createProgress(n => { say('#percent', `${n}%`); $('#wait').style.setProperty('--done', n / 100); $('#wait').setAttribute('aria-valuenow', n) })
const waitFrames = [], soon = n => frames >= n ? Promise.resolve() : new Promise(r => { progress.at('awake', frames / n); waitFrames.push({n, r}) })
// The cat needs less than a second to grow and few shaders, so it is there first, alone in the dark. Behind it the room
// is made ready, and then the lamps on the tree come up.
const start = () => { if (!FILM && !started) { started = true; startLoop() } }
const ready = (async () => {
  const mark = n => { (window.marks ??= []).push([n, Math.round(performance.now())]) }, later = [room.group, tree.group, tree.foot, props.group, festive.group, mug.group, paws, prints]
  await pause(); await cat.make(); root.add(cat.body, cat.head); cat.fur = []; root.traverse(o => { if (o.userData.dye) cat.fur.push(o) }); { const c = cat.curl; c.position.set(BASKET.x, 0, BASKET.z); c.rotation.y = Math.atan2(CURL.x, CURL.z); c.scale.setScalar(.01); c.visible = false; scene.add(c); cat.fur.push(...c.userData.fur) } cat.head.add(mug.strip); paws.add(...cat.paws, ...cat.hind); moving = pieces(cat); self.add(cat.vibrissae); cat.vibrissae.material.uniforms.fade.value = .62; cat.vibrissae.material.depthWrite = false; scene.add(cat.shade); cat.shade.visible = false; paws.traverse(o => { if (o.isMesh) o.castShadow = false }); wear(COATS[coat] ? coat : 'orange'); game.reset(); mark('cat'); progress.at('cat')
  const dim = new T.Scene(), pm = new T.PMREMGenerator(renderer); dim.background = new T.Color(.03, .035, .05); envTarget = pm.fromScene(dim, 0, .1, 10, {size: 128}); scene.environment = envTarget.texture; scene.environmentIntensity = .55; pm.dispose(); wetCam.update(renderer, dim); cat.E.wet.value = room.shine.scenery.value = wetCube.texture; props.look.scenery.value = cube.texture
  // Until the room is there, the table under its paws is only a shade, with a little of the fire on the far edge.
  const {x0, x1, z0, z1, y} = PERCHES.table, ledge = new T.Mesh(new T.BoxGeometry(x1 - x0, .035, z1 - z0, 1, 1, 12).translate((x0 + x1) / 2, y - .0175, (z0 + z1) / 2), new T.MeshBasicMaterial({vertexColors: true})); { const g = ledge.geometry, p = g.attributes.position, c = []; for (let i = 0; i < p.count; i++) { const k = ss(z0 + .26, z0, p.getZ(i)); c.push(.030 * k + .0012, .012 * k + .0012, .005 * k + .0016) } g.setAttribute('color', new T.Float32BufferAttribute(c, 3)) } scene.add(ledge)
  if (!FILM) cat.resetIdle(Date.now() % 1e9)
  menu(); later.forEach(o => { o.visible = false }); view.dawn = 0; await lens.warm(root, part => progress.at('cat shaders', part)); view.alone = true; mark('cat shaders'); start(); await pause()
  if (!FILM) await soon(26); busy = true // first the control for slow devices has its look, and the building that follows must not confuse it
  await Promise.all([
    Promise.all(['700 40px Barlow', '500 40px Barlow', '800 40px Fraunces'].map(f => document.fonts.load(f))).then(() => mug.chart()),
    biscuitsReady().then(() => progress.at('player', .2)),
    makePlayer().then(() => progress.at('player', .5))
  ])
  if (player) await lens.warm(player.cat, part => progress.at('player', .5 + part / 2), FILM ? null : pause)
  if (FILM) await room.photograph
  for (const [i, o] of later.entries()) await lens.warm(o, part => progress.at('room shaders', (i + part) / later.length), FILM ? null : pause); props.warmed(); mark('room shaders'); later.forEach(o => { o.visible = true }); mug.show(false); if (photograph) { room.hang(photograph); photograph = null } survey(); moonFor = ''; view.alone = false; ledge.removeFromParent(); ledge.geometry.dispose(); ledge.material.dispose(); mark('room'); progress.at('room'); { dog = await createDog({phone, tick: pause}); progress.at('dog', .7); dog.root.rotation.y = -.10; dog.root.visible = false; mug.group.add(dog.root); dog.root.visible = true; await lens.warm(dog.root, part => progress.at('dog', .7 + .3 * part)); dog.root.visible = false; dog.root.traverse(o => o.userData.thin?.(phone ? .45 : .6)) } mark('ready'); progress.at('dog'); busy = false; lens.anew(); $('#play').disabled = false; if (FILM) view.dawn = 1
})()

// --- the canonical shots ---
const place = (x, z, tx, ty, tz, perch) => { begin(); game.p.set(x, perch ? PERCHES[perch].y : 0, z); game.perch = perch || null; game.eyeAt(); const e = game.eye; game.yaw = Math.atan2(-(tx - e.x), -(tz - e.z)); game.bodyYaw = game.yaw; game.pitch = Math.atan2(ty - e.y, Math.hypot(tx - e.x, tz - e.z)); view.d = 0; view.follow = 0 }
const inTree = (h, ang, yaw, pitch) => { begin(); game.mode = 'tree'; game.h = h; game.ang = ang; game.yaw = yaw; game.pitch = pitch; game.eyeAt(); view.follow = 0 }
const granny = () => { inTree(1.45, Math.PI / 2, Math.PI, 0); const p = item('bauble2').body.p; game.yaw = Math.atan2(-(p.x - game.eye.x), -(p.z - game.eye.z)); game.pitch = Math.atan2(p.y - game.eye.y, Math.hypot(p.x - game.eye.x, p.z - game.eye.z)) + .06; game.press('paw') }
function item(id) { return props.all.find(o => o.id === id) }
const until = (f, most) => { for (let t = 0; t < most && !f(); t += STEP) advance(STEP) }
const crime = innocent => { begin(); for (const id of ['milk', 'vase', 'clock', 'laptop']) game.count(item(id)); for (const b of props.baubles.filter(b => b.special).slice(0, 3)) game.count(b); game.treeDown = true; game.count({name: 'The tree', price: 1250}); for (const id of ['milk', 'vase', 'clock']) props.smash(item(id), 4, random); tree.set(.34, .30, .2, .2); advance(4); game.ending = {innocent, t: 9}; game.total = innocent ? game.score * 2 : game.score; game.screen = 'over'; showMug(); advance(1.6) }
const shots = {
  tracks: {about: 'The evidence left on the floor', set() {
    place(.05, 1.02, .05, .04, 1.16)
    props.spill(V(.05, 0, 1.15), item('milk').spill, .25)
    advance(.45)
    game.press('up')
    advance(.78)
    game.press('up', false)
    advance(.32)
    game.yaw = 0
    game.pitch = -.63
    advance(.25)
  }},
  groom: {about: 'A quick wash after knocking the bauble down', set() { advance(17) }},
  lick: {about: 'Over the nose', set() { advance(1.56) }},
  idle: {about: 'Watching the room before reaching for the bauble', set() { view.idle = true; perform(0) }},
  menu: {about: 'What a stranger sees first', set() { advance(2.2) }},
  start: {about: 'The first second of a round', set() { begin(); advance(.6) }},
  room: {about: 'The room from the floor', set() { place(.35, 1.55, -1.0, .75, -1.4); advance(.6) }},
  reach: {about: 'The paw touches the milk', set() { place(.52, .04, .225, .50, -.17, 'table'); game.press('paw'); advance(1.5) }},
  tip: {about: 'Half over the edge', set() { place(.50, .02, .225, .50, -.17, 'table'); game.press('paw'); const m = item('milk').body; until(() => m.p.y < .47, 6) }},
  bauble: {about: 'Up in the tree, the paw on grandmother’s bauble', set() { granny(); advance(1.1) }},
  'slow-fall': {about: 'It is on its way down, with its numbers', set() { granny(); advance(.9); game.press('paw', false); const m = item('bauble2').body; until(() => m.p.y < .95, 9) }},
  shatter: {about: 'It meets the floor', set() { shots['slow-fall'].set(); until(() => item('bauble2').broken, 6); advance(.5) }},
  'menu-act': {about: 'What the cat does if you wait', set() { advance(4.6) }},
  mantel: {about: 'Work: the fireplace', set() { place(1.1, -.1, 2.7, 1.1, -.45, 'table'); advance(.4) }},
  mirror: {about: 'Work: the cat in the glass', set() { const b = props.baubles[view.pick ?? 0], a = Math.atan2(b.hook.z, b.hook.x); inTree(b.hook.y - .05, a, 0, 0); const p = b.body.p; game.yaw = Math.atan2(-(p.x - game.eye.x), -(p.z - game.eye.z)); game.pitch = Math.atan2(p.y - game.eye.y, Math.hypot(p.x - game.eye.x, p.z - game.eye.z)); view.zoomed = true; advance(1) }},
  'inside-tree': {about: 'Up in the tree', set() { inTree(1.45, Math.PI / 2, Math.PI, 0); const p = item('bauble2').body.p; game.yaw = Math.atan2(-(p.x - game.eye.x), -(p.z - game.eye.z)) + .22; game.pitch = Math.atan2(p.y - game.eye.y, Math.hypot(p.x - game.eye.x, p.z - game.eye.z)) + .04; advance(1) }},
  'tree-goes': {about: 'The tree falls', set() { place(.78, -.22, -1.0, .9, -1.2, 'table'); tree.set(.15, .19, .8, 1.0); advance(1.5) }},
  'walk-clip': {about: 'The film: over the floor, onto the table, to the glass', set() {
    place(.46, 1.72, .46, .1, 1.4); const to = {yaw: .1, pitch: -.8}, look = (yaw, pitch) => { to.yaw = yaw; to.pitch = pitch }; Object.assign(game, to); advance(.3); let t = 0
    const cues = [[0, () => game.press('up')], [.72, () => look(-.02, .12)], [.92, () => game.press('up', false)], [1.3, () => game.press('jump')], [1.65, () => look(.5, -.7)], [1.95, () => { const m = item('milk').body.p; look(Math.atan2(game.p.x - m.x, game.p.z - m.z), -.58) }], [2.7, () => game.press('paw')]]
    view.play = () => { t += STEP; while (cues[0]?.[0] <= t) cues.shift()[1](); game.yaw = damp(game.yaw, to.yaw, 5, STEP); game.pitch = damp(game.pitch, to.pitch, 6, STEP) }
  }},
  'push-clip': {about: 'The slow push, from the first reach to the floor', set() { place(.52, .04, .225, .50, -.17, 'table'); game.press('paw') }},
  stare: {about: 'What the thing sees on its way down', set() { shots['push-clip'].set(); until(() => game.watch, 9); for (let i = 0; i < 60 && view.mode !== 'stare'; i++) { advance(STEP * 4); draw() } advance(.5) }},
  'tree-clip': {about: 'The whole fall, from the last swing to the dark', set() { place(.78, -.22, -1.0, .9, -1.2, 'table'); const m = item('milk'); m.broken = m.counted = true; m.object.visible = false; m.body.p.y = -3; tree.set(.03, .04, 1.1, 1.35) }},
  ride: {about: 'The tree goes with the cat in it', set() { inTree(1.4, Math.PI / 2, Math.PI - .7, -.1); tree.set(.12, .15, .9, 1.2); for (let i = 0; i < 80 && view.mode !== 'ride'; i++) { advance(.05); draw() } advance(1.1) }},
  'ride-clip': {about: 'The film: the whole ride, with only the cookies left on the table', set() { inTree(1.4, Math.PI / 2, Math.PI - .7, -.1); for (const id of ['milk', 'laptop', 'remote', 'globe']) { const o = item(id); o.broken = o.counted = true; o.object.visible = false; o.body.p.y = -3 } tree.set(.12, .15, .9, 1.2); ride.back = camera.aspect < 1 ? 1.75 : 1.32; for (let i = 0; i < 200 && view.mode !== 'ride'; i++) { advance(STEP * 3); draw() } }},
  reaction: {about: 'It has seen what it has done', set() { shots['tree-clip'].set(); until(() => game.cut > 0, 12); advance(.8) }},
  alibi: {about: 'What the people at the door see', set() { place(BASKET.x, BASKET.z, DOOR.x, .7, 2.6); game.count(item('vase')); game.wake('noise'); until(() => game.ending?.innocent, 9); until(() => game.ending.t > 1.32, 3); draw() }},
  innocent: {about: 'In the basket, somebody at the door', set() { place(BASKET.x, BASKET.z, DOOR.x, .7, 2.6); game.count(item('vase')); game.wake('noise'); advance(4.6) }},
  caught: {about: 'Somebody is standing in the door', set() { place(.2, .6, DOOR.x, .7, 2.6); game.count(item('milk')); game.wake('noise'); game.alarm = .05; advance(1.6) }},
  mugshot: {about: 'The end screen', set() { crime(true) }},
  ...Object.fromEntries(['grey', 'tuxedo', 'calico', 'tortie', 'siamese', 'white'].map(k => ['coat-' + k, {about: 'Work: another coat', set() { wear(k); advance(2.2) }}])),
  guilty: {about: 'The other end screen', set() { crime(false) }},
  'coat-black': {about: 'The menu with the black cat', set() { wear('black'); advance(2.2) }},
  face: {about: 'Work light: the face from the front', set() { view.study = 0; advance(1) }}, 'face-34': {about: 'Work light: three quarters', set() { view.study = -.6; advance(1) }}, eye: {about: 'Work light: one eye', set() { view.study = 0; view.close = true; advance(1) }}, 'eye-34': {about: 'Work light: one eye from the other side', set() { view.study = -.6; view.close = true; advance(1) }}, side: {about: 'Work light: from the side', set() { view.study = 1.45; advance(1) }}
}
film({ready, lens, advance, draw, press: (n, d) => game.press(n, d), look: (x, y = 0) => game.look(x, y), get bot() { return game.bot }, set bot(on) { game.bot = on },
  reset(seed) { spare = 0; frameDt = 0; audio.hush(false); audio.tense = 0; game.bot = false; game.real = 0; view = {mode: 'menu', t: 0, dawn: 1}; Object.assign(turnNow, {x: -.12, y: -.2, z: 0}); cat.resetIdle(seed); point.at = -9; if (cat.coat !== 'orange') wear('orange'); menu() },
  shots, state: () => ({screen: game.screen, score: game.score, left: +game.left.toFixed(1), noise: +game.noise.toFixed(0), phase: game.phase, mode: game.mode, bill: game.bill.length, tree: game.treeDown ? 'down' : +tree.state.angle.toFixed(2), x: +game.p.x.toFixed(2), z: +game.p.z.toFixed(2)}), sound: (name, seconds) => audio.offline(name, seconds), rewind: () => audio.rewind(), track: (from, seconds) => audio.track(from, seconds)})
if (FILM) window.cat3 = {game, player, tree, props, cat, view, wear, scene, lens, T, field, camera, aim, wrist, paws, ride, flex, leg, act, PEEK, selfie, renderer}
