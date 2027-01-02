import './style.css'
import * as T from 'three'
import {createLens} from './lens.js'
import {createAudio} from './audio.js'
import {FILM, film, random} from './film.js'
import {createCaustics, shared, TANK} from './water.js'
import {createTank, ground} from './tank.js'
import {createRoom, createSky} from './room.js'
import {createShrimp} from './shrimp.js'
import {createGlass} from './glass.js'
import {createPrey} from './prey.js'
import {createCat, catLight} from './cat.js'
import {createFx} from './fx.js'
import {createFinale} from './finale.js'
import {createHand} from './hand.js'
import {screen} from './strands.js'
import {strike} from './punch.js'
import {FACTS} from './facts.js'

const $ = s => document.querySelector(s), coarse = matchMedia('(pointer:coarse)').matches, STEP = coarse ? 1 / 60 : 1 / 120, {sin, cos, PI, abs, min, max, exp, hypot} = Math
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => min(b, max(a, x)), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x) }, near = (dt, k) => 1 - exp(-dt * k), turnTo = (a, b) => Math.atan2(sin(b - a), cos(b - a))
document.body.classList.toggle('coarse', coarse); document.body.classList.toggle('arcade', !!window.OWA)
const store = {get(k) { try { return localStorage.getItem(k) } catch { return null } }, set(k, v) { try { localStorage.setItem(k, v) } catch {} }}

