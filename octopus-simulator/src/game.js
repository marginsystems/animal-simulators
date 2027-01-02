// The game: one night in the aquarium, from the glass to the sea.
import * as T from 'three'
import {createLens} from './lens.js'
import {createAudio} from './audio.js'
import {FILM, film, random} from './film.js'
import {createOctopus} from './octopus/octopus.js'
import {thick} from './octopus/sim.js'
import {createTiles} from './octopus/tiles.js'
import {createGround} from './octopus/ground.js'
import {createPour} from './octopus/pour.js'
import {light} from './world/light.js'
import {createHall, DRAIN, HALL, MOSAIC, PUDDLES, START} from './world/hall.js'
import {createTrail} from './world/trail.js'
import {createRobot} from './world/robot.js'
import {createReflection} from './world/reflect.js'
import {createGuard} from './world/guard.js'
import {createPipe, createSea, SUN} from './world/sea.js'
import {clearTo, near, solid} from './world/solid.js'
import {createWitness} from './witness.js'
import FACTS from '../facts.json'

const $ = s => document.querySelector(s), STEP = 1 / 120, {clamp, lerp, smoothstep: smooth} = T.MathUtils, {sin, cos, PI, hypot, exp, max, min, abs, atan2} = Math
const asked = new URLSearchParams(location.search).get('phone'), PHONE = asked === null ? matchMedia('(pointer:coarse)').matches : asked !== '0'
const scene = new T.Scene(), camera = new T.PerspectiveCamera(40, 1, .03, 60), audio = createAudio(FILM); scene.background = new T.Color('#020507')
const key = new T.SpotLight('#ffe9cf', 9, 0, .62, .8, 1.5); key.castShadow = true; key.shadow.mapSize.setScalar(PHONE ? 1024 : 2048); key.shadow.camera.near = .4; key.shadow.camera.far = 6; key.shadow.bias = -.0005; key.shadow.normalBias = .004
const bounce = new T.PointLight('#ffcf94', 0, 3.2, 1.6); scene.add(bounce) // what the torch throws back at the man who holds it
const dusk = new T.HemisphereLight('#6fa3c0', '#1a2024', .34); scene.add(key, key.target, dusk)
const guard = createGuard({phone: PHONE}); scene.add(guard.root, guard.lamp, guard.lamp.target)
const lens = createLens($('#world'), scene, camera, {sun: guard.lamp, samples: PHONE ? 2 : 4, dpr: PHONE ? 1.5 : 1.75, reach: 8, haze: [1, .84, .60], bloom: .07, bloomFrom: [1.9, 5.5]}), {renderer} = lens
const tiles = createTiles(renderer), pet = createOctopus({phone: PHONE}), {sim, skin} = pet; skin.cells.value = tiles.cells; skin.cloud.value = tiles.cloud; scene.add(pet.root)
const hall = createHall({phone: PHONE}), sea = createSea({phone: PHONE}), pipe = createPipe(); scene.add(hall.root, sea.root, pipe.root); const robot = createRobot(hall.root), hallSolids = [...solid.list]
const ground = createGround(renderer, scene, pet, PHONE ? 384 : 768), mirror = createReflection(renderer, scene, hall, PHONE ? .28 : .36), trail = createTrail(renderer, hall), witness = createWitness(renderer, scene, pet, eye => mirror.shoot(eye, 288, 160))

const held = {}, stick = {x: 0, y: 0}, game = {screen: 'loading', part: 'menu', time: 0, clock: 0, bot: false, hide: 0, wet: 1, doubt: 0, inv: 1, invShown: 0, best: null, stare: 0, calm: 0, legs: 0, yaw: 0, pitch: .25, dist: .97, shake: 0, over: '', reveal: 0, revealTo: 0, paused: false, t: 0, looks: 0, dry: 0, closest: 9, seenBy: 0, point: new T.Vector3(), hearts: 0, loom: 0, still: 0, t0: 9}
const lampAt = Object.assign(new T.Vector3(), {k: 0}), UP = [0, 1, 0], upAt = new T.Vector3(0, 1, 0), GLOW = new T.Color(.16, .42, .46), cam = {p: new T.Vector3(), at: new T.Vector3(), fov: 40, up: new T.Vector3(0, 1, 0)}, v = new T.Vector3(), w = new T.Vector3(), q = new T.Vector3(), camU = new T.Vector3()
const setScreen = name => { game.screen = name; document.body.dataset.screen = name; for (const id of ['menu', 'hud', 'end']) $('#' + id).inert = (name === 'play' ? 'hud' : name) !== id; if (name === 'play') $('#hud').inert = false }
const fact = id => FACTS.find(f => f.id === id)

// ---- facts and lines on the picture
let factFor = 0, hintFor = 0, next = null
function tell(id, seconds = 7) { const f = fact(id); if (!f) return; $('#factBig').textContent = f.big; $('#factTitle').textContent = f.title; $('#factText').textContent = f.text; $('#fact').classList.add('on'); factFor = seconds }
function hint(text, seconds = 3.2) { $('#hint').textContent = text; $('#hint').classList.add('on'); hintFor = seconds }

