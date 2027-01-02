// The wet floor: the hall drawn once more, small, from below the floor. Rough places read a blurred copy.
import * as T from 'three'
export function createReflection(renderer, scene, hall, share = .4) {
  const target = new T.WebGLRenderTarget(4, 4, {type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter}), eye = new T.PerspectiveCamera(), plane = new T.Plane(), q = new T.Vector4(), v = new T.Vector4(), dir = new T.Vector3(), UP = new T.Vector3(0, 1, 0)
  const blank = new T.DataTexture(new Uint8Array(4), 1, 1); blank.needsUpdate = true; hall.mirror.map.value = target.texture
  return {
    target,
    shoot(camera, w, h) {
      if (camera.position.y <= .005) { hall.mirror.on.value = 0; return }
      const W = Math.max(8, Math.round(w * share)), H = Math.max(8, Math.round(h * share)); if (target.width !== W || target.height !== H) target.setSize(W, H)
      // Seen from the mirrored place with the picture turned upside down, so faces keep their front.
      eye.position.set(camera.position.x, -camera.position.y, camera.position.z); eye.up.set(0, -1, 0); const d = camera.getWorldDirection(dir); eye.lookAt(eye.position.x + d.x, eye.position.y - d.y, eye.position.z + d.z); eye.updateMatrixWorld(); eye.projectionMatrix.copy(camera.projectionMatrix)
      plane.set(UP, -.002).applyMatrix4(eye.matrixWorldInverse); v.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant); const p = eye.projectionMatrix; q.set((Math.sign(v.x) + p.elements[8]) / p.elements[0], (Math.sign(v.y) + p.elements[9]) / p.elements[5], -1, (1 + p.elements[10]) / p.elements[14]); v.multiplyScalar(2 / v.dot(q)); p.elements[2] = v.x; p.elements[6] = v.y; p.elements[10] = v.z + 1; p.elements[14] = v.w; eye.projectionMatrixInverse.copy(p).invert()
      const auto = renderer.shadowMap.autoUpdate, was = renderer.getRenderTarget(); renderer.shadowMap.autoUpdate = false; hall.floor.visible = false; for (const g of hall.glasses) g.visible = false; hall.mirror.on.value = 0; hall.mirror.map.value = blank // nobody may read the picture while it is being drawn
      renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, eye); renderer.setRenderTarget(was)
      renderer.shadowMap.autoUpdate = auto; hall.floor.visible = true; for (const g of hall.glasses) g.visible = true; hall.mirror.on.value = 1; hall.mirror.map.value = target.texture; hall.mirror.at.value.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse)
    }
  }
}
