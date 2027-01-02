// Things that can be knocked over, what they cost, and what is left of them.
import * as T from 'three'
import {V, at, clamp, dice, join, lathe, mix, paint, rbox, ss, tube} from './util.js'
import {bounceGLSL, cookieReceiver, cookieShade, field, glassShade, lit, plain} from './light.js'
import {noiseGLSL} from './util.js'
import {Body} from './bodies.js'
import {tableBumps} from './tabletop.js'
import {china, stripe} from './plate.js'
import {biscuitMesh} from './biscuits.js'
import {cookieMotion, makeCookies} from './cookiePhysics.js'
import {PERCHES, RUG} from './room.js'
import {spillHeight} from './tracks.js'
import {createMilk, glassMass, milkGeometry, milkMass} from './milk.js'

// Gold leaf with glitter: every grain has a tilt of its own and flashes when it faces the eye, as bright as the light around it allows.
const STAR = {key: 'star', gloss: 'roughnessFactor=.26+.22*vn(lp.xy*900.);', final: `{
  vec2 at=lp.xy*mat2(.8,.6,-.6,.8)*820.,cell=floor(at)+(lp.z>0.?31.:77.),off=(vec2(h21(cell+3.),h21(cell+5.))-.5)*.5;vec3 tilt=vec3(h21(cell),h21(cell+7.1),h21(cell+13.7))-.5,eye=normalize(vViewPosition);
  float grain=smoothstep(.46,.34,length(fract(at)-.5-off))*smoothstep(1.5,.6,max(fwidth(at.x),fwidth(at.y)));
  float flash=pow(max(0.,dot(normalize(normal+tilt*.95),eye)),70.),lightHere=dot(bounce(wp,inverseTransformDirection(normal,viewMatrix)),vec3(.33));
  outgoingLight+=vec3(1.,.74,.36)*grain*(flash+.05)*min(3.,lightHere*4.+dot(reflectedLight.directDiffuse,vec3(2.)));}`}
