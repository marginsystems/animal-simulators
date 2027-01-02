// The fir: trunk, whorls of boughs, twigs with needles, two hundred lamps on a wire. It stands on a spring and can be
// rocked until it goes. Everything on it is kept in its own space, so it all leans together.
import * as T from 'three'
import {V, at, clamp, dice, join, lathe, mix, paint, ss, tube} from './util.js'
import {turn} from './fur.js'
import {bounceGLSL, field, focus, lit, plain} from './light.js'

export const HIGH = 2.12, FOOT = .3, REST = 1.38 // of the green part, and how far it leans when it lies
export const spread = y => .86 * Math.pow(clamp((HIGH - y) / (HIGH - FOOT), 0, 1), .82) + .03

// The cat's own paws are never hidden by a twig: what stands between them and its eyes makes way. Three places of each arm, w is how
// wide the gap has to be there, nought for an arm that is not in the picture.
export const arms = {value: Array.from({length: 6}, () => new T.Vector4())}
const wayGLSL = `uniform vec4 arms[6];
float inTheWay(vec3 p,float more){float k=0.;vec3 d=p-cameraPosition;for(int i=0;i<6;i++){if(arms[i].w>0.){vec3 q=arms[i].xyz-cameraPosition;float m=length(q),s=max(dot(d,q)/m,.01),side=length(d-q*(s/m))*m/s;
  k=max(k,(1.-smoothstep(arms[i].w+more,arms[i].w*1.7+more,side))*(1.-smoothstep(m-.02,m+.012,length(d))));}}return k;}`
