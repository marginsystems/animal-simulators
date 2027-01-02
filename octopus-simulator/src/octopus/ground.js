// The picture of the ground the animal lies on: looked at straight down its own upright, without the animal,
// in even white light. So what the skin copies is the paint of the floor, not the light that happens to fall on it.
import * as T from 'three'
import {skin} from './shared.js'
import {light} from '../world/light.js'
import {PART} from './octopus.js'
const SPAN = 1.02
export function createGround(renderer, scene, pet, size = 384) {
  const target = new T.WebGLRenderTarget(size, size, {type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter}), eye = new T.OrthographicCamera(-SPAN, SPAN, SPAN, -SPAN, .01, 1.4), even = new T.AmbientLight('#fff', 0), at = new T.Vector3(), up = new T.Vector3()
  scene.add(even); skin.ground.value = target.texture; eye.layers.enableAll(); eye.layers.disable(PART)
  let lights = null, saved = null
  return {
    target, even,
    shoot() {
      const {b, n, f} = pet.sim; eye.position.set(b[0] + n[0] * .3, b[1] + n[1] * .3, b[2] + n[2] * .3); eye.up.set(...f); eye.lookAt(at.set(b[0] - n[0], b[1] - n[1], b[2] - n[2])); eye.updateMatrixWorld(); skin.groundAt.value.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse)
      if (!lights) { lights = []; scene.traverse(o => { if (o.isLight && o !== even) lights.push(o) }); saved = new Float32Array(lights.length) }
      light.lamps.value = 0; const auto = renderer.shadowMap.autoUpdate, was = renderer.getRenderTarget(), env = scene.environmentIntensity, back = scene.background
      for (let i = 0; i < lights.length; i++) { saved[i] = lights[i].intensity; lights[i].intensity = 0 }
      even.intensity = Math.PI; scene.environmentIntensity = 0; renderer.shadowMap.autoUpdate = false; pet.root.visible = false; scene.background = null
      renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, eye); renderer.setRenderTarget(was)
      light.lamps.value = 1; for (let i = 0; i < lights.length; i++) lights[i].intensity = saved[i]; even.intensity = 0; scene.environmentIntensity = env; renderer.shadowMap.autoUpdate = auto; pet.root.visible = true; scene.background = back
    }
  }
}
