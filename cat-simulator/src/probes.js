// The same indirect moonlight reaches the cat, its reflection and the wood below it.
// See blender/room.py for coordinates, the six cosine-weighted receivers and the bake.
import * as T from 'three'
import {counts, origin, spacing, baked} from './roomLight.js'

const bytes = Uint8Array.from(atob(baked), c => c.charCodeAt(0))
const size = counts[0] * counts[1] * counts[2] * 4
if (bytes.length !== 2 * size + 128 * 128 * 4) throw new Error('Invalid room light grid')
function linear(texture) {
  texture.minFilter = texture.magFilter = T.LinearFilter
  texture.needsUpdate = true
  return {value: texture}
}
export const probeUniforms = {
  moonDirection: linear(new T.Data3DTexture(bytes.subarray(0, size), ...counts)),
  moonEnergy: linear(new T.Data3DTexture(bytes.subarray(size, 2 * size), ...counts)),
  moonFloor: linear(new T.DataTexture(bytes.subarray(2 * size), 128, 128))
}

export const probeGLSL = `
uniform highp sampler3D moonDirection, moonEnergy;
uniform sampler2D moonFloor;
vec3 roomBounce(vec3 worldP, vec3 worldN) {
  // The floor atlas is laid out as Blender XY (world X, -Z).
  if (abs(worldP.y) < .0001 && worldN.y > .999) {
    return textureLod(moonFloor, worldP.xz / vec2(6., -5.2) + .5, 0.).rgb * 3.;
  }
  vec3 cell = (worldP - vec3(${origin})) / vec3(${spacing});
  vec3 uvw = (cell + .5) / vec3(${counts});
  vec4 d = texture(moonDirection, uvw), e = texture(moonEnergy, uvw);
  // Keep cancellation when interpolating opposing directions across a shadow edge.
  float facing = max(0., dot(worldN, d.xyz * 2. - 1.));
  vec3 hue = e.rgb / max(dot(e.rgb, vec3(.2126,.7152,.0722)), .002);
  return min(vec3(3.), vec3(3. * e.a) + hue * (d.a * 5.2 * facing));
}`