// ---- parts of the night
function stage(name) { hall.root.visible = guard.root.visible = name === 'hall'; guard.lamp.visible = true; guard.lamp.shadow.autoUpdate = name === 'hall'; sea.root.visible = name === 'sea'; pipe.root.visible = name === 'pipe'; light.lamps.value = name === 'hall' ? 1 : 0; solid.list.length = 0; if (name === 'hall') solid.list.push(...hallSolids); solid.everything() }
function menuPose() {
  stage('hall'); game.part = 'menu'; game.t = 0; sim.water = 1; sim.swim = 0; sim.hole = null; sim.height = .045; sim.lie = null
  for (const a of sim.arms) { a.point = null; a.free = 0; a.reach = 1 } sim.place(START.x - .33, 1.34, -1.40, .97, 0, .22); sim.flat = 0;
  // Four arms on the glass, the others on the rock.
  const X = START.x - .046, Z = -1.38; [[0, -.11, .13], [7, -.12, -.15], [1, .20, .30], [6, .15, -.31]].forEach(([k, y, z]) => { sim.arms[k].fix = [X, 1.36 + y, Z + z] }); for (const [k, c] of [[1, 4.6], [0, -2.0], [7, 1.8], [6, -2.6], [2, 1.5], [5, -1.5]]) sim.arms[k].curl = sim.arms[k].curlTo = c
 game.hide = -.3; guard.place(.6, -9, 0); game.yaw = 0
}
// Inside the tank the animal sits on the back of the glass. The pane itself is thin and has two sides.
hallSolids.push((() => { const o = solid.box(START.x - .012, (START.y0 + 2.60) / 2, START.z, .012, (2.60 - START.y0) / 2, START.w / 2, 0, 'glass'); return o })())
{ const i = hallSolids.findIndex(o => o.tag === 'home'), S = START; hallSolids.splice(i, 1); const push = (...a) => hallSolids.push(solid.box(...a)); push(S.x - .05, (S.y0 - .07) / 2, S.z, .06, (S.y0 - .07) / 2, S.w / 2 + .07, 0, 'cabinet'); push(S.x - .6, 2.62, S.z, .6, .015, S.w / 2 + .07, 0, 'lid') }
function leave() { // out through the cable hole
  hush(true);
  if (game.part !== 'menu') return; setScreen('play'); game.part = 'climb'; game.t = 0; game.clock = 0; sim.swim = 1; for (const a of sim.arms) { a.fix = null; a.free = 1; a.curlTo = a.k % 2 ? .4 : -.4 } audio.play('tap'); $('#count').textContent = ''
}
// He had a feeling all along: then he comes to the drain in time to see the last arm, and waves back. If he never noticed a thing he walks on, eating.
function farewell(dt) {
  const g = guard; if (g.mood !== 'round') { g.mood = 'round'; g.crouch = 0 } const knows = game.knows = game.scare > .28 || game.looks > 2
  if (!knows) { g.bite = g.bite || (game.t > 2 && game.t < 2.1 ? 1 : 0); g.move(dt, {x: -.8, z: -6}, .6, null); g.pose(); return }
  const to = {x: DRAIN[0] - .75, z: DRAIN[2] + 1.7}, d = hypot(g.x - to.x, g.z - to.z); q.set(DRAIN[0], .05, DRAIN[2]); g.wave = clamp((g.wave || 0) + (game.t > 3.9 && d < .5 ? dt : -dt) * 1.3, 0, 1); g.move(dt, d > .15 ? to : null, 1.25, q); g.pose(); if (g.wave > .4 && !game.hummed) { game.hummed = true; audio.play('hum', .7) } game.bye += (g.wave - game.bye) * min(1, dt * 3); if (g.step) audio.play('step', .5, 0)
}
function startPour(which) {
  game.part = which; game.t = 0; audio.play('pour'); if (which === 'pour') tell('squeeze', 4.3)
  if (which === 'pour') createPour(sim, {c: START.hole, axis: [1, 0, 0], r: .036, seconds: 4.0, fan: true, after() { // lets go of the hood and drops into the puddle
    game.part = 'drop'; game.t = 0; sim.water = 0; sim.height = .055; sim.air = 1; sim.v = [1.15, .9, -.35]; for (const a of sim.arms) { a.free = 1; a.curlTo = a.k % 2 ? 1 : -1 } audio.play('show') }})
  else { hush(true); createPour(sim, {c: DRAIN, axis: [0, -1, 0], r: .050, seconds: 7.6, dive: true, after: intoPipe}) }
}
const urge = () => { if (held.hide) return; hintFor = 0; $('#hint').classList.remove('on'); hush(false); $('#hold').classList.remove('now'); void $('#hold').offsetWidth; $('#hold').classList.add('now'); $('#eye').classList.add('now') }
const hush = quiet => { $('#hold').classList.toggle('quiet', quiet || game.fooled > 0) } // once it has worked nobody needs to be told
function intoPipe() { stage('pipe'); game.part = 'pipe'; game.t = 0; sim.water = 1; sim.swim = 1; sim.hole = null; sim.lie = null; sim.place(0, 0, 11, 0, 1, 0); sim.n = [0, 0, -1]; sim.square(); for (const a of sim.arms) a.free = 1; bunch(.02); audio.play('pipe'); audio.air(.2); lens.forget(); hush(true); $('#fact').classList.remove('on'); $('#hint').classList.remove('on') }
// All arms together behind the body.
function bunch(wide) { const {P, Q, b, n, f, r} = sim; for (const a of sim.arms) for (let i = 0; i < 24; i++) { const j = (a.k * 24 + i) * 3, l = .042 + i * .031, s = min(1, i / 5) * wide + .035; for (let c = 0; c < 3; c++) P[j + c] = Q[j + c] = b[c] - n[c] * l * .95 + (f[c] * cos(a.a) + r[c] * sin(a.a)) * s } for (let c = 0; c < 3; c++) sim.m[c] = b[c] + n[c] * .23; sim.mv = [0, 0, 0] }
function intoSea() { stage('sea'); sim.water = 1; sim.swim = 1; sim.hole = null; hush(true); game.part = 'sea'; game.t = 0; sim.place(0, 1, 1.0, 0, 1, 0); sim.n = [0, 0, -1]; sim.square(); for (const a of sim.arms) a.free = 1; sim.v = [0, 0, -1.6]; for (const a of sim.arms) a.curlTo = a.curl = (a.k % 2 ? 1 : -1) * (.25 + .12 * (a.k % 3)); bunch(.03); audio.play('splash'); audio.play('sea'); audio.air(0); lens.forget(); $('#count').innerHTML = ''; next = [2.6, 'sea'] }
function finish(how) {
  if (game.part === 'over') return
  game.over = how; game.part = 'over'; game.t = 0; const b = game.best || shoot(); game.best = b; stage('hall'); pet.give(b.pet); $('#count').textContent = ''
  const pct = Math.round(b.inv * 100), secs = game.clock, free = how === 'free'; game.score = Math.round((pct * 10 * (free ? 1 : .4) + (free ? max(0, 90 - secs) * 5 : 0) + (game.dared ? BONUS * (free ? 1 : .4) : 0)) * (1 + .1 * (night - 1))); game.night = night; if (free && !FILM) { night++; try { localStorage.setItem('octopus-night', String(night)) } catch {} }
  $('#endTitle').innerHTML = free ? 'He looked straight at it. <em>Can you see it?</em>' : how === 'found' ? 'He saw you. <em>Can you?</em>' : 'Too dry to go on. <em>He carried you back.</em>'
  $('#endText').textContent = free ? `${game.night > 1 ? 'Night ' + game.night + '. ' : ''}This is what he saw: ${PLACES[b.place]}.${game.dared ? ` Dare done: +${BONUS}.` : ''}` : 'He put you back in your tank, gently. The lid is still loose.'
  $('#numbers').innerHTML = [[pct + '%', 'invisible'], [b.dist.toFixed(1) + ' m', 'from his eyes'], used.size ? [used.size + '/' + Object.keys(PLACES).length, 'hiding places'] : ['', ''], free ? [secs > 15 ? Math.round(secs) + ' s' : '', 'to the sea'] : [Math.max(0, Math.round(b.left)) + ' m', 'still to go']].filter(([a]) => a).map(([a, c]) => `<div><dt>${c}</dt><dd>${a}</dd></div>`).join('')
  const f = fact(free ? 'inky-route' : 'inky-lid'); $('#endFact').innerHTML = f ? `<span>${f.text}</span><span>${f.short}</span>` : ''; game.reveal = game.revealTo = 0; $('#reveal').textContent = 'Show me'; setScreen('end'); lens.forget(); try { document.exitPointerLock?.() } catch {} window.OWA?.score?.(game.score, {unit: 'pts', board: 'escape'})
}
const left = () => max(0, hypot(sim.b[0] - DRAIN[0], sim.b[2] - DRAIN[2]) + sim.b[1])
// The things to hide on. Which ones were used is remembered from one night to the next, where the browser lets us.
let night = 1; try { night = max(1, Math.min(99, Number(localStorage.getItem('octopus-night')) || 1)) } catch {}
if (FILM) night = Number(new URLSearchParams(location.search).get("night")) || 1
// Every escape makes the next night a little harder: he walks faster, trusts his eyes more, and it is wet in other places.
const hard = () => 1 - exp(-(night - 1) * .28), WET0 = PUDDLES.map(p => [...p])
function weather() { let k = night * 7919; const r = () => { k = k * 16807 % 2147483647; return k / 2147483647 }; r(); hall.puddles(WET0.map((p, i) => night === 1 || !i || i === WET0.length - 1 ? [...p] : [clamp((r() - .5) * 4.6, -2.2, 2.2), p[1] + (r() - .5) * 2, p[2] * (1 - .25 * hard())])) }
const PLACES = {stone: 'the stone floor', checks: 'the chequered floor', mosaic: 'the mosaic', tiles: 'the tiles', whale: 'the whale poster', reef: 'the reef poster', wall: 'the wall', chairs: 'the yellow chairs', bucket: 'the mop bucket', robot: 'Mavis, the cleaning robot', sign: 'the warning sign', bench: 'the bench', column: 'the jellyfish column', glass: 'the glass'}
// From the second night on there is a dare: one place to fool him on, another one every night.
const DARES = ['mosaic', 'robot', 'whale', 'column', 'bucket', 'chairs', 'sign', 'reef', 'bench', 'glass', 'tiles', 'wall'], BONUS = 300, dare = () => night > 1 ? DARES[(night - 2) % DARES.length] : ''
let used = new Set(); try { used = new Set(JSON.parse(localStorage.getItem('octopus-places') || '[]').filter(k => PLACES[k])) } catch {}
function where() {
  const [x, y, z] = sim.b, t = near(x, y, z).o?.tag || ''; if (t === 'leg') return 'chairs'; if (PLACES[t]) return t; if (t === 'cabinet' || t === 'lid') return 'glass'
  if (y < .25 && abs(x) < 3) return hypot(x - MOSAIC[0], z - MOSAIC[1]) < MOSAIC[2] ? 'mosaic' : z < -15.6 ? 'tiles' : z < -2.15 && z > -10.4 ? 'checks' : 'stone'
  return x > 0 && z < -2.2 && z > -4.6 && y < 1.8 ? 'whale' : x < 0 && z < -7.85 && z > -8.95 && y < 1.75 ? 'reef' : 'wall'
}
// What the guard sees right now, kept so that it can be looked at later.
const shoot = () => ({place: where(), pet: pet.keep(), eye: guard.eye.clone(), aim: guard.aim.clone(), at: new T.Vector3(...sim.b), r: [robot.x, robot.z, robot.yaw], g: {x: guard.x, z: guard.z, yaw: guard.yaw, crouch: guard.crouch, walk: guard.walk}, inv: game.inv, dist: guard.eye.distanceTo(v.set(...sim.b)), left: left(), side: random() < .5 ? -1 : 1})