const scene = new T.Scene(), camera = new T.PerspectiveCamera(38, 1, .05, 60), audio = createAudio()
const sun = new T.DirectionalLight('#eafff6', 6.4), sky = new T.HemisphereLight('#7fc4d0', '#7a5a38', .55)
sun.castShadow = true; sun.shadow.mapSize.setScalar(coarse ? 1024 : 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .004; const fill = new T.DirectionalLight('#dff4ff', 1), warm = new T.DirectionalLight('#ff9a4a', 1); scene.add(sun, sun.target, sky, fill, fill.target, warm, warm.target); scene.fog = new T.Fog('#000')
const lens = createLens($('#world'), scene, camera, {sun, samples: coarse ? 2 : 4, dpr: coarse ? 1.5 : 1.75, reach: 7, haze: [.50, .92, 1]}), caustics = createCaustics(lens.renderer, coarse ? 192 : 256)
let shield, demo = null, me, tank, room, glass, prey, cat, fx, fin, hand

const LAMP = V(3.0, 4.7, -1.9)
function lampFor(where) { // the tank has its lamp, the kitchen floor has another
  const c = sun.shadow.camera
  if (where === 'bowl') { sun.position.set(-2.6, 4.6, 2.4); sun.target.position.set(0, .4, 0); sun.color.set('#ffd9a8'); sun.intensity = 6.4; sky.color.set('#8a5a38'); sky.groundColor.set('#4a2412'); sky.intensity = .55; Object.assign(c, {left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: 1, far: 10}) }
  else { sun.position.copy(LAMP); sun.target.position.set(0, 0, 0); sun.color.set('#eafff6'); sun.intensity = 16; sky.color.set('#6fc0d0'); sky.groundColor.set('#6b4a2c'); sky.intensity = .20; Object.assign(c, {left: -3.9, right: 3.9, top: 3.4, bottom: -3.4, near: 1, far: 11.5}) }
  c.updateProjectionMatrix(); sun.updateMatrixWorld(); sun.target.updateMatrixWorld(); shared.sunDir.value.copy(sun.position).sub(sun.target.position).normalize()
}

const game = {screen: 'loading', set: '', time: 0, clock: 0, film: 0, punches: 0, fed: 0, snacks: 0, bot: false, facts: 0, first: 0, best: +(store.get('mantis-best') || 0)}
const p = {x: 0, y: 0, z: 0, vx: 0, vz: 0, turn: 0, yaw: 0, pitch: -.12, aimX: 0, aimY: .5, at: 0, cock: 0, holding: false, arm: 0, cool: 0, dart: 0, see: 0, seeing: false, push: V(), focus: 0}
const held = {}, stick = {x: 0, y: 0}, who = {pos: V(), eye: V()}
let blow = null, end = null, target = null

// ---- words
// One thing to read at a time. In slow motion only the numbers, after it only the joke, then a hint if there is one,
// and a fact when nobody is busy.
const hudEl = {toast: $('#toast'), hint: $('#hint'), note: $('#note'), noteKids: $('#note').children, panel: $('#panel'), slow: $('#slow'), tick: $('#tick'), spring: $('#spring'), springSvg: $('#spring svg'), springH2: $('#spring h2'), springB: $('#spring b'), time: $('#time'), count: $('#count'), vision: $('#vision'), reach: $('#reach'), aim: $('#aim'), menuTitle: $('#menu h1')}
const hudMem = {joking: false, hinting: false, hintHtml: '', telling: false, fact0: '', panelOn: false, tickOn: false, tickText: '', slowText: '', springOn: false, springH2: '', springPct: -1, springC: -1, time: '', count: '', vision: false, lefty: false, reachOn: false, reachW: '', reachT: '', aimOn: false, aimT: '', aimC: '', aimFar: false, aimWay: '', aimHot: false, aimFull: false}
let panelOn = false
const blowUi = {on: false, slow: '', tick: ''}
const words = {joke: 0, hint: null, hintT: 0, fact: null, factT: 0, factShown: null, idle: 0, told: {}, joking: false, hinting: false, telling: false}, show = (q, on) => $(q).classList.toggle('on', on)
const joke = (a, b = '', s = 1.9) => { hudEl.toast.innerHTML = a + (b ? `<small>${b}</small>` : ''); words.joke = s; panelOn = false }
const hint = (h, s = 5) => { words.hint = h; words.hintT = s }
const fact = f => { words.fact = f; words.factT = 6 }
function syncWords() {
  const j = !!words.joking, h = !!words.hinting, t = !!words.telling
  if (hudMem.joking !== j) { hudMem.joking = j; hudEl.toast.classList.toggle('on', j) }
  if (h && words.hint && hudMem.hintHtml !== words.hint) { hudMem.hintHtml = words.hint; hudEl.hint.innerHTML = words.hint }
  if (hudMem.hinting !== h) { hudMem.hinting = h; hudEl.hint.classList.toggle('on', h) }
  if (t && words.factShown && hudMem.fact0 !== words.factShown[0]) { hudMem.fact0 = words.factShown[0]; words.factShown.forEach((s, i) => { hudEl.noteKids[i].textContent = s }) }
  if (hudMem.telling !== t) { hudMem.telling = t; hudEl.note.classList.toggle('on', t) }
}
function quiet() { Object.assign(words, {joke: 0, hint: null, fact: null, factShown: null, idle: 0, told: {}, joking: false, hinting: false, telling: false}); panelOn = false; blowUi.on = false; syncWords(); ['#panel', '#spring', '#tick', '#vision'].forEach(q => show(q, false)); hudMem.panelOn = hudMem.springOn = hudMem.tickOn = hudMem.vision = false }
function speak(dt) {
  const busy = !!blow || p.holding || !!end || game.screen !== 'play'; if (words.joke > 0) words.joke -= dt; const joking = words.joke > 0 && !end && !p.holding && p.see < .4
  const aside = words.hint?.startsWith('Now') && (abs(turnTo(p.yaw, 0)) > 1.1 || target?.it); // only while the cat is in view and nothing else is in the ring
  if (words.hint && !busy && !joking && !aside && (words.hintT -= dt) <= 0) words.hint = null
  const hinting = !!words.hint && !aside && !blow && !end && !joking && p.see < .5
  words.idle = busy || joking || hinting || p.see > .3 ? 0 : words.idle + dt; const telling = !!words.fact && words.idle > .25
  words.factShown = telling ? words.fact : null
  if (telling && (words.factT -= dt) <= 0) words.fact = null
  words.joking = joking; words.hinting = hinting; words.telling = telling
}
// Nobody is hurt here, and nobody says the same thing twice in a round.
const LINES = {
  snail: ['Evicted!', 'The snail is fine. It is just furious.', 'It is staying with friends.', 'That was a rental.', 'It has started a petition.'],
  clam: ['Opened!', 'It had been shut since October.', 'You punch harder now.'],
  hermit: ['Evicted!', 'It was only borrowing that shell anyway.'], crab: ['Strike!', 'The crab will be writing a review.', 'It demands a rematch.', 'It meant to go that way.', 'Sideways, as always.'],
  castle: ['Castle taken', 'There was no king.'], sign: ['Sign ignored', 'You are not fishing.'], chest: ['Treasure!', 'All plastic.'], cracks: ['Cracked', 'Once more.', 'It is thinking about it.']
}
const line = kind => { const [head, ...l] = LINES[kind], n = words.told[kind] = (words.told[kind] ?? -1) + 1; joke(head, l[n] || '') }
const key = (a, b) => coarse ? `<b>${b}</b>` : `<b>${a}</b>`

let spare = 0, last = 0, rafId = 0, started = false, hidden = document.hidden, contextLost = false, pauseDirty = false
let tapeAt = 0
const stopLoop = () => { if (rafId) { cancelAnimationFrame(rafId); rafId = 0 } }
const startLoop = () => {
  if (FILM || !started || rafId || hidden || contextLost) return
  if (game.screen === 'pause' && !pauseDirty) return
  last = performance.now()
  rafId = requestAnimationFrame(loop)
}
function setScreen(name) {
  const was = game.screen; game.screen = name; document.body.dataset.screen = name; $('#hud').inert = name !== 'play'; $('#menu').inert = name !== 'menu'; $('#over').inert = name !== 'over'; $('#paused').inert = name !== 'pause'
  if (name === 'pause') { pauseDirty = true; startLoop() }
  else if (was === 'pause') { pauseDirty = false; startLoop() }
}
function stage(name) { // which of the three sets is lit
  if (game.set === name) return; game.set = name; const wet = name === 'tank', out = name === 'outside', bowl = name === 'bowl'
  tank.group.visible = prey.group.visible = !bowl; glass.group.visible = wet; fx.group.visible = wet; room.group.visible = !out; fin.outside.visible = out; fin.bowl.visible = bowl; hand.group.visible = false; cat.group.visible = true
  shared.wet.value = bowl ? 0 : 1; shared.boxMax.value.y = TANK.top; tank.top.visible = true; room.group.rotation.y = bowl ? PI : 0; room.group.position.set(0, bowl ? 7 : 0, 0); tank.group.visible && (prey.group.visible = !bowl); cat.st.free = bowl || out; cat.st.paw = 0; cat.group.rotation.y = bowl ? 0 : PI
  catLight.from.value.set(bowl ? -.5 : 0, bowl ? .7 : .25, bowl ? .8 : -1); catLight.sun.value.set(...(bowl ? [2.2, 1.7, 1.25] : [1.15, 1.3, 1.25])); catLight.rimFrom.value.set(-.55, .45, bowl ? -.8 : .8)
  lampFor(name); lens.forget()
}
function place(x, z, turn) { Object.assign(p, {x, z, y: ground(x, z), turn, yaw: turn, pitch: -.12, at: 0, aimX: x, aimY: .5, vx: 0, vz: 0, cock: 0, holding: false, cool: 0, dart: 0, see: 0, seeing: false, lift: 0}); p.push.set(0, 0, 0) }
function clear() { glass.reset(); prey.reset(); fx.reset(); blow = end = target = null; Object.assign(game, {clock: 0, glassT: 0, met: 0, punches: 0, fed: 0, snacks: 0, facts: 0, first: 0}); me.arms.forEach(a => { a.cock = a.swing = a.up = a.side = 0 }); Object.assign(me.st, {fists: 0, flick: 0, curl: 0, swim: 0, rear: .5, eat: 0, speed: 0, strafe: 0, turn: 0, both: 1}); Object.assign(cat.st, {near: 0, paw: 0, startle: 0, x: .9, y: 1.5, wide: .55, open: 0}); hand.reset(); fin.u.age.value = 0; quiet() }
// On the menu it stands behind a pane of glass, and it means it.
const MZ = -.55
function menu() { clear(); stage('tank'); place(.62, .28, PI + .52); me.st.rear = .75; cat.st.near = .75; cat.st.x = .74; cat.st.y = 1.52; prey.list.find(i => i.kind === 'crab').holder.position.set(1.75, ground(1.75, 1.2), 1.2); shield.reset(); shield.group.visible = true; demo = {t: 0, n: 0}; for (const [x, y, q] of [[.424, .384, .8]]) shield.hit(x, y, q, -9); setScreen('menu') }
function threaten(dt) { // cock, strike, hold, again
  const d = demo, a = me.arms[0], b = me.arms[1], T0 = 5.2; d.t += dt; const t = d.t % T0; me.st.fists = .42
  a.up = a.swing * .38; a.side = a.swing * .62; a.cock = 0; b.swing = 0; b.cock = .3; if (t < 3.2) a.swing = .93; else if (t < 4.9) { const q = smooth(3.2, 3.8, t); a.swing = .93 * (1 - q); a.cock = q } else { a.swing = .93 * smooth(4.9, 5.0, t); a.cock = 1 - a.swing }
  if (t > 3.2 && d.last <= 3.2) audio.play('cock'); if (t > 4.88 && d.last <= 4.88) audio.play('swing'); if (t > 4.98 && d.last < 4.98) { audio.play('glass', [.6, 1]); audio.play('collapse', .4); me.heel(0, tmp); if (d.n++ < 4) shield.hit(.424 + (random() - .5) * .03, .384 + (random() - .5) * .03, .5 + .25 * d.n, game.film, 7); fx.st.at.copy(tmp).setZ(MZ + .03); fx.st.flash = .045; fx.st.ring = .02; fx.st.ringOn = .8; for (let i = 0; i < 9; i++) fx.add(tmp.x + (random() - .5) * .1, tmp.y + (random() - .5) * .1, MZ + .06, .006 + .012 * random(), (random() - .5) * 1.6, random(), random()) } d.last = t; fx.st.flash *= exp(-dt * 18); fx.st.ring += dt * 1.6; fx.st.ringOn *= exp(-dt * 5) }
function begin() {
  shield.group.visible = false; demo = null; arrive(); clear(); stage('tank'); place(-.1, -.55, .12); cut = true; cat.st.near = .15; setScreen('play'); game.time = 0; $('#left').style.width = '100%'; $('#percent').textContent = '100%'; hint(coarse ? 'Hold <b>Punch</b>, let go. The way out is by the cat' : 'Hold <b>Space</b>, let go to punch. <b>WASD</b> to the cat, that is the way out', 600); lens.forget(); if (!FILM && !coarse) try { $('#world').requestPointerLock?.()?.catch?.(() => {}) } catch {}
}
const pause = () => { if (game.screen === 'play' && !end) { setScreen('pause'); release(false); document.exitPointerLock?.() } }, resume = () => { if (game.screen === 'pause') { setScreen('play'); if (!coarse && !FILM) try { $('#world').requestPointerLock?.()?.catch?.(() => {}) } catch {} } }

// ---- the strike
const RUN = .015, ring = () => max(.5, .955 ** glass.state.joints) // a crack in glass runs 1,500 metres in a second, that is .015 decimetres in a millionth
const fwd = V(), tmp = V(), tmp2 = V(), glassTarget = {glass: true, pos: V(), hard: 1}, preyTarget = {it: null, pos: V(), hard: 1}
function findTarget() {
  if (p.at > .5) { const x = clamp(p.aimX, -TANK.x + .12, TANK.x - .12), y = clamp(p.aimY, .08, TANK.top - .2); glassTarget.pos.set(x, y, TANK.z - .02); return glassTarget }
  let best = null, score = 9; fwd.set(sin(p.yaw), 0, cos(p.yaw)); const hx = p.x + fwd.x * .45, hz = p.z + fwd.z * .45
  for (const it of prey.list) { if (it.broken || it.fled > 0) continue; const dx = it.pos.x - hx, dz = it.pos.z - hz, d = hypot(dx, dz), c = (dx * fwd.x + dz * fwd.z) / (d || 1); if (d > .95 + it.r || c < .15 && d > .35) continue; const s = d + (1 - c) * .6; if (s < score) { score = s; best = it } }
  if (best) { tmp.set(p.x, 0, p.z).sub(best.pos).setY(0).normalize(); preyTarget.it = best; preyTarget.pos.copy(best.pos).addScaledVector(tmp, best.r * .62); preyTarget.hard = best.hard; return preyTarget }
  return null
}
function cock() { if (game.screen !== 'play' || end || blow || p.cool > 0 || p.holding) return; p.holding = true; p.arm = (p.arm + 1) % 2; audio.play('cock') }
function release(go = true) {
  if (!p.holding) return; p.holding = false; if (!go || end) return
  const power = clamp(p.cock), found = findTarget(), t = found ? {...found, pos: found.pos.clone()} : null, nums = strike(power, game.fed, t ? t.hard : .4), face = t && !t.glass ? Math.atan2(t.pos.x - p.x, t.pos.z - p.z) : p.at > .5 ? p.turn : p.yaw
  if (t && !t.glass) p.turn = face
  const contact = t ? t.pos.clone() : V(p.x + sin(face) * .95, p.y + .30, p.z + cos(face) * .95), k = game.punches < 2 ? 1 : game.punches < 5 ? .74 : .52, dir = V(sin(face), 0, cos(face)); const roomy = q => { const x = contact.x - dir.z * q * 1.1, z = contact.z + dir.x * q * 1.1; return abs(x) < TANK.x - .15 && abs(z) < TANK.z - .1 && !tank.rocks.some(r => hypot(r.x - x, r.z - z) < r.r + .15) && !prey.list.some(i => i.walker && !i.broken && hypot(i.holder.position.x - (x + contact.x) / 2, i.holder.position.z - (z + contact.z) / 2) < .55) }, s = roomy(-1) || !roomy(1) ? -1 : 1; p.arm = s < 0 ? 1 : 0; me.arms[1 - p.arm].cock = 0; game.punches++; words.hint = null; document.body.classList.add('striking')
  // where would the heel land if nothing moved? The body lunges by the difference.
  const a = me.arms[p.arm], keep = [a.cock, a.swing]; setBody(); a.cock = 0; a.swing = 1; me.st.wind = me.st.kick = 0; me.pose(1e-5); const lunge = contact.clone().sub(me.heel(p.arm, tmp)); lunge.clampLength(0, .95); [a.cock, a.swing] = keep
  blow = {t: 0, k, t0: .46 * k + .10, t1: .44 * k, t2: t && !t.glass ? (t.it.owner ? 1.75 : 1.1) * max(k, .75) : .72 * max(k, .62), power, target: t, contact, dir, nums, side: s, lunge, landed: false, shut: false, done: false, start: p.cock, out: !!t?.glass && glass.state.hits % 2 === 0}; if (blow.out) { cut = true; if (abs(contact.x) > .3) blow.side = -Math.sign(contact.x) }  audio.play('latch'); audio.play('swing'); hudEl.aim.classList.remove('on'); hudMem.aimOn = false
  $('#n-speed').textContent = Math.round(nums.kmh); hudEl.panel.classList.remove('all'); $('#n-g').textContent = (Math.round(nums.g / 10) * 10).toLocaleString('en') + ' g'; for (const q of ['force', 'second', 'gap']) $('#n-' + q).textContent = '–'; panelOn = true; hudEl.panel.classList.add('on'); hudMem.panelOn = true
}
function land() { // the club arrives
  const b = blow, {target: t, contact: c, nums: n, power} = b; b.landed = true; $('#n-force').textContent = t ? Math.round(n.force).toLocaleString('en') + ' N' : 'water'
  fx.st.at.copy(c); fx.st.flash = b.out ? .02 : .05; fx.st.seed = random() * 9; for (let i = 0; i < 10; i++) fx.add(c.x + (random() - .5) * .12, c.y + (random() - .5) * .12, c.z - b.dir.z * .05 + (random() - .5) * .1, .006 + .014 * random(), (random() - .5) * 1.4, random() * .6, (random() - .5) * 1.4)
  if (!t) { audio.play('hit', .4); return }
  if (t.glass) {
    const was = glass.state.damage, r = glass.hit(c.x, c.y, (.45 + .55 * power) * (1 + .5 * game.fed), game.glassT, RUN); b.result = r; audio.play('glass', [.45 + .32 * power, ring()]); if (r.kind === 'pops') audio.play('gush')
    // Cracks run a centimetre in about seven millionths of a second. The slow motion is slow enough to watch them.
    b.g0 = game.glassT; b.us = clamp(r.until - b.g0 + 8, 55, 170); if (r.joined) { const mx = (c.x + r.mate.x) / 2, my = (c.y + r.mate.y) / 2, off = q => hypot(q.x - mx, q.y - my); b.meet = r.met.reduce((q, m) => off(m) < off(q) ? m : q) } b.tc = r.joined ? 1.05 * max(b.k, .74) : .55 * max(b.k, .7); b.t1 = b.tc + .34 * b.k; if (r.kind === 'runs') audio.play('run'); if (was === 0) setTimeout(() => audio.play('meow'), 1200); cat.st.startle = was === 0 ? 1.6 : .7 + .5 * power
    if (r.left <= 0) b.last = true
  } else { b.result = {kind: t.it.kind === 'crab' ? 'bowled' : 'hit'}; audio.play('hit', .5 + .5 * power) }
}
function shut() { // the bubble falls in on itself and hits again
  const b = blow, {target: t, contact: c, nums: n, power} = b; b.shut = true; $('#panel').classList.add('all'); $('#n-second').textContent = Math.round(n.second).toLocaleString('en') + ' N'; $('#n-gap').textContent = Math.round(n.gap * 1e6) + ' µs'; fx.st.flash = b.out ? .30 : .42; fx.st.ring = .02; fx.st.ringOn = 1; audio.play('collapse', .28 + .46 * power)
  for (let i = 0; i < 16; i++) fx.add(c.x + (random() - .5) * .1, c.y + (random() - .5) * .1, c.z + (random() - .5) * .1, .004 + .012 * random(), (random() - .5) * 2.6, (random() - .2) * 1.6, (random() - .5) * 2.6)
  if (t?.glass) cat.st.flinch = 1 // the flash is right in front of its nose
  if (c.y - ground(c.x, c.z) < .5) fx.dust(c.x, ground(c.x, c.z) + .03, c.z, 5, .13 + .06 * power, b.dir.x * .3, b.dir.z * .3)
  if (!t || t.glass) { const r = b.result; if (t) { if (r.kind === 'pops') b.say = () => { cat.st.startle = 1.5; cat.st.blink = 1.6; joke('Pop!', 'That one was loose.', 1.3) }; else if (r.joined && !game.met++) b.say = () => joke('They meet!', 'Two breaks, one long crack.', 1.8); else if (r.kind === 'runs') b.say = () => joke('It runs!', '', 1) } return }
  const it = t.it, what = prey.hit(it, c, b.dir, power); b.result.kind = what
  if (what === 'breaks') { audio.play('shell'); if (it.food) { game.snacks++; game.fed = min(1, game.snacks / 4); audio.play('snack'); me.st.eat = 1 } }
  b.say = () => line(what === 'breaks' ? it.kind : what === 'bowled' ? 'crab' : 'cracks')
}
function runBlow(dt) { // dt is film time. Gives back how fast the world outside the strike goes.
  const b = blow, a = me.arms[p.arm]; b.t += dt; const {t, t0, t1, t2} = b, n = b.nums
  const f = clamp((t - .10) / (t0 - .10)); a.swing = f ** 2.4; a.cock = 1 - f * .6; { const q = max(0, t - t0); me.st.jolt = b.landed ? exp(-q * 4.2) * (.35 + .65 * b.power) * (b.target ? 1 : .4) : 0; me.st.joltAt = q } a.out = 0
  { const u = clamp(t / t0), q = clamp((t - t0) / .42); me.st.wind = b.landed ? 0 : (.55 * b.start + .45 * smooth(0, .3, u)) * (1 - smooth(.42, .92, u)); me.st.kick = b.landed && b.target ? sin(q ** .55 * PI) * (.5 + .5 * b.power) : 0 }
  if (!b.landed && t >= t0) land()
  const early = b.tc && t < t0 + b.tc, share = b.tc ? min(.6, b.us * 1e-6 / n.gap) : 0, g = !b.tc ? clamp((t - t0) / t1) : early ? max(0, t - t0) / b.tc * share : clamp(share + (1 - share) * (t - t0 - b.tc) / (b.t1 - b.tc)); if (early && b.landed) game.glassT = b.g0 + b.us * (t - t0) / b.tc
  if (b.landed) { fx.cav.visible = !b.shut; const grow = g < .62 ? sin(g / .62 * PI / 2) ** .7 : cos((g - .62) / .38 * PI / 2) ** .7; fx.bu.size.value = max(.001, n.radius * 10 * 4.6 * grow); fx.bu.wild.value = b.power * 3 + g * 1.7; fx.bu.dirn.value.copy(b.dir); fx.cav.position.copy(b.contact).addScaledVector(b.dir, -.02); fx.bu.heat.value = smooth(.93, 1, g); if (!b.shut && g >= 1) shut() }
  const real = t < t0 ? n.flight / (t0 - .10) : t < t0 + b.t1 ? !b.tc ? n.gap / t1 : early ? b.us * 1e-6 / b.tc : n.gap * (1 - share) / (b.t1 - b.tc) : 0, h = clamp((t - t0 - b.t1) / t2)
  blowUi.on = real > 0
  if (real) { blowUi.slow = `Slowed ${(Math.round(1 / real / 50) * 50).toLocaleString('en')} times`; blowUi.tick = t < t0 ? `${(f * n.flight * 1e3).toFixed(2)} ms` : `+ ${Math.round(g * n.gap * 1e6)} µs` }
  fx.st.flash *= exp(-dt * (b.shut ? 26 : 16)); if (b.shut) { fx.st.ring += dt * 2.2; fx.st.ringOn *= exp(-dt * 4.5); fx.cav.visible = false }
  if (h > .28 && b.say) { b.say(); b.say = null } if (h > 0) { a.swing = 1 - smooth(.35, 1, h); a.cock = .4 * (1 - h) }
  if (h >= 1) { a.swing = a.cock = 0; p.cool = .10; const was = b; blow = null; me.st.jolt = me.st.kick = 0; if (was.out) cut = true; document.body.classList.remove('striking'); game.panelT = 1.4; fx.cav.visible = false; blowUi.on = false; after(was) ; return 1 }
  return t < t0 + b.t1 ? .004 : mix(.35, 1, smooth(.35, .8, h))
}
function after(b) {
  if (b.last) return finish(b.contact)
  if (b.result && !b.result.quiet && (game.facts === 0 || game.punches % 3 === 1) && game.facts < FACTS.length) fact(FACTS[game.facts++])
  if (b.target?.glass && !game.first) { game.first = 1; hint(coarse ? 'Hold <b>Eyes</b>: see where the glass is weakest' : 'Hold <b>E</b> to see where the glass is weakest', 7) }
  else if (b.target?.it && !game.first) hint('Now break the glass, where the cat is', 9)
  $('#left').style.width = 100 * max(0, 1 - glass.state.damage) + '%'; $('#percent').textContent = Math.round(100 * max(0, 1 - glass.state.damage)) + '%'
  if (glass.state.damage > .48 && !hand.state.used) { hand.go(glass.state.hot || {x: 0, y: 1}); joke('Uh-oh', 'Somebody has duct tape.', 1.8) }
}

// ---- out
// The pieces for the last wave are worked out a little at a time while the glass gives way.
function work(e, bites) { e.job ??= glass.allPieces(); while (bites-- > 0 && !e.worked) { const r = e.job.next(); if (r.done) { e.worked = true; fin.breakInto(r.value) } } }
function finish(at) { end = {t: 0, stage: 0, at: at.clone(), time: game.clock}; release(false); audio.play('run'); $('#left').style.width = '0%'; $('#percent').textContent = '0%'; quiet(); show('#aim', false); hudMem.aimOn = false }
const BOWL = .30
function runEnd(dt) {
  const e = end; e.t += dt
  if (e.stage === 0) { if (e.more === 7 && e.t > .48) work(e, 3); { const q = e.at.x > 0 ? 0 : 1; me.arms[q].swing = .96 - .25 * smooth(.4, .85, e.t); me.arms[q].cock = me.arms[1 - q].swing = 0 } me.st.fists = 0; cat.st.startle = 1.5; cat.st.x = clamp(e.at.x + (e.at.x > 0 ? -1 : 1) * .95, -2.1, 2.1); cat.st.near = 1; if (e.more === undefined) { e.more = 0 } if (e.more < 7 && e.t > .15 + e.more * .05) { e.more++; glass.hit(e.at.x + (random() - .5) * 4, clamp(e.at.y + (random() - .5) * 2.4, .2, 3.2), .9, game.glassT, RUN) } if (e.t > .85) { e.stage = 1; e.t = 0; work(e, 999); stage('outside'); audio.play('burst'); setScreen('burst'); fin.u.blow.value.set(e.at.x, e.at.y) } return }
  if (e.stage === 1) { // seen from the sofa
    const t = e.t; fin.u.age.value = t < .18 ? .009 + t * .03 : .0144 + (t - .18) * .125 * (1 + .30 * t); const a = fin.u.age.value; shared.boxMax.value.y = max(-.1, TANK.top * (1 - a * 2.1)); tank.top.visible = a < .02
    if (t > 1.78) { e.stage = 2; e.t = 0; fin.u.age.value = 0; stage('bowl'); audio.play('drip'); me.st.fists = 0; Object.assign(p, {x: .02, y: .40, z: .30, turn: -.12}); me.st.rear = 1; me.st.curl = 1; score(e.time) } return }
  // It cannot stop. Every few seconds a jab at whoever is looking, and Biscuit wishes for a fish.
  if (e.stage === 3) { const q = (e.t - 4.2) % 3.4, two = Math.floor((e.t - 4.2) / 3.4) % 3 === 2, jab = u => u < 0 ? 0 : smooth(0, .07, u) * (1 - smooth(.16, .5, u)); if (e.t > 4.2) { const a = me.arms[0], b = me.arms[1]; a.swing = .92 * jab(q - .45); b.swing = two ? .92 * jab(q - .80) : 0; a.cock = smooth(0, .4, q) * (1 - smooth(.45, .5, q)); a.side = .55 * a.swing; a.up = .5 * a.swing; b.side = .55 * b.swing; b.up = .5 * b.swing; me.st.wind = .8 * a.cock; me.st.kick = -2.4 * max(jab(q - .45), b.swing); if (q > .5 && e.jabs !== Math.floor((e.t - 4.2) / 3.4)) { e.jabs = Math.floor((e.t - 4.2) / 3.4); cat.st.flinch = 1; cat.st.startle = .75; audio.play('drip') } } }
  me.st.fists = smooth(2.1, 3.5, e.t); if (e.stage === 2 && e.t > 3.0) { e.stage = 3; setScreen('over'); audio.play('win'); setTimeout(() => {}, 0) }
}
function score(t) {
  const s = Math.round(t * 10) / 10, best = !game.best || s < game.best; if (best) { game.best = s; store.set('mantis-best', s) }
  $('#o-time').textContent = s.toFixed(1) + ' s'; const title = s < 22 ? 'Heavyweight champion of the living room' : s < 32 ? 'Contender' : s < 45 ? 'Promising young thug' : s < 70 ? 'Slow but furious' : 'Thoughtful puncher'; game.title = title; $('#o-line').textContent = 'Out in'; $('#o-rank').textContent = title; $('#o-sub').textContent = `${game.punches} punches, ${game.snacks} ${game.snacks === 1 ? 'neighbour' : 'neighbours'} evicted.`; $('#o-best').classList.remove('pick'); $('#o-best').textContent = best ? 'Your best yet.' : `Your best: ${game.best.toFixed(1)} s`
  if (!FILM) try { if (window.OWA?.score?.(Math.round(s * 1000), {unit: 'ms', board: 'breakout'})) $('#o-best').textContent += ' Your time goes on the board.' } catch {}
}

// ---- one small step of time
const tallNow = () => camera.aspect < 1
function setBody() { me.root.position.set(p.x + p.push.x, p.y + p.push.y, p.z + p.push.z); me.root.rotation.set(-p.lift || 0, p.turn, 0, 'YXZ') }
function simulate(dt) {
  game.time += dt; const play = game.screen === 'play'; let warp = 1
  if (game.bot && play && !end) bot(dt)
  if (blow) warp = runBlow(dt); if (end) runEnd(dt)
  const w = dt * warp; game.film += blow && blow.landed ? dt * max(warp, .22) : dt * max(warp, .22); if (play && !end) game.clock += w
  speak(dt); if (!blow && game.panelT > 0 && (game.panelT -= dt) <= 0) panelOn = false
  if (play && !blow && !end) walk(w)
  if (blow) { const f = clamp(blow.t / blow.t0), back = 1 - smooth(.3, 1, clamp((blow.t - blow.t0 - blow.t1) / blow.t2)); p.push.copy(blow.lunge).multiplyScalar(f ** 1.8 * (blow.landed ? back : 1)) } else p.push.multiplyScalar(exp(-dt * 12))
  p.see += ((p.seeing && play ? 1 : 0) - p.see) * near(dt, 9); shared.polar.value = p.see
  const bowl = game.set === 'bowl', out = game.set === 'outside'
  if (out) { const a = fin.u.age.value, ride = 18.5 * a * 1.02; me.root.position.set(mix(clamp(end.at.x, -1.4, 1.4), tallNow() ? .3 : 1.22, smooth(0, .27, a)), 1.15 + a * 3.6 - 12.5 * a * a, 1.75 + ride * 1.05); fin.u.hero.value.copy(me.root.position).add(tmp.set(0, .25, .4)); me.root.rotation.set(.10 + a * .5, .20 + a * 1.5, sin(end.t * 4) * .22, 'YXZ'); me.st.fists = 1; me.arms[0].swing = smooth(.02, .12, a) * .97; me.arms[0].cock = 0; me.arms[1].swing = smooth(.10, .28, a) * .35; me.st.swim = 1; me.st.rear = .15; me.st.both = 1; me.st.gaze.copy(camera.position) }
  else { if (bowl) me.st.swim = 0; setBody() }
  // eyes on whatever counts
  if (game.screen === 'menu' || bowl || game.screen === 'over') { if (FILM) cameraFor(dt); me.st.gaze.copy(bowl && end && end.t < 2 ? tmp.set(0, 2.2, -1) : camera.position); me.st.both = bowl || game.portrait ? 1 : smooth(-.25, .1, sin(game.time * .55 + 1.2)) }
  else if (out) {} else if (blow || p.holding) { me.st.gaze.copy(blow ? blow.contact : target ? target.pos : tmp.set(p.x + sin(p.yaw) * 2, .3, p.z + cos(p.yaw) * 2)); me.st.both = 1 } else me.st.both *= exp(-dt * 2)
  if (demo && game.screen === 'menu' && !game.portrait) threaten(dt); me.st.eat *= exp(-w * .8); me.pose(blow ? dt * max(.02, warp) : dt); me.root.getWorldPosition(who.pos); me.head.getWorldPosition(who.eye); who.eye.y += .1
  // the cat follows the noise
  const c = cat.st; c.gaze.copy(who.eye); if (bowl) catAtBowl() ; else if (play) { c.x = clamp(p.x * .75 + .5, -2.1, 2.1); c.y = 1.35 + .35 * smooth(.4, 2, p.y); c.near = clamp(.15 + glass.state.damage * 1.1); c.wide = .74 + .24 * glass.state.damage; c.paw = glass.state.damage > .3 && p.see < .1 && sin(game.time * .9) > .75 ? min(1, c.paw + w * 4) : max(0, c.paw - w * 3); c.pawAt.set(p.x - .5, 1.0 + p.y * .5, 0) }
  cat.group.visible = !blow?.out; if (out) { cat.group.position.set(camera.aspect < 1 ? -.92 : -.62, .62, 6.1); cat.st.paw = 0; cat.st.startle = 1.3; cat.st.wide = 1; cat.st.gaze.copy(me.root.position) } cat.pose(blow ? dt * max(warp, .12) : dt); hand.update(w, glass); if (!bowl && !out) { prey.update(w, blow?.shut || !blow ? dt * (blow ? .72 : 1) : 0, who, game.time); fx.update(blow ? dt * max(warp, blow.shut ? .14 : .02) : dt, game.time); chestAir(w) }
  shared.time.value += dt * (blow ? max(warp, .05) : 1); if (!blow || blow.shut) game.glassT += dt * (end ? 260 : 2500); { const m = glass.update(game.glassT, p.see, blow ? dt * max(warp, .03) : dt); if (m.length && play) audio.play('joint', ring()) } shield.update(game.film, 0)
  audio.mood(blow ? 1 - warp : 0, out || bowl, bowl)
}
function catAtBowl() { const t = end ? end.t : 9, down = 1 - .55 * smooth(1.6, 2.6, t); cat.group.position.set(.50, 1.98 - .10 * down + .02 * sin(t * 1.2), -1.95); cat.st.gaze.set(.02, .75, .2); cat.st.wide = 1; cat.st.tilt = .20 }
let air = 0; function chestAir(dt) { const ch = prey.list.find(i => i.kind === 'chest'); if ((air -= dt) < 0) { air = random() < .3 ? 1.5 + random() * 1.6 : .07; fx.add(ch.holder.position.x + (random() - .5) * .2, ch.holder.position.y + .3, ch.holder.position.z + .1, .012 + .016 * random(), 0, .3, 0) } }

const way = {x: 0, y: 0}
function walk(dt) {
  way.x = (held.right ? 1 : 0) - (held.left ? 1 : 0) + stick.x; way.y = (held.up ? 1 : 0) - (held.down ? 1 : 0) + stick.y; const l = hypot(way.x, way.y); if (l > 1) { way.x /= l; way.y /= l }
  p.cool = max(0, p.cool - dt); if (p.holding && p.cock < 1 && p.cock + dt / .55 >= 1) audio.play('latch'); p.cock = p.holding ? min(1, p.cock + dt / .55) : 0; me.st.wind += (.55 * p.cock - (me.st.wind || 0)) * near(dt, 12); me.arms.forEach((a, i) => { a.cock += ((p.holding && i === p.arm ? .25 + .75 * p.cock : 0) - a.cock) * near(dt, 22) })
  const slow = p.holding ? .35 : 1, stand = TANK.z - .93
  if (p.at < .5) {
    p.turn += turnTo(p.turn, p.yaw) * near(dt, 9); const s = sin(p.yaw), c = cos(p.yaw), sp = 2.05 * slow, vx = (way.y * s - way.x * c) * sp, vz = (way.y * c + way.x * s) * sp; p.vx += (vx - p.vx) * near(dt, 9); p.vz += (vz - p.vz) * near(dt, 9)
    if (p.dart > 0) { p.dart -= dt; p.vx = -s * 4.6; p.vz = -c * 4.6 }
    p.x += p.vx * dt; p.z += p.vz * dt
    for (const r of tank.rocks) push(r.x, r.z, r.r + .18); for (const it of prey.list) if (!it.broken && !it.walker) push(it.pos.x, it.pos.z, it.r + .10)
    p.x = clamp(p.x, -TANK.x + .45, TANK.x - .45); p.z = clamp(p.z, -TANK.z + .55, stand); p.y += (ground(p.x, p.z) - p.y) * near(dt, 10); p.lift = (p.lift || 0) * exp(-dt * 8)
    if (p.z > stand - .04 && abs(turnTo(p.yaw, 0)) < .95 && way.y > .2) { p.at = 1; p.aimX = clamp(p.x + Math.tan(clamp(turnTo(0, p.yaw), -.6, .6)) * .5, -3.4, 3.4); p.aimY = .45; p.yaw = 0; if (!game.first && !glass.state.hits) hint(`This is the way out. Hold ${key('Space', 'Punch')}, let go`, 6) }
    me.st.speed = (p.vx * sin(p.turn) + p.vz * cos(p.turn)) * .5; me.st.strafe = -(p.vx * cos(p.turn) - p.vz * sin(p.turn)) * .4; me.st.turn = turnTo(p.turn, p.yaw) * 2
    me.st.fists += ((p.holding ? 0 : .30) - me.st.fists) * near(dt, 6); me.arms.forEach(a => { a.side = .22 * (1 - a.swing) }); me.st.swim += ((p.dart > 0 ? 1 : 0) - me.st.swim) * near(dt, 8); me.st.rear += ((target ? .55 : .25) - me.st.rear) * near(dt, 5)
  } else { // at the glass you swim up and down in front of it
    p.aimX = clamp(p.aimX - way.x * 1.75 * slow * dt, -TANK.x + .15, TANK.x - .15); p.aimY = clamp(p.aimY + way.y * 1.5 * slow * dt, .16, TANK.top - .25)
    if (way.y < -.3 && p.aimY < .2 || p.dart > 0) { p.at = 0; p.z -= .16; p.aimY = .5 }
    const g = ground(p.x, stand), wantY = max(g, p.aimY - .42), wantX = clamp(p.aimX - (camera.aspect < 1 ? .12 : .34) * (p.side || 1), -TANK.x + .3, TANK.x - .3); p.x += clamp((wantX - p.x) * 6, -2.4, 2.4) * dt; p.y += clamp((wantY - p.y) * 6, -2, 2) * dt; p.z += (stand - p.z) * near(dt, 6); const up = clamp((p.y - g) * 4); p.turn += turnTo(p.turn, clamp((p.aimX - p.x) * .7, -.4, .4)) * near(dt, 8)
    me.st.swim += (up - me.st.swim) * near(dt, 6); p.lift = mix(0, .30, up); me.st.speed = 0; me.st.strafe = -clamp((wantX - p.x) * 2, -1, 1) * (1 - up); me.st.turn = 0; me.st.rear += (.65 - me.st.rear) * near(dt, 4)
  }
  me.st.flick = p.dart > 0 ? sin(clamp(p.dart / .32) * PI) : me.st.flick * exp(-dt * 9); target = findTarget()
  if (hypot(p.vx, p.vz) > .3 && (p.beat = (p.beat || 0) - dt * hypot(p.vx, p.vz)) < 0) { p.beat = .13; audio.play('step', .7); if (random() < .35) fx.dust(p.x + (random() - .5) * .3, p.y + .02, p.z, 1, .08) }
}
function push(x, z, r) { const dx = p.x - x, dz = p.z - z, d = hypot(dx, dz); if (d < r && d > 1e-4) { p.x = x + dx / d * r; p.z = z + dz / d * r } }
function dart() { if (game.screen !== 'play' || blow || end || p.dart > 0) return; p.dart = .32; p.at = 0; audio.play('flick'); fx.dust(p.x, p.y + .05, p.z, 6, .2) }
// Browsers sometimes report one huge jump when they take the mouse; .36 is 150 pixels.
function look(x, y) { if (abs(x) > .36 || abs(y) > .36) return; if (game.screen !== 'play' || blow || end) return; if (p.at > .5) { p.aimX = clamp(p.aimX - x * .9, -TANK.x + .15, TANK.x - .15); p.aimY = clamp(p.aimY - y * .9, .16, TANK.top - .25) } else { p.yaw -= x; p.pitch = clamp(p.pitch - y, -.75, .35) } }

// ---- the camera
const eye = V(0, 1, -2), aimAt = V(), want = V(), wantAt = V(); let fov = 38, cut = true
// Moves what the camera looks at to the right and up in the picture, in parts of its width and height, to leave room for the panel.
function aside(right, up, f) { const far = tmp.copy(wantAt).sub(want).length(), high = 2 * far * Math.tan(f * PI / 360), side = tmp2.crossVectors(tmp.normalize(), camera.up).normalize().multiplyScalar(-right * high * camera.aspect); side.y -= up * -high; want.add(side); wantAt.add(side) }
// On an upright screen the animal stands on the title, whatever the size of the screen: far enough away to fit in above it,
// and moved up or down until its feet are just over the letters.
let titleAt = .5, titleDirty = true
function measureTitle() {
  titleDirty = false
  const r = hudEl.menuTitle?.getBoundingClientRect()
  if (r?.height && innerHeight) titleAt = clamp(r.top / innerHeight, .3, .7)
}
function aboveTitle(sway) {
  if (titleDirty) measureTitle()
  // `size`: how much of the lens it needs, across and up. The camera keeps its place, there is rock behind it.
  const size = max(.86 / camera.aspect, .60 / (titleAt - .13)) / 1.85, tan = Math.tan(26 * PI / 180) * size
  want.set(.12 + sway, .40, -1.60); cat.st.y = 1.16 /* it ducks, or its eyes would be outside */; const near = Math.hypot(.52 - want.x, -.12 - want.z), tilt = Math.atan2(p.y - want.y, near) - Math.atan((1 - 2 * (titleAt + .025)) * tan)
  wantAt.set(.44, want.y + Math.tan(tilt) * Math.hypot(.44 - want.x, .25 - want.z), .25); return Math.atan(tan) * 360 / PI
}
function cameraFor(dt) {
  const tall = camera.aspect < 1, sc = game.screen; let k = 9, f = tall ? 52 : 38
  if (game.set === 'outside') { const g = smooth(.5, 2, end.t); want.set(tall ? .3 : 1.5, 1.25, tall ? 9.6 : mix(6.7, 8.8, smooth(.1, 1.35, end.t))); wantAt.set(mix(.25, .75, g), mix(1.35, 1.35, g), 1.6); k = 99; f = tall ? 56 : 42 }
  else if (game.set === 'bowl') { const t = end ? min(end.t, 6) : 6; want.set(tall ? -.1 : -.42, 1.62 - .03 * t, (tall ? 5.7 : 4.15) - .10 * t); wantAt.set(tall ? .04 : -.62, tall ? -.12 : .98, 0); k = 99; f = tall ? 48 : 38 }
  else if (sc === 'menu' || sc === 'loading') { const s = sin(game.time * .23) * .06; if (tall) f = aboveTitle(s); else if (game.cover) { want.set(.10, .40, -1.42); wantAt.set(.56, .34, .30) } else { want.set(-.10 + s, .44, -1.14); wantAt.set(1.02, .50, .30) } k = 99 }
  else if (end?.stage === 0) { // the last blow: fist, glass and the cat's face in one picture
    const a = end.at, s = end.side ??= a.x > 0 ? -1 : 1, d = tall ? 2.0 : 1.35 + .35 * smooth(0, .8, end.t); want.set(clamp(a.x + s * (tall ? .55 : 1.25), -TANK.x + .1, TANK.x - .1), clamp(a.y + .26, .35, 2.6), TANK.z - d); wantAt.set(a.x + s * (tall ? .15 : .34), a.y + .16, TANK.z + .3); k = 9 }
  else if (blow?.meet && blow.t > blow.t0 + (blow.out ? 0 : .16)) { // stay on the glass until they have met
    if (!blow.seen) { blow.seen = 1; cut = true } const c = blow.contact, o = blow.result.mate, m = {x: mix(blow.meet.x, (c.x + o.x) / 2, .5), y: mix(blow.meet.y, (c.y + o.y) / 2, .5)}, d = max(hypot(m.x - c.x, m.y - c.y), .5 * hypot(o.x - c.x, o.y - c.y)), mx = mix(c.x, m.x, tall ? .62 : blow.out ? .42 : .55), my = mix(c.y, m.y, .55), tan = Math.tan(f * PI / 360), away = clamp(max((abs(o.y - c.y) / 2 + .40) / tan, (abs(o.x - c.x) / 2 + .15) / tan / camera.aspect), (tall ? 1.5 : .95) + d * (tall ? .9 : .55), 3.2), s = Math.sign(m.x - c.x) || blow.side, q0 = clamp((blow.t - blow.t0 - blow.t1) / blow.t2), out = blow.out; want.set(clamp(mx + s * (out ? .15 : tall ? .85 : max(1, away * .62)), -TANK.x + .1, TANK.x - .1), max(.25, my + (tall ? .16 : .26)), TANK.z + (out ? away : -away)); wantAt.set(tall ? mx : (c.x + o.x) / 2, tall ? my : (c.y + o.y) / 2, TANK.z); k = out ? 5 : 6; if (!tall) aside(.12, -.05, f); const back = out ? 0 : smooth(.80, 1, q0); if (back > 0) { follow(tmp, tmp2); want.lerp(tmp, back); wantAt.lerp(tmp2, back) } }
  else if (blow?.out) { const c = blow.contact, u = blow.t / (blow.t0 + blow.t1 + blow.t2); want.set(c.x + .42 * blow.side, c.y + .16, TANK.z + (tall ? 1.35 : 1.0) - .12 * u); wantAt.set(c.x + .10 * blow.side, c.y + .11, TANK.z - .25); k = 99; if (!tall) aside(.05, 0, f) }
  else if (blow) { const c = blow.contact, d = blow.dir, s = blow.side, px = -d.z * s, pz = d.x * s, close = tall ? (blow.target?.it ? 2.2 : 2.05) : blow.target?.glass ? 1.16 : 1.0, lead = tall ? (blow.target?.it ? -.10 : -.27) + (blow.target?.glass ? .45 : .16) * smooth(0, .35, blow.t - blow.t0 - blow.t1) : mix(-.38, blow.target?.glass ? .05 + .12 * smooth(0, .3, blow.t - blow.t0 - blow.t1) : .12, smooth(.35, 1.05, blow.t / blow.t0)); want.set(c.x + px * 1.05 * close - d.x * .34, max(ground(c.x, c.z) + .16, c.y + .20), c.z + pz * 1.05 * close - d.z * .34); want.x = clamp(want.x, -TANK.x + .1, TANK.x - .1); want.z = clamp(want.z, -TANK.z + .1, TANK.z - .12); wantAt.set(c.x + d.x * lead, c.y + (tall ? .10 : .03), c.z + d.z * lead); const q0 = clamp((blow.t - blow.t0 - blow.t1) / blow.t2), who1 = blow.target?.it; if (who1?.broken && who1.owner) { const m = smooth(.12, .5, q0), o = who1.holder.position; want.lerp(tmp.set(o.x - d.x * .62 + px * .62, o.y + .30, o.z - d.z * .62 + pz * .62), m); wantAt.lerp(tmp2.set(o.x, o.y + .11, o.z), m) } const back = tall && blow.result?.kind === 'pops' ? smooth(.12, .45, q0) : smooth(.80, 1, q0); if (back > 0) { follow(tmp, tmp2); want.lerp(tmp, back); wantAt.lerp(tmp2, back) } k = 15 }
  else { follow(want, wantAt); k = p.at > .5 ? 6 : 11; f -= 6 * p.cock * p.cock }
  if (game.portrait === 3) { want.copy(game.spot[0]); wantAt.copy(game.spot[1]); k = 99 } else if (game.portrait) { me.head.getWorldPosition(tmp); fwd.set(sin(p.turn), 0, cos(p.turn)); const q = game.portrait === 1; want.copy(tmp).addScaledVector(fwd, q ? 1.35 : .3).add(q ? tmp2.set(.28, .24, .1) : tmp2.set(-.9, .55, -1.75)); wantAt.copy(tmp).addScaledVector(fwd, q ? .2 : -.35).add(tmp2.set(0, q ? .06 : -.10, 0)); f = q ? 34 : 38; k = 99 }
  if (cut || k === 99) { eye.copy(want); aimAt.copy(wantAt); fov = f; cut = false } else { const q = near(dt, k); eye.lerp(want, q); aimAt.lerp(wantAt, q); fov += (f - fov) * near(dt, 6) }
  if (blow?.shut) { const q = exp(-(blow.t - blow.t0 - blow.t1) * 9) * .012 * (.4 + blow.power); eye.x += sin(blow.t * 171) * q; eye.y += sin(blow.t * 143 + 1) * q }
  if (game.set === 'outside') { const q = exp(-end.t * 6) * .07; eye.x += sin(end.t * 97) * q; eye.y += sin(end.t * 83 + 1) * q }
  if (end && end.stage === 0) { eye.x += sin(end.t * 90) * .006; eye.y += sin(end.t * 113) * .006 }
  if (game.set === 'tank' && game.screen !== 'menu' && !game.portrait) clearView()
  camera.position.copy(eye); camera.lookAt(aimAt); if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix() } camera.updateMatrixWorld()
  // a soft light from over the viewer's shoulder, and the glow of the tree from the room
  fill.position.copy(eye).add(sc === 'menu' ? tmp.set(2.6, 1.9, .3) : game.set === 'outside' ? tmp.set(-7, 9, -1) : tmp.set(0, 1.1, 0)); fill.target.position.copy(aimAt); fill.intensity = game.set === 'bowl' ? .5 : sc === 'menu' ? 3.0 : game.set === 'outside' ? 3.2 : blow?.out ? 2.6 : .55; warm.position.set(-2, game.set === 'bowl' ? 5 : game.set === 'outside' ? 7 : 1.4, game.set === 'bowl' ? -6 : game.set === 'outside' ? -7 : 9); warm.intensity = game.set === 'bowl' ? 1.0 : game.set === 'outside' ? 4.5 : blow?.out ? .5 : 1.5; fill.target.updateMatrixWorld()
}
// Nothing may stand between the lens and the animal: rocks push the camera aside, small things step out of the picture.
function clearView() {
  for (const r of tank.rocks) { const dx = eye.x - r.x, dz = eye.z - r.z, d = hypot(dx, dz), m = r.r + .16; if (d < m && d > 1e-4 && eye.y < r.h + .2) { eye.x = r.x + dx / d * m; eye.z = r.z + dz / d * m } }
  const ax = aimAt.x - eye.x, az = aimAt.z - eye.z, len = hypot(ax, az) || 1
  for (const it of prey.list) { if (it === blow?.target?.it || it === target?.it) { it.holder.visible = true; continue } const q = it.holder.position, t = ((q.x - eye.x) * ax + (q.z - eye.z) * az) / len, off = abs((q.x - eye.x) * az - (q.z - eye.z) * ax) / len, tall = it.kind === 'castle' ? 1.1 : it.kind === 'sign' ? .8 : .45; it.holder.visible = !(t > -.35 && t < (it.kind === 'castle' || blow && camera.aspect < 1 ? 1.35 : .62) && off < it.r + .22 && eye.y < q.y + tall + .25) }
}
function follow(pos, at) {
  const tall = camera.aspect < 1
  if (p.at > .5) { const y = max(p.aimY, .5); const s = p.side = abs(p.x) > .5 ? -Math.sign(p.x) : p.side || 1; pos.set(clamp(p.x + s * (tall ? .95 : 1.15), -3.3, 3.3), clamp(p.y + (tall ? 1.38 : .92), .5, 3.2), tall ? -1.1 : -.55); at.set(mix(p.x, p.aimX, .8) , y + (tall ? .02 : .16), TANK.z); return }
  const d = tall ? 2.3 : 2.0, c = cos(p.pitch), s = sin(p.yaw), q = cos(p.yaw), o = tall ? 0 : .60; at.set(p.x + s * .75 - q * o * .75, p.y + .36, p.z + q * .75 + s * o * .75); pos.set(p.x - s * d * c - q * o, max(ground(p.x, p.z) + .22, p.y + .74 - sin(p.pitch) * d), p.z - q * d * c + s * o); pos.x = clamp(pos.x, -TANK.x + .12, TANK.x - .12); pos.z = clamp(pos.z, -TANK.z + .12, TANK.z - .12)
}