export function createTree(scene, place, {phone = false} = {}) {
  const group = new T.Group(), r = dice(11); group.position.set(place.x, 0, place.z); scene.add(group)
  const boughs = [], twigs = [], hooks = [], bulbs = []
  // Boughs in whorls, each a little droop and then up at the tip.
  for (let y = FOOT; y < HIGH - .05; y += mix(.078, .05, (y - FOOT) / 1.8)) {
    const n = Math.round(mix(9, 4, (y - FOOT) / 1.85)), off = r() * 7
    for (let i = 0; i < n; i++) {
      const a = off + (i + (r() - .5) * .5) / n * Math.PI * 2, len = spread(y) * (.82 + r() * .3), rise = mix(-.12, .55, (y - FOOT) / 1.85) + (r() - .5) * .16
      const p = t => V(Math.cos(a) * len * t, y + len * (rise * t - .34 * t * t + .22 * t * t * t), Math.sin(a) * len * t); boughs.push({p, len, a, y})
      const count = Math.max(3, Math.round(len / (phone ? .068 : .05)))
      for (let k = 0; k <= count; k++) {
        const t = .1 + .9 * k / count, q = p(t), dir = p(Math.min(1, t + .02)).sub(p(t - .02)).normalize(), side = V().crossVectors(dir, V(0, 1, 0)).normalize()
        const size = (k === count ? .13 : mix(.15, .085, t)) * (.8 + r() * .4) * mix(1, .75, (y - FOOT) / 1.8)
        for (const s of k === count ? [0] : [-1, 1]) twigs.push({p: q, d: dir.clone().multiplyScalar(.75).addScaledVector(side, s * (.75 + r() * .25)).add(V(0, (r() - .4) * .3, 0)).normalize(), size, t})
        if (t < .85 && r() < .55) { const w = r() * 6.28; twigs.push({p: q.clone(), d: V(dir.x + Math.cos(w) * .8, .35 + r() * .7 * (r() < .3 ? -1 : 1), dir.z + Math.sin(w) * .8).normalize(), size: size * .85, t}) }
      }
    }
  }
  twigs.push(...[0, 1, 2].map(i => ({p: V(0, HIGH - .1 + i * .03, 0), d: V(Math.cos(i * 2.1) * .3, 1, Math.sin(i * 2.1) * .3).normalize(), size: .12, t: 1})))
  // The wire winds down the outside, with a lamp every hand's breadth.
  const LAMPS = phone ? 150 : 210; let a = 0
  for (let i = 0; i < LAMPS; i++) { const f = i / (LAMPS - 1), y = mix(HIGH - .04, FOOT + .06, Math.pow(f, .62)), R = spread(y) * mix(1.03, .84, r() * r()); a += clamp(.085 / Math.max(.06, R), .05, 1.1); bulbs.push(V(Math.cos(a) * R, y - R * .1 + (r() - .5) * .05, Math.sin(a) * R)) }
  // Hooks for baubles, on the ends of boughs, evenly round the tree.
  const taken = []; for (const b of boughs.slice().sort((p, q) => (p.a * 7.13 % 1) - (q.a * 7.13 % 1))) { if (b.y > HIGH - .22) continue; const t = .8 + .16 * r(), h = b.p(t); if (taken.every(o => o.distanceTo(h) > .19)) { taken.push(h); hooks.push({at: h, a: b.a, y: h.y}) } }
  // How much lamp light reaches a point, and from where.
  const near = (p, out) => { let sum = 0; out.set(0, 0, 0); for (const b of bulbs) { const dx = b.x - p.x, dy = b.y - p.y, dz = b.z - p.z, q = dx * dx + dy * dy + dz * dz; if (q > .09) continue; const w = .0011 / (q + .0013); sum += w; out.x += dx * w; out.y += dy * w; out.z += dz * w } out.normalize(); return sum }
  const tilt = {value: new T.Matrix4()}, kick = {value: new T.Vector4(0, -9, 0, 0)}, power = {value: 1}, big = {value: 1}, before = {value: new T.Matrix4()}, flicker = {value: 0}, trail = Array.from({length: 4}, () => new T.Matrix4())
  let trailHead = 0, trailCount = 0
  // One twig: needles all round a stem, pointing forward. Every fir twig is an instance of it.
  const N = phone ? 22 : 64, broad = phone ? .047 : .027, pos = [], nor = [], idx = [], stem = [], edge = []
  for (let i = 0; i < N; i++) { const t = .03 + .95 * i / N, ang = i * 2.399, flat = .62, L = .2 * (1 - .45 * t * t) * (.85 + r() * .3), d = V(Math.cos(ang), Math.sin(ang) * flat, .75 + t * .5).normalize(), s = V().crossVectors(d, V(-Math.sin(ang), Math.cos(ang), 0)).normalize(), w = V().crossVectors(d, V(0, 0, 1)).normalize(), b = V(0, 0, t), o = pos.length / 3
    for (const [k, l] of [[-.5, 0], [.5, 0], [0, 1]]) { edge.push(k * 2); const q = b.clone().addScaledVector(w, k * broad).addScaledVector(d, L * l); pos.push(q.x, q.y, q.z); nor.push(...V().crossVectors(d, w).addScaledVector(V(Math.cos(ang), Math.sin(ang), 0), .8).normalize()); stem.push(l) } idx.push(o, o + 1, o + 2) }
  { const o = pos.length / 3; for (const [x, y, z] of [[-.012, 0, 0], [.012, 0, 0], [0, .006, 1]]) { pos.push(x, y, z); nor.push(0, 1, 0); stem.push(-1); edge.push(0) } idx.push(o, o + 1, o + 2) }
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('stem', new T.Float32BufferAttribute(stem, 1)); g.setAttribute('edge', new T.Float32BufferAttribute(edge, 1)); // Every seventh needle first, so that any first part of the list is a thinner twig: that is enough for a phone's shadows.
  { const tri = Array.from({length: idx.length / 3}, (_, i) => idx.slice(i * 3, i * 3 + 3)), stemFirst = tri.pop(), all = []; for (let k = 0; k < 7; k++) for (let i = k; i < tri.length; i += 7) all.push(tri[i]); g.setIndex([stemFirst, ...all].flat()) }
  twigs.sort(() => r() - .5)
  const M = twigs.length, A = new Float32Array(M * 4), B = new Float32Array(M * 4), C = new Float32Array(M * 4), dir = V(); twigs.forEach((t, i) => { A.set([t.p.x, t.p.y, t.p.z, t.size], i * 4); B.set([t.d.x, t.d.y, t.d.z, r()], i * 4); const s = near(t.p.clone().addScaledVector(t.d, t.size * .5), dir); C.set([dir.x, dir.y, dir.z, s], i * 4) })
  g.setAttribute('spot', new T.InstancedBufferAttribute(A, 4)); g.setAttribute('way', new T.InstancedBufferAttribute(B, 4)); g.setAttribute('lamp', new T.InstancedBufferAttribute(C, 4)); g.instanceCount = M
  const bend = `uniform vec4 kick;uniform float time;attribute float stem,edge;attribute vec4 spot,way,lamp;
  vec3 twig(vec3 p,out vec3 n,vec3 nn){vec3 f=way.xyz,s=normalize(cross(vec3(0.,1.,.001),f)),u=cross(f,s);vec3 q=spot.xyz+(s*p.x+u*p.y+f*p.z)*spot.w;
    // Far away a needle is thinner than a pixel. There each stands for its neighbours too.
    q+=s*edge*.0011*clamp(distance(cameraPosition,(modelMatrix*vec4(spot.xyz,1.)).xyz)-.7,0.,2.4);n=s*nn.x+u*nn.y+f*nn.z;
    float out1=length(spot.xz);q.y+=sin(time*.7+way.w*6.28)*.0012*out1;vec3 k=q-kick.xyz;float d=length(k);q+=(k/max(d,.05)*.35+vec3(0.,-.6,0.))*kick.w*exp(-d*d*16.);return q;}
  // What would go through the floor lies on it instead.
  vec4 land(vec4 w){float low=.02+.05*way.w;if(w.y<low){w.y=low+(w.y-low)*.03;}return w;}`
  const share = {...field, kick, power, arms}
  const needles = new T.Mesh(g, new T.ShaderMaterial({side: T.DoubleSide, lights: true, uniforms: {...T.UniformsUtils.clone(T.UniformsLib.lights), ...share}, vertexShader: `${bend}${wayGLSL}
    varying vec3 vN,vW,vL;varying float vStem,vR,vLamp,vIn;
    #include <common>
    #include <shadowmap_pars_vertex>
    void main(){vec3 n;vec3 q=twig(position,n,normal);vec4 worldPosition=land(modelMatrix*vec4(q,1.));
    // Nothing right in front of the eye: a cat pushes those twigs aside.
    {vec3 base=(modelMatrix*vec4(spot.xyz+way.xyz*spot.w*.5,1.)).xyz;float far=distance(base,cameraPosition),off=0.;if(far<.55){vec3 e=mat3(modelMatrix)*way.xyz*spot.w*.38;off=max(inTheWay(base,spot.w*.2),max(inTheWay(base-e,spot.w*.2),inTheWay(base+e,spot.w*.2)));}worldPosition.xyz=mix(base,worldPosition.xyz,smoothstep(.10,.2,far)*(1.-smoothstep(0.,.5,off)));}vW=worldPosition.xyz;vN=mat3(modelMatrix)*n;vL=mat3(modelMatrix)*lamp.xyz;vLamp=lamp.w;vStem=stem;vR=way.w;vIn=smoothstep(.05,.8,length(spot.xz)/max(.12,.86*(2.2-spot.y)/1.9));gl_Position=projectionMatrix*viewMatrix*worldPosition;
    vec3 transformedNormal=normalize(mat3(viewMatrix)*vN);
    #include <shadowmap_vertex>
    }`, fragmentShader: `varying vec3 vN,vW,vL;varying float vStem,vR,vLamp,vIn;uniform float power;
    #include <common>
    #include <packing>
    #include <lights_pars_begin>
    #include <shadowmap_pars_fragment>
    ${bounceGLSL}
    void main(){vec3 n=normalize(vN),v=normalize(cameraPosition-vW);if(dot(n,v)<0.)n=-n;
      vec3 c=mix(vec3(.012,.040,.022),vec3(.05,.098,.045),vR*.6+max(vStem,0.)*.5);if(vStem<0.)c=vec3(.07,.035,.016);
      float deep=.25+.75*vIn;vec3 L=normalize(vL+1e-4);
      vec3 light=(sky*1.3+glowTint*.10*glowPower)*deep+bounce(vW,n)*.35*deep;
      light+=vec3(1.,.62,.32)*vLamp*power*2.0*(.35+.65*max(dot(n,L),0.)+.5*pow(max(dot(-v,L),0.),2.));
      vec3 col=c*light;
      #if NUM_DIR_LIGHTS > 0
      vec3 D=normalize((vec4(directionalLights[0].direction,0.)*viewMatrix).xyz);float s=1.;
      #if NUM_DIR_LIGHT_SHADOWS > 0
      DirectionalLightShadow ds=directionalLightShadows[0];s=getShadow(directionalShadowMap[0],ds.shadowMapSize,ds.shadowIntensity,ds.shadowBias,ds.shadowRadius,vDirectionalShadowCoord[0]);
      #endif
      col+=directionalLights[0].color*s*(c*.5*(.4+.6*abs(dot(n,D)))+.012*pow(max(dot(n,normalize(D+v)),0.),20.));
      #endif
      vec3 H=normalize(L+v);col+=vec3(1.,.6,.28)*vLamp*power*.05*pow(max(dot(n,H),0.),24.);
      gl_FragColor=vec4(col,1.);}`}))
  needles.customDepthMaterial = new T.ShaderMaterial({side: T.DoubleSide, uniforms: share, vertexShader: `${bend}void main(){vec3 n;vec3 q=twig(position,n,normal);gl_Position=projectionMatrix*viewMatrix*land(modelMatrix*vec4(q,1.));}`, fragmentShader: '#include <packing>\nvoid main(){gl_FragColor=packDepthToRGBA(gl_FragCoord.z);}'})
  if (phone) { needles.onBeforeShadow = () => g.setDrawRange(0, 27); needles.onAfterShadow = () => g.setDrawRange(0, Infinity) } needles.castShadow = true; needles.receiveShadow = true; needles.frustumCulled = false; group.add(needles)
  // Trunk, boughs and stand. Wood and wire that come close to the eye, or between it and a paw, are left out.
  const makeWay = {surface: true, head: 'uniform float turn;' + wayGLSL, uniforms: {turn, arms}}, clear = '{float near=smoothstep(.085,.135,distance(wp,cameraPosition))*(1.-smoothstep(.02,.24,inTheWay(wp,0.)));if(near<=fract(52.9829189*fract(dot(gl_FragCoord.xy+5.588238*mod(turn,16.),vec2(.06711056,.00583715)))))discard;}'
  const bark = lit(new T.MeshStandardMaterial({color: '#fff', roughness: .95, vertexColors: true}), {...makeWay, key: 'bark', colour: clear + 'diffuseColor.rgb*=.5+fbm(vec2(atan(lp.x,lp.z)*7.+lp.x*60.,lp.y*14.));'})
  const wood = [paint(at(new T.CylinderGeometry(.012, .036, 2.1, 14, 10), 0, 1.05, 0), '#4a3020', .95), ...boughs.map(b => paint(new T.TubeGeometry(new T.CatmullRomCurve3([0, .33, .66, 1].map(b.p)), 5, .0055 * (.5 + b.len), 4), '#2a2616', .95))]
  const trunk = new T.Mesh(join(wood), bark); trunk.castShadow = trunk.receiveShadow = true; group.add(trunk)
  const foot = new T.Mesh(join([paint(lathe([[0, 0], [.2, 0], [.2, .02], [.17, .05], [.075, .075], [.06, .16], [.045, .16], [.045, .08], [0, .08]], 36), '#7c1f16', .35, .2), ...[0, 1, 2].map(i => paint(at(new T.CylinderGeometry(.006, .006, .07, 8), Math.cos(i * 2.1) * .07, .13, Math.sin(i * 2.1) * .07, 0, -i * 2.1, Math.PI / 2), '#b98a3c', .3, 1))]), plain()); foot.position.copy(group.position); foot.castShadow = foot.receiveShadow = true; scene.add(foot)
  // The wire and the lamps.
  const wire = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(bulbs), LAMPS * 4, .0013, 4), lit(new T.MeshStandardMaterial({color: '#0b2214', roughness: .6}), {...makeWay, surface: false, key: 'wire', colour: clear})); group.add(wire)
  const lamps = new T.InstancedMesh(lathe([[0, 0], [.003, .001], [.0052, .006], [.0046, .012], [.002, .019], [0, .021]], 10), new T.ShaderMaterial({uniforms: {power, big, before, flicker, time: field.time, ...focus}, vertexShader: 'uniform mat4 before;uniform float big,power,flicker;varying float on;uniform vec2 sharp;uniform float aperture;varying float dim;varying float e;uniform float time;attribute float lot;varying float k;void main(){vec4 w=modelMatrix*instanceMatrix*vec4(position*big,1.);vec3 n=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);vec4 o=before*instanceMatrix*vec4(position*big,1.);vec3 mv=(w.xyz-o.xyz)*.7;float trailing=length(mv);if(trailing>.001&&dot(n,mv)<0.)w.xyz-=mv;on=step(lot,power*1.02)*(1.-flicker*step(.62,fract(sin(floor(time*22.)*7.3+lot*311.)*43758.5)))/(1.+trailing*26.);e=mix(max(dot(n,normalize(cameraPosition-w.xyz)),0.),.75,smoothstep(.001,.01,trailing));k=lot;float dd=length(cameraPosition-w.xyz);dim=1.-.98*smoothstep(.0012,.0035,abs(aperture*(dd-clamp(dd,sharp.x,sharp.y))/dd*.0105));gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: 'varying float dim;varying float e;varying float k;varying float on;uniform float power;void main(){gl_FragColor=vec4(mix(vec3(3.2,1.15,.28),vec3(16.,9.5,4.4),pow(max(0.,e),1.6))*on*(.3+.7*power)*dim+vec3(.05,.04,.03),1.);}'}), LAMPS)
  const lots = new Float32Array(LAMPS); const m = new T.Matrix4(), q = new T.Quaternion(); bulbs.forEach((b, i) => { q.setFromEuler(new T.Euler((r() - .5) * 1.4, r() * 6, (r() - .5) * 1.4 + Math.PI * (r() > .5))); lamps.setMatrixAt(i, m.compose(b, q, V(1, 1, 1))); lots[i] = (i + .5) / LAMPS * .999 }); for (let i = LAMPS - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [lots[i], lots[j]] = [lots[j], lots[i]] }
  lamps.geometry.setAttribute('lot', new T.InstancedBufferAttribute(lots, 1)); lamps.frustumCulled = false; group.add(lamps)

  // --- how it moves: an upside-down pendulum on a springy foot ---
  const lean = V(), rate = V(), axis = V(), rot = new T.Quaternion(); let gone = false, resting = false, kicks = 0
  const LIMIT = .3, state = {lean, rate, get gone() { return gone }, get resting() { return resting }, get angle() { return Math.hypot(lean.x, lean.z) }}
  const L = 2.1, OMEGA2 = 26 // stands with about .8 swings a second
  const world = new T.Matrix4()
  function step(dt, on = {}) {
    if (resting) { kick.value.w *= Math.exp(-dt * 6); return }
    if (!gone && lean.x === 0 && lean.z === 0 && rate.x === 0 && rate.z === 0) {
      if (kick.value.w > 0) kick.value.w *= Math.exp(-dt * 5.5)
      flicker.value = 0
      return
    }
    const t = Math.hypot(lean.x, lean.z)
    if (!gone) { const damp = .2; const soft = 1 - .88 * (t / LIMIT) ** 4; rate.x += (-OMEGA2 * soft * lean.x - damp * rate.x) * dt; rate.z += (-OMEGA2 * soft * lean.z - damp * rate.z) * dt; if (t > LIMIT) { gone = true; on.goes?.() } }
    else { // a rod that tips over, 3g/2L sin, from the point where the foot gives up holding it
      const f = 1.5 * 9.81 / L * Math.sin(Math.max(t - LIMIT * .85, .03)) * (t < 1.2 ? 1 : .6); rate.x += f * lean.x / t * dt; rate.z += f * lean.z / t * dt
      // The table is in the way: it slides off to the nearer side of it.
      const at = Math.atan2(lean.z, lean.x), to = on.aside?.(at) ?? at; if (to !== at) { const d = (to - at) * (1 - Math.exp(-dt * 5)), c = Math.cos(d), s = Math.sin(d); for (const v of [lean, rate]) { const x = v.x; v.x = x * c - v.z * s; v.z = x * s + v.z * c } }
    }
    lean.x += rate.x * dt; lean.z += rate.z * dt; const now = Math.hypot(lean.x, lean.z)
    if (gone && now > REST) { const v = Math.hypot(rate.x, rate.z); lean.multiplyScalar(REST / now); if (v > .5) { on.hits?.(v * L, v); rate.multiplyScalar(-.16) } else { rate.set(0, 0, 0); resting = true; before.value.copy(group.matrixWorld) } }
    // While it falls the wire jerks and lamps blink, each in its own time.
    flicker.value = gone ? Math.min(1, flicker.value + dt * 3) : 0
    kick.value.w *= Math.exp(-dt * 5.5); pose()
    // Where the tree was a moment ago: a lamp that moves fast is drawn as the streak in between.
    trail[trailHead].copy(group.matrixWorld)
    trailHead = (trailHead + 1) & 3
    if (trailCount < 4) trailCount++
    before.value.copy(gone ? trail[trailCount < 4 ? 0 : trailHead] : group.matrixWorld)
  }
  function pose() { const t = Math.hypot(lean.x, lean.z); if (t > 1e-6) rot.setFromAxisAngle(axis.set(lean.z / t, 0, -lean.x / t), t); else rot.identity(); group.quaternion.copy(rot); group.updateMatrixWorld(true); world.copy(group.matrixWorld) }
  // The lamps as three soft lights that lean with it.
  function shine() { const P = power.value, list = [[.55, 2.1], [1.05, 1.9], [1.6, 1.2]]; list.forEach(([y, w], i) => { const v = field.glow.value[i], p = axis.set(0, y, 0).applyMatrix4(group.matrixWorld); v.set(p.x, Math.max(.12, p.y), p.z, w * P) }) }
  pose(); before.value.copy(group.matrixWorld); shine()
  return {
    sprig: g, group, lots, big, needles, trunk, lamps, wire, foot, bulbs, hooks, boughs, power, kick, state, step, shine, twigs,
    toWorld: (p, out) => out.copy(p).applyMatrix4(group.matrixWorld),
    // A push at a height: far up it does more.
    push(x, z, y) { if (resting) return; const k = clamp(y / 2, .15, 1); rate.x += x * k; rate.z += z * k },
    shake(p, s) { const l = group.worldToLocal(axis.copy(p)); kick.value.set(l.x, l.y, l.z, Math.min(.16, kick.value.w * .5 + s)) },
    set(x, z, vx = 0, vz = 0) { lean.set(x, 0, z); rate.set(vx, 0, vz); gone = Math.hypot(x, z) > LIMIT; resting = false; pose(); before.value.copy(group.matrixWorld) },
    reset() { lean.set(0, 0, 0); rate.set(0, 0, 0); gone = resting = false; power.value = 1; kick.value.w = 0; trailHead = trailCount = 0; pose(); before.value.copy(group.matrixWorld); shine() },
    spread
  }
}
