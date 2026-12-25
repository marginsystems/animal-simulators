// Where the eyes are in the head and how far they are open. Skin, fur and eyeball all ask the same question.
// Lengths are centimetres in the head's own space, x to the cat's left, y up, z to the nose.
export const EYE = {x: 1.92, y: .40, z: 1.26, r: 1.36, out: .13, up: .02}
export const K = EYE.r / 1.18 // the lids were drawn round a ball of 1.18
export const SINK = .44
const REACH = 1.62 // no part of an eye's opening lies farther out than 1.5; from 1.7 on it is the side of the nose
export const NOSE = {y: -.24, z: .35} // how far the tip lies from where it was first drawn
export const lids = {open: {value: 1}, squint: {value: 0}, wink: {value: 0}} // wink closes only the eye on its left
const n = v => Number(v).toFixed(4)
// How far a place is outside the opening, in radians. Below zero the eye shows.
export const lidGLSL = `
uniform float open,squint,wink;
// A closed eye does not bulge like an open one: lid and eyeball sink back a little. How far, in centimetres.
float lidSink(vec3 p){vec3 e=p-vec3(sign(p.x)*${n(EYE.x)},${n(EYE.y)},${n(EYE.z)});float shut=1.-open*(p.x>0.?1.-wink:1.);return ${n(SINK)}*shut*shut*shut*smoothstep(${n(2.05 * K)},${n(1.25 * K)},length(e))*smoothstep(-.1,${n(1.25 * K)},e.z);}
// A closed lid is a shade darker than the face, darkest in the fold above it.
float lidOn(vec3 p){vec3 e=p-vec3(sign(p.x)*${n(EYE.x)},${n(EYE.y)},${n(EYE.z)});float shut=1.-open*(p.x>0.?1.-wink:1.);return smoothstep(${n(2 * K)},${n(1.15 * K)},length(e))*smoothstep(-.2,.7,e.z)*smoothstep(-1.,-.2,e.y)*shut;}
vec3 lidShade(vec3 p){vec3 e=p-vec3(sign(p.x)*${n(EYE.x)},${n(EYE.y)},${n(EYE.z)});float on=lidOn(p);return mix(vec3(1.),vec3(.98,.90,.82)*mix(1.,.66,smoothstep(.15,1.35,e.y)),on);}
float lidAt(vec3 p){
  vec3 q=p-vec3(sign(p.x)*${n(EYE.x)},${n(EYE.y)},${n(EYE.z)});q.x*=sign(p.x);if(q.z<-.1||dot(q,q)>${n(4.6 * K * K)})return 1.;
  q=vec3(q.x*${n(Math.cos(EYE.out))}-q.z*${n(Math.sin(EYE.out))},q.y,q.z*${n(Math.cos(EYE.out))}+q.x*${n(Math.sin(EYE.out))});
  float a=atan(q.x,max(q.z,.02)),b=atan(q.y,length(q.xz));b-=a*.24+.0;
  float t=clamp((a+.03)/(a<-.03?.76:.80),-1.,1.),s=pow(1.-t*t,.68);
  float o=open*(p.x>0.?1.-wink:1.),shut=(1.-o)*(1.-o)*(1.-o);
  // Shut, the lower lid comes up to meet the upper one, in a flat line that rises towards the ear.
  float low=mix(-.55*s*(1.-.55*squint)-.05*smoothstep(-.5,-1.,t),-.27*s+.15*t-.05,shut),high=mix(low,.60*s*(1.-.2*squint),o);
  // The corners end round, not in a slit.
  float end=.13*smoothstep(.84,1.,abs(t));
  return max(max(max(b-high,low-b)+end,abs(a+.03)-(a<-.03?.86:.80)),(length(q)-${n(REACH)})*2.6);
}`
export function lidAt(px, py, pz, open = 1) {
  const s = Math.sign(px) || 1; let x = (px - s * EYE.x) * s, y = py - EYE.y, z = pz - EYE.z; if (z < -.1 || x * x + y * y + z * z > 4.6 * K * K) return 1
  const c = Math.cos(EYE.out), i = Math.sin(EYE.out), X = x * c - z * i, Z = z * c + x * i, a = Math.atan2(X, Math.max(Z, .02)), b = Math.atan2(y, Math.hypot(X, Z)) - a * .24
  const shut = (1 - open) ** 3, w = a < -.03 ? .86 : .80, t = Math.max(-1, Math.min(1, (a + .03) / w)), q = Math.pow(1 - t * t, .68), low = -.55 * q * (1 - shut) + (-.27 * q + .15 * t - .05) * shut, high = low + (.60 * q - low) * open; const f = Math.max(0, Math.min(1, (Math.abs(t) - .84) / .16)), end = .13 * f * f * (3 - 2 * f); return Math.max(b - high + end, low - b + end, Math.abs(a + .03) - w, (Math.hypot(x, y, z) - REACH) * 2.6)
}
