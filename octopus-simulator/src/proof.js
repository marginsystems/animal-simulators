// A small set to get the animal right in: a floor, a wall, a pane of glass. Opened with ?proof, never by players.
import * as T from 'three'
import {createLens} from './lens.js'
import {film} from './film.js'
import {createOctopus} from './octopus/octopus.js'
import {createTiles} from './octopus/tiles.js'
import {createGround} from './octopus/ground.js'
import {solid} from './world/solid.js'
const scene = new T.Scene(), camera = new T.PerspectiveCamera(36, 1, .02, 60), sun = new T.SpotLight('#fff0dc', 34, 0, .8, .5, 2), $ = s => document.querySelector(s)
scene.background = new T.Color('#0a1a22'); sun.position.set(.7, 2.0, .9); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .004; sun.shadow.camera.near = .3; sun.shadow.camera.far = 8
const rim = new T.DirectionalLight('#58b8ff', 1.6); rim.position.set(-2, 1.2, -2); scene.add(sun, sun.target, rim, new T.HemisphereLight('#8fb4d0', '#40302a', .9))
const lens = createLens($('#world'), scene, camera, {samples: 4}), tiles = createTiles(lens.renderer), pet = createOctopus(); pet.skin.cells.value = tiles.cells; pet.skin.cloud.value = tiles.cloud; scene.add(pet.root)
const check = document.createElement('canvas'); check.width = check.height = 512; { const c = check.getContext('2d'); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { c.fillStyle = (x + y) % 2 ? '#d8d2c2' : '#23282c'; c.fillRect(x * 64, y * 64, 64, 64) } }
const tex = new T.CanvasTexture(check); tex.colorSpace = T.SRGBColorSpace; tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.repeat.set(5, 5); tex.anisotropy = 8
const floor = new T.Mesh(new T.PlaneGeometry(6, 6).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({map: tex, roughness: .4})), wall = new T.Mesh(new T.BoxGeometry(2, 2, .4), new T.MeshStandardMaterial({color: '#b07a3a', roughness: .8})); wall.position.set(0, 1, -1.0); floor.receiveShadow = wall.receiveShadow = true; scene.add(floor, wall)
solid.clear(); solid.room(-3, 0, -3, 3, 3, 3); solid.box(0, 1, -1, 1, 1, .2)
const ground = createGround(lens.renderer, scene, pet)
let want = [0, 0, 0], at = [.8, .5, 1.2], view = null, hiding = false, wave = -.3
const step = dt => { pet.sim.step(dt, want); wave += (hiding ? 1.7 : -2.4) * dt; wave = Math.min(1.3, Math.max(-.3, wave)); const h = Math.max(0, Math.min(1, wave)); pet.skin.wave.value = wave; pet.skin.hush.value = h; pet.sim.flat = h; pet.skin.spike.value = .2 + .5 * h }
let spare = 0, dirty = 0
const advance = s => { spare += s; dirty += s; while (spare > 1 / 240) { step(1 / 120); spare -= 1 / 120 } }
function draw() {
  const b = view || pet.sim.b; camera.position.set(b[0] + at[0], b[1] + at[1], b[2] + at[2]); camera.lookAt(b[0], b[1] + .03, b[2]); camera.updateMatrixWorld()
  if (dirty) { pet.update(dirty, camera.position); dirty = 0 } else pet.flesh.still()
  if (wave > -.3) ground.shoot()
  sun.target.position.set(b[0], 0, b[2]); const d = camera.position.distanceTo(sun.target.position.set(...b)); lens.render({time: 0, near: d - .3, far: d + .3, aperture: .8, animal: pet.flesh, mist: 0})
}
const set = (o, f) => ({about: '', set() { want = [0, 0, 0]; hiding = false; wave = -.3; view = null; f(); }})
film({ready: (async () => { { const list = []; scene.traverse(o => { if (o.material) list.push(o) }); await lens.warm(list) } document.querySelector('#menu').remove() })(), lens, advance, draw, press() {}, look() {}, reset() {}, shots: {
  rest: set(0, () => { at = [.5, .55, 1.05]; pet.sim.place(0, .05, .4, .5, 0, 1); advance(2) }),
  eye: set(0, () => { at = [.32, .16, .36]; pet.sim.place(0, .05, .4, .3, 0, 1); advance(1.5) }),
  top: set(0, () => { at = [0, 1.3, .2]; pet.sim.place(0, .05, .4, .3, 0, 1); advance(1.5) }),
  walk: set(0, () => { at = [.9, .4, .7]; pet.sim.place(-.8, .05, .5, 1, 0, 0); want = [.42, 0, 0]; advance(1.4) }),
  wall: set(0, () => { at = [.4, .1, 1.2]; pet.sim.place(0, .8, -.75, 0, 1, 0); advance(2) }),
  under: set(0, () => { floor.visible = false; at = [.35, -.9, .5]; pet.sim.place(0, .05, .5, .4, 0, 1); advance(2) }),
  hidden: set(0, () => { floor.visible = true; at = [.5, .55, 1.05]; pet.sim.place(0, .05, .4, .5, 0, 1); hiding = true; advance(2.5) }),
  half: set(0, () => { at = [.5, .55, 1.05]; pet.sim.place(0, .05, .4, .5, 0, 1); advance(1); hiding = true; advance(.45) })
}, state: () => ({b: pet.sim.b})})