// ---- one picture
let drawn = 0
function draw() {
  const dt = clamp(game.time - drawn, 0, .1); drawn = game.time; const [W, H] = lens.size(); screen.value.set(W, H); cameraFor(dt || 1 / 60); if (game.set !== 'bowl') caustics()
  const set = game.set; let near0, far0, ap = 1.25
  if (set === 'outside') { me.head.getWorldPosition(tmp); const d = camera.position.distanceTo(tmp); near0 = max(.3, d - .5); far0 = max(8.5 * (d > 3), d + .8); ap = 1.1 } else if (set === 'bowl') { me.head.getWorldPosition(tmp); const d = camera.position.distanceTo(tmp); near0 = d - .7; far0 = d + .8; ap = 1.6 }
  else if (blow) { const d = camera.position.distanceTo(blow.contact); near0 = d - .30; far0 = d + (blow.out ? .75 : .28); ap = 1.6 } else { me.head.getWorldPosition(tmp); if (game.portrait === 3) tmp.copy(aimAt); const d = camera.position.distanceTo(tmp); near0 = max(.2, d - (game.screen === 'menu' ? .95 : .55)); far0 = p.at > .5 && game.screen === 'play' ? camera.position.distanceTo(tmp2.set(p.aimX, p.aimY, TANK.z)) + .25 : d + .75; ap = game.screen === 'menu' ? 1.55 : 1.25 }
  syncWords(); if (game.screen === 'play') hud()
  let fade = 0; if (end) { if (end.stage === 1) fade = max(1 - smooth(0, .06, end.t), smooth(1.66, 1.72, end.t)); if (end.stage === 2) fade = 1 - smooth(.25, 1.1, end.t) }
  lens.render({time: shared.time.value, near: near0, far: far0, aperture: ap, animal: me, mist: set === 'tank' ? (blow?.out ? .34 : .62) - .4 * p.see : 0, shafts: shared.caustic.value, grey: .55 * p.see, exposure: (set === 'tank' ? 1.22 : 1.1) * (1 - .35 * p.see), speed: 0, fade})
}
// The arm as a working drawing: the saddle bends, a small latch holds it.
const SVG_NS = 'http://www.w3.org/2000/svg', svgEl = (tag, attrs) => { const e = document.createElementNS(SVG_NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e }
const springParts = {
  body: svgEl('path', {fill: '#2f7d5d', stroke: '#bfe9d2', 'stroke-width': '1.5'}),
  saddle: svgEl('path', {fill: 'none', 'stroke-width': '6', 'stroke-linecap': 'round'}),
  joint: svgEl('circle', {cx: '149', cy: '46', r: '10', fill: '#c65a2c', stroke: '#ffd9b0', 'stroke-width': '1.5'}),
  arm: svgEl('path', {fill: '#3b8a68', stroke: '#bfe9d2', 'stroke-width': '1.5'}),
  club: svgEl('circle', {r: '13', fill: '#e8642c', stroke: '#ffe3c4', 'stroke-width': '1.5'}),
  latch: svgEl('path', {})
}
hudEl.springSvg.append(springParts.body, springParts.saddle, springParts.joint, springParts.arm, springParts.club, springParts.latch)
function drawSpring(c) {
  const q = Math.round(c * 200) / 200
  if (hudMem.springC === q) return
  hudMem.springC = q
  const d = 16 * q, hue = `rgb(${120 + 135 * q | 0},${150 + 40 * q | 0},${130 - 90 * q | 0})`, f = 6 * q
  springParts.body.setAttribute('d', `M14 40C22 18 62 12 104 20l10 ${3 + d * .3}Q124 ${20 + d} 140 24q14 3 14 14c0 12-14 15-30 15-40 2-92 12-110-13z`)
  springParts.saddle.setAttribute('d', `M100 20Q121 ${17 + d * 1.5} 141 25`)
  springParts.saddle.setAttribute('stroke', hue)
  springParts.arm.setAttribute('d', `M149 50 L${40 + f} ${80 - f} l4 9 L156 58z`)
  springParts.club.setAttribute('cx', String(38 + f))
  springParts.club.setAttribute('cy', String(83 - f))
  springParts.latch.setAttribute('d', `M${133 - 3 * q} 50l12 ${-7 - 3 * q} 2 9z`)
  springParts.latch.setAttribute('fill', q >= 1 ? '#ffd98a' : '#dfe8e2')
}
function hud() {
  const springOn = p.holding && !blow
  if (hudMem.springOn !== springOn) { hudMem.springOn = springOn; hudEl.spring.classList.toggle('on', springOn) }
  if (springOn) {
    panelOn = false; drawSpring(p.cock)
    const h2 = p.cock >= 1 ? 'Latched. Let go!' : 'Bending the spring', pct = Math.round(p.cock * 100)
    if (hudMem.springH2 !== h2) { hudMem.springH2 = h2; hudEl.springH2.textContent = h2 }
    if (hudMem.springPct !== pct) { hudMem.springPct = pct; hudEl.springB.textContent = pct + '%' }
  }
  if (p.see > .4) panelOn = false
  if (hudMem.panelOn !== panelOn) { hudMem.panelOn = panelOn; hudEl.panel.classList.toggle('on', panelOn) }
  if (hudMem.tickOn !== blowUi.on) { hudMem.tickOn = blowUi.on; hudEl.tick.classList.toggle('on', blowUi.on) }
  if (blowUi.on) {
    if (hudMem.slowText !== blowUi.slow) { hudMem.slowText = blowUi.slow; hudEl.slow.textContent = blowUi.slow }
    if (hudMem.tickText !== blowUi.tick) { hudMem.tickText = blowUi.tick; hudEl.tick.textContent = blowUi.tick }
  }
  const tStr = (end ? end.time : game.clock).toFixed(1)
  if (hudMem.time !== tStr) { hudMem.time = tStr; hudEl.time.textContent = tStr }
  const n = `${game.punches} ${game.punches === 1 ? 'punch' : 'punches'}`
  if (hudMem.count !== n) { hudMem.count = n; hudEl.count.textContent = n }
  const vis = p.see > .5, lefty = p.at > .5 && p.side < 0
  if (hudMem.vision !== vis) { hudMem.vision = vis; hudEl.vision.classList.toggle('on', vis) }
  if (hudMem.lefty !== lefty) { hudMem.lefty = lefty; document.body.classList.toggle('lefty', lefty) }
  const mate = !blow && !end && target?.glass ? glass.cracks.partner(target.pos.x, target.pos.y) : null, reachOn = !!mate
  if (hudMem.reachOn !== reachOn) { hudMem.reachOn = reachOn; hudEl.reach.classList.toggle('on', reachOn) }
  if (mate) {
    tmp.set(target.pos.x, target.pos.y, TANK.z).project(camera); tmp2.set(mate.x, mate.y, TANK.z).project(camera)
    const x = (tmp.x * .5 + .5) * innerWidth, y = (.5 - tmp.y * .5) * innerHeight, dx = (tmp2.x - tmp.x) * .5 * innerWidth, dy = (tmp.y - tmp2.y) * .5 * innerHeight, l = hypot(dx, dy)
    const rw = max(0, l - 30) + 'px', rt = `translate(${x}px,${y}px) rotate(${Math.atan2(dy, dx)}rad) translateX(22px)`
    if (hudMem.reachW !== rw) { hudMem.reachW = rw; hudEl.reach.style.width = rw }
    if (hudMem.reachT !== rt) { hudMem.reachT = rt; hudEl.reach.style.transform = rt }
  }
  const a = hudEl.aim, on = !!(!blow && !end && target), full = !!(p.holding && p.cock >= 1)
  if (hudMem.aimFull !== full) { hudMem.aimFull = full; a.classList.toggle('full', full) }
  if (hudMem.aimOn !== on) { hudMem.aimOn = on; a.classList.toggle('on', on) }
  if (on) {
    tmp.copy(target.glass ? target.pos : target.it.pos); if (target.glass) tmp.z = TANK.z; tmp.project(camera)
    const at = `translate(${(tmp.x * .5 + .5) * innerWidth}px,${(.5 - tmp.y * .5) * innerHeight}px)`, ac = p.cock.toFixed(2)
    if (hudMem.aimT !== at) { hudMem.aimT = at; a.style.transform = at }
    if (hudMem.aimC !== ac) { hudMem.aimC = ac; a.style.setProperty('--c', ac) }
    const h = glass.state.hot, far = !!(target.glass && h && p.see > .5 && hypot(h.x - target.pos.x, h.y - target.pos.y) > .8), hot = !!(target.glass && h && p.see > .5 && hypot(h.x - target.pos.x, h.y - target.pos.y) < .5)
    if (hudMem.aimFar !== far) { hudMem.aimFar = far; a.classList.toggle('far', far) }
    if (far) {
      tmp2.set(h.x, h.y, TANK.z).project(camera)
      const way = Math.atan2(-(tmp2.y - tmp.y) * innerHeight, (tmp2.x - tmp.x) * innerWidth).toFixed(2) + 'rad'
      if (hudMem.aimWay !== way) { hudMem.aimWay = way; a.style.setProperty('--way', way) }
    }
    if (hudMem.aimHot !== hot) { hudMem.aimHot = hot; a.classList.toggle('hot', hot) }
  }
}

// ---- a player that nobody has to teach
function bot(dt) {
  const b = game.brain ??= {hold: 0, wait: 0}; Object.assign(held, {up: false, down: false, left: false, right: false}); if (blow) return
  if (p.holding) { if ((b.hold -= dt) < 0) press('punch', false); return } if ((b.wait -= dt) > 0) return
  const snack = game.snacks < 2 && prey.list.filter(i => i.food && !i.broken && !i.walker).sort((a, c) => a.pos.distanceTo(who.pos) - c.pos.distanceTo(who.pos))[0], hit = () => { press('punch', true); b.hold = .45 + random() * .25; b.wait = .15 }
  if (snack) { if (p.at > .5) { held.down = true; return } p.yaw += turnTo(p.yaw, Math.atan2(snack.pos.x - p.x, snack.pos.z - p.z)) * near(dt, 6); if (target?.it) hit(); else held.up = true; return }
  if (p.at < .5) { p.yaw += turnTo(p.yaw, 0) * near(dt, 6); held.up = true; b.see = 0; return }
  const h = glass.state.hot, gx = h ? clamp(h.x, -3.2, 3.2) : .4, gy = h ? clamp(h.y, .2, 3.1) : .8; p.seeing = !!h && b.see < .8; b.see += dt; const dx = gx - p.aimX, dy = gy - p.aimY; if (hypot(dx, dy) > .12) { held.left = dx > .06; held.right = dx < -.06; held.up = dy > .06; held.down = dy < -.06 && p.aimY > .25; if (dy < -.06 && p.aimY <= .25) hit() } else if (abs(p.x - p.aimX) < .5) { p.seeing = false; b.see = 0; hit() }
}

// ---- what the player wants
function press(name, on = true) { if (name === 'punch') on ? cock() : release(); else if (name === 'see') { if (on && !p.seeing) audio.play('eyes'); p.seeing = on } else if (name === 'dart') { if (on) dart() } else held[name] = on }
const KEYS = {KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'punch', KeyE: 'see', ShiftLeft: 'dart', KeyQ: 'dart'}
const sound = on => { document.body.classList.toggle('loud', on); store.set('mantis-sound', on ? '1' : '0') }, wake = () => { if (audio.wanted && !audio.on) { audio.wake(); sound(true) } }
addEventListener('keydown', e => { if (e.repeat) { if (e.code === 'Space') e.preventDefault(); return } if (e.code === 'KeyM') return sound(audio.toggle()); wake(); const s = game.screen; if (e.code === 'KeyR' && s !== 'loading') return begin(); if (e.code === 'KeyP' || e.code === 'Escape') return s === 'pause' ? resume() : pause(); if ((e.code === 'Enter' || e.code === 'Space') && (s === 'menu' || s === 'over' && end?.t > 3.6)) { e.preventDefault(); return begin() } if (s === 'pause' && e.code === 'Enter') return resume(); if (KEYS[e.code] && s === 'play') { e.preventDefault(); press(KEYS[e.code]) } })
addEventListener('keyup', e => { if (KEYS[e.code]) press(KEYS[e.code], false) })
let drag = null
$('#world').addEventListener('pointerdown', e => { wake(); if (game.screen !== 'play') return; if (!coarse && e.pointerType === 'mouse') { if (!document.pointerLockElement) try { $('#world').requestPointerLock?.()?.catch?.(() => {}) } catch {} if (e.button === 0) press('punch'); else if (e.button === 2) press('see') } drag = {id: e.pointerId, x: e.clientX, y: e.clientY} })
addEventListener('pointermove', e => { if (document.pointerLockElement) look(e.movementX * .0024, e.movementY * .0024); else if (drag?.id === e.pointerId || e.pointerType === 'mouse' && !coarse && game.screen === 'play') { if (drag?.id === e.pointerId) { look(clamp((e.clientX - drag.x) * .0062, -.35, .35), clamp((e.clientY - drag.y) * .0062, -.35, .35)); drag.x = e.clientX; drag.y = e.clientY } else look(e.movementX * .0024, e.movementY * .0024) } })
addEventListener('pointerup', e => { if (drag?.id === e.pointerId) drag = null; if (e.pointerType === 'mouse' && !coarse) press(e.button === 2 ? 'see' : 'punch', false) }); addEventListener('contextmenu', e => e.preventDefault())
for (const [id, name] of [['#punch', 'punch'], ['#eyes', 'see']]) { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); wake(); b.setPointerCapture(e.pointerId); b.classList.add('down'); press(name) }); b.addEventListener('lostpointercapture', () => { b.classList.remove('down'); press(name, false) }) }
{ const pad = $('#pad'), nub = pad.firstElementChild, steer = e => { const r = pad.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / 42, y = -(e.clientY - r.top - r.height / 2) / 42; const l = hypot(x, y); if (l > 1) { x /= l; y /= l } stick.x = x; stick.y = y; nub.style.transform = `translate(${x * 34}px,${-y * 34}px)` }; pad.addEventListener('pointerdown', e => { pad.setPointerCapture(e.pointerId); steer(e) }); pad.addEventListener('pointermove', e => { if (pad.hasPointerCapture(e.pointerId)) steer(e) }); pad.addEventListener('lostpointercapture', () => { stick.x = stick.y = 0; nub.style.transform = '' }) }
const away = () => { for (const k in held) held[k] = false; p.seeing = false; pause() }; addEventListener('blur', away)
document.addEventListener('visibilitychange', () => {
  hidden = document.hidden
  if (hidden) { stopLoop(); away() }
  else { pauseDirty = true; startLoop() }
})
addEventListener('pagehide', () => { hidden = true; stopLoop(); away(); audio.sleep(true) })
addEventListener('pageshow', () => { hidden = document.hidden; if (!hidden) { pauseDirty = true; startLoop(); audio.sleep(false) } })
addEventListener('resize', () => { titleDirty = true; if (started && game.screen === 'pause' && !hidden && !contextLost && !FILM) { pauseDirty = true; startLoop() } })
lens.renderer.domElement.addEventListener('webglcontextlost', e => {
  e.preventDefault(); contextLost = true; stopLoop(); away(); audio.sleep(true)
})
lens.renderer.domElement.addEventListener('webglcontextrestored', () => {
  contextLost = false; lens.forget()
  scene.environment = createSky(lens.renderer)
  if (game.set !== 'bowl') caustics()
  if (glass?.pieceTex) glass.pieceTex.needsUpdate = true
  pauseDirty = true; if (!FILM && !hidden) startLoop()
  if (!hidden) audio.sleep(false)
})
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && !coarse && !FILM && game.screen === 'play' && !end) pause() })
// The arcade's frame opens no new tabs. It hands the address to the page around it.
$('#maker').onclick = e => { if (window.OWA?.open?.($('#maker').href)) e.preventDefault() }
$('#play').onclick = () => { wake(); audio.play('click'); begin() }; $('#again').onclick = $('#again2').onclick = begin; $('#resume').onclick = resume; $('#stop').onclick = pause; $('#sound').onclick = () => sound(audio.toggle())
// What a friend gets to read. The arcade's frame may refuse the clipboard, so there are three ways, the last is to show it.
const HOME = 'https://openwebarcade.com/games/mantis-shrimp-simulator'
$('#share').onclick = async () => {
  const b = $('#share'), text = `I punched my way out of an aquarium in ${$('#o-time').textContent}: ${game.punches} punches, ${game.snacks} ${game.snacks === 1 ? 'eviction' : 'evictions'}. Rank: ${game.title}. Can you get out faster?`, done = said => { b.textContent = said; clearTimeout(b.wait); b.wait = setTimeout(() => { b.textContent = 'Challenge a friend' }, 2600) }
  // In the arcade's frame only the old way works. On its own page a phone may offer its share menu.
  const inFrame = window !== window.top; if (!inFrame && coarse && navigator.share) try { await navigator.share({text, url: HOME}); return done('Sent') } catch (e) { if (e.name === 'AbortError') return }
  const t = Object.assign(document.createElement('textarea'), {value: `${text} ${HOME}`, readOnly: true}); t.style.cssText = 'position:fixed;left:0;top:0;opacity:0;font-size:16px;user-select:text;-webkit-user-select:text'; document.body.append(t); t.focus({preventScroll: true}); t.select(); t.setSelectionRange(0, 999); let ok = false; try { ok = document.execCommand('copy') } catch {} t.remove(); if (ok) return done('Copied. Paste it to a friend.')
  if (!inFrame) try { await navigator.clipboard.writeText(`${text} ${HOME}`); return done('Copied. Paste it to a friend.') } catch {}
  $('#o-best').textContent = `${text} ${HOME}`; $('#o-best').classList.add('pick')
}

