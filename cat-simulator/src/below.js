// The room as the waxed floor shows it. `out` looks up from under the floor, its head upside down as well. That swaps left and right:
// what the camera sees mirrored at (x, y) lies at (-x, y) in this picture, and the floor in room.js swaps the two back.
import {Plane, Vector3, Vector4} from 'three'
const UP = new Vector3(0, 1, 0), to = new Vector3(), on = new Vector3(), floor = new Plane(), cut = new Vector4(), corner = new Vector4()
export function below(camera, out) {
  to.set(0, 0, -1).applyQuaternion(camera.quaternion).add(camera.position); to.y *= -1
  out.up.set(0, 1, 0).applyQuaternion(camera.quaternion); out.up.y *= -1; out.position.copy(camera.position); out.position.y *= -1; out.lookAt(to)
  // A picture whose middle is not where the camera looks is off to the other side here.
  const e = out.projectionMatrix.copy(camera.projectionMatrix).elements; e[8] *= -1; out.near = camera.near; out.far = camera.far; out.updateMatrixWorld()
  // It starts to see at the floor, or what lies under it would stand in the way.
  floor.setFromNormalAndCoplanarPoint(UP, on.set(0, .002, 0)).applyMatrix4(out.matrixWorldInverse); cut.set(floor.normal.x, floor.normal.y, floor.normal.z, floor.constant)
  corner.set((Math.sign(cut.x) + e[8]) / e[0], (Math.sign(cut.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); cut.multiplyScalar(2 / cut.dot(corner)); e[2] = cut.x; e[6] = cut.y; e[10] = cut.z + 1; e[14] = cut.w
  return out
}