// ---- the guard's mind
const ROUND = [[.5, -5.2], [.9, -3.4], [-.6, -7.6], [-.9, -10.4], [.8, -13.6], [-.5, -15.6], [.6, -11.5], [-.4, -8.0]]
// What he says when he finds nothing: about the thing he looked at, and never the same twice in a round.
const SAYS = {robot: ['Good work, Mavis.', 'You missed a spot, Mavis.'], whale: ['Same whale as yesterday.'], reef: ['Nice poster.'], chairs: ['Who stacks these?'], bucket: ['Smells of mop.'], sign: ['Wet floor. Yes.'], bench: ['I should sit down.'], column: ['Evening, jellies.'], glass: ['Clean glass. Good.'], mosaic: ['That tile looked at me.'], tiles: ['Somebody should scrub this.'], wall: ['Just the wall.'], checks: ['Hm. Nothing.', 'Chess, anyone?'], stone: ['Hm. Just a wet patch.']}, OFTEN = ['Too much coffee.', 'I need a holiday.', 'Was that patch here before?', 'Hm. Nothing.', 'Must be the light.'], said = new Set()
const say = here => { const line = [...SAYS[here] || [], ...OFTEN].find(l => !said.has(l)) || 'Hm.'; said.add(line); return `\u201c${line}\u201d` }
let hello = 0, leg = 0, sweep = 0, beat = 0, jit = ROUND.map(() => 0)
function think(dt) {
  const b = sim.b, d = hypot(b[0] - guard.x, b[2] - guard.z), g = guard; sweep += dt; if (++beat % 6 === 0) g.pose()
  v.set(b[0], b[1], b[2]).sub(g.lamp.position); const away = v.length(), inCone = v.dot(g.dir) / away > .974, open = inCone && away < 7.5 && clearTo(g.lamp.position.x, g.lamp.position.y, g.lamp.position.z, b[0], b[1] + .05, b[2], .01) > 1 - .22 / away
  game.lit = open; game.calm = max(0, game.calm - dt)
  if (open) { const see = max(0, .80 + .09 * hard() - game.inv) * (1.1 - away * .09) + min(.5, sim.speed) * .3; game.doubt = clamp(game.doubt + (see * (g.mood === 'stare' ? 1.0 : .8) - .10) * dt, 0, game.calm > 0 ? .3 : g.mood === 'round' ? .55 : 1) } else game.doubt = max(0, game.doubt - dt * .10)
  game.closest = min(game.closest, away); game.scare = max(game.scare, game.doubt)
  if (g.mood === 'round') {
    const to = {x: ROUND[leg][0] + jit[leg], z: ROUND[leg][1]}; if (leg < 2) to.x = clamp(b[0] + 1.1 * (b[0] < 0 ? 1 : -1), -1.6, 1.9); if (hypot(to.x - g.x, to.z - g.z) < .4) { leg = (leg + 1) % ROUND.length; if (random() < .6) g.bite = 1 }
    q.set(g.x + sin(g.yaw) * 2.9 + cos(g.yaw) * 1.5 * sin(sweep * .9), .1, g.z + cos(g.yaw) * 2.9 - sin(g.yaw) * 1.5 * sin(sweep * .9)); if (d < 5.5 && game.calm <= 0) q.lerp(v.set(b[0], b[1], b[2]), smooth(5.5 - d, 0, 1.6))
    if (b[1] < .6 && d < 1.7) { // he never steps on anybody: his way bends round the animal, also when he does not know it is there
      const dx = to.x - g.x, dz = to.z - g.z, l = hypot(dx, dz) || 1, ahead = ((b[0] - g.x) * dx + (b[2] - g.z) * dz) / l, side = ((b[0] - g.x) * dz - (b[2] - g.z) * dx) / l
      if (ahead > -.2 && abs(side) < .85) { const s = side > 0 ? -1 : 1, k = 1.25 - abs(side) * .5; to.x = clamp(g.x + dx / l * max(.35, ahead) + dz / l * s * k, -2.3, 2.6); to.z = g.z + dz / l * max(.35, ahead) - dx / l * s * k }
      if (d < .72) { const e = (.72 - d) * min(1, dt * 5) / max(d, .05); g.x += (g.x - b[0]) * e; g.z += (g.z - b[2]) * e }
    }
    g.move(dt, to, .78 + .34 * hard(), q)
    if (open && game.calm <= 0 && away < 5.2) { g.mood = 'stare'; game.stare = 0; audio.play('notice'); game.point.set(...b); game.looks++; if (game.looks === 1) urge() }
  } else if (g.mood === 'stare') {
    game.stare += dt; if (open) game.point.lerp(v.set(...b), min(1, dt * (.4 + 3 * (1 - game.inv)))); const near0 = 1.55, dx = g.x - game.point.x, dz = g.z - game.point.z, l = hypot(dx, dz) || 1, to = {x: clamp(game.point.x + dx / l * near0, -2.1, 2.5), z: game.point.z + dz / l * near0}, walk = l > near0 + .15; q.copy(game.point); q.x += .34 * sin(sweep * 1.5); q.z += .26 * cos(sweep * 1.1); q.y += .04; g.move(dt, walk ? to : null, .62, q)
    if (!walk || game.stare > 3.5) game.near = (game.near || 0) + dt; if (open && game.stare > .8) { const call = away - (game.best?.found ? 9 : 0); if (!game.best || away < game.best.reach - .04) { game.best = shoot(); game.best.reach = away } }
    if (game.doubt >= 1) { game.best = shoot(); game.best.found = true; g.mood = 'found'; audio.play('found'); hush(true); game.t = 0; hello = 0; g.down = false; game.meet = 0; hint('“Oh. Hello, you.”', 6); game.doubt = 1 }
    else if (game.near > 2.4 && (game.doubt < .42 || !open || game.near > 7)) { game.near = 0; const here = where(), won = game.best && here === dare() && !game.dared; if (won) game.dared = true; if (game.best) { used.add(here); try { localStorage.setItem('octopus-places', JSON.stringify([...used])) } catch {} } g.mood = 'round'; g.shrug = 1; g.bite = 0; game.calm = 9 - 4 * hard(); game.doubt = 0; audio.play('shrug'); const words = say(game.ride ? 'robot' : here); hint(won ? `${words} Dare done: +${BONUS}` : words, won ? 3.4 : 2.6); game.peek = 0; game.fooled++; next = [2.6, ['colour-blind', 'fast-change', 'papillae', 'taste-touch'][(game.looks - 1) % 4]] }
  } else { // he goes down on one knee and holds out what he has; an arm goes to see what it is
    const k = 1 / max(.01, d), dx = (g.x - b[0]) * k, dz = (g.z - b[2]) * k; if (!g.down && d > 1.22) g.move(dt, {x: b[0], z: b[2]}, .9, v.set(b[0], b[1], b[2])); else { g.down = true; g.move(dt, null, 0, v.set(b[0] + dx * .12, .05, b[2] + dz * .12)) }
    g.give = (g.give || new T.Vector3()).set(b[0] + dx * .46, .36, b[2] + dz * .46); if (g.kneel > .4) sim.arms[0].pull = .05 + .2 * smooth(g.kneel, .4, 1), sim.arms[0].point = [b[0] + dx * .43, .37 + .012 * sin(game.time * 3), b[2] + dz * .43]; if (g.kneel === 1) hello += dt; if (hello > 2.0 || game.t > 7) finish('found') }
  if (g.step) { const e = max(.05, 1 - d / 9); audio.play('step', e * .8, clamp((g.x - b[0]) * cos(game.yaw) * .3, -.8, .8)) }
  if (g.mood === 'round' && (game.hum = (game.hum || 3) - dt) < 0) { game.hum = 9 + random() * 5; audio.play('hum', max(.08, 1 - d / 10) * .8) }
}

// ---- the player
const stuck = {p: [0, 0, 0], way: [0, 0, 0], t: 0, k: 1}, wish = [0, 0, 0], fwd = new T.Vector3(), rgt = new T.Vector3()
function steer(dt) {
  let x = (held.right ? 1 : 0) - (held.left ? 1 : 0) + stick.x, y = (held.up ? 1 : 0) - (held.down ? 1 : 0) + stick.y; const l = hypot(x, y); if (l > 1) { x /= l; y /= l }
  // Forward is away from the camera, or up when the wall is in the way.
  const n = q.set(...sim.n), cy = game.yaw; fwd.set(-sin(cy), 0, -cos(cy)); rgt.set(cos(cy), 0, -sin(cy)); const f1 = fwd.clone().addScaledVector(n, -fwd.dot(n)), k = 1 - f1.length(); if (k > .02) { const up = w.set(0, fwd.dot(n) > 0 && n.y < .3 ? -1 : 1, 0); up.addScaledVector(n, -up.dot(n)); f1.addScaledVector(up, k * 1.4) } if (f1.lengthSq() > .001) f1.normalize(); rgt.addScaledVector(n, -rgt.dot(n)); if (rgt.lengthSq() > .001) rgt.normalize()
  // Pushed into a corner it would rock to and fro between two walls. It notices that it gets nowhere, and settles until asked for something else.
  const s1 = stuck, way = [x, y, game.yaw]; for (let c = 0; c < 3; c++) s1.p[c] += (sim.b[c] - s1.p[c]) * min(1, dt * 2.2); const gone = hypot(sim.b[0] - s1.p[0], sim.b[1] - s1.p[1], sim.b[2] - s1.p[2]);
  if (l < .1 || hypot(way[0] - s1.way[0], way[1] - s1.way[1], (way[2] - s1.way[2]) * 1.5) > .35) { s1.t = 0; s1.way = way; s1.k = 1 } else { s1.t = game.hide < 0 && gone < .13 ? s1.t + dt : max(0, s1.t - dt); if (s1.t > .7) s1.k = max(.03, s1.k - dt * 3) }
  const speed = s1.k * lerp(.74, .09, clamp(game.hide * 1.2, 0, 1)) * (game.wet > 0 ? 1 : .45); wish[0] = (f1.x * y + rgt.x * x) * speed; wish[1] = (f1.y * y + rgt.y * x) * speed; wish[2] = (f1.z * y + rgt.z * x) * speed
  // Turning goes along by itself while crawling.
  if (l > .1 && !held.look) { const side = x * dt * .9; game.yaw -= side } return l
}
function think4bot() { // plays like someone who has understood it
  const b = sim.b, passed = b[2] < guard.z - .3, d = hypot(guard.x - b[0], guard.z - b[2]), side = guard.x > b[0] ? -1.7 : 1.9, dz = b[2] - DRAIN[2], tx = !passed && d < 7 && guard.mood === 'round' ? side : PUDDLES.reduce((x, q) => game.wet < .6 && q[1] < b[2] && b[2] - q[1] < 3 ? q[0] : x, DRAIN[0])
  game.yaw += (-clamp(atan2(tx - b[0], max(.4, dz > 3 ? 2.6 : dz)), -1.1, 1.1) - game.yaw) * .03; const danger = guard.mood === 'stare' || (game.lit && game.calm <= 0) || (d < 3.6 && !passed && game.calm <= 0); held.hide = danger && b[1] < .3; held.up = !held.hide; held.left = held.right = false
}
function crawl(dt) {
  game.t0 += dt; game.peek += dt;
  if (game.bot) think4bot(); const pressed = held.hide && game.part === 'crawl' && guard.mood !== 'found'; if (pressed && !game.wasHid) { audio.play('hide'); hush(true); $('#eye').classList.remove('now') } if (!pressed && game.wasHid) { audio.play('show'); hush(false) }; game.wasHid = pressed
  game.hide = clamp(game.hide + dt * (pressed ? 1.7 : -2.5), -.3, 1.42); const h = clamp(game.hide, 0, 1); if (guard.mood === 'found') game.hide = max(-.3, game.hide - dt * 2.3); sim.flat += (h - sim.flat) * min(1, dt * 7); skin.wave.value = game.hide; skin.hush.value = h
  steer(dt); const met = guard.mood === 'found'; robot.move(dt, guard); { const h = near(...sim.b), on = h.o === robot.body && h.d < .13 && sim.b[1] > .1; sim.shy = null; if (on) robot.carry(sim); if (on && !game.ride) { game.ride = true; audio.play('beep'); if (!game.rode) { game.rode = true; hint('She does not seem to mind.', 3) } } if (!on && h.d < .1) game.ride = false; if ((game.beep = (game.beep ?? 5) - dt) < 0) { game.beep = 7 + 5 * random(); audio.play('beep', .5 * max(0, 1 - hypot(robot.x - sim.b[0], robot.z - sim.b[2]) / 7)) } } if (met) wish.fill(0); solid.focus(...sim.b); // An octopus does not have to look where it is going: it crawls half sideways, one eye on us.
  let face = null; if (met) face = [guard.x - sim.b[0], 0, guard.z - sim.b[2]]; else if (sim.speed > .04) { const x = (held.right ? 1 : 0) - (held.left ? 1 : 0) + stick.x; game.lean += (abs(x) > .3 ? -Math.sign(x) : 0) * dt * 1.6; game.lean = clamp(game.lean, -1, 1); if (abs(x) <= .3) game.lean += (Math.sign(game.lean || 1) - game.lean) * dt; const a = game.lean * 1.12, c = cos(a), s = sin(a), v0 = sim.v, n = sim.n; face = [v0[0] * c + (n[1] * v0[2] - n[2] * v0[1]) * s, v0[1] * c + (n[2] * v0[0] - n[0] * v0[2]) * s, v0[2] * c + (n[0] * v0[1] - n[1] * v0[0]) * s] }
  sim.step(dt, wish, face); solid.everything(); if (sim.stepped !== game.legs) { game.legs = sim.stepped; if (random() < .7) audio.play(random() < .5 ? 'suck' : 'pop', .5) }
  if ((game.drip = (game.drip || 0) + dt) > .07) { game.drip = 0; trail.add(sim, game.wet); if (robot.speed > .05) trail.wipe(robot.x, robot.z, .25) }
  // Water: it dries on the way and drinks from puddles.
  const b = sim.b, bath = b[1] < .2 && PUDDLES.some(([x, z, r]) => hypot(b[0] - x, b[2] - z) < r * .85) || hypot(b[0] - 1.95, b[2] + 6) < .3 && b[1] > .3; if (bath) { if (game.wet < .9 && !game.bath) audio.play('wet'); game.wet = min(1, game.wet + dt * .7) } else game.wet = max(0, game.wet - dt / 42); game.bath = bath
  if (game.wet <= 0) { game.dry += dt; if (game.dry > 9) finish('dry') } else game.dry = 0
  if (guard.mood === 'found') { game.t += dt } else game.clock += dt
  // The number, four times a second while someone is looking.
  if ((game.lit || held.hide || guard.mood === 'stare') && game.time - lastSeen > .24) { lastSeen = game.time; dress(); lights(0); pet.update(0, null, false); if (game.hide > -.29) ground.shoot(); const got = v => { if (v !== null && game.part === 'crawl') game.inv += (v - game.inv) * .75 }; FILM ? got(witness.look(guard.eye)) : witness.glance(guard.eye).then(got) }
  think(dt); if (game.part !== 'crawl') return
  const go = hypot(b[0] - DRAIN[0], b[2] - DRAIN[2]); if (go < .36 && b[1] < .15 && guard.mood !== 'found') startPour('drain')
  if (guard.mood === 'stare') { game.hearts -= dt; if (game.hearts < 0) { game.hearts = 1.15 - .5 * game.doubt; audio.play('heart', .5 + .5 * game.doubt) } }
}