const P = paint, glassy = () => new T.MeshPhysicalMaterial({color: '#eef6f6', roughness: .04, metalness: 0, transparent: true, opacity: .2, clearcoat: 1, side: T.DoubleSide, depthWrite: true})
const can = (r, h, top) => ({kind: 'can', r, h, top}), box = (w, h, d) => ({kind: 'box', w, h, d})
// Everything is built round its middle.
const mid = (g, h) => g.translate(0, -h / 2, 0)
const LIST = [
  {id: 'milk', name: 'Santa’s milk', price: 85, why: 'Rug cleaning', on: 'table', x: .225, z: -.17, shape: can(.033, .125, .037), mass: glassMass + milkMass, breaks: 'glass', tint: '#f4f7f6', spill: '#f6f1e6', quiet: .7, make: () => ({solid: milkGeometry(), glass: mid(lathe([[0, 0], [.031, 0], [.033, .006], [.0365, .125], [.0345, .125], [.0312, .008], [0, .007]], 48), .125)})},
  {id: 'cookies', name: 'Cookie plate', price: 64, why: 'The good china', on: 'table', x: .40, z: .11, shape: can(.075, .045, .088), mass: .4, breaks: 'china', tint: '#e9e2d3', make: () => ({solid: join([
    P(mid(lathe(china, 64), .045), '#ece5d6', .2), P(mid(lathe(stripe, 64), .045), '#a3202a', .25)])})},
  {id: 'globe', name: 'Snow globe from Vienna', price: 140, on: 'table', x: 1.24, z: .10, shape: can(.036, .105, .034), mass: .45, breaks: 'glass', tint: '#dcebf2', spill: '#a9c4d6', make: () => ({solid: join([P(mid(lathe([[0, 0], [.04, 0], [.041, .006], [.036, .012], [.034, .024], [.028, .03], [0, .03]], 40), .105), '#5a1a14', .3), P(mid(lathe([[.0375, .009], [.0395, .0105], [.0375, .012]], 40), .105), '#c79a48', .25, 1), P(at(new T.SphereGeometry(.03, 24, 8, 0, 6.3, 2.1, 1.1), 0, .0135, 0), '#e9f0f6', .8), ...[0, 1, 2].map(i => P(at(new T.ConeGeometry(.0105 - i * .0024, .014, 9), -.006, .001 + i * .0085, .002), '#1d5230', .7)), P(at(new T.BoxGeometry(.011, .01, .01), .012, -.004, .004), '#c96a3c', .6), P(at(new T.ConeGeometry(.0095, .008, 4), .012, .005, .004, 0, .78, 0), '#f0f4f8', .7)]), glass: at(new T.SphereGeometry(.034, 40, 28), 0, .0165, 0)})},
  {id: 'remote', name: 'The remote', price: 29, why: 'Batteries under the sofa', on: 'table', x: .84, z: .14, turn: 1.2, shape: box(.048, .018, .17), mass: .15, make: () => ({solid: join([P(rbox(.048, .018, .17, .007), '#0d0d10', .4), ...Array.from({length: 15}, (_, i) => P(at(new T.CylinderGeometry(.0042, .0042, .003, 10), (i % 3 - 1) * .0125, .0095, .05 - (i / 3 | 0) * .02), i === 0 ? '#c22a20' : '#5a5a62', .5))])})},
  {id: 'laptop', name: 'Work laptop', price: 1899, why: 'Unsaved changes', on: 'table', x: 1.02, z: -.2, turn: -.5, shape: box(.31, .02, .215), mass: 1.3, bang: 1.3, make: () => ({solid: join([P(rbox(.31, .014, .215, .005), '#9a9da3', .32, .85), P(at(new T.BoxGeometry(.27, .002, .1), 0, .007, -.035), '#131417', .6), P(at(new T.BoxGeometry(.1, .0012, .062), 0, .0072, .062), '#84878d', .3, .6), P(at(rbox(.31, .205, .006, .003), 0, .108, -.14, -.32, 0, 0), '#9a9da3', .32, .85), P(at(new T.BoxGeometry(.295, .186, .001), 0, .109, -.1362, -.32, 0, 0), '#050608', .12)]), screen: at(new T.PlaneGeometry(.287, .178), 0, .109, -.1352, -.32, 0, 0)})},
  {id: 'nut', name: 'Nutcracker, hand-carved', price: 165, on: 'mantel', x: 2.53, z: -1.12, turn: -1.5, shape: can(.036, .26, .032), mass: .5, bang: .8, make: () => ({solid: mid(join([P(at(rbox(.075, .022, .06, .006), 0, .011, 0), '#3c2413', .5), ...[-1, 1].flatMap(s => [P(at(new T.CylinderGeometry(.0125, .0115, .085, 16), s * .0165, .065, 0), '#efe8d6', .4), P(at(new T.CylinderGeometry(.0145, .016, .035, 16), s * .0165, .034, 0), '#141010', .25), P(at(new T.CapsuleGeometry(.0092, .062, 4, 12), s * .036, .142, 0, 0, 0, s * .1), '#a01c18', .4), P(at(new T.SphereGeometry(.0095, 12, 8), s * .041, .104, .002), '#e2b28e', .5), P(at(new T.CylinderGeometry(.013, .015, .008, 14), s * .031, .18, 0), '#c79a48', .3, 1), P(at(new T.SphereGeometry(.0034, 8, 6), s * .009, .215, .0215), '#0c0a0a', .2)]), P(at(new T.CylinderGeometry(.03, .025, .078, 24), 0, .142, 0), '#a01c18', .4), P(at(new T.CylinderGeometry(.0305, .0305, .008, 24), 0, .108, 0), '#c79a48', .3, 1), ...[0, 1, 2].map(i => P(at(new T.SphereGeometry(.0032, 8, 6), 0, .125 + i * .017, .028), '#c79a48', .3, 1)), P(at(new T.CylinderGeometry(.022, .021, .046, 20), 0, .206, 0), '#e2b28e', .45), P(at(rbox(.026, .014, .012, .003), 0, .194, .018), '#f4efe2', .4), P(at(new T.ConeGeometry(.015, .03, 10), 0, .18, .02, Math.PI, 0, 0), '#f2ede0', .9), P(at(new T.CylinderGeometry(.027, .024, .036, 24), 0, .247, 0), '#141010', .3), P(at(new T.CylinderGeometry(.0255, .0255, .005, 24), 0, .232, 0), '#c79a48', .3, 1)]), .26)})},
  {id: 'clock', name: 'Mantel clock, 1911', price: 940, why: 'Ran for 115 years', on: 'mantel', x: 2.55, z: -.5, turn: -Math.PI / 2, shape: box(.2, .21, .09), mass: 2, breaks: 'wood', tint: '#5b3018', bang: 1.5, make: () => ({solid: join([P(at(rbox(.24, .025, .105, .006), 0, -.092, 0), '#3c1d0e', .3), P(at(rbox(.19, .12, .085, .01), 0, -.025, 0), '#4e2812', .3), P(at(new T.CylinderGeometry(.095, .095, .085, 40, 1, false, 0, Math.PI), 0, .03, 0, Math.PI / 2, 0, Math.PI / 2), '#4e2812', .3), P(at(new T.TorusGeometry(.062, .006, 10, 48), 0, .015, .043), '#c79a48', .22, 1), P(at(new T.CylinderGeometry(.06, .06, .003, 40), 0, .015, .0435, Math.PI / 2, 0, 0), '#f1e8d2', .5), ...Array.from({length: 12}, (_, i) => P(at(new T.BoxGeometry(.0024, .009, .001), Math.sin(i * Math.PI / 6) * .05, .015 + Math.cos(i * Math.PI / 6) * .05, .0456, 0, 0, -i * Math.PI / 6), '#15100c', .5)), P(at(new T.BoxGeometry(.004, .031, .0012), .0145, .015, .0462, 0, 0, Math.PI / 2), '#15100c', .4), P(at(new T.BoxGeometry(.0028, .046, .0012), 0, .037, .0468), '#15100c', .4)])})},
  ...[-.86, -.14].map((z, i) => ({id: 'stick' + i, name: 'Brass candlestick', price: 75, on: 'mantel', x: 2.56, z, shape: can(.04, .27, .016), mass: .8, bang: 1.4, ring: 1, make: () => ({solid: mid(join([P(lathe([[0, 0], [.042, 0], [.042, .006], [.028, .014], [.01, .026], [.013, .045], [.007, .06], [.007, .1], [.013, .112], [.009, .125], [.02, .135], [.014, .14], [.014, .155], [0, .155]], 32), '#c08f3e', .24, 1), P(at(new T.CylinderGeometry(.0108, .0112, .11, 18), 0, .205, 0), '#efe6d2', .5), P(at(new T.CylinderGeometry(.0008, .0008, .01, 5), 0, .265, 0), '#1a1410', .9)]), .27)})})),
  ...[['Card from Aunt Carol', '#b3262a'], ['Card from the dentist', '#24506a'], ['Card, still sealed', '#e9dfc8'], ['Card from the neighbours', '#2d5a37']].map(([name, c], i) => ({id: 'card' + i, name, price: 4, on: 'mantel', x: 2.5 + i % 2 * .02, z: .02 + i * .1, turn: -1.4 - i * .1, shape: box(.09, .13, .035), mass: .03, light: 1, quiet: .1, make: () => ({solid: join([-1, 1].flatMap(s => [P(at(new T.BoxGeometry(.09, .13, .0012), 0, 0, s * .009, -s * .13, 0, 0), s > 0 ? c : '#efe8da', .7), ...(s > 0 ? [P(at(new T.CircleGeometry(.02, 5), 0, .012, .0105, -.13, 0, .3), '#e6bd5a', .4), P(at(new T.BoxGeometry(.05, .004, .001), 0, -.034, .016, -.13, 0, 0), '#e6bd5a', .4)] : [])]))})})),
  {id: 'vase', name: 'The wedding vase', price: 420, on: 'side', x: 2.44, z: -2.1, shape: can(.045, .27, .034), mass: .9, breaks: 'china', tint: '#c9d7e0', spill: '#8fa9b8', make: () => ({solid: mid(join([P(lathe([[0, 0], [.04, 0], [.043, .01], [.07, .09], [.073, .13], [.055, .19], [.03, .225], [.028, .245], [.037, .27], [.033, .27], [.024, .245], [.025, .225], [0, .2]], 52), '#dfe6ea', .16), ...[.035, .16, .235].map((y, i) => P(lathe([[[.0535, .0657, .0292][i], y - .003], [[.056, .067, .0305][i], y], [[.0555, .0655, .0288][i], y + .003]], 52), '#27497e', .2)), ...[0, 1, 2, 3, 4].flatMap(i => [P(tube([[0, .2, 0], [Math.cos(i * 1.3) * .03, .3, Math.sin(i * 1.3) * .03], [Math.cos(i * 1.3) * .085, .39 + i * .012, Math.sin(i * 1.3) * .085]], .0018, 10, 5), '#27401f', .7), ...[0, 1, 2, 3].map(k => P(at(new T.SphereGeometry(.0075, 10, 8), Math.cos(i * 1.3) * (.05 + k * .011) + (k % 2) * .008, .33 + k * .017 + i * .01, Math.sin(i * 1.3) * (.05 + k * .011)), '#b81f1c', .3))])]), .27)})},
  {id: 'flower', name: 'Poinsettia', price: 35, why: 'And the carpet', on: 'sill', x: .62, z: -2.45, shape: can(.05, .11, .062), mass: .7, breaks: 'china', tint: '#a4552f', make: () => ({solid: mid(join([P(lathe([[0, 0], [.042, 0], [.056, .085], [.063, .085], [.065, .11], [.056, .11], [.052, .095], [0, .095]], 40), '#a4552f', .8), ...Array.from({length: 26}, (_, i) => { const a = i * 2.4, k = i / 26, g = new T.CircleGeometry(.038 - k * .014, 5).scale(.55, 1.2, 1), p = g.attributes.position; for (let j = 0; j < p.count; j++) p.setZ(j, -14 * p.getX(j) * p.getX(j)); g.computeVertexNormals(); return P(at(at(g, 0, .036, 0), Math.cos(a) * .02 * (1 - k), .155 + k * .055, Math.sin(a) * .02 * (1 - k), -.45 - (1 - k) * .75, 0, 0).applyMatrix4(new T.Matrix4().makeRotationY(a)), i < 9 ? '#23502a' : '#c01a1c', .6) })]), .11)})},
  {id: 'mug', name: 'World’s best human mug', price: 18, on: 'sill', x: 1.36, z: -2.44, shape: can(.036, .09, .038), mass: .33, breaks: 'china', tint: '#dcd4c4', make: () => ({solid: mid(join([P(lathe([[0, 0], [.034, 0], [.037, .004], [.038, .09], [.034, .09], [.033, .008], [0, .007]], 44), '#d9d1c1', .25), P(at(new T.TorusGeometry(.023, .005, 8, 24, Math.PI), .036, .045, 0, 0, 0, -Math.PI / 2), '#d9d1c1', .25), P(at(new T.CylinderGeometry(.0385, .0383, .018, 44, 1, true), 0, .05, 0), '#a3202a', .3)]), .09)})}
]
const GIFTS = [[-.62, -1.05, .3, .17, .24, '#8e1b1f', '#d8b35c', .3], [-1.5, -.86, .26, .22, .26, '#1f4a3a', '#e8dfcc', -.25], [-1.02, -.78, .2, .1, .15, '#d9c9a4', '#8e1b1f', .7], [-1.83, -1.15, .22, .3, .2, '#26385e', '#d8b35c', .1], [-.42, -1.5, .18, .14, .18, '#d8b35c', '#26385e', .5]]

