// Where the eyes are in the head and how far they are open. Skin, fur and eyeball all ask the same question.
// Lengths are centimetres in the head's own space, x to the cat's left, y up, z to the nose.
import {Color} from 'three'
export const EYE = {x: 1.92, y: .40, z: 1.26, r: 1.36, out: .13, up: .02}
export const K = EYE.r / 1.18 // the lids were drawn round a ball of 1.18
export const SINK = .85 // how far a shut eyeball sinks back behind its lid
const REACH = 1.62 // no part of an eye's opening lies farther out than 1.5; from 1.7 on it is the side of the nose
// In a cat the nose lies well below the eyes, at the end of a long straight bridge. The face was drawn shorter: `drawn` tells for a
// place on it how high it was then. Nose, lips and whisker pads come down as one piece, the chin follows half the way, the eyes stay.
export const DROP = .56
const soft = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
export const drawn = (x, y, z) => {
  const X = Math.abs(x); if (y > 1.1 || y < -3.6 || X > 3.1 || z < .6) return y
  return y + DROP * soft(1.1, -.80, y) * (1 - .72 * soft(-2.25, -3.05, y)) * soft(3.6, 3.1, -y) * soft(3.1, 1.55, X) * soft(.6, 2.2, z) * soft(1.55, 2.25, Math.hypot(X - EYE.x, y - EYE.y, z - EYE.z))
}
// And back: where a place that was drawn at the height `y` lies now.
export const dropped = (x, y, z) => { let v = y; for (let i = 0; i < 12; i++) v += (y - drawn(x, v, z)) * .7; return v }
export const NOSE = {y: -.24 - DROP, z: .35} // how far the tip lies from where it was first drawn
export const lids = {open: {value: 1}, squint: {value: 0}, wink: {value: 0}, neck: {value: 0}, jaw: {value: 0}, lidBase: {value: new Color(1, 1, 1)}, lidPale: {value: new Color(1, 1, 1)}, lidDark: {value: new Color(1, 1, 1)}} // wink closes only the eye on its left, neck draws in the start of the neck
const n = v => Number(v).toFixed(4)
// How far a place is outside the opening, in radians. Below zero the eye shows.
export const lidGLSL = `
uniform float open,squint,wink,neck,jaw;uniform vec3 lidBase,lidPale,lidDark;
// Under the chin hangs the start of a neck. A head that looks back over its shoulder must not show it: it would be a ball under the chin.
vec3 necked(vec3 p){
  float d=min(0.,p.y+2.3+.65*smoothstep(1.,2.4,p.z));
  float drop=jaw*smoothstep(2.18,2.72,-p.y)*smoothstep(1.6,3.4,p.z)*(1.-smoothstep(.43,1.55,abs(p.x)));
  p.y-=drop;p.z-=drop*.27;
  return vec3(p.x,p.y-d*.72*neck,p.z);
}
// A closed lid is a shade darker than the face, darkest in the fold above it.
float lidOn(vec3 p){vec3 e=p-vec3(sign(p.x)*${n(EYE.x)},${n(EYE.y)},${n(EYE.z)});float shut=1.-open*(p.x>0.?1.-wink:1.);return smoothstep(${n(2 * K)},${n(1.15 * K)},length(e))*smoothstep(-.2,.7,e.z)*smoothstep(-1.,-.2,e.y)*shut;}
vec3 lidShade(vec3 p){vec3 e=p-vec3(sign(p.x)*${n(EYE.x)},${n(EYE.y)},${n(EYE.z)});float on=lidOn(p);
  // Round an open eye the fur is pale. A shut one has the colour of the coat, or it would be a pale disc.
  float ex=abs(p.x)-${n(EYE.x)},r=length(vec2(ex,e.y*1.1))/1.13,pale=.6*smoothstep(1.95,1.4,r)*smoothstep(-.3,.3,abs(e.y)-.35*ex);
  // And the stripes of the brow run down to it, or it would be a bare dome.
  float sx=abs(p.x)+.07*sin(p.y*5.+p.x*3.),stripe=max(max(smoothstep(.19,.07,abs(sx-1.22)),smoothstep(.20,.07,abs(sx-1.92))),smoothstep(.19,.07,abs(sx-2.66)))*smoothstep(.45,1.25,e.y)*smoothstep(2.6,1.9,e.y);
  return mix(vec3(1.),mix(lidBase,lidPale,pale*.6)/mix(lidBase,lidPale,pale)*mix(vec3(1.),lidDark,stripe*.62)*mix(1.,.95,smoothstep(.15,1.35,e.y)),on);}
float lidAt(vec3 p){
  vec3 q=p-vec3(sign(p.x)*${n(EYE.x)},${n(EYE.y)},${n(EYE.z)});q.x*=sign(p.x);if(q.z<-.1||dot(q,q)>${n(4.6 * K * K)})return 1.;
  q=vec3(q.x*${n(Math.cos(EYE.out))}-q.z*${n(Math.sin(EYE.out))},q.y,q.z*${n(Math.cos(EYE.out))}+q.x*${n(Math.sin(EYE.out))});
  float a=atan(q.x,max(q.z,.02)),b=atan(q.y,length(q.xz));b-=a*.24+.0;
  float t=clamp((a+.03)/(a<-.03?.76:.80),-1.,1.),s=pow(1.-t*t,.68);
  float o=open*(p.x>0.?1.-wink:1.),shut=(1.-o)*(1.-o)*(1.-o);
  // Soften the steep inside corner halfway through a blink. Leave the
  // open socket and the final line of contact exactly where they were.
  float halfway=4.*o*(1.-o);b+=.135*a*halfway;
  // Shut, the lower lid comes up to meet the upper one, in a flat line that rises towards the ear.
  float low=mix(-.55*s*(1.-.55*squint)-.05*smoothstep(-.5,-1.,t),-.27*s+.15*t-.05,shut)+.06*s*halfway,high=mix(low,.60*s*(1.-.2*squint),o);
  // The corners end round, not in a slit.
  float end=.13*smoothstep(.84,1.,abs(t))+.03*shut*smoothstep(.35,1.,abs(t));
  return max(max(max(b-high,low-b)+end,abs(a+.03)-(a<-.03?.86:.80)),(length(q)-${n(REACH)})*2.6);
}`
export function lidAt(px, py, pz, open = 1) {
  const s = Math.sign(px) || 1; let x = (px - s * EYE.x) * s, y = py - EYE.y, z = pz - EYE.z; if (z < -.1 || x * x + y * y + z * z > 4.6 * K * K) return 1
  const c = Math.cos(EYE.out), i = Math.sin(EYE.out), X = x * c - z * i, Z = z * c + x * i, a = Math.atan2(X, Math.max(Z, .02)), halfway = 4 * open * (1 - open), b = Math.atan2(y, Math.hypot(X, Z)) - a * (.24 - .135 * halfway)
  const shut = (1 - open) ** 3, w = a < -.03 ? .86 : .80, t = Math.max(-1, Math.min(1, (a + .03) / w)), q = Math.pow(1 - t * t, .68), low = -.55 * q * (1 - shut) + (-.27 * q + .15 * t - .05) * shut + .06 * q * halfway, high = low + (.60 * q - low) * open; const f = Math.max(0, Math.min(1, (Math.abs(t) - .84) / .16)), end = .13 * f * f * (3 - 2 * f) + .03 * shut * ((g => g * g * (3 - 2 * g))(Math.max(0, Math.min(1, (Math.abs(t) - .35) / .65)))); return Math.max(b - high + end, low - b + end, Math.abs(a + .03) - w, (Math.hypot(x, y, z) - REACH) * 2.6)
}