const swimTo = [0, 0, 0]
function simulate(dt) {
  game.time += dt; if (game.paused) return; const p = game.part; if (p !== 'crawl') game.t += dt
  if (p === 'menu') { if (game.lookX !== undefined) { const a = sim.arms[1]; a.fix[2] += (clamp(-1.02 - (game.lookX || 0) * .62, -1.55, -.75) - a.fix[2]) * dt * 3; a.fix[1] += (clamp(1.40 + (game.lookY || 0) * .32, 1.12, 1.72) - a.fix[1]) * dt * 3 } solid.focus(...sim.b); sim.step(dt, [0, 0, 0], [.97, 0, .22]); solid.everything(); guard.move(dt, null, 0, v.set(.9 + 1.2 * sin(game.time * .3), .2, -5)); }
  else if (p === 'climb') { // a jet of water, and it is up at the port
    const b = sim.b, h = START.hole, dx = h[0] - .13 - b[0], dy = h[1] - .20 - b[1], dz = h[2] - b[2], l = hypot(dx, dy, dz) || 1, s = min(1.5, l * 5 + .2) * smooth(game.t, 0, .35); sim.jet = 1 - smooth(game.t, .1, .7); sim.step(dt, [dx / l * s, dy / l * s, dz / l * s]); if (l < .07 || game.t > 1.5) { sim.swim = 0; for (const a of sim.arms) { a.free = 0; a.fix = null } startPour('pour') } }
  else if (p === 'pour' || p === 'drain') { if (p === 'drain') farewell(dt); { const was = sim.hole.t; sim.hole.step(dt); if (p === 'drain' && was < .95 && sim.hole?.t >= .95) audio.play('pop', 1.6) } solid.focus(...sim.b); if (sim.hole) sim.step(dt, [0, 0, 0]); solid.everything(); if (p === 'pour') guard.move(dt, null, 0, v.set(1, .1, -5.5)) }
  else if (p === 'drop') { const falling = sim.air; solid.focus(...sim.b); sim.step(dt, [0, 0, 0], [0, 0, -1]); solid.everything(); if (falling && !sim.air) { audio.play('splash', .8); game.t = 0 } if (!sim.air && game.t > .45) { game.part = 'crawl'; game.t = 0; game.t0 = 0; hush(false); night > 1 ? hint(`Tonight’s dare: ${PLACES[dare()]}`, 5) : hint(PHONE ? 'Left thumb to crawl' : 'WASD to crawl'); } }
  else if (p === 'crawl') crawl(dt)
  else if (p === 'pipe') { sim.jet = .5 + .5 * sin(game.t * 9); sim.step(dt, [.12 * sin(game.t * 4), .10 * cos(game.t * 3.1), -5.4]); if (sim.b[2] < -11.6) intoSea() }
  else if (p === 'sea') { const beat = game.t * 2.4, pulse = max(0, sin(beat)) ** 2; sim.jet = pulse; const sp = .30 + .55 * pulse, up = smooth(game.t, 1.2, 6), way = 1.42 * smooth(game.t, .5, 2.4) - .55 * smooth(game.t, 6.5, 10); swimTo[0] = sp * sin(way); swimTo[1] = sp * (.06 + .34 * up); swimTo[2] = -sp * cos(way); sim.puff = -.8 * pulse; { const k = 1 - exp(-dt * 1.2), s = smooth(game.t, 1, 3); sim.f[0] += (0 - sim.f[0]) * k; sim.f[1] += (lerp(1, .45, s) - sim.f[1]) * k; sim.f[2] += (.9 * s - sim.f[2]) * k } sim.step(dt, swimTo); if (game.t > 11 && !game.bot || game.t > 11.5) finish('free') }
  else if (p === 'over') { game.reveal += clamp(game.revealTo - game.reveal, -dt / 1.1, dt / 1.1); const k = game.best.pet; skin.wave.value = lerp(k.wave, -.3, game.reveal); skin.hush.value = k.hush * (1 - game.reveal) }
  if (next && (next[0] -= dt) <= 0) { if (game.part === 'sea') tell('three-hearts', 6); else if (game.part === 'crawl' && guard.mood === 'round' && !held.hide) hint(fact(next[1]).line, 5); next = null }
  if (factFor > 0 && (factFor -= dt) <= 0) $('#fact').classList.remove('on'); if (hintFor > 0 && (hintFor -= dt) <= 0) $('#hint').classList.remove('on')
}
let spare = 0, passed = 0
const advance = seconds => { audio.now += seconds; spare += seconds; passed += seconds; while (spare > STEP * .5) { simulate(STEP); spare -= STEP } }

