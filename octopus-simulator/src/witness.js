// How invisible the animal is, measured and not claimed: the hall is drawn twice, small, from the eyes of the guard,
// once with the animal and once without it. The number is how little the two pictures differ where it lies.
import * as T from 'three'
import {PART} from './octopus/octopus.js'
const W = 144, H = 80
export function createWitness(renderer, scene, pet, before = () => {}) {
  const make = depth => new T.WebGLRenderTarget(W, H, {type: T.HalfFloatType, depthBuffer: depth}), more = [0, 1, 2].map(() => make(true)), eye = new T.PerspectiveCamera(16, W / H, .15, 20) , hf = T.DataUtils.fromHalfFloat
  const table = new Float32Array(65536); for (let i = 0; i < 65536; i++) { const v = hf(i); table[i] = Number.isFinite(v) ? Math.max(0, v) : 0 }
  const f = t => t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116
  // Three small pictures: with the animal, without it, and the animal alone.
  function shoot(from, keep) {
    const {b} = pet.sim, was = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate, back = scene.background; eye.position.copy(from); eye.up.set(0, 1, 0); eye.lookAt(b[0], b[1] + .03, b[2]); const d = eye.position.distanceTo({x: b[0], y: b[1], z: b[2]}); eye.fov = T.MathUtils.clamp(2 * Math.atan(.62 / d) * 57.3, 6, 60); eye.updateProjectionMatrix(); eye.updateMatrixWorld(); before(eye)
    const into = i => { renderer.setRenderTarget(more[i]); renderer.clear(); renderer.render(scene, eye); keep(i) }
    into(0); renderer.shadowMap.autoUpdate = false; pet.root.visible = false; into(1); pet.root.visible = true
    scene.background = null; eye.layers.set(PART); renderer.setClearColor(0, 0); into(2); eye.layers.set(0); scene.background = back; renderer.setRenderTarget(was); renderer.shadowMap.autoUpdate = auto
  }
  function compare([seen, bare, mask]) {
    // An eye gets used to the light there is.
    let sum = 0, n = 0
    for (let i = 0; i < W * H; i++) {
      const j = i * 4
      if (table[mask[j + 3]] > .5) {
        sum += .2126 * table[bare[j]] + .7152 * table[bare[j + 1]] + .0722 * table[bare[j + 2]]
        n++
      }
    }
    if (n < 12) return 1
    const k = .30 / Math.max(.012, sum / n); let off = 0
    for (let i = 0; i < W * H; i++) {
      const j = i * 4
      if (table[mask[j + 3]] <= .5) continue
      let sr = table[seen[j]] * k, sg = table[seen[j + 1]] * k, sb = table[seen[j + 2]] * k
      sr = sr / (1 + sr) * 1.25; sg = sg / (1 + sg) * 1.25; sb = sb / (1 + sb) * 1.25
      let br = table[bare[j]] * k, bg = table[bare[j + 1]] * k, bb = table[bare[j + 2]] * k
      br = br / (1 + br) * 1.25; bg = bg / (1 + bg) * 1.25; bb = bb / (1 + bb) * 1.25
      const sx = f((.4124 * sr + .3576 * sg + .1805 * sb) / .9505), sy = f(.2126 * sr + .7152 * sg + .0722 * sb), sz = f((.0193 * sr + .1192 * sg + .9505 * sb) / 1.089)
      const bx = f((.4124 * br + .3576 * bg + .1805 * bb) / .9505), by = f(.2126 * br + .7152 * bg + .0722 * bb), bz = f((.0193 * br + .1192 * bg + .9505 * bb) / 1.089)
      const dL = 116 * (sy - by), da = 500 * ((sx - sy) - (bx - by)), db = 200 * ((sy - sz) - (by - bz))
      off += Math.min(1, Math.max(0, Math.hypot(dL, da, db) - 4) / 52)
    }
    return 1 - off / n
  }
  const bufs = more.map(() => new Uint16Array(W * H * 4)); let busy = false
  return {
    eye,
    // Right now, and everything waits for the graphics card. Only for the fixed pictures.
    look(from) { shoot(from, i => renderer.readRenderTargetPixels(more[i], 0, 0, W, H, bufs[i])); return compare(bufs) },
    // A moment later, and nothing waits.
    async glance(from) { if (busy) return null; busy = true; try { shoot(from, () => {}); await Promise.all(more.map((t, i) => renderer.readRenderTargetPixelsAsync(t, 0, 0, W, H, bufs[i]))); return compare(bufs) } catch { return null } finally { busy = false } }
  }
}