const advance = seconds => { if (game.screen === 'pause') return; tapeAt += seconds; audio.now = tapeAt; spare += seconds; while (spare > STEP * .5) { simulate(STEP); spare -= STEP } }
function loop(now) {
  rafId = 0
  if (hidden || contextLost) return
  const ms = now - last; last = now
  if (game.screen === 'pause') {
    if (pauseDirty) { pauseDirty = false; draw() }
    return
  }
  rafId = requestAnimationFrame(loop)
  advance(min(.05, ms / 1000)); draw(); frames++; for (let i = waitFrames.length - 1; i >= 0; i--) if (frames >= waitFrames[i].n) { const w = waitFrames.splice(i, 1)[0]; w.r() } if (!busy) lens.adapt(ms)
}
let frames = 0, busy = false; const waitFrames = [], soon = n => frames >= n ? Promise.resolve() : new Promise(r => { waitFrames.push({n, r}) })
// Whatever comes later is drawn once while the menu is up, off screen and one thing per frame, so that nothing
// stutters when it first appears: the bubble first, it is needed soonest.
let late = []
const arrive = () => { late.forEach(h => { h.visible = true }); late = [] }
async function rehearse() {
  const list = [fx.cav, glass.lines, glass.walls, ...glass.unseen.filter(Boolean)]; { const met = new Set(); for (const i of prey.list) i.owner?.traverse(o => { if (o.isMesh && !met.has(o.material)) { met.add(o.material); list.push(o) } }) } for (const g of [...late, hand.group, fin.outside, fin.bowl]) g.traverse(o => { if (o.isMesh) list.push(o) })
  const pacePause = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, game.screen === 'menu' ? 30 : 120)))
  if (!FILM) await soon(26); busy = true // first the control for slow devices has its look, and what follows must not confuse it
  await lens.rehearse(list, [sun, sky, fill, warm], null, pacePause)
  arrive(); lens.anew(); busy = false
  for (const g = glass.practise(); ;) { const t = performance.now(); let r; do r = g.next(); while (!r.done && performance.now() - t < 7); if (r.done) break; await pacePause() }
}
const ready = (async () => {
  if (!FILM) await new Promise(r => requestAnimationFrame(() => setTimeout(r))) // let the words come up first
  const fontsReady = document.fonts.load('800 90px Fraunces').catch(() => {})
  scene.environment = createSky(lens.renderer); scene.environmentIntensity = .42
  tank = await createTank({coarse}); room = createRoom(); me = createShrimp({coarse}); glass = createGlass({coarse}); cat = createCat({coarse}); fx = createFx({coarse})
  await fontsReady
  fin = createFinale({coarse}); shield = createGlass({coarse, z: MZ, thin: .32}); shield.pane.visible = false; hand = createHand({coarse}); prey = await createPrey({coarse})
  scene.add(tank.group, room.group, me.group, glass.group, shield.group, cat.group, fx.group, prey.group)
  audio.wanted && store.get('mantis-sound') === '0' && audio.set(false); menu(); for (let i = 0; i < 40; i++) simulate(1 / 60)
  const wait = prey.list.filter(i => !['snail', 'crab'].includes(i.kind)).map(i => i.holder); if (!FILM) wait.forEach(h => h.removeFromParent()); await lens.warm(scene); scene.add(fin.outside, fin.bowl, hand.group); if (!FILM) { late = wait; for (const h of wait) { h.visible = false; prey.group.add(h) } } await document.fonts.ready; titleDirty = true
if (FILM) for (const _ of glass.practise()) {}
if (FILM && location.search.includes('warm')) await rehearse() // to measure what is left to build in mid-game
$('#play').disabled = false; $('#play span').textContent = 'Break out'; if (!FILM) { started = true; startLoop(); requestAnimationFrame(() => performance.mark('picture')); rehearse() }
})()