// ---- the camera
function shot(dt) {
  // At the drain the camera stays above the floor while the animal goes under it.
  const b = game.part === 'drain' ? [lerp(sim.b[0], DRAIN[0], .5), max(.05, sim.b[1]), lerp(sim.b[2], DRAIN[2], .5)] : sim.b, p = game.part, tall = camera.aspect < 1, k = dt ? 1 - exp(-dt * 6) : 1; let near0, far0, ap = 1, fov = 40
  if (p === 'menu') {
    const s = sin(game.time * .13) * .05; fov = tall ? 46 : 2 * Math.atan(Math.tan(17 * PI / 180) * max(1, 1.66 / camera.aspect)) * 180 / PI; cam.p.set(START.x + .83 + (tall ? .42 : 0), 1.40 + (game.lookY || 0) * .04, -1.02 + s + (game.lookX || 0) * .07); cam.at.set(START.x - .15, tall ? lerp(1.18, 1.10, smooth(camera.aspect, .62, .73)) : 1.44, tall ? -1.38 : -1.12); ap = 1.1
    camera.position.copy(cam.p); camera.up.set(0, 1, 0); camera.lookAt(cam.at); const d = cam.p.distanceTo(v.set(...b)); near0 = d - .28; far0 = d + .32
  } else if (p === 'climb' || p === 'pour') {
    // Up to the port. The glass shows both sides of it: what is still in, and what is already out.
    const [hx, hy, hz] = START.hole, go = p === 'climb' ? smooth(game.t, .1, 1.1) : 1, round = smooth(game.turn = p === 'climb' && game.t < .25 ? 0 : min(1, (game.turn || 0) + dt / 1.55), 0, 1), out = p === 'pour' ? smooth(game.t, 3.3, 4.0) : 0, far1 = tall ? 1.5 : 1.12, an = lerp(.42, 1.36, round) - .30 * out, r1 = lerp(.95, .86, round) * far1 + .4 * out
    fov = lerp(tall ? 46 : 34, tall ? 50 : 42, go); v.set(lerp(START.x + .83, hx + cos(an) * r1, go), lerp(1.40, hy - .06 + .10 * round + .05 * out, go), lerp(-1.02, hz + sin(an) * r1, go)); cam.p.lerp(v, dt ? 1 - exp(-dt * 7) : 1); v.set(lerp(START.x - .15, hx, go), lerp(1.44, hy - .07 - .05 * out, go), lerp(-1.12, hz, go)); cam.at.lerp(v, dt ? 1 - exp(-dt * 7) : 1)
    camera.position.copy(cam.p); camera.up.set(0, 1, 0); camera.lookAt(cam.at); const d = cam.p.distanceTo(cam.at); near0 = d - .3; far0 = d + .4; game.yaw = 0; game.seat = 0
  } else if (p === 'crawl' || p === 'drain' || p === 'drop') {
    { const t = p !== 'crawl' ? UP : sim.n, e = dt && game.seat ? 1 - exp(-dt * 1.3) : 1; upAt.x += (t[0] - upAt.x) * e; upAt.y += (t[1] - upAt.y) * e; upAt.z += (t[2] - upAt.z) * e } const n = q.copy(upAt).normalize(), hid = clamp(game.hide, 0, 1); game.seat = min(1, (game.seat || 0) + dt * .7); const face = p === 'crawl' && (guard.mood === 'stare' || guard.mood === 'found') ? 1 : 0; game.loom += (face - game.loom) * min(1, dt * (face ? 1.6 : 1.1)); const lm = game.loom * game.loom * (3 - 2 * game.loom)
    // When he comes to look, the camera goes down behind the animal, and he stands over both.
    let turn = (atan2(b[0] - guard.x, b[2] - guard.z) - game.yaw + PI * 5) % (PI * 2) - PI; // It lands facing us, then the camera walks round behind it. Left alone for a while, it does the same.
    game.still = p === 'crawl' && sim.speed < .05 && !held.hide && lm < .05 ? game.still + min(dt, .1) * (game.ride ? 2.2 : 1) : max(0, min(game.still, 8.5) - dt * 5); const side = p === 'drop' ? 2.15 : p === 'drain' ? (2.35 + (tall ? .15 * game.bye : 0)) * smooth(game.t, 0, 1.0) : p === 'crawl' ? 2.15 * (1 - smooth(game.t0, 0, 1.5)) + 2.3 * smooth(game.still, 7, 10.5) : 0; // He waves from one fixed place, so at the drain the camera ends up looking that way, from wherever one came.
    const own = p === 'drain' ? ((game.yaw + PI) % (PI * 2) + PI * 2) % (PI * 2) - PI : game.yaw, yaw = own * (p === 'drain' ? 1 - smooth(game.t, 0, 2.2) : 1) + turn * lm * .86 + side
    let dist = game.dist * 1.3 * (tall ? 1.52 : 1) * lerp(1, .86, hid) * lerp(1, 1.06, lm), pit = lerp(lerp(game.pitch, .24, min(1, side)), .27, lm); dist *= lerp(1, .74, min(1, side)); if (p === 'drain') { dist *= lerp(1, tall ? .46 : camera.aspect > 2 ? .54 : .64, smooth(game.t, 0, 1.5)); pit = lerp(pit, .30, smooth(game.t, 0, 1.2)); pit = lerp(pit, .13, game.bye); dist *= lerp(1, 1.5, game.bye) }
    v.set(b[0], b[1] + .02, b[2]).addScaledVector(n, .05); w.set(sin(yaw) * cos(pit), sin(pit), cos(yaw) * cos(pit)); const wall = (1 - smooth(abs(n.y), .55, .85)) * .45, below = smooth(-n.y, .1, .7); fwd.copy(n); const bend = u => { u.addScaledVector(fwd, wall); u.y = lerp(u.y, -abs(u.y) - .25, below); return u.normalize() }; bend(w)
    // If something large is in the way it looks for a better place: higher, or a little to one side.
    solid.large(); let room = clearTo(v.x, v.y, v.z, v.x + w.x * dist, v.y + w.y * dist, v.z + w.z * dist, .06); if (room > .9) game.way = 0; if (room < .72 || game.way) { let best = room + (game.way ? 0 : .1), way = 0, i = 0; for (const [dp, dy] of [[.35, 0], [.75, 0], [.2, .6], [.2, -.6], [.5, 1.1], [.5, -1.1]]) { i++; camU.set(sin(yaw + dy) * cos(pit + dp), sin(pit + dp), cos(yaw + dy) * cos(pit + dp)); bend(camU); const c = clearTo(v.x, v.y, v.z, v.x + camU.x * dist, v.y + camU.y * dist, v.z + camU.z * dist, .06); const worth = c - .12 - abs(dy) * .1 + (game.way === i ? .22 : 0); if (worth > best) { best = worth; way = i; w.copy(camU); room = c } } game.way = way }
    room = max(.36, room); q.copy(v).addScaledVector(w, dist * room); const s = dt ? 1 - exp(-dt * (p === 'drop' && sim.air ? 1.1 : lerp(3.2, 9, game.seat))) : 1; cam.p.lerp(q, s); q.copy(v).addScaledVector(fwd.set(-sin(yaw), 0, -cos(yaw)), -.02 + .5 * lm); q.y += (tall ? .32 : .29) * lm + (p === 'drain' ? (tall ? .36 : .30) * game.bye : 0); cam.at.lerp(q, dt ? 1 - exp(-dt * lerp(4, 11, game.seat)) : 1)
    for (let i = 0; i < 3; i++) { const h = near(cam.p.x, cam.p.y, cam.p.z); if (h.d < .06) { cam.p.x += h.x * (.06 - h.d); cam.p.y += h.y * (.06 - h.d); cam.p.z += h.z * (.06 - h.d) } } solid.everything()
    camera.position.copy(cam.p); camera.up.set(0, 1, 0); camera.lookAt(cam.at); fov = tall ? 58 : lerp(46, 60, lm); const d = cam.p.distanceTo(v); near0 = d - .35; far0 = d + 1.6 + .8 * lm; ap = .62 - .1 * lm; if (p === 'drain') { far0 += 1.4 * game.bye; fov += (tall ? 8 : 16) * game.bye }
    if (guard.mood === 'found') { // the two of them, from the side and from low down
      const dx = guard.x - b[0], dz = guard.z - b[2], l = hypot(dx, dz) || 1, far1 = tall ? 2.25 : 1.32; if (!game.meet) { const s = -1, room = s => clearTo(b[0] + dx * .5, .5, b[2] + dz * .5, b[0] + dx * .5 - dz / l * far1 * s, .5, b[2] + dz * .5 + dx / l * far1 * s, .1); game.side = room(s) > .95 || room(s) >= room(-s) ? s : -s; game.meetFrom = cam.p.clone(); game.meetAt = cam.at.clone(); game.meetFov = fov }
      game.meet = min(1, game.meet + (dt || .001) / 1.7); const e = smooth(game.meet, 0, 1); cam.p.set(b[0] + dx * .30 - dz / l * far1 * game.side - dx / l * .50, .34, b[2] + dz * .30 + dx / l * far1 * game.side - dz / l * .50); cam.at.set(b[0] + dx * (tall ? .40 : .40), tall ? .54 : .47, b[2] + dz * .40); cam.p.lerpVectors(game.meetFrom, cam.p, e); cam.at.lerpVectors(game.meetAt, cam.at, e)
      camera.position.copy(cam.p); camera.lookAt(cam.at); fov = lerp(game.meetFov, tall ? 56 : 52, e); const d = cam.p.distanceTo(cam.at); near0 = d - .6; far0 = d + .15; ap = .8 }
  } else if (p === 'pipe') { // It comes at us, shoots past, and we look after it towards the light.
      const t = game.t, by = smooth(t, 1.35, 2.35), o = lerp(-1.06 + .16 * smooth(t, 0, 1.3), 1.02, by), side = sin(by * PI); camera.position.set(b[0] * .3 + .05 + .17 * side, b[1] * .3 + lerp(.10, .13, by) + .05 * side, b[2] + o); camera.up.set(.12 * sin(t * 2), 1, 0).normalize(); camera.lookAt(b[0] * .6, b[1] * .6, b[2] + lerp(-.12, -1, smooth(by, .75, 1)) * 1); fov = tall ? lerp(74, 84, by) : lerp(58, 72, by); near0 = .3; far0 = lerp(2.5, 6, by); ap = .4 }
  else if (p === 'sea') {
    // Out of the pipe towards us, then across the sun, seen from the side.
    const t = game.t, a = smooth(t, .3, 2.6), far1 = tall ? 1.85 : 1.34, set = t < .05 || !dt; v.set(lerp(.62, .10, a), lerp(-.02, -.30, a), lerp(-1.35, far1, a)); v.x += b[0]; v.z += b[2]; v.y = max(sea.hgt(v.x, v.z) + .16, b[1] + v.y); cam.p.lerp(v, set ? 1 : 1 - exp(-dt * 3.4)); v.set(b[0] + .02 * a, b[1] + (tall ? .34 : .15) * a, b[2]); cam.at.lerp(v, set ? 1 : 1 - exp(-dt * 7)); camera.position.copy(cam.p); sea.mouth.visible = cam.p.z < 1.1; camera.up.set(0, 1, 0); camera.lookAt(cam.at); fov = tall ? 62 : 48; const d = cam.p.distanceTo(v.set(...b)); near0 = d - .4; far0 = d + 5; ap = .5
  } else { // the picture the guard saw
    const s = game.best; v.copy(s.at); const d = s.eye.distanceTo(v); fov = clamp(2 * Math.atan((tall ? 1.25 : .84) / d) * 57.3, 14, 60); w.copy(v).sub(s.eye).normalize(); q.set(-w.z, 0, w.x).normalize(); camera.position.copy(s.eye); camera.up.set(0, 1, 0); v.addScaledVector(q, tall ? .10 * s.side : -.46); v.y -= tall ? .30 : .08; camera.lookAt(v); near0 = d - .5; far0 = d + .8; ap = .5
  }
  if (FILM && game.eyeAt) { const [e, a, f] = game.eyeAt; camera.position.set(...e); camera.up.set(0, 1, 0); camera.lookAt(...a); fov = f || 50; near0 = d0eye(); far0 = near0 + .7 }
  if (abs(camera.fov - fov) > .01) { camera.fov = fov; camera.updateProjectionMatrix() } camera.updateMatrixWorld(); return {near: near0, far: far0, aperture: ap}
}
const d0eye = () => camera.position.distanceTo(v.set(...sim.b)) - .3
const flareDim = () => { guard.dim = 1 - .6 * game.bye }
const BLOBS = light.blob.value
function lights(dt) {
  light.sunk.value = 0
  const b = sim.b, p = game.part, n = sim.n
  if (p === 'pipe') { key.color.set('#ffe0b4'); key.position.set(b[0] + .1, b[1] + .20, b[2] + lerp(-1.4, 1.5, smooth(game.t, 1.3, 2.3))); key.intensity = 5.5; key.target.position.set(...b); key.angle = .6; dusk.color.set('#7fd0d8'); dusk.intensity = 1.2; guard.lamp.intensity = bounce.intensity = 0; pipe.m.uniforms.head.value.set(...b) }
  else if (p === 'sea') { key.color.set('#ffd9a0'); key.position.set(b[0] + SUN.x * 3.4 + .5, b[1] + 3.2, b[2] - 1.7); key.target.position.set(...b); key.angle = .5; key.intensity = 34; dusk.color.set('#e8d9c0'); dusk.groundColor.set('#4a6a68'); dusk.intensity = 2.0; light.sunk.value = 1; guard.lamp.intensity = 0; bounce.color.set('#ffd2a0'); bounce.intensity = 1.5; bounce.position.lerpVectors(v.set(...b), camera.position, .62); bounce.position.y += .35 }
  else {
    const inTank = p === 'menu' || p === 'climb' || p === 'pour'; dusk.color.set(p === 'pour' ? '#ffd6ac' : '#6fa3c0'); dusk.groundColor.set(inTank ? '#8a9c98' : '#1a2024'); light.sunk.value = p === 'menu' ? 1 : p === 'climb' ? 1 - .6 * smooth(game.t, .4, 1.2) : p === 'pour' ? .4 * (1 - smooth(game.t, 0, 1.5)) : 0; dusk.intensity = p === 'menu' ? 1.7 : inTank ? 1.7 - 1.2 * smooth(p === 'pour' ? game.t : 0, 3.2, 4.0) : .52 + .7 * sim.wall; if (!inTank && sim.wall > .01) dusk.groundColor.lerp(GLOW, sim.wall * .8); key.color.set('#ffe9cf'); key.angle = .62; const c = p === 'over' ? game.best.at : p === 'drain' ? v.set(DRAIN[0], .05, DRAIN[2]) : v.set(...b), menu = p === 'menu' || p === 'climb' || p === 'pour'; if (p === 'over') v.copy(c)
    if (menu) { const g = p === 'menu' ? 0 : p === 'climb' ? smooth(game.t, 0, .9) : 1; key.position.set(START.x + lerp(1.25, 1.5, g), lerp(2.55, 2.9, g), -1.4 + lerp(-.25, 1.1, g)); key.intensity = lerp(25, 20, g) } else if (p === 'drop') { key.position.set(v.x + 1.1, v.y + 1.7, v.z - 1.2); key.intensity = 15 } else { const low = p === 'drain' ? smooth(game.t, 0, .8) : 0; key.position.set(v.x + lerp(-1.75, 1.3, low), min(HALL.h - .15, v.y + lerp(1.28, 1.9, low)), v.z + lerp(-.75, -.7, low)); key.position.x = max(key.position.x, lerp(-2.95, -2.22, smooth(key.position.z, -3.7, -2.9))); key.intensity = lerp(17, 15, low); const wall = p === 'crawl' ? 1 - smooth(upAt.y, .3, .8) : 0; if (wall > 0) { q.set(v.x + upAt.x * 1.35 - .5, min(HALL.h - .12, v.y + 1.7) - .9 * smooth(-upAt.y, .1, .8), v.z + upAt.z * 1.35 + .2); key.position.lerp(q, wall) } } key.target.position.copy(v)
    guard.lamp.intensity = 55 * clamp((guard.lamp.position.distanceTo(guard.aim) - .4) / 4.2, .30, 1); guard.pose(); bounce.color.set('#ffe2c2'); bounce.intensity = guard.mood === 'stare' ? 2.4 : 1.2; bounce.position.copy(guard.lamp.position).addScaledVector(guard.dir, .42); bounce.position.y -= .16; if (guard.mood === 'stare') bounce.position.lerp(q.copy(guard.eye).addScaledVector(guard.dir, .42), .72); if (guard.kneel > 0 && p === 'crawl') { const e = guard.kneel; bounce.intensity = lerp(.5, 1.5, e); bounce.position.lerp(v.set(lerp(b[0], guard.x, .45), .34, lerp(b[2], guard.z, .45)), e); key.target.position.lerp(v, e * .6); key.position.lerp(q.set(lerp(b[0], cam.p.x, .7) + .3, 1.5, lerp(b[2], cam.p.z, .7) - .3), e) } if (p === 'drain' && game.bye > .01) { bounce.intensity = 3.4 * game.bye; bounce.position.set(guard.x + .25, 1.25, guard.z - .75); flareDim() } else guard.dim = 1; guard.glare(camera.position)
  }
  { // from one part of the night to the next the lamp glides, it does not jump
    const glide = dt && (p === 'drop' || p === 'crawl' && game.t0 < 3) ? 1 - exp(-dt * (p === 'drop' ? 4 : 1.2 + 5 * game.t0 * game.t0)) : 1; lampAt.lerp(key.position, glide); key.position.copy(lampAt); lampAt.k += (key.intensity - lampAt.k) * glide; key.intensity = lampAt.k }
  if (p === 'crawl') key.intensity *= min(1, (key.position.distanceTo(key.target.position) / 1.5) ** 2); key.target.updateMatrixWorld(); light.solidness.value = 1 - .88 * skin.hush.value; key.shadow.intensity = (1 - .93 * skin.hush.value) * (1 - .42 * max(sim.wall, light.sunk.value * .6)); // beside or in glowing water no shadow is black
  guard.lamp.shadow.intensity = 1 - .9 * skin.hush.value
  if (p !== 'over') { const o = -.02; BLOBS[0].set(b[0] + n[0] * .02, b[1] + n[1] * .02, b[2] + n[2] * .02, .095); for (let k = 0; k < 8; k++) for (let i = 0; i < 5; i++) { const at = [3, 8, 13, 18, 23][i], j = (k * 24 + at) * 3; BLOBS[1 + k * 5 + i].set(sim.P[j], sim.P[j + 1], sim.P[j + 2], thick(at / 23)) } }
}
let lastSeen = -9, frames = 0
function dress() { const p = game.part; skin.wet.value = game.wet; skin.tuck.value = sim.hole?.dive ? sim.furl : 0; skin.pale.value = p === 'crawl' ? .5 * (1 - smooth(game.wet, 0, .3)) : 0; skin.mood.value += ((guard.mood === 'stare' && p === 'crawl' ? .35 : 0) - skin.mood.value) * .1; skin.spike.value = .07 + .39 * clamp(game.hide, 0, 1) * (1 - .85 * clamp(game.hide, 0, 1)); pet.gold.userData.open.value = p === 'menu' ? .35 : .62; if (p === 'menu' && game.t > 3.8) { // left alone it shows what it can do
    const c = (game.t - 3.8) % 13, on = smooth(c, 0, 2.2) * (1 - smooth(c, 5.2, 6.4)); game.hide = lerp(-.3, 1.42, on); skin.wave.value = game.hide; skin.hush.value = .42 * on; skin.spike.value = .07 + .5 * on } else if (p !== 'crawl') { skin.wave.value = -.3; skin.hush.value = 0; game.hide = -.3 } }