export const SPECIAL = [
  {name: 'Grandmother’s bauble, 1962', price: 350, why: 'Irreplaceable', colour: '#b3122a', kind: 2}, {name: 'Murano glass bauble', price: 220, colour: '#1c5f8c', kind: 1}, {name: 'Baby’s first Christmas', price: 180, why: 'There was only one', colour: '#e9ddc8', kind: 2},
  {name: 'Bauble from Prague', price: 95, colour: '#5c2a78', kind: 0}, {name: 'The one from the honeymoon', price: 160, colour: '#c9962e', kind: 2}, {name: 'Hand-blown glass drop', price: 110, colour: '#1f7a4c', kind: 1}
]
export function createProps(scene, tree, {phone = false} = {}) {
  // Somebody's quarterly numbers, still open.
  const sheet = () => { const c = Object.assign(document.createElement('canvas'), {width: 512, height: 318}), x = c.getContext('2d'), q = dice(4); x.fillStyle = '#e9eef2'; x.fillRect(0, 0, 512, 318); x.fillStyle = '#2c6b4a'; x.fillRect(0, 0, 512, 34); x.fillStyle = '#fff'; x.font = '700 18px Barlow, sans-serif'; x.fillText('Q4 final FINAL v7 (not saved)', 14, 23); for (let r = 0; r < 14; r++) for (let k = 0; k < 7; k++) { x.strokeStyle = '#c3ccd2'; x.strokeRect(k * 74, 34 + r * 21, 74, 21); x.fillStyle = r ? k && q() < .12 ? '#b3261a' : '#3a4650' : '#111'; x.font = (r ? '500' : '700') + ' 13px Barlow, sans-serif'; if (q() < .9) x.fillText(k ? (q() * 90000 | 0).toLocaleString('en') : r ? 'Item ' + r : 'Name', k * 74 + 7, 49 + r * 21) } const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return new T.MeshBasicMaterial({map: t, color: '#9fb4c8'}) }
  const solidM = plain({}, cookieReceiver), list = [], r = dice(21), group = new T.Group(); scene.add(group)
  const glass = lit(glassy(), {key: 'glass'})
  const add = (d, y) => { const {solid, glass: g, screen} = d.make(), o = new T.Group(), s = new T.Mesh(solid, solidM); s.castShadow = true; s.receiveShadow = d.id !== 'milk'; o.add(s); if (screen) o.add(new T.Mesh(screen, sheet()))
    if (g) { const m = new T.Mesh(g, glass); m.renderOrder = 3; o.add(m) } group.add(o)
    const h = d.shape.h, material = d.light ? {bounce: .02, grip: .5} : d.breaks ? {bounce: .12} : {}
    const b = new Body(d.shape, d.mass, {...material, prop: d.id})
    const it = {...d, object: o, body: b, home: V(d.x, y + h / 2 + .0003, d.z), reach: Math.max(d.shape.r ?? d.shape.w / 2, h / 2)}
    list.push(it)
    return it
  }
  for (const d of LIST) add(d, PERCHES[d.on].y)
  const tableware = list.filter(it => it.body.table)
  const plate = list.find(it => it.id === 'cookies')
  const cookies = makeCookies(plate), biscuits = cookieMotion(cookies, plate, tableware)
  cookies.forEach((it, i) => {
    it.object = biscuitMesh(i)
    group.add(it.object)
    list.push(it)
  })
  const tumbler = list.find(it => it.id === 'milk')
  const milk = createMilk(tumbler.object.children[0].geometry)
  const paperTorn = GIFTS.map(([x, z, w, h, d, c, ribbon, turn], i) => add({id: 'gift' + i, gift: true, name: ['Present for Emma', 'Present for Dad', 'Present, no name', 'Present for Grandma', 'Present for the dog'][i], price: [45, 60, 20, 80, 12][i], why: 'Opened early', on: 'floor', x, z, turn, shape: box(w, h, d), mass: 2.2 + w * 8, make: () => ({solid: join([P(rbox(w, h, d, .006), c, .38), P(rbox(w + .003, h + .003, .026, .004), ribbon, .28), P(rbox(.026, h + .003, d + .003, .004), ribbon, .28), ...[-1, 1].flatMap(s => [P(at(new T.TorusGeometry(.026, .0075, 6, 20).scale(1, .75, 1.3), s * .026, h / 2 + .016, 0, 0, .3 * s, s * .5), ribbon, .28), P(at(rbox(.012, .003, .07, .001, 1), s * .02, h / 2 + .006, .035, .1, s * .5, 0), ribbon, .28)])])})}, 0))
  // --- baubles: one instanced ball with a cap, each on its own hook ---
  const N = Math.min(tree.hooks.length, phone ? 34 : 46), hooks = tree.hooks.slice(0, N), look = {catAt: {value: V(0, -9, 0)}, catFrame: {value: V(1, 1, 0)}, selfie: {value: null}, scenery: {value: null}, keyAt: {value: V(0, 9, 0)}, keyC: {value: new T.Color(0)}}
  const ballG = new T.SphereGeometry(1, phone ? 20 : 48, phone ? 12 : 32), ball = new T.InstancedMesh(ballG, new T.ShaderMaterial({uniforms: {...field, ...look}, vertexShader: `attribute vec4 tone;varying vec3 vN,vW,vL;varying vec4 vTone;varying float vR;void main(){vTone=tone;vL=position;vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vR=length(instanceMatrix[0].xyz);vW=w.xyz;vN=normalize(mat3(instanceMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`, fragmentShader: `varying vec3 vN,vW,vL;varying vec4 vTone;varying float vR;uniform vec3 catAt,catFrame,keyAt,keyC;uniform sampler2D selfie;uniform samplerCube scenery;${noiseGLSL}${bounceGLSL}
    // The cat in the glass: its own picture, taken from the front, where the mirror would show it. catFrame is how wide and
    // how high that picture is in metres, and how high above its lower edge the eyes are.
    vec4 catIn(vec3 p,vec3 rd){vec3 to=catAt-p,f=normalize(-to);float into=-dot(rd,f);vec3 miss=p+rd*length(to)/max(into,.12)-catAt,s=normalize(cross(vec3(0.,1.,0.),f)),u=cross(f,s);float far=length(to),low=dot(miss,u);
      // A true ball squeezes the legs of a cat this close into a line. Below the chin the picture is let out, so that it ends on its paws.
      if(low<-.07){float a=atan(.07/far),b=1.41-a,t=atan(-low/far)-a,s=far+.0049/far;low=-.07-t*(s+t*(.23-s*b)/(b*b));}
      vec2 q=vec2(dot(miss,s)/catFrame.x+.5,(low+catFrame.z)/catFrame.y),in1=step(abs(q-.5),vec2(.495));
      vec4 t=texture2D(selfie,q,-.7);float a=clamp(t.a*2.,0.,1.)*in1.x*in1.y*step(.12,into);vec3 c=t.rgb/max(a,.2)*(bounce(catAt-f*.05,f)*1.8+.05);return vec4(c/(1.+.16*max(c.r,max(c.g,c.b))),a);} // white fur keeps its hairs
    void main(){vec3 n=normalize(vN),v=normalize(cameraPosition-vW);float rough=0.,mask=0.;vec3 tint=vTone.rgb;float kind=vTone.a;
      if(kind>1.5&&kind<2.5){float y=vL.y*7.,a=atan(vL.z,vL.x),zig=abs(fract(a*2.546)-.5)*2.;mask=max(smoothstep(.07,.03,abs(abs(vL.y)-.42)),smoothstep(.12,.06,abs(vL.y*3.2-zig*.8+.4))*step(abs(vL.y),.36));mask=max(mask,smoothstep(.1,.05,length(vec2(fract(a*1.273)-.5,(vL.y-.62)*2.2))));}
      if(kind>2.5)rough=1.;
      vec3 R=reflect(-v,n);float ndv=max(dot(n,v),0.),F=pow(max(0.,1.-ndv),5.);
      vec3 see=min(textureLod(scenery,R,rough*4.5).rgb,vec3(30.));vec4 cat=catIn(vW,R);see+=vec3(1.,.6,.3)*.02;see=mix(see,cat.rgb,cat.a*(1.-rough*.7));
      vec3 metal=mix(mix(tint,vec3(1.),F*.8),vec3(1.),cat.a*.45);vec3 c=see*metal*(kind>.5&&kind<1.5?.6:mix(1.5,1.,cat.a));
      if(kind>.5&&kind<1.5){vec3 thru=min(textureLod(scenery,refract(-v,n,.92),1.).rgb,vec3(9.));c+=thru*tint*.9*(.4+.6*ndv);}
      vec3 lightHere=bounce(vW,n);c+=tint*lightHere*(rough>.5?.16+.22*max(0.,n.y):.035);
      if(rough>.5){float g=h21(floor(vL.xy*90.)+floor(vL.z*90.)*7.);c+=tint*step(.93,g)*lightHere*2.*pow(max(0.,sin(g*900.+dot(v,vec3(40.,30.,50.)))),4.);}
      vec3 K=keyAt-vW;float kd=dot(K,K);K*=inversesqrt(kd);vec3 key=keyC/(kd+.05)*max(dot(n,K),0.)*.3183;vec3 H=normalize(K+v);
      c+=tint*key*(rough>.5?.8:.22);c=mix(c,vec3(.95,.86,.68)*(lightHere*.8+key),mask*.85);c+=keyC/(kd+.05)*(rough>.5?.02*pow(max(dot(n,H),0.),12.):.5*pow(max(dot(n,H),0.),420.));
      gl_FragColor=vec4(c,1.);}`}), N)
  const tones = ['#a80f1c', '#c08a2c', '#a80f1c', '#c9c4bb', '#0f5a38', '#c08a2c', '#8a0e18'], toneA = new Float32Array(N * 4), c = new T.Color(), baubles = hooks.map((h, i) => { const s = SPECIAL[Math.floor(i / 5)], sp = i % 5 === 2 && s ? s : null, kind = sp ? sp.kind : [0, 0, 3, 0, 2, 0, 3][i % 7]; c.set(sp?.colour || tones[i % 7]); toneA.set([c.r, c.g, c.b, kind], i * 4); const R = sp ? .043 : .028 + r() * .012
    return {i, id: 'bauble' + i, bauble: true, name: sp?.name || 'Glass bauble', price: sp?.price || 12, why: sp?.why, special: !!sp, r: R, tint: sp?.colour || tones[i % 7], hook: h.at, string: .035 + r() * .025, dir: V(0, -1, 0), vel: V(), body: new Body({kind: 'ball', r: R}, .045, {bounce: .35}), breaks: 'glass', on: 'tree', reach: R, slip: 0} })
  ball.geometry.setAttribute('tone', new T.InstancedBufferAttribute(toneA, 4)); ball.castShadow = true; ball.frustumCulled = false; group.add(ball)
  const cap = new T.InstancedMesh(join([P(at(new T.CylinderGeometry(.21, .23, .26, 14), 0, 1.06, 0), '#d8a748', .38, .5), P(at(new T.TorusGeometry(.12, .025, 6, 14), 0, 1.28, 0), '#d8a748', .3, .8)]), solidM, N); cap.frustumCulled = false; group.add(cap)
  // The star at the very top.
  const starG = (() => { // ten facets on each side, rising to the middle, like one cut from sheet metal
    const edge = i => { const a = i * Math.PI / 5 + Math.PI / 2, q = i % 2 ? .040 : .094; return [Math.cos(a) * q, Math.sin(a) * q] }, p = []
    for (const s of [1, -1]) for (let i = 0; i < 10; i++) { const a = edge(s > 0 ? i : i + 1), b = edge(s > 0 ? i + 1 : i); p.push(0, 0, s * .027, ...a, s * .0016, ...b, s * .0016) }
    for (let i = 0; i < 10; i++) { const a = edge(i), b = edge(i + 1); p.push(...a, .0016, ...a, -.0016, ...b, -.0016, ...a, .0016, ...b, -.0016, ...b, .0016) }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g })()
  const star = {id: 'star', star: true, name: 'The star', price: 150, why: 'It was on the top', body: new Body(box(.15, .16, .04), .25), object: new T.Group(), on: 'tree', reach: .09, hook: V(0, 2.2, 0), breaks: null, ring: 1, bang: 1.2, hang: true}
  { const m = new T.Mesh(P(starG, '#f0b840', .34, .8), plain({emissive: '#ff9a2e', emissiveIntensity: .13}, STAR)); m.castShadow = true; star.object.add(m); const glowM = new T.Mesh(at(new T.CylinderGeometry(.012, .02, .07, 12), 0, -.095, 0), solidM); P(glowM.geometry, '#c79a48', .3, 1); glowM.geometry = P(at(new T.CylinderGeometry(.012, .02, .07, 12), 0, -.095, 0), '#c79a48', .3, 1); star.object.add(glowM); group.add(star.object) }
  list.push(star)
  // --- what is left: shards, glitter, puddles ---
  const S = phone ? 260 : 520, shardG = (() => { const p = [], ix = [], M = 4; for (let j = 0; j <= M; j++) for (let i = 0; i <= j; i++) { const a = i / Math.max(1, j) - .5, y = j / M; p.push(a * y * 1.1, -(a * a * y * y + (y - .5) ** 2) * .9, y - .6) } let o = 0; for (let j = 0; j < M; j++) { for (let i = 0; i <= j; i++) { const a = o + i, b = o + j + 1 + i; ix.push(a, b, b + 1); if (i < j) ix.push(a, b + 1, a + 1) } o += j + 1 } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g })()
  const shards = new T.InstancedMesh(shardG, lit(new T.MeshStandardMaterial({color: '#fff', roughness: .12, metalness: .35, side: T.DoubleSide, forceSinglePass: true, transparent: true}), {key: 'shard', vertex: 'attribute float clear;varying float vClear;//headvClear=clear;', uniforms: {scenery: look.scenery}, head: 'varying float vClear;uniform samplerCube scenery;', colour: 'if(!gl_FrontFacing)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.5,.5,.52),.85);', gloss: 'if(gl_FrontFacing){metalnessFactor=.72;roughnessFactor=.14;}else{metalnessFactor=.92;roughnessFactor=.16;}', final: 'vec3 seen=min(textureLod(scenery,reflect(normalize(wp-cameraPosition),inverseTransformDirection(normal,viewMatrix)),1.2).rgb,vec3(7.));float y=lp.z+.6,side=abs(lp.x)/max(.05,1.1*y),edge=max(smoothstep(.45,.49,side),smoothstep(.965,.99,y));vec3 metal=gl_FrontFacing?diffuseColor.rgb*(.10+seen*1.5)+seen*.10:vec3(.80,.80,.82)*(.03+seen*seen*1.6+seen*.7+bounce(wp,inverseTransformDirection(normal,viewMatrix))*.12);outgoingLight=mix(outgoingLight*.32+metal,mix(diffuseColor.rgb,vec3(1.),.6)*(bounce(wp,vec3(0.,1.,0.))*1.3+.05),edge*.22);{float rim=pow(max(0.,1.-abs(dot(normalize(vViewPosition),normal))),2.);vec3 gleam=(reflectedLight.directSpecular+reflectedLight.indirectSpecular)*1.6+bounce(wp,normal)*(.05+.5*rim)+vec3(.35,.42,.5)*rim*.35;float lum=dot(gleam,vec3(.3,.6,.1));diffuseColor.a=mix(1.,clamp(.07+.5*rim+lum*1.1,0.,1.),vClear);outgoingLight=mix(outgoingLight,gleam/max(.25,diffuseColor.a),vClear);}'}), S), clear = new T.InstancedBufferAttribute(new Float32Array(S), 1); shardG.setAttribute('clear', clear); shards.frustumCulled = false; shards.castShadow = true; for (let i = 0; i < S; i++) { shards.setColorAt(i, c.set('#fff')); shards.setMatrixAt(i, new T.Matrix4().makeScale(0, 0, 0)) } group.add(shards)
  const bits = []; let turnAt = 0, warmed = false, shardsDirty = true, dropsDirty = true
  const M4 = new T.Matrix4(), Q = new T.Quaternion(), X = V(), Y = V(), Z = V(), one = V(1, 1, 1), down = V(0, -1, 0)
  function burst(p, v, size, tint, count, random, power = 1, glass = 0, gold = false) {
    for (let i = 0; i < count; i++) { const k = turnAt = (turnAt + 1) % S, u = random() * 2 - 1, a = random() * 6.283, w = Math.sqrt(1 - u * u), n = V(Math.cos(a) * w, u, Math.sin(a) * w), tiny = i > count * .55, s = size * (tiny ? .12 + random() * .2 : .5 + random() * .6)
      bits[k] = {p: V().copy(p).addScaledVector(n, size * .9), v: V().copy(v).multiplyScalar(.28).addScaledVector(n, (.5 + random() * (tiny ? 2.2 : 1.1)) * power).add(V(0, (.35 + random() * .9) * power, 0)), q: new T.Quaternion().setFromUnitVectors(V(0, 1, 0), n), w: V(random() - .5, random() - .5, random() - .5).multiplyScalar(34), s, rest: false}; if (bits[k].p.y < .004) bits[k].p.y = .004; clear.array[k] = glass; shards.setColorAt(k, c.set(tiny && gold && i % 2 ? '#ffd27a' : tint).multiplyScalar(tiny && gold && i % 2 ? 1.5 : .75 + random() * .6)) }
    shards.instanceColor.needsUpdate = clear.needsUpdate = true; shardsDirty = true; if (warmed) shards.visible = true
  }
  // Milk and other wet things: drops that stretch as they fly and lie flat where they land.
  const wetGlow = 'outgoingLight+=diffuseColor.rgb*(bounce(wp,inverseTransformDirection(normal,viewMatrix))*1.2+vec3(.075,.062,.05));{vec3 wn=inverseTransformDirection(normal,viewMatrix),to=normalize(wp-cameraPosition);outgoingLight+=min(textureLod(scenery,reflect(to,wn),1.5).rgb,vec3(4.))*(.03+.42*pow(max(0.,1.-abs(dot(to,wn))),4.));}', wetHead = 'uniform samplerCube scenery;' // a thin sheet and a small drop let light through, and the room is in all of them
  const D = phone ? 110 : 240, wet = [], drops = new T.InstancedMesh(new T.SphereGeometry(1, 10, 7), lit(new T.MeshStandardMaterial({color: '#fff', roughness: .12}), {key: 'drop', uniforms: {scenery: look.scenery}, head: wetHead, final: wetGlow}), D); let wetAt = 0; drops.frustumCulled = false; drops.castShadow = true; for (let i = 0; i < D; i++) { drops.setColorAt(i, c.set('#fff')); drops.setMatrixAt(i, new T.Matrix4().makeScale(0, 0, 0)) } group.add(drops)
  // What pours is one body: a tube through its drops, in the order in which they left the glass. It gets thinner where they fly apart
  // and tears where they are too far from each other. The drops keep their own flight, this only draws them.
  // Over the lip it is a flat ribbon that twists. Surface tension then pulls it round and into beads, thickest in front, a thread behind.
  const ROPE = 96, SIDES = phone ? 10 : 18, ropeG = new T.BufferGeometry(), rp = new Float32Array(ROPE * SIDES * 3), rn = new Float32Array(ROPE * SIDES * 3), ri = new Uint16Array(ROPE * SIDES * 6), rope = new T.Mesh(ropeG, lit(new T.MeshStandardMaterial({color: '#fff', roughness: .12}), {key: 'rope', uniforms: {scenery: look.scenery}, head: wetHead, final: wetGlow}))
  ropeG.setAttribute('position', new T.BufferAttribute(rp, 3)); ropeG.setAttribute('normal', new T.BufferAttribute(rn, 3)); ropeG.setIndex(new T.BufferAttribute(ri, 1)); ropeG.setDrawRange(0, 0); rope.frustumCulled = false; rope.castShadow = true; group.add(rope); const stream = []
  function pourOut() {
    let rings = 0, ix = 0; const along = V(), a = V(), b = V(), c0 = V(), side = V(1, 0, 0)
    const ring = (p, r, dir, open, cap, flat = 0, twist = 0) => { // `cap` tips the normals over at the round ends
      if (rings >= ROPE) return; side.addScaledVector(dir, -side.dot(dir)); if (side.lengthSq() < 1e-6) side.set(dir.y, dir.z, dir.x).cross(dir); a.copy(side.normalize()); b.crossVectors(dir, a); const o = rings * SIDES
      for (let i = 0; i < SIDES; i++) { const t = i / SIDES * 6.28319, c = Math.cos(twist), s = Math.sin(twist), w = 1 + flat, px = Math.cos(t) * w, py = Math.sin(t) / w, l = Math.hypot(px / w / w, py * w * w), nx = px / w / w / l, ny = py * w * w / l, k = Math.sqrt(1 - cap * cap); for (const [j, d] of [[0, 'x'], [1, 'y'], [2, 'z']]) { rp[(o + i) * 3 + j] = p[d] + (a[d] * (px * c - py * s) + b[d] * (px * s + py * c)) * r; rn[(o + i) * 3 + j] = (a[d] * (nx * c - ny * s) + b[d] * (nx * s + ny * c)) * k + dir[d] * cap } if (open) { const i2 = (i + 1) % SIDES, q = o - SIDES; ri[ix++] = q + i; ri[ix++] = q + i2; ri[ix++] = o + i; ri[ix++] = q + i2; ri[ix++] = o + i2; ri[ix++] = o + i } } rings++ }
    const live = stream.filter(d => d.flat === 0 && wet[d.k] === d); let run = []; for (const d of live) d.roped = false
    // Each run needs three rings for each cap. Keep the individual beads
    // visible if a broken stream has no room left for a complete run.
    const lay = () => { const n = run.length; if (n > 2 && rings + n + 6 <= ROPE) {
      let P = run.map(d => d.p); for (let k = 0; k < 5; k++) P = P.map((p, i) => i && i < n - 1 ? V().copy(p).multiplyScalar(2).add(P[i - 1]).add(P[i + 1]).multiplyScalar(.25) : p); const gap = i => (P[Math.max(0, i)].distanceTo(P[Math.min(n - 1, i + 1)]))
      const F = run.map(d => .75 * Math.exp(-d.t * 9)), R = run.map((d, i) => d.r * clamp(Math.sqrt(.0021 / Math.max(.0008, (gap(i - 1) + gap(i)) * .5)), .28, 1.12) * (1 + Math.min(.5, d.t * 5) * Math.sin(d.n * .82 + 1.6 * Math.sin(d.n * .23))) * (.55 + .45 * ss(-1, 4, i) + .3 * Math.exp(-((i - 4) ** 2) / 6)) * (.22 + .78 * ss(-1, 7, n - 1 - i))), S = R.map((q, i) => (R[Math.max(0, i - 1)] + 2 * q + R[Math.min(n - 1, i + 1)]) / 4)
      along.copy(P[1]).sub(P[0]).normalize(); for (const t of [.97, .7, .35]) ring(c0.copy(P[0]).addScaledVector(along, -S[0] * t), S[0] * Math.sqrt(1 - t * t), along, t < .9, -t)
      for (let i = 0; i < n; i++) { along.copy(P[Math.min(n - 1, i + 1)]).sub(P[Math.max(0, i - 1)]).normalize(); ring(P[i], S[i], along, true, 0, F[i] * ss(-.5, 3, Math.min(i, n - 1 - i)), run[i].n * .17) }
      for (const t of [.35, .7, .97]) ring(c0.copy(P[n - 1]).addScaledVector(along, S[n - 1] * t), S[n - 1] * Math.sqrt(1 - t * t), along, true, t); for (const d of run) d.roped = true } run = [] }
    for (const d of live) { const l = run.at(-1); if (l && l.p.distanceTo(d.p) > .011) lay(); run.push(d) } lay()
    ropeG.setDrawRange(0, ix); rope.visible = ix > 0; if (ix) ropeG.index.needsUpdate = ropeG.attributes.position.needsUpdate = ropeG.attributes.normal.needsUpdate = true
  }
  function drop(p, v, r, tint, soft = 1, chain = false) { const k = wetAt = (wetAt + 1) % D; const d = wet[k] = {p: p.clone(), v: v.clone(), r, flat: 0, soft, k}; if (chain) { d.n = stream.length; d.t = 0; stream.push(d); rope.material.color.set(tint) }; drops.setColorAt(k, c.set(tint)); drops.instanceColor.needsUpdate = true; dropsDirty = true; if (warmed) drops.visible = true; return d }
  // Where it lands it stands up as a thin crown with fingers, and tears. Sheet and drops follow the same throw: a drop shows where the sheet gives way.
  const ROUND = phone ? 44 : 88, ROWS = 8, FROM = .016, LATE = .045, tear = {value: 0}, splash = {p: V(), turn: 0, age: 9}, sheetG = new T.BufferGeometry(), sp = new Float32Array(ROUND * ROWS * 3), sn = new Float32Array(ROUND * ROWS * 3), sq = new Float32Array(ROUND * ROWS * 3), si = []
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < ROUND; i++) { const a = i / ROUND * 6.28319, o = j * ROUND, n = (i + 1) % ROUND; sq.set([Math.cos(a), Math.sin(a), j / (ROWS - 1)], (o + i) * 3); if (j < ROWS - 1) si.push(o + i, o + ROUND + i, o + n, o + n, o + ROUND + i, o + ROUND + n) }
  sheetG.setAttribute('position', new T.BufferAttribute(sp, 3)); sheetG.setAttribute('normal', new T.BufferAttribute(sn, 3)); sheetG.setAttribute('spot', new T.BufferAttribute(sq, 3)); sheetG.setIndex(si)
  const sheetM = new T.Mesh(sheetG, lit(new T.MeshStandardMaterial({color: '#fff', roughness: .14, side: T.DoubleSide}), {key: 'crown', uniforms: {tear, scenery: look.scenery}, vertex: 'attribute vec3 spot;varying vec3 vSpot;//head\nvSpot=spot;', head: wetHead + 'varying vec3 vSpot;uniform float tear;', colour: 'float web=.7*vn(vSpot.xy*3.2+vec2(vSpot.z*3.1,-vSpot.z*2.5))+.3*vn(vSpot.xy*7.+vec2(-vSpot.z*6.,vSpot.z*5.))-tear*(.40+.80*vSpot.z);if(web<0.)discard;', final: wetGlow})); sheetM.frustumCulled = false; group.add(sheetM)
  const lip = a => { const f = (.5 + .5 * Math.cos(11 * a + .8 * Math.sin(2 * a + splash.turn))) ** 2; return [.50 + .11 * Math.sin(2 * a + splash.turn * 3) + .05 * f, .82 + .15 * Math.sin(3 * a + splash.turn) + .30 * f] }
  function rise() {
    const scale = splash.scale ?? 1, t = splash.age / Math.sqrt(scale)
    sheetM.visible = t < .2
    if (!sheetM.visible) return
    tear.value = clamp((t - .022) / .10, 0, 1) * 1.2
    for (let i = 0; i < ROUND; i++) {
      const a = i / ROUND * 6.28319, x = Math.cos(a), z = Math.sin(a), [out, up] = lip(a), [o2, u2] = lip(a + .03), da = (o2 - out) / .03, db = (u2 - up) / .03
      for (let j = 0; j < ROWS; j++) {
        const h = j / (ROWS - 1), age = Math.max(0, t - LATE * (1 - h)), kr = .6 + .4 * h, ku = .35 + .65 * h, r = FROM + out * kr * age, k = (j * ROUND + i) * 3
        const tr = out * (.4 * age + kr * LATE), ty = up * (.65 * age + ku * LATE) - 9.81 * age * LATE, nr = ty * r, ny = -tr * r, na = tr * db * ku * age - ty * da * kr * age, l = Math.hypot(nr, ny, na)
        sp[k] = splash.p.x + scale * x * r
        sp[k + 1] = splash.p.y + scale * Math.max(0, up * ku * age - 4.905 * age * age)
        sp[k + 2] = splash.p.z + scale * z * r
        sn[k] = (nr * x - na * z) / l; sn[k + 1] = ny / l; sn[k + 2] = (nr * z + na * x) / l
      }
    }
    sheetG.attributes.position.needsUpdate = sheetG.attributes.normal.needsUpdate = true
  }
  const table = PERCHES.table
  const onTable = (x, z) => x >= table.x0 && x <= table.x1 && z >= table.z0 && z <= table.z1
  const support = p => p.y >= table.y - .004 && onTable(p.x, p.z) ? table.y : spillHeight(p.x, p.z)
  function crown(p, tint, random, amount) {
    splash.p.set(p.x, support(p) + .0005, p.z)
    splash.turn = random() * 6.283
    splash.age = 0
    sheetM.material.color.set(tint)
    // A partially emptied glass makes a smaller crown. Scale launch speed
    // and flight time together so the droplets stay on the crest under gravity.
    splash.scale = Math.cbrt(amount)
    const speed = Math.sqrt(splash.scale), start = FROM * splash.scale
    const n = Math.floor(D * .6 * splash.scale ** 2), q = V(), v = V()
    const toss = (a, side, up, size, soft) => {
      const x = Math.cos(a), z = Math.sin(a)
      q.set(p.x + x * start, splash.p.y, p.z + z * start)
      v.set(x * side, up, z * side).multiplyScalar(speed)
      return drop(q, v, size * speed, tint, soft)
    }
    const thrown = (a, h, size, k = 1, hide = 0) => {
      const [out, up] = lip(a)
      const d = toss(a, out * (.6 + .4 * h) * k, up * (.35 + .65 * h) * k, size, .3)
      d.wait = speed * LATE * (1 - h)
      d.hide = speed * hide
    }
    for (let i = 0; i < n; i++) {
      const u = i / n, a = random() * 6.283
      if (i < 11) { let best = 0, top = 0; for (let k = 0; k < 12; k++) { const b = (i + k / 12) / 11 * 6.283, y = lip(b)[1]; if (y > top) { top = y; best = b } } thrown(best, 1, .0030 + .0015 * random(), 1.0) } // a bead at the tip of each finger
      else if (u < .62) { const h = random(); thrown(a, h, .0007 + .0028 * random() ** 3, .95 + .1 * random(), .035 + .06 * (1 - h) + .03 * random()) } // what the sheet tears into
      else { const out = .5 + random() * 1.7, up = random() < .3 ? 1.3 + random() * .9 : .25 + random() * .9; toss(a, out, up, .0004 + .0011 * random() ** 2, .5) } // spray
    }
  }
  function stepDrop(d, dt) {
    if (!d || d.flat >= 1) return
    if (d.hide > 0) d.hide -= dt
    if (d.wait > 0) { d.wait -= dt; return }
    if (d.flat > 0) { d.flat = Math.min(1, d.flat + dt * 14); return }
    if (d.t !== undefined) d.t += dt
    const {p, v} = d, before = p.y
    v.y -= 9.81 * dt
    p.addScaledVector(v, dt)
    if (v.y >= 0) return
    // Check the point where the flight crosses the top, including a fast
    // stream just clearing the edge. Milk underneath can't stick to the table.
    let floor = spillHeight(p.x, p.z)
    if (before >= table.y - .004 && p.y <= table.y + .002) {
      const back = clamp((p.y - table.y) / v.y, 0, dt)
      const x = p.x - back * v.x, z = p.z - back * v.z
      if (onTable(x, z)) {
        p.set(x, table.y, z)
        floor = table.y
      }
    }
    if (p.y > floor + .002) return
    p.y = floor + d.r * .12
    d.flat = .01
    if (d.amount) {
      spill(p, tumbler.spill, .25 * Math.sqrt(d.amount), true)
      d.amount = 0
    }
  }
  function stepDrops(dt) {
    for (const d of wet) if (d && d.flat < 1) { stepDrop(d, dt); dropsDirty = true }
    // A burst of spray can recycle a visual slot on mobile before the milk
    // that occupied it has landed. Finish that flight exactly once.
    for (const d of stream) if (d.amount && wet[d.k] !== d) stepDrop(d, dt)
  }
  function pour(it, dt, random) {
    if (it.broken || !it.level || dt <= 0) return
    const amount = milk.step(it.body, dt)
    it.level = milk.level
    if (amount) it.body.setMass(glassMass + milkMass * it.level)
    it.owed += amount
    // Sample by volume so slow motion doesn't multiply the particle count.
    if (!it.owed || (amount && it.level && it.owed < 1 / 80)) return
    const r = .002 + .0055 * Math.sqrt(clamp(amount / dt / 4, 0, 1))
    const bead = drop(milk.rim, milk.velocity, r, it.spill, .15, true)
    bead.amount = it.owed
    it.owed = 0
    if (random() < .08) {
      const v = milk.velocity.clone()
      v.x += (random() - .5) * .5
      v.z += (random() - .5) * .5
      drop(milk.rim, v, r * .34, it.spill, .2)
    }
  }
  function stepBits(dt) { let moved = false; for (let i = 0; i < S; i++) { const b = bits[i]; if (!b || b.rest) continue; moved = true; b.v.y -= 9.81 * dt; b.p.addScaledVector(b.v, dt); const w = b.w.length(); if (w > .01) b.q.premultiply(Q.setFromAxisAngle(X.copy(b.w).divideScalar(w), w * dt)); let g = .003; const t = PERCHES.table; if (b.p.x > t.x0 && b.p.x < t.x1 && b.p.z > t.z0 && b.p.z < t.z1 && b.p.y > t.y - .06) g = t.y + .003; if (b.p.y < g) { b.p.y = g; if (b.v.y < 0) b.v.y *= -.3; b.v.x *= .72; b.v.z *= .72; b.w.multiplyScalar(.6); if (Math.abs(b.v.y) < .12) { b.rest = true; Y.set(0, 1, 0).applyQuaternion(b.q); b.q.premultiply(Q.setFromUnitVectors(Y, Z.set((i % 7 - 3) * .05, Y.y < 0 ? -1 : 1, (i % 5 - 2) * .06).normalize())) } } } if (moved) shardsDirty = true }
  function poolMesh(tabletop) {
    const bounds = tabletop ? new T.Vector4((table.x1 + table.x0) / 2, (table.z1 + table.z0) / 2,
      (table.x1 - table.x0) / 2, (table.z1 - table.z0) / 2) : new T.Vector4(RUG.x, RUG.z, RUG.w, RUG.d)
    const material = lit(new T.MeshPhysicalMaterial({color: '#fff', roughness: .08,
      transparent: true, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false}), {
      key: 'pool',
      uniforms: {poolBounds: {value: bounds}, bevel: {value: tabletop ? .012 : .006}},
      head: glassShade + cookieShade + `
        uniform vec4 poolBounds;
        uniform float bevel;
        float pool(vec2 q){
          float a=atan(q.y,q.x),l=length(q);
          vec2 o=vec2(cos(a),sin(a));
          float e=.42+.42*vn(o*1.3+7.)+.10*vn(o*4.+3.),d=l-e;
          for(int i=0;i<7;i++){
            float k=float(i),b=k*2.4+1.1;
            d=min(d,length(q-vec2(cos(b),sin(b))*(.72+.24*h21(vec2(k,4.))))-.02-.055*h21(vec2(k,9.)));
          }
          return d;
        }
        float dome(vec2 q){return sqrt(clamp(-pool(q)/.13,0.,1.));}
        vec3 poolN;`,
      colour: `
        // Clip to the raised surface, or outside the rug on the bare boards.
        vec2 edge=poolBounds.zw-abs(wp.xz-poolBounds.xy);
        float raised=step(${RUG.h * .5},wp.y);
        float margin=min(edge.x,edge.y)*mix(-1.,1.,raised);
        float support=smoothstep(0.,max(fwidth(margin),mix(.0005,bevel,raised)),margin);
        vec2 q=lp.xz*2.;
        float d=pool(q),aa=max(.02,.55*fwidth(d));
        diffuseColor.a*=support*(1.-smoothstep(-aa,aa,d));
        float h=dome(q);
        poolN=normalize(vec3((h-dome(q+vec2(.02,0.)))*3.,1.,(h-dome(q+vec2(0.,.02)))*3.));`,
      bump: 'normal=normalize((viewMatrix*vec4(poolN,0.)).xyz);',
      final: 'outgoingLight+=diffuseColor.rgb*bounce(wp,poolN)*.9; outgoingLight*=shadeUnderGlass(wp)*shadeUnderCookies(wp);'
    })
    const m = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), material)
    m.visible = false
    m.renderOrder = 2
    group.add(m)
    return {m, size: 0, goal: 0}
  }
  // Only the floor pools are offered to the paw tracks in game.js.
  const pools = Array.from({length: 8}, () => poolMesh(false))
  const tablePools = Array.from({length: 4}, () => poolMesh(true))
  const allPools = [...pools, ...tablePools]
  function spill(p, colour, size, merge = false) {
    const {x, z} = p, y = support(p)
    const layer = y === table.y ? tablePools : pools
    const free = layer.find(o => !o.goal)
    let near, distance = Infinity
    if (merge) for (const o of layer) {
      if (!o.goal || o.y !== y || o.colour !== colour) continue
      const d = Math.hypot(x - o.x, z - o.z)
      if (d < distance) { near = o; distance = d }
    }
    if (near && (!free || distance < .04 + .32 * near.goal)) {
      // Pool area grows with volume. In-flight milk isn't counted here yet.
      near.goal = Math.hypot(near.goal, size)
      return
    }
    const o = free || layer.reduce((a, b) => a.goal < b.goal ? a : b)
    Object.assign(o, {x, y, z, colour, size: Math.min(.02, size), goal: size})
    o.m.material.color.set(colour)
    o.m.position.set(x, y + .0015, z)
    o.m.visible = true
  }

  const all = [...list, ...baubles], hookNow = V(), acc = V()
  function resetOne(it) { it.capLoose = false; if (it.bauble) it.body.R = it.r; it.gone = it.broken = it.loose = it.counted = false; it.slip = 0; it.fall = null; const b = it.body; b.v.set(0, 0, 0); b.w.set(0, 0, 0); b.awake = false; b.air = b.fallT = b.still = b.touching = 0; b.rest = it.home?.y ?? 9; if (it.bauble) { it.dir.set(0, -1, 0); it.vel.set(0, 0, 0); b.q.identity(); return } if (it.star) { b.q.identity(); it.object.visible = true; return } b.p.copy(it.home); b.from = b.p.y; b.q.setFromAxisAngle(V(0, 1, 0), it.turn || 0); it.object.visible = true }
  function smash(it, speed, random) {
    if (it.broken) return
    it.broken = true
    it.burst ??= V()
    it.burst.copy(it.body.p)
    const p = it.body.p, v = it.body.v
    if (it.object) it.object.visible = false
    if (it.bauble) { it.capLoose = true; it.body.R = it.r * .24; it.body.v.multiplyScalar(.3).add(V((random() - .5) * .9, 1.1, (random() - .5) * .9)); it.body.w.set((random() - .5) * 30, 0, (random() - .5) * 30); it.body.awake = true }
    burst(p, v, it.bauble ? it.r : Math.min(.06, it.reach * .55), it.tint, it.bauble ? 84 : 80, random, clamp(speed / 4, .5, 1.5), !it.bauble && it.breaks === 'glass' ? 1 : 0, !!it.bauble)
    if (it.spill) {
      const amount = it === tumbler ? milk.empty() + it.owed : 1
      if (it === tumbler) it.level = it.owed = 0
      if (amount > 0) spill(p, it.spill, .25 * Math.sqrt(amount), true)
      if (amount > .08) crown(p, it.spill, random, amount)
    }
  }
  // on: {land(it, speed, floor)} — called when something comes down after a flight.
  function step(dt, random, on) {
    for (const it of baubles) {
      if (it.broken) { if (it.capLoose) it.body.step(dt, null); continue }
      if (!it.loose) { // a weight on a thread
        tree.toWorld(it.hook, hookNow); const L = it.string + it.r, g = 9.81 / L; it.last ??= hookNow.clone(); it.hv ??= V(); acc.copy(hookNow).sub(it.last).divideScalar(dt); const ax = (acc.x - it.hv.x) / dt, az = (acc.z - it.hv.z) / dt; it.hv.copy(acc); it.last.copy(hookNow)
        it.vel.x += (-g * it.dir.x - clamp(ax, -60, 60) / L) * dt; it.vel.z += (-g * it.dir.z - clamp(az, -60, 60) / L) * dt; it.vel.multiplyScalar(1 - .9 * dt); it.dir.x += it.vel.x * dt; it.dir.z += it.vel.z * dt; const s = Math.hypot(it.dir.x, it.dir.z); if (s > .92) { it.dir.x *= .92 / s; it.dir.z *= .92 / s; it.vel.multiplyScalar(.5) } it.dir.y = -Math.sqrt(Math.max(.01, 1 - it.dir.x ** 2 - it.dir.z ** 2))
        it.body.p.copy(hookNow).addScaledVector(it.dir, L); if (it.body.p.y < it.r) { it.body.p.y = it.r } it.body.q.setFromUnitVectors(down, it.dir)
      } else it.body.step(dt, (speed, floor) => on.land(it, speed, floor))
    }
    biscuits.begin()
    for (const it of list) {
      if (it.cookie || it.broken) continue
      if (it.star && !it.loose) {
        tree.toWorld(it.hook, it.body.p)
        it.body.q.copy(tree.group.quaternion)
      } else it.body.step(dt, (speed, floor) => on.land(it, speed, floor))
    }
    tableBumps(tableware)
    biscuits.step(dt, on.sound)
    stepBits(dt)
    for (const o of allPools) if (o.m.visible && o.size < o.goal) o.size = Math.min(o.goal, o.size + dt * (o.goal - o.size + .01) * 9)
    stepDrops(dt)
    // The lip is already at the end of this step. Newly emitted drops
    // should leave it on the next one, especially as slow motion starts.
    pour(tumbler, dt, random)
    splash.age += dt
  }
  function free(it) { if (it.loose || !(it.bauble || it.star)) return; it.loose = true; it.body.awake = true; it.body.from = it.body.rest = it.body.p.y; it.body.fallT = 0; it.body.air = .001; if (it.bauble) { it.body.v.copy(it.hv || V()); it.body.v.x += it.vel.x * it.string; it.body.v.z += it.vel.z * it.string; it.body.v.clampLength(0, 4) } else it.body.v.set(0, 0, 0) }
  function draw() {
    for (let i = 0; i < cookies.length; i++) {
      const {p, q} = cookies[i].body
      field.cookieAt.value[i].copy(p)
      field.cookieAxis.value[i].set(0, 1, 0).applyQuaternion(q)
    }
    baubles.forEach((it, i) => { const s = it.broken ? 0 : it.r; M4.compose(it.body.p, it.body.q, X.set(s, s, s)); ball.setMatrixAt(i, M4); if (it.capLoose) M4.compose(Y.copy(it.body.p).addScaledVector(Z.set(0, 1, 0).applyQuaternion(it.body.q), -1.08 * it.r), it.body.q, X.set(it.r, it.r, it.r)); cap.setMatrixAt(i, M4) }); ball.instanceMatrix.needsUpdate = cap.instanceMatrix.needsUpdate = true
    for (const it of list) { it.object.position.copy(it.body.p); it.object.quaternion.copy(it.body.q) }
    milk.draw()
    if (warmed) shards.visible = bits.length > 0
    if (shardsDirty) {
      for (let i = 0; i < S; i++) { const b = bits[i]; if (b) shards.setMatrixAt(i, M4.compose(b.p, b.q, X.set(b.s, b.s, b.s))) }
      shards.instanceMatrix.needsUpdate = true; shardsDirty = false
    }
    if (stream.length > 0) { pourOut(); dropsDirty = true } else if (rope.visible) { ropeG.setDrawRange(0, 0); rope.visible = false }
    rise()
    if (warmed) drops.visible = wet.length > 0
    if (dropsDirty) {
      for (let i = 0; i < D; i++) { const d = wet[i]; if (!d) continue; if (d.roped && !d.flat || d.hide > 0) { drops.setMatrixAt(i, M4.makeScale(0, 0, 0)); continue } const f = d.flat, s = d.v.length(), k = 1 + Math.min(1.6, s * .55) * (d.soft ?? 1) * (1 - Math.min(1, f * 4)); if (f > 0) Q.setFromAxisAngle(Y.set(0, 1, 0), Math.atan2(-d.v.z, d.v.x)); else Q.setFromUnitVectors(Z.set(0, 1, 0), s < .01 ? Y.set(0, 1, 0) : Y.copy(d.v).divideScalar(s)); const wide = Math.min(d.r, .0052) * (1 + f * 1.4), along = 1 + f * Math.min(.9, Math.hypot(d.v.x, d.v.z) * .55); drops.setMatrixAt(i, M4.compose(d.p, Q, f > 0 ? X.set(wide * along, d.r * Math.max(.12, 1 - f), wide) : X.set(d.r / Math.sqrt(k), d.r * k, d.r / Math.sqrt(k)))) }
      drops.instanceMatrix.needsUpdate = true; dropsDirty = false
    }
    for (const o of allPools) o.m.scale.set(o.size, 1, o.size)
  }
  function reset() {
    all.forEach(resetOne)
    for (const it of baubles) it.last = it.hv = null
    bits.length = wetAt = wet.length = stream.length = 0
    splash.age = 9
    milk.reset()
    tumbler.level = 1
    tumbler.body.setMass(tumbler.mass)
    tumbler.owed = 0
    const z = new T.Matrix4().makeScale(0, 0, 0)
    for (let i = 0; i < D; i++) drops.setMatrixAt(i, z)
    for (let i = 0; i < S; i++) shards.setMatrixAt(i, z)
    drops.instanceMatrix.needsUpdate = shards.instanceMatrix.needsUpdate = true
    shardsDirty = dropsDirty = false
    ropeG.setDrawRange(0, 0); rope.visible = false
    if (warmed) { shards.visible = false; drops.visible = false }
    for (const o of allPools) { o.m.visible = false; o.size = o.goal = 0 }
    step(1e-3, () => .5, {land() {}})
    draw()
  }
  reset()
  return {group, list, cookies, baubles, all, star, look, step, draw, reset, free, smash, burst, spill, pools, tablePools, bits, ball, cap, shards, drops, warmed() { warmed = true; shards.visible = bits.length > 0; drops.visible = wet.length > 0 }, dirtyShards() { shardsDirty = true }}
}