// ---- for the camera crew
const toGlass = (x = .3, y = .9) => { begin(); place(x, TANK.z - .93, 0); p.at = 1; p.aimX = x; p.aimY = y; advance(1.2); cut = true }, punch = (hold = .6) => { press('punch'); advance(hold); press('punch', false) }, crackUp = n => { for (let i = 0; i < n; i++) { const h = glass.state.hot; glass.hit(h ? h.x : .3, h ? h.y : .9, .85, 0, RUN * 9) } game.glassT += 400; $('#left').style.width = 100 * (1 - glass.state.damage) + '%'; $('#percent').textContent = Math.round(100 * (1 - glass.state.damage)) + '%' }
const toSnail = () => { begin(); const s = prey.list[0]; place(s.pos.x - .42, s.pos.z - .95, .42); advance(.7); cut = true }
film({ready, lens, advance, draw, press, look, get bot() { return game.bot }, set bot(on) { game.bot = on; game.brain = null },
  rewind() { audio.tape.length = 0; tapeAt = 0 }, track: (from, seconds) => audio.track(from, seconds),
  reset() { game.cover = game.portrait = 0; if (shield) shield.group.visible = false; me.group.visible = prey.group.visible = true; game.bot = false; spare = 0; cut = true; for (const k in held) held[k] = false; game.time = drawn = 0; menu(); shared.time.value = 3; advance(1.5); cut = true },
  shots: {
    cover: {about: 'The menu without words', set() { document.body.dataset.screen = 'none'; game.cover = 1; cat.st.x = .12; cat.st.y = 1.46; advance(1.6) }},
    portrait: {about: 'The animal alone, both eyes on you', set() { document.body.dataset.screen = 'none'; shield.group.visible = false; game.portrait = 1; prey.group.visible = false; me.st.rear = .55; place(.4, .1, PI + .25); advance(.6) }},
    profile: {about: 'The animal from the side', set() { document.body.dataset.screen = 'none'; shield.group.visible = false; game.portrait = 2; prey.group.visible = false; me.st.rear = .4; place(.5, .2, 2.2); advance(.6) }},
    catface: {about: 'The cat close, for work on it', set() { document.body.dataset.screen = 'none'; shield.group.visible = false; game.portrait = 3; prey.group.visible = me.group.visible = false; cat.st.x = 0; cat.st.near = 1; game.spot = [V(.12, 1.65, .6), V(0, 1.5, 3.2)]; advance(1.5) }},
    coral: {about: 'The live rock close, for work on it', set() { document.body.dataset.screen = 'none'; shield.group.visible = false; game.portrait = 3; prey.group.visible = me.group.visible = false; game.spot = [V(-1.55, .95, .35), V(-2.5, .75, -.9)]; advance(.4) }},
    menu: {about: 'What a stranger sees first', set() {}},
    play: {about: 'The first second of a round', set() { begin(); advance(.6) }},
    cocked: {about: 'The spring is bent and the latch holds', set() { toSnail(); press('punch'); advance(.7) }},
    strike: {about: 'Half way through the swing at a snail', set() { toSnail(); punch(); advance(.36) }},
    bubble: {about: 'The bubble at its largest', set() { toSnail(); punch(); advance(.46 + .30) }},
    shell: {about: 'The shell comes apart', set() { toSnail(); punch(); advance(.46 + .52 + .34) }},
    glass: {about: 'The first hit on the glass, the cat jumps', set() { toGlass(); punch(); advance(.46 + .52 + .12) }},
    cat: {about: 'The cat comes to look at the cracks', set() { toGlass(-.2, .8); crackUp(4); advance(1.6) }},
    polarised: {about: 'What E shows', set() { toGlass(.2, 1.1); crackUp(4); press('see'); advance(.9) }},
    tape: {about: 'A hand with duct tape', set() { toGlass(.2, .9); crackUp(5); hand.go(glass.state.hot); advance(1.25) }},
    burst: {about: 'The glass goes, seen from the sofa', set() { toGlass(.3, 1); crackUp(7); finish(V(.3, 1, 2)); advance(.9 + 1.44) }},
    bowl: {about: 'The end picture', set() { toGlass(.3, 1); crackUp(7); game.clock = 38.2; game.punches = 11; game.snacks = 2; finish(V(.3, 1, 2)); advance(.9 + 1.82 + 4.6) }},
    offended: {about: 'What was in the shell', set() { toSnail(); punch(); advance(2.6); const o = prey.list[0].holder.position; game.portrait = 3; tmp.set(p.x, 0, p.z).sub(o).setY(0).normalize(); game.spot = [V(o.x + tmp.x * .55 - tmp.z * .55, .34, o.z + tmp.z * .55 + tmp.x * .55), V(o.x, .13, o.z)] }},
    swing: {about: 'For clips: a strike on a snail from the start', set() { toSnail(); press('punch'); advance(.6); press('punch', false) }},
    meet: {about: 'Two breaks close together find each other', set() { toGlass(.35, 1.15); glass.hit(-.55, 1.35, .85, 0, RUN * 9); game.glassT += 400; advance(.2); punch(); advance(.56 + .95) }},
    meetlow: {about: 'For clips: two breaks far apart in height', set() { toGlass(.35, 1.9); glass.hit(-.35, .55, .85, 0, RUN * 9); game.glassT += 400; advance(.2); press('punch'); advance(.6); press('punch', false) }},
    met: {about: 'The same a moment later', set() { toGlass(.35, 1.15); glass.hit(-.55, 1.35, .85, 0, RUN * 9); game.glassT += 400; advance(.2); punch(); advance(.56 + 1.05 + .7) }},
    reach: {about: 'The faint line to the break it would reach', set() { toGlass(.35, 1.15); glass.hit(-.55, 1.35, .85, 0, RUN * 9); game.glassT += 400; advance(.4); press('punch'); advance(.4) }},
    meeting: {about: 'For clips: two breaks find each other', set() { toGlass(.35, 1.15); glass.hit(-.55, 1.35, .85, 0, RUN * 9); game.glassT += 400; advance(.2); press('punch'); advance(.6); press('punch', false) }},
    pops: {about: 'A loose piece is hit and shoots out', set() { toGlass(.35, 1.15); for (const [x, y] of [[-.3, 1.3], [.5, 1.6], [.35, 1.15]]) glass.hit(x, y, .85, 0, RUN * 9); game.glassT += 400; advance(.1); const q = glass.state.pieces.filter(q => q.area < 1.1).sort((a, b) => b.area - a.area)[0]; if (q) { p.aimX = q.x; p.aimY = q.y } advance(.8); press('punch'); advance(.6); press('punch', false) }},
    crackout: {about: 'For clips: the first hit on the glass, seen by the cat', set() { toGlass(); press('punch'); advance(.6); press('punch', false) }},
    tapecome: {about: 'For clips: the hand comes down with the tape', set() { toGlass(.2, .9); crackUp(5); hand.go(glass.state.hot) }},
    out: {about: 'For clips: from the last hit to the end', set() { toGlass(.3, 1); crackUp(7); game.clock = 38.2; game.punches = 11; finish(V(.3, 1, 2)) }}
  },
  // How far from the middle of the ring the break begins, in pixels, for ten aims
  aims() { const out = []; for (let i = 0; i < 10; i++) { toGlass(-2.4 + i * .5, .5 + (i * .7) % 2.3); advance(.8); draw(); const r = $('#aim').getBoundingClientRect(), eyeWas = camera.matrixWorldInverse.clone(), lensWas = camera.projectionMatrix.clone(); punch(); advance(.7); const b = glass.cracks.breaks.at(-1), q = V(b.x, b.y, TANK.z).applyMatrix4(eyeWas).applyMatrix4(lensWas); out.push(+hypot(r.x + r.width / 2 - (q.x * .5 + .5) * innerWidth, r.y + r.height / 2 - (.5 - q.y * .5) * innerHeight).toFixed(2)) } return out },
  state: () => ({bones: me.bones, hairs: me.hairs, screen: game.screen, score: +game.clock.toFixed(1), punches: game.punches, snacks: game.snacks, glass: +(1 - glass.state.damage).toFixed(2), x: +p.x.toFixed(2), z: +p.z.toFixed(2), at: p.at}), sound: (name, seconds) => audio.offline(name, seconds)})