function draw() {
  const dt = passed; passed = 0; frames++; const p = game.part, hallOn = hall.root.visible
  hall.nightLight(1 - .82 * smooth(game.meet, 0, 1)); hall.update(game.time); if (sea.root.visible) sea.update(game.time)
  if (p !== 'over') { dress()
    if (dt) { lights(dt); const s = shot(dt); game.focus = s; const w0 = p === 'crawl' && d2(guard.lamp.position) < 36 && guard.mood !== 'round' ? guard.lamp.position : camera.position; const pk = p === 'crawl' && game.hide > .5 ? smooth(game.peek, .9, 1.1) * (1 - smooth(game.peek, 2.5, 2.8)) : 0; pet.update(dt, pk > .1 ? camera.position : w0, true, pk) } else { pet.flesh.still(); lights(0); game.focus = shot(0) }
    if (hallOn && game.hide > -.29) ground.shoot()
  } else { pet.flesh.still(); const s = game.best; robot.set(...s.r); Object.assign(guard, {x: s.g.x, z: s.g.z, yaw: s.g.yaw, crouch: s.g.crouch, walk: s.g.walk}); guard.aim.copy(s.aim); game.focus = shot(0); lights(0); guard.root.visible = false; bounce.intensity = 0; if (s.pet.hush > .01) { const keepB = sim.b, keepN = sim.n; sim.b = s.pet.b; sim.n = s.pet.n; const f = sim.f; sim.f = s.f || s.pet.f || f; ground.shoot(); sim.b = keepB; sim.n = keepN; sim.f = f } }
  pet.root.visible = !(p === 'drain' && game.t > 7.5)
  if (hallOn && p !== 'menu') mirror.shoot(camera, ...lens.size())
  hud(dt)
  const {near, far, aperture} = game.focus; lens.render({time: game.time, near, far, aperture, animal: pet.flesh, mist: hallOn ? 3.4 - 2.1 * game.loom - 1.9 * game.bye * (p === 'drain' ? 1 : 0) : 0, outline: smooth(game.reveal, 0, .4) * (1 - .55 * smooth(game.reveal, .5, 1)), exposure: p === 'sea' ? 1 : hallOn ? 1.25 : 1, fade: fadeNow()})
}
const d2 = a => (a.x - sim.b[0]) ** 2 + (a.y - sim.b[1]) ** 2 + (a.z - sim.b[2]) ** 2
const fadeNow = () => { const p = game.part, t = game.t; return p === 'drain' ? smooth(t, 7.40, 7.58) : p === 'pipe' ? 1 - smooth(t, 0, .25) : p === 'sea' ? max(1 - smooth(t, 0, .4), smooth(t, 10.4, 11)) : p === 'over' ? 0 : 0 }
const hudEl = {seen: $('#seen'), percent: $('#percent'), water: $('#water'), waterBar: $('#water i'), goal: $('#goal'), far: $('#far'), count: $('#count')}
const hudMem = {part: '', show: null, pct: -1, good: null, met: null, bars: null, wetW: '', low: null, farM: -1, pipeM: -1}
function hud() {
  if (hudMem.part !== game.part) { hudMem.part = game.part; document.body.dataset.part = game.part; if (game.part !== 'pipe') hudMem.pipeM = -1 }
  if (game.screen !== 'play') return
  const show = game.part === 'crawl' && (held.hide || guard.mood === 'stare')
  if (hudMem.show !== show) { hudMem.show = show; hudEl.seen.classList.toggle('on', show); hudEl.goal.classList.toggle('away', show) }
  if (show) {
    const pct = Math.round(game.inv * 100), good = pct >= 85
    if (hudMem.pct !== pct) { hudMem.pct = pct; hudEl.percent.textContent = pct + '%' }
    if (hudMem.good !== good) { hudMem.good = good; hudEl.seen.classList.toggle('good', good) }
  }
  const met = guard.mood === 'found', bars = game.part === 'crawl' && !met
  if (hudMem.met !== met) { hudMem.met = met; document.body.classList.toggle('met', met) }
  if (hudMem.bars !== bars) { hudMem.bars = bars; const op = bars ? '1' : '0'; hudEl.water.style.opacity = hudEl.goal.style.opacity = op }
  const wetW = (Math.round(game.wet * 1000) / 10) + '%', low = game.wet < .3
  if (hudMem.wetW !== wetW) { hudMem.wetW = wetW; hudEl.waterBar.style.width = wetW }
  if (hudMem.low !== low) { hudMem.low = low; hudEl.water.classList.toggle('low', low) }
  const farM = Math.round(left())
  if (hudMem.farM !== farM) { hudMem.farM = farM; hudEl.far.textContent = farM + ' m' }
  if (game.part === 'pipe') {
    const pipeM = Math.min(50, Math.round((11 - sim.b[2]) / 22.6 * 50))
    if (hudMem.pipeM !== pipeM) { hudMem.pipeM = pipeM; hudEl.count.innerHTML = `${pipeM} m<em>of drainpipe</em>` }
  }
}

