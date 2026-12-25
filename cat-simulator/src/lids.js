// Where the eyes are in the head and how far they are open. Skin, fur and eyeball all ask the same question.
// Lengths are centimetres in the head's own space, x to the cat's left, y up, z to the nose.
export const EYE = {x: 1.9, y: .44, z: 1.42, r: 1.18, out: .13, up: .02}
export const NOSE = {y: -.24, z: .35} // how far the tip lies from where it was first drawn
export const lids = {open: {value: 1}, squint: {value: 0}}
const n = v => Number(v).toFixed(4)
// How far a place is outside the opening, in radians. Below zero the eye shows.
export const lidGLSL = `
uniform float open,squint;
float lidAt(vec3 p){
  vec3 q=p-vec3(sign(p.x)*${n(EYE.x)},${n(EYE.y)},${n(EYE.z)});q.x*=sign(p.x);if(q.z<-.1||dot(q,q)>4.6)return 1.;
  q=vec3(q.x*${n(Math.cos(EYE.out))}-q.z*${n(Math.sin(EYE.out))},q.y,q.z*${n(Math.cos(EYE.out))}+q.x*${n(Math.sin(EYE.out))});
  float a=atan(q.x,max(q.z,.02)),b=atan(q.y,length(q.xz));b-=a*.24+.0;
  float t=clamp((a+.03)/(a<-.03?.76:.80),-1.,1.),s=pow(1.-t*t,.68);
  float low=-.55*s*(1.-.55*squint)-.05*smoothstep(-.5,-1.,t),high=mix(low+.0,.60*s*(1.-.2*squint),open);
  // The corners end round, not in a slit.
  float end=.13*smoothstep(.84,1.,abs(t));
  return max(max(max(b-high,low-b)+end,abs(a+.03)-(a<-.03?.86:.80)),(length(q)-1.60)*1.4);
}`
export function lidAt(px, py, pz, open = 1) {
  const s = Math.sign(px) || 1; let x = (px - s * EYE.x) * s, y = py - EYE.y, z = pz - EYE.z; if (z < -.1 || x * x + y * y + z * z > 4.6) return 1
  const c = Math.cos(EYE.out), i = Math.sin(EYE.out), X = x * c - z * i, Z = z * c + x * i, a = Math.atan2(X, Math.max(Z, .02)), b = Math.atan2(y, Math.hypot(X, Z)) - a * .24
  const w = a < -.03 ? .86 : .80, t = Math.max(-1, Math.min(1, (a + .03) / w)), q = Math.pow(1 - t * t, .68), low = -.55 * q, high = low + (.60 * q - low) * open; const f = Math.max(0, Math.min(1, (Math.abs(t) - .84) / .16)), end = .13 * f * f * (3 - 2 * f); return Math.max(b - high + end, low - b + end, Math.abs(a + .03) - w, (Math.hypot(x, y, z) - 1.6) * 1.4)
}
