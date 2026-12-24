// Collects lofted surfaces into one skinned mesh. Every vertex belongs to one bone, rigidly, the way plates do,
// and carries `paint`: which part it is and where on it, so the colours can be worked out in the shader.
import * as T from 'three'
export function createBuilder() {
  const pos = [], nor = [], paint = [], bone = [], index = [], a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3()
  // f(u, v, out) gives a point. `wrap` closes u onto itself.
  function sheet(on, id, nu, nv, f, {wrap = false, seed = 0, flip = false} = {}) {
    const base = pos.length / 3, P = [], N = []
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = new T.Vector3(); f(i / nu, j / nv, p); P.push(p); N.push(new T.Vector3()) }
    const at = (i, j) => j * (nu + 1) + i, tri = (x, y, z) => { if (flip) [y, z] = [z, y]; a.subVectors(P[y], P[x]); b.subVectors(P[z], P[x]); c.crossVectors(a, b); if (c.lengthSq() < 1e-18) return; N[x].add(c); N[y].add(c); N[z].add(c); index.push(base + x, base + y, base + z) }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { tri(at(i, j), at(i + 1, j), at(i, j + 1)); tri(at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)) }
    if (wrap) for (let j = 0; j <= nv; j++) { const s = N[at(0, j)].add(N[at(nu, j)]); N[at(nu, j)].copy(s) }
    for (const row of [0, nv]) if (P[at(0, row)].distanceTo(P[at(nu >> 1, row)]) < 1e-6) { const s = new T.Vector3(); for (let i = 0; i <= nu; i++) s.add(N[at(i, row)]); for (let i = 0; i <= nu; i++) N[at(i, row)].copy(s) }
    P.forEach((p, k) => { N[k].normalize(); pos.push(p.x, p.y, p.z); nor.push(N[k].x, N[k].y, N[k].z); paint.push(id, (k % (nu + 1)) / nu, Math.floor(k / (nu + 1)) / nv, seed); bone.push(on) })
  }
  // A limb along +z: r(v) gives [half width, half height, x offset, y offset], z from z0 to z1, ends closed.
  function limb(on, id, z0, z1, r, {nu = 14, nv = 14, seed = 0, square = 1, cap = .06} = {}) {
    sheet(on, id, nu, nv, (u, v, p) => {
      const t = u * Math.PI * 2, [w, h, x = 0, y = 0] = r(v), e = Math.min(1, Math.sqrt(Math.max(0, 1 - (1 - Math.min(v, 1 - v) / cap) ** 2 * (Math.min(v, 1 - v) < cap ? 1 : 0)))), s = q => Math.sign(q) * Math.abs(q) ** square
      p.set(x + w * e * s(Math.sin(t)), y + h * e * s(Math.cos(t)), z0 + (z1 - z0) * v)
    }, {wrap: true, seed, flip: z1 > z0})
  }
  function geometry() {
    const g = new T.BufferGeometry(), n = pos.length / 3, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4); for (let i = 0; i < n; i++) { si[i * 4] = bone[i]; sw[i * 4] = 1 }
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('paint', new T.Float32BufferAttribute(paint, 4))
    g.setAttribute('skinIndex', new T.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(sw, 4)); g.setIndex(index); return g
  }
  return {sheet, limb, geometry, get count() { return pos.length / 3 }}
}
// A set of bones whose geometry is written straight in their own space, so every inverse is the identity.
export function createBones() {
  const list = [], names = {}
  const bone = (name, parent, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const b = new T.Bone(); b.position.set(x, y, z); b.rotation.set(rx, ry, rz); b.home = b.rotation.clone(); b.at = list.length; b.name = name; list.push(b); names[name] = b; parent?.add(b); return b }
  const bind = (geometry, material) => { const mesh = new T.SkinnedMesh(geometry, material); mesh.bind(new T.Skeleton(list, list.map(() => new T.Matrix4())), new T.Matrix4()); mesh.frustumCulled = false; return mesh }
  return {bone, bind, list, names}
}
const X = new T.Vector3(), Y = new T.Vector3(), Z = new T.Vector3(), M = new T.Matrix4(), Q = new T.Quaternion(), Q2 = new T.Quaternion()
// Turn a bone so that its +z points along `dir` in the world and its +y leans to `up`.
export function aim(bone, dir, up) {
  Z.copy(dir).normalize(); X.crossVectors(up, Z).normalize(); Y.crossVectors(Z, X); M.makeBasis(X, Y, Z); Q.setFromRotationMatrix(M); bone.parent.getWorldQuaternion(Q2).invert(); bone.quaternion.copy(Q2.multiply(Q)); bone.updateMatrixWorld(true)
}
const H = new T.Vector3(), D = new T.Vector3(), E1 = new T.Vector3(), S = new T.Vector3()
export function reach(hip, knee, l1, l2, target, pole) { // two bones, one goal
  hip.getWorldPosition(H); D.subVectors(target, H); const d = Math.min(Math.max(D.length(), Math.abs(l1 - l2) + .001), (l1 + l2) * .999); D.normalize()
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)); S.copy(pole).addScaledVector(D, -pole.dot(D)).normalize()
  E1.copy(D).multiplyScalar(a).addScaledVector(S, h); aim(hip, E1, S.lengthSq() ? S : pole); E1.add(H); D.subVectors(target, E1); aim(knee, D, S)
}