// ---- hands
const press = (name, on = true) => { held[name] = on }
const KEYS = {KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'hide'}
const begin = () => { audio.wake(); audio.air(1); if (game.screen === 'end') { reset(); } leave(); grab() }
const grab = () => { if (!PHONE && !FILM) try { $('#world').requestPointerLock?.()?.catch?.(() => {}) } catch {} }
let last = 0, rafId = 0, started = false, hidden = document.hidden, contextLost = false
const stopLoop = () => { if (rafId) { cancelAnimationFrame(rafId); rafId = 0 } }
const startLoop = () => {
  if (FILM || !started || rafId || hidden || contextLost || game.paused) return
  last = performance.now()
  rafId = requestAnimationFrame(loop)
}
const pauseNow = (on = !game.paused) => { if (game.screen !== 'play') on = false; game.paused = on; document.body.classList.toggle('paused', on); $('#pause').inert = !on; audio.sleep(on); if (on) { stopLoop(); try { document.exitPointerLock?.() } catch {} } else startLoop() }
const again = () => { pauseNow(false); reset(); begin() }
addEventListener('keydown', e => { if (e.repeat) return; if (KEYS[e.code]) { press(KEYS[e.code]); if (game.screen === 'play') e.preventDefault() } if ((e.code === 'Enter' || e.code === 'Space') && game.screen === 'menu' && document.activeElement?.tagName !== 'BUTTON') begin(); if (e.code === 'KeyP' || e.code === 'Escape') pauseNow(); if (e.code === 'KeyR' && game.screen !== 'loading') again(); if (e.code === 'KeyM') mute() })
addEventListener('keyup', e => { if (KEYS[e.code]) press(KEYS[e.code], false) }); addEventListener('blur', () => { for (const k in held) held[k] = false; if (game.screen === 'play' && !FILM) pauseNow(true) })
// Escape gives the mouse back without telling the page about the key.
let had = false; document.addEventListener('pointerlockchange', () => { const on = !!document.pointerLockElement; if (had && !on && game.screen === 'play' && !game.paused) pauseNow(true); had = on })
document.addEventListener('visibilitychange', () => {
  hidden = document.hidden
  if (hidden) { stopLoop(); if (game.screen === 'play' && !FILM) pauseNow(true); audio.sleep(true) }
  else { startLoop(); if (!game.paused) audio.sleep(false) }
})
addEventListener('pagehide', () => { hidden = true; stopLoop(); if (game.screen === 'play' && !FILM) pauseNow(true); audio.sleep(true) })
addEventListener('pageshow', () => { hidden = document.hidden; if (!hidden) { startLoop(); if (!game.paused) audio.sleep(false) } })
addEventListener('resize', () => { if (started && game.paused && !hidden && !contextLost && !FILM) draw() })
renderer.domElement.addEventListener('webglcontextlost', e => {
  e.preventDefault(); contextLost = true; stopLoop()
  if (game.screen === 'play' && !FILM) pauseNow(true)
  audio.sleep(true)
})
renderer.domElement.addEventListener('webglcontextrestored', () => {
  contextLost = false; lens.forget(); tiles.redraw(); trail.clear()
  if (started && !hidden && !FILM) { if (game.paused) draw(); else startLoop() }
  if (!hidden && !game.paused) audio.sleep(false)
})
const mute = () => { audio.wake(); $('#sound').classList.toggle('muted', audio.mute()) }; $('#sound').classList.toggle('muted', audio.muted)
$('#play').onclick = begin; $('#maker').onclick = e => { if (window.OWA?.open?.($('#maker').href)) e.preventDefault() }; $('#again').onclick = $('#restart').onclick = again; $('#resume').onclick = () => { pauseNow(false); grab() }; $('#pauseButton').onclick = () => pauseNow(); $('#sound').onclick = mute
$('#reveal').onclick = () => { game.revealTo = game.revealTo ? 0 : 1; $('#reveal').textContent = game.revealTo ? 'Hide it again' : 'Show me' }
const world = $('#world'), look = (x, y) => { game.yaw -= x; game.pitch = clamp(game.pitch + y, .06, 1.2) }; let thumb = null, finger = null
world.addEventListener('pointerdown', e => { audio.wake(); if (game.screen !== 'play') return; if (e.pointerType === 'mouse') { if (e.button === 0) press('hide'); return } if (e.clientX < innerWidth * .5 && !thumb) thumb = {id: e.pointerId, x: e.clientX, y: e.clientY}; else finger = {id: e.pointerId, x: e.clientX, y: e.clientY}; world.setPointerCapture(e.pointerId) })
world.addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse') { if (game.screen === 'play' && (document.pointerLockElement || e.buttons) && abs(e.movementX) < 150 && abs(e.movementY) < 150) look(e.movementX * .0024, e.movementY * .0020); game.lookX = e.clientX / innerWidth * 2 - 1; game.lookY = 1 - e.clientY / innerHeight * 2; return }
  if (thumb?.id === e.pointerId) { const x = (e.clientX - thumb.x) / 46, y = (thumb.y - e.clientY) / 46, l = max(1, hypot(x, y)); stick.x = x / l; stick.y = y / l; $('#stick i').style.transform = `translate(${stick.x * 28}px,${-stick.y * 28}px)` } else if (finger?.id === e.pointerId) { look((e.clientX - finger.x) * .006, (e.clientY - finger.y) * .005); finger.x = e.clientX; finger.y = e.clientY }
})
const lift = e => { if (e.pointerType === 'mouse') press('hide', false); if (thumb?.id === e.pointerId) { thumb = null; stick.x = stick.y = 0; $('#stick i').style.transform = '' } if (finger?.id === e.pointerId) finger = null }; addEventListener('pointerup', lift); addEventListener('pointercancel', lift)
{ const eye = $('#eye'), set = on => e => { e.preventDefault(); press('hide', on); eye.classList.toggle('on', on) }; eye.addEventListener('pointerdown', set(true)); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) eye.addEventListener(n, set(false)) }
addEventListener('contextmenu', e => e.preventDefault())

function reset() {
  for (const a of sim.arms) a.point = a.pull = null; Object.assign(game, {time: game.time, meet: 0, clock: 0, hide: -.3, wet: 1, doubt: 0, inv: 1, best: null, stare: 0, calm: 0, near: 0, loom: 0, lean: 1, still: 0, t0: 9, legs: 0, yaw: 0, pitch: .25, over: '', reveal: 0, revealTo: 0, looks: 0, dry: 0, closest: 9, hum: 2, paused: false, score: 0, wasHid: false, lookX: undefined, lookY: undefined}); for (const k in held) held[k] = false; leg = 0; sweep = random() * 6; jit = ROUND.map(() => (random() - .5) * .9); lastSeen = -9; spare = 0; sim.time = 0; sim.breath = 0; sim.stepped = 0; sim.puff = 0; sim.jet = 0; skin.time.value = 0; skin.mood.value = 0; factFor = hintFor = 0; next = null; $('#fact').classList.remove('on'); $('#hint').classList.remove('on'); $('#hold').classList.remove('quiet'); $('#count').textContent = ''; document.body.classList.remove('paused')
  trail.clear(); weather(); robot.start(night === 1 ? .02 : random()); game.ride = game.rode = false; $('#night').textContent = night > 1 ? `Night ${night}.${PHONE ? '' : ' He is getting suspicious.'}` : 'The aquarium is closed.'; $('#sea').textContent = night > 1 ? `Tonight’s dare: fool him on ${PLACES[dare()]}.` : 'The sea is fifty metres away.'; game.eyeAt = null; game.dared = false; game.fooled = 0; game.peek = 9; game.scare = 0; game.bye = 0; game.knows = false; game.hummed = false; said.clear(); $('#play span').textContent = night > 1 ? `Slip out again` : 'Slip out'; menuPose(); setScreen('menu'); cam.p.set(0, 1, 0); passed = 0; lens.forget(); startLoop()
}
const loop = now => {
  rafId = 0
  if (hidden || contextLost || game.paused) return
  const ms = now - last; last = now
  rafId = requestAnimationFrame(loop)
  advance(min(.05, ms / 1000)); draw(); shown++; for (let i = waitFrames.length - 1; i >= 0; i--) if (shown >= waitFrames[i].n) { const w = waitFrames.splice(i, 1)[0]; w.done() } if (!busy) lens.adapt(ms)
}
let shown = 0, busy = false; const waitFrames = [], soon = n => shown >= n ? Promise.resolve() : new Promise(done => { waitFrames.push({n, done}) })
const ready = (async () => {
  const all = () => { const list = []; scene.traverse(o => { if (o.material) list.push(o) }); return list }, pause = () => new Promise(done => setTimeout(done, 16))
  await document.fonts.ready; reset(); if (FILM) { await guard.build(); await lens.warm(all()) }
  else { // first only what the first picture shows
    shot(0); scene.updateMatrixWorld(); const box = new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)), shown = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return !o.frustumCulled || !o.geometry || box.intersectsObject(o) }
    await lens.warm(all().filter(o => o.isMesh && shown(o))) }
  advance(1.5); setScreen('menu'); $('#play').disabled = false
  if (!FILM) { started = true; startLoop(); await soon(26); busy = true; await guard.build(pause); await lens.warm(all(), {pause, passes: false}); busy = false } // first the control for slow devices has its look; what comes after must not confuse it
})()

