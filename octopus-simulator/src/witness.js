// How invisible the animal is, measured and not claimed: the hall is drawn twice, small, from the eyes of the guard,
// once with the animal and once without it. The number is how little the two pictures differ where it lies.
import * as T from 'three'
import {PART} from './octopus/octopus.js'
const W = 144, H = 80
export function createWitness(renderer, scene, pet, before = () => {}) {
  const make = depth => new T.WebGLRenderTarget(W, H, {type: T.HalfFloatType, depthBuffer: depth}), more = [0, 1, 2].map(() => make(true)), eye = new T.PerspectiveCamera(16, W / H, .15, 20) , hf = T.DataUtils.fromHalfFloat
  const table = new Float32Array(65536); for (let i = 0; i < 65536; i++) { const v = hf(i); table[i] = Number.isFinite(v) ? Math.max(0, v) : 0 }
  const f = t => t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116
  const lab = (r, g, b) => { const x = f((.4124 * r + .3576 * g + .1805 * b) / .9505), y = f(.2126 * r + .7152 * g + .0722 * b), z = f((.0193 * r + .1192 * g + .9505 * b) / 1.089); return [116 * y - 16, 500 * (x - y), 200 * (y - z)] }
  // Three small pictures: with the animal, without it, and the animal alone.
  function shoot(from, keep) {
    const {b} = pet.sim, was = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate, back = scene.background; eye.position.copy(from); eye.up.set(0, 1, 0); eye.lookAt(b[0], b[1] + .03, b[2]); const d = eye.position.distanceTo({x: b[0], y: b[1], z: b[2]}); eye.fov = T.MathUtils.clamp(2 * Math.atan(.62 / d) * 57.3, 6, 60); eye.updateProjectionMatrix(); eye.updateMatrixWorld(); before(eye)
    const into = i => { renderer.setRenderTarget(more[i]); renderer.clear(); renderer.render(scene, eye); keep(i) }
    into(0); renderer.shadowMap.autoUpdate = false; pet.root.visible = false; into(1); pet.root.visible = true
    scene.background = null; eye.layers.set(PART); renderer.setClearColor(0, 0); into(2); eye.layers.set(0); scene.background = back; renderer.setRenderTarget(was); renderer.shadowMap.autoUpdate = auto
  }
  function compare([seen, bare, mask]) {
    // An eye gets used to the light there is.
    let sum = 0, n = 0; for (let i = 0; i < W * H; i++) if (mask[i * 4 + 3] > .5) { sum += .2126 * bare[i * 4] + .7152 * bare[i * 4 + 1] + .0722 * bare[i * 4 + 2]; n++ } if (n < 12) return 1
    const k = .30 / Math.max(.012, sum / n), t = v => { v *= k; return v / (1 + v) * 1.25 }; let off = 0
    for (let i = 0; i < W * H; i++) if (mask[i * 4 + 3] > .5) { const j = i * 4, p = lab(t(seen[j]), t(seen[j + 1]), t(seen[j + 2])), q = lab(t(bare[j]), t(bare[j + 1]), t(bare[j + 2])); off += Math.min(1, Math.max(0, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) - 4) / 52) }
    return 1 - off / n
  }
  const wide = px => { const r = new Float32Array(px.length); for (let i = 0; i < r.length; i++) r[i] = table[px[i]]; return r }, bufs = more.map(() => new Uint16Array(W * H * 4)); let busy = false
  return {
    eye,
    // Right now, and everything waits for the graphics card. Only for the fixed pictures.
    look(from) { shoot(from, i => renderer.readRenderTargetPixels(more[i], 0, 0, W, H, bufs[i])); return compare(bufs.map(wide)) },
    // A moment later, and nothing waits.
    async glance(from) { if (busy) return null; busy = true; try { shoot(from, () => {}); await Promise.all(more.map((t, i) => renderer.readRenderTargetPixelsAsync(t, 0, 0, W, H, bufs[i]))); return compare(bufs.map(wide)) } catch { return null } finally { busy = false } }
  }
}