// ---- the fixed pictures
const crawlAt = (x, y, z, f = [0, 0, -1], settle = 1) => { setScreen('play'); game.part = 'crawl'; game.t = 0; sim.water = 0; sim.height = .055; sim.place(x, y, z, ...f); $('#hold').classList.remove('quiet'); advance(settle) }
// The camera and the light catch up, without a picture being drawn.
const follow = () => { const dt = passed; passed = 0; if (dt && game.part !== 'over') { dress(); lights(dt); game.focus = shot(dt); pet.update(dt, camera.position) } }
const guardAt = (x, z) => { guard.place(x, z, atan2(sim.b[0] - x, sim.b[2] - z)); guard.aim.set(...sim.b); guard.want.copy(guard.aim); game.calm = 0 }
if (FILM) window.guts = {game, robot, sim, skin, pet, hall, guard, ground, witness, renderer, scene, camera, light, cam, key, dusk, T, lens, mirror}
film({ready, lens, advance, draw, press, look, get bot() { return game.bot }, set bot(on) { game.bot = on },
  reset() { game.time = 0; game.bot = false; reset(); passed = 0 },
  shots: {
    menu: {about: 'What a stranger sees first', set() { advance(2.5) }},
    squeeze: {about: 'Through a hole the size of a coin', set() { leave(); while (game.part !== 'pour') advance(.1); follow(); advance(.85); follow() }},
    slip: {about: 'From the click to the outside of the tank', set() { leave() }},
    'crawl-glass': {about: 'On the outside of the tank', set() { crawlAt(START.x + .06, 1.5, -1.0, [0, -1, -.2]); game.yaw = .9; held.up = true; advance(.6) }},
    'crawl-floor': {about: 'Across the wet floor', set() { crawlAt(-.5, .06, -3.6, [0, 0, -1], .3); guardAt(.9, -11); game.calm = 9; robot.start(.55); held.up = true; advance(1.5) }},
    'half-hidden': {about: 'The wave runs down the arms', set() { crawlAt(-.7, .06, -7.6); guardAt(.8, -12); game.yaw = -.3; game.calm = 9; held.hide = true; advance(.42) }},
    hidden: {about: 'Gone, on the chequered floor', set() { crawlAt(-.7, .06, -7.6); guardAt(.8, -12); game.yaw = -.3; game.calm = 9; held.hide = true; advance(1.6); follow() }},
    torch: {about: 'The guard comes closer', set() { crawlAt(.1, .06, -6.9); guardAt(-.5, -9.9); held.hide = true; for (let i = 0; i < 15; i++) { advance(.2); game.loom = min(1, game.loom + .1); if (i % 5 === 4) follow() } }},
    dark: {about: 'Hidden on the dark floor', set() { crawlAt(-1.3, .06, -2.6); guardAt(-.4, -6.2); held.hide = true; for (let i = 0; i < 15; i++) { advance(.2); game.loom = min(1, game.loom + .1); if (i % 5 === 4) follow() } }},
    climb: {about: 'Up the column of jellyfish', set() { crawlAt(1.35, .06, -7.9); guardAt(-1.2, -14); game.calm = 9; held.up = true; advance(2.6) }},
    chairs: {about: 'Up the chairs', set() { crawlAt(-2.6, .06, -4.6); guardAt(1, -12); game.calm = 9; held.up = true; advance(2.6) }},
    bucket: {about: 'Into the bucket', set() { crawlAt(1.9, .06, -5.2); guardAt(-1, -13); game.calm = 9; held.up = true; advance(2.2) }},
    ride: {about: 'A lift from Mavis', set() { robot.start(.16); game.rode = true; crawlAt(robot.x, .2, robot.z, [sin(robot.yaw), 0, cos(robot.yaw)], .1); guardAt(1.0, -13.5); game.calm = 9; game.yaw = robot.yaw + .35; game.rode = true; for (let i = 0; i < 6; i++) { advance(.25); follow() } }},
    lift: {about: 'Past the guard on Mavis', set() { robot.start(.14); game.rode = true; crawlAt(robot.x, .2, robot.z, [sin(robot.yaw), 0, cos(robot.yaw)], .1); guardAt(.9, -9.6); game.calm = 0; game.rode = true; held.hide = true; for (let i = 0; i < 8; i++) { advance(.25); follow() } }},
    wall: {about: 'On the whale', set() { crawlAt(2.5, .06, -3.3, [1, 0, 0]); guardAt(-1, -12); game.calm = 9; game.yaw = -1.2; held.up = true; advance(3); held.up = false; held.hide = true; advance(1.4) }},
    mosaic: {about: 'Hidden on the mosaic', set() { crawlAt(.45, .06, -12.6); guardAt(-.2, -15.8); held.hide = true; for (let i = 0; i < 15; i++) { advance(.2); game.loom = min(1, game.loom + .1); if (i % 5 === 4) follow() } }},
    poster: {about: 'Find the octopus, on the whale', set() { crawlAt(2.9, 1.0, -3.3, [0, 1, 0]); guardAt(.6, -4.9); game.calm = 0; held.hide = true; for (let i = 0; i < 16; i++) { advance(.25); follow() } finish('free') }},
    found: {about: 'He sees it', set() { crawlAt(.2, .06, -12.0); guardAt(.7, -14.2); game.calm = 0; for (let i = 0; i < 30 && guard.mood !== 'found'; i++) { game.doubt = max(game.doubt, .08 * i); game.near = 0; advance(.2) } for (let i = 0; i < 16; i++) { advance(.2); follow() } }},
    meet: {about: 'He goes down on one knee', set() { crawlAt(.2, .06, -12.0); guardAt(.7, -14.2); game.calm = 0; for (let i = 0; i < 30 && guard.mood !== 'found'; i++) { game.doubt = max(game.doubt, .08 * i); game.near = 0; advance(.2); follow() } }},
    drain: {about: 'Into the drain', set() { crawlAt(DRAIN[0], .06, DRAIN[2] + .3); guardAt(0, -8); game.calm = 9; startPour('drain'); advance(1.35) }},
    gulp: {about: 'The whole way into the drain', set() { crawlAt(DRAIN[0], .06, DRAIN[2] + .36); guardAt(0, -8); game.calm = 9; startPour('drain') }},
    cover: {about: 'For the listing: the face high, room for a title below', set() { game.eyeAt = [[START.x + .80, 1.42, -1.10], [START.x - .15, 1.36, -1.22], 31]; advance(2.6) }},
    goodbye: {about: 'He had a feeling, and waves back', set() { crawlAt(DRAIN[0], .06, DRAIN[2] + .36); guardAt(-.6, -12.4); game.calm = 9; game.scare = 1; startPour('drain') }},
    slide: {about: 'The whole pipe', set() { setScreen('play'); intoPipe() }},
    pipe: {about: 'Fifty metres of pipe', set() { setScreen('play'); intoPipe(); advance(1.5) }},
    sea: {about: 'First light', set() { setScreen('play'); intoSea(); advance(5) }},
    swim: {about: 'From the mouth of the pipe on', set() { setScreen('play'); intoSea() }},
    share: {about: 'Find the octopus, with all four numbers', set() { crawlAt(-.6, .06, -8.0); guardAt(.5, -10.6); game.calm = 0; held.hide = true; for (let i = 0; i < 16; i++) { advance(.25); follow() } for (const k in PLACES) used.add(k); game.clock = 128; finish('free') }}
  },
  state: () => ({screen: game.screen, part: game.part, score: game.score, clock: +game.clock.toFixed(1), left: +left().toFixed(1), wet: +game.wet.toFixed(2), inv: +game.inv.toFixed(3), doubt: +game.doubt.toFixed(2), mood: guard.mood, looks: game.looks, gd: +hypot(guard.x - sim.b[0], guard.z - sim.b[2]).toFixed(2), over: game.over, dared: game.dared, scare: +game.scare.toFixed(2), bye: +game.bye.toFixed(2), knows: game.knows, gz: +guard.z.toFixed(1), x: +sim.b[0].toFixed(2), y: +sim.b[1].toFixed(2), z: +sim.b[2].toFixed(2), up: +sim.n[1].toFixed(2), way: game.way, eye: camera.position.toArray().map(x => +x.toFixed(2))}), rewind() { audio.tape.length = 0; audio.now = 0 }, track: (from, seconds) => audio.track(from, seconds), sound: (name, seconds) => audio.offline(name, seconds)})
