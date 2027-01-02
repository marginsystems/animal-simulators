// All sound is worked out here, there are no recordings. Every cue takes any audio context, so the kit can
// render one offline and look at it. Nothing is heard before the player's first click.
const TAU = Math.PI * 2
let grain = null
function noise(ctx) { if (grain?.sampleRate !== ctx.sampleRate) { grain = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate); const d = grain.getChannelData(0); let s = 22222; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741823 - 1 } } const n = ctx.createBufferSource(); n.buffer = grain; n.loop = true; return n }
const gain = (ctx, out, v = 0) => { const g = ctx.createGain(); g.gain.value = v; g.connect(out); return g }
const env = (g, t, list) => { g.gain.setValueAtTime(0, t); for (const [dt, v] of list) g.gain.linearRampToValueAtTime(v, t + dt) }
const tone = (ctx, out, t, f0, f1, d, v, type = 'sine') => { const o = ctx.createOscillator(), g = gain(ctx, out); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); env(g, t, [[Math.min(.008, d / 4), v], [d * .4, v * .45], [d, 0]]); o.connect(g); o.start(t); o.stop(t + d + .02) }
const hiss = (ctx, out, t, f, q, d, v, f1 = f, type = 'bandpass') => { const n = noise(ctx), b = ctx.createBiquadFilter(), g = gain(ctx, out); b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f1, t + d); env(g, t, [[d * .15, v], [d * .5, v * .5], [d, 0]]); n.connect(b).connect(g); n.start(t, (t * 7.3) % 2); n.stop(t + d + .02) }
const HUM = [[0, .5, 62], [.5, .25, 62], [.75, .75, 65], [1.5, .5, 69], [2, 1, 67], [3, .5, 65], [3.5, .25, 65], [3.75, .75, 62], [4.5, .5, 60], [5, 1.4, 62]] // his own tune
const cues = {
  // A sucker taking hold: a small wet kiss.
  suck(ctx, out, t, loud = 1) { const f = 260 + 340 * ((t * 13.7) % 1); tone(ctx, out, t, f, f * 2.6, .045, .20 * loud); hiss(ctx, out, t + .01, 1900, 1.4, .05, .10 * loud, 900) },
  pop(ctx, out, t, loud = 1) { const f = 420 + 300 * ((t * 7.1) % 1); tone(ctx, out, t, f * 1.8, f * .6, .05, .22 * loud) },
  // The skin turning: thousands of tiny clicks sweeping up, then quiet.
  hide(ctx, out, t, loud = 1) { for (let i = 0; i < 46; i++) { const x = i / 46, at = t + .75 * Math.pow(x, .8); tone(ctx, out, at, 900 + 2600 * x + 300 * Math.sin(i * 9.1), 700 + 1800 * x, .018, .055 * loud * (1 - x * .6)) } hiss(ctx, out, t, 300, .8, .9, .16 * loud, 2600); tone(ctx, out, t, 190, 82, .9, .20 * loud) },
  show(ctx, out, t, loud = 1) { hiss(ctx, out, t, 2200, .8, .45, .14 * loud, 260); tone(ctx, out, t, 90, 210, .35, .18 * loud) },
  step(ctx, out, t, loud = 1) { tone(ctx, out, t, 120, 48, .13, .5 * loud); hiss(ctx, out, t, 900, .7, .06, .16 * loud, 300); if ((t * 3.3) % 1 > .55) hiss(ctx, out, t + .09, 3600, 5, .13, .03 * loud, 4600); for (let i = 0; i < 3; i++) tone(ctx, out, t + .03 + i * .03, 4300 + i * 700, 4200 + i * 690, .06, .010 * loud) },
  // Three hearts.
  heart(ctx, out, t, loud = 1) { for (const [d, f, v] of [[0, 66, .75], [.13, 58, .55], [.24, 74, .42]]) tone(ctx, out, t + d, f, f * .62, .17, v * loud) },
  notice(ctx, out, t, loud = 1) { voice(ctx, out, t, [[0, .16, 55], [.20, .30, 59]], .34 * loud); tone(ctx, out, t, 98, 92, 1.2, .16 * loud, 'triangle') },
  shrug(ctx, out, t, loud = 1) { voice(ctx, out, t, [[0, .14, 57], [.18, .34, 52]], .34 * loud) },
  found(ctx, out, t, loud = 1) { voice(ctx, out, t, [[0, .14, 57], [.16, .14, 60], [.34, .5, 55]], .27 * loud); for (const [i, m] of [50, 57, 62, 65].entries()) tone(ctx, out, t + i * .09, mid(m), mid(m) * .995, 1.6, .075 * loud, 'triangle') },
  pour(ctx, out, t, loud = 1) { for (let i = 0; i < 26; i++) { const x = i / 26, at = t + x * 2.5, f = 140 + 130 * Math.sin(i * 2.7) ** 2; tone(ctx, out, at, f, f * 1.9, .09, .11 * loud * Math.sin(Math.PI * Math.min(1, x + .1))) } hiss(ctx, out, t, 420, 2.2, 2.6, .20 * loud, 700); tone(ctx, out, t + 2.45, 180, 760, .07, .4 * loud) },
  splash(ctx, out, t, loud = 1) { hiss(ctx, out, t, 1400, .5, .9, .4 * loud, 240); for (let i = 0; i < 12; i++) tone(ctx, out, t + .1 + i * .07, 300 + 500 * ((i * .37) % 1), 900 + 600 * ((i * .71) % 1), .05, .07 * loud) },
  wet(ctx, out, t, loud = 1) { for (let i = 0; i < 5; i++) tone(ctx, out, t + i * .06, 500 + 220 * ((i * .61) % 1), 1300, .05, .07 * loud) },
  pipe(ctx, out, t, loud = 1) { hiss(ctx, out, t, 240, .7, 4, .7 * loud, 900); tone(ctx, out, t, 55, 110, 4, .22 * loud) },
  sea(ctx, out, t, loud = 1) { const list = [[0, [50, 57, 62, 66]], [3.2, [55, 59, 62, 69]], [6.4, [47, 54, 62, 66]], [9.6, [50, 57, 64, 69]]]; for (const [at, ms] of list) ms.forEach((m, i) => pad(ctx, out, t + at + i * .22, mid(m), 4.6, .085 * loud)); [[1.4, 81], [2.2, 78], [3.6, 86], [5.2, 83], [6.8, 81], [8.4, 78], [10, 74]].forEach(([a, m]) => bell(ctx, out, t + a, mid(m), .07 * loud)); hiss(ctx, out, t, 420, .4, 12, .07 * loud, 260) },
  hum(ctx, out, t, loud = 1) { voice(ctx, out, t, HUM.map(([a, d, m]) => [a * .62, d * .56, m - 12]), .20 * loud) },
  // Mavis: two notes, always the same.
  beep(ctx, out, t, loud = 1) { bell(ctx, out, t, mid(84), .10 * loud); bell(ctx, out, t + .13, mid(89), .10 * loud) },
  tap(ctx, out, t, loud = 1) { bell(ctx, out, t, 660, .16 * loud); bell(ctx, out, t + .07, 990, .10 * loud) }
}
const mid = m => 440 * 2 ** ((m - 69) / 12)
function pad(ctx, out, t, f, d, v) { const g = gain(ctx, out), l = ctx.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = f * 3.2; env(g, t, [[d * .4, v], [d * .6, v * .9], [d, 0]]); l.connect(g); for (const e of [-4, 3]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = e; o.connect(l); o.start(t); o.stop(t + d + .05) } }
function bell(ctx, out, t, f, v) { for (const [k, a, d] of [[1, 1, 1.8], [2.01, .35, .9], [3.98, .12, .4]]) tone(ctx, out, t, f * k, f * k * .999, d, v * a) }
// A closed mouth: a buzz through two soft resonances.
function voice(ctx, out, t, notes, v) {
  const o = ctx.createOscillator(), a = ctx.createBiquadFilter(), b = ctx.createBiquadFilter(), g = gain(ctx, out), vib = ctx.createOscillator(), vg = gain(ctx, o.detune, 14); o.type = 'sawtooth'; a.type = 'lowpass'; a.frequency.value = 420; a.Q.value = 2.5; b.type = 'peaking'; b.frequency.value = 260; b.gain.value = 9; vib.frequency.value = 5.2; vib.connect(vg); o.connect(a).connect(b).connect(g)
  for (const [at, d, m] of notes) { const f = mid(m); o.frequency.setTargetAtTime(f, t + at, .025); g.gain.setTargetAtTime(v, t + at, .03); g.gain.setTargetAtTime(v * .35, t + at + d * .8, .04) } const end = t + Math.max(...notes.map(n => n[0] + n[1])); g.gain.setTargetAtTime(0, end, .06); o.frequency.setValueAtTime(mid(notes[0][2]) * .96, t); o.start(t); vib.start(t); o.stop(end + .5); vib.stop(end + .5)
}
// The hall at night: pumps, bubbles, a hum in the walls.
function room(ctx, out) {
  const g = gain(ctx, out, .0), n = noise(ctx), l = ctx.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = 190; n.connect(l).connect(gain(ctx, g, .5)); n.start(); for (const [f, v] of [[50, .045], [100, .03], [149.5, .012]]) { const o = ctx.createOscillator(); o.frequency.value = f; o.connect(gain(ctx, g, v)); o.start() }
  for (const [i, [m, v]] of [[38, .030], [45, .022], [53, .014]].entries()) { const o = ctx.createOscillator(), a = gain(ctx, g, v), w = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = mid(m); w.frequency.value = .05 + i * .023; w.connect(gain(ctx, a.gain, v * .8)); o.connect(a); o.start(); w.start() } return g
}
export function createAudio(film = false) {
  let ctx = null, master = null, hall = null, wet = null, muted = false, level = 0, asleep = false, suspendTimer = 0
  try { muted = localStorage.getItem('octopus-muted') === '1' } catch {}
  const echo = c => { const v = c.createConvolver(), n = c.sampleRate * 1.7 | 0, b = c.createBuffer(2, n, c.sampleRate); let s = 9176; for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); for (let i = 0; i < n; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 1073741823 - 1) * Math.pow(1 - i / n, 3.2) * .5 } } v.buffer = b; return v }
  const clearSuspend = () => { if (suspendTimer) { clearTimeout(suspendTimer); suspendTimer = 0 } }
  const resumeSafe = () => { if (ctx && !muted && !asleep && !globalThis.document?.hidden) ctx.resume?.().catch?.(() => {}) }
  const suspendSafe = () => { if (ctx && ctx.state !== 'closed') ctx.suspend?.().catch?.(() => {}) }
  const boot = () => {
    if (ctx) return true
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext
    if (!AC) return false
    ctx = new AC(); master = gain(ctx, ctx.destination, muted ? 0 : .9); const squash = ctx.createDynamicsCompressor(); squash.connect(master); wet = ctx.createGain(); wet.connect(squash); const v = echo(ctx); wet.connect(v); v.connect(gain(ctx, squash, .35)); hall = room(ctx, squash)
    if (level > 0) hall.gain.setTargetAtTime(level, ctx.currentTime, .5)
    ctx.addEventListener?.('statechange', () => { if (ctx?.state === 'interrupted') resumeSafe() })
    return true
  }
  const onRecover = () => { if (ctx && (ctx.state === 'suspended' || ctx.state === 'interrupted')) resumeSafe() }
  if (typeof globalThis.document?.addEventListener === 'function') globalThis.document.addEventListener('visibilitychange', onRecover)
  if (typeof globalThis.addEventListener === 'function') globalThis.addEventListener('pageshow', onRecover)
  return {
    get muted() { return muted },
    mute(on = !muted) {
      muted = !!on; try { localStorage.setItem('octopus-muted', muted ? '1' : '0') } catch {}
      clearSuspend()
      if (muted) {
        if (master) master.gain.setTargetAtTime(0, ctx.currentTime, .03)
        if (ctx) suspendTimer = setTimeout(() => { suspendTimer = 0; if (muted && ctx?.state === 'running') suspendSafe() }, 220)
      } else if (boot()) {
        master.gain.setTargetAtTime(.9, ctx.currentTime, .03); resumeSafe()
      }
      return muted
    },
    wake() { if (muted) return; clearSuspend(); if (boot()) resumeSafe() },
    tape: [], now: 0,
    play(name, loud = 1, pan = 0) { if (film) this.tape.push([this.now, name, loud, pan]); if (ctx?.state !== 'running' || muted) return; let out = wet; if (pan) { out = ctx.createStereoPanner(); out.pan.value = pan; out.connect(wet) } cues[name](ctx, out, ctx.currentTime + .005, loud) },
    air(v) { if (film) this.tape.push([this.now, '', v]); if (Math.abs(v - level) > .01) { level = v; if (hall) hall.gain.setTargetAtTime(v, ctx.currentTime, .5) } },
    sleep(on) { asleep = !!on; clearSuspend(); if (asleep) suspendSafe(); else resumeSafe() },
    // A stretch of film gets the same cues through the same room.
    async track(from, seconds) {
      const rate = 44100, c = new OfflineAudioContext(2, Math.ceil((from + seconds + .1) * rate), rate), top = gain(c, c.destination, .9), squash = c.createDynamicsCompressor(), wet = c.createGain(), v = echo(c), hall = room(c, squash); squash.connect(top); wet.connect(squash); wet.connect(v); v.connect(gain(c, squash, .35)); hall.gain.setValueAtTime(1, 0)
      for (const [t, name, loud, pan] of this.tape) { if (!name) { hall.gain.setTargetAtTime(loud, t, .5); continue } if (t > from + seconds) continue; const out = c.createStereoPanner(); out.pan.value = pan || 0; out.connect(wet); cues[name](c, out, t + .005, loud) }
      const b = await c.startRendering(), cut = q => b.getChannelData(q).slice(Math.floor(from * rate), Math.floor((from + seconds) * rate)); return {rate, left: cut(0), right: cut(1)}
    },
    async offline(name, seconds = 1) { const c = new OfflineAudioContext(1, 44100 * seconds, 44100), g = c.createGain(); g.connect(c.destination); const v = echo(c), e = c.createGain(); e.gain.value = .35; g.connect(v).connect(e).connect(c.destination); if (name === 'room') room(c, g).gain.value = 1; else cues[name](c, g, .01, 1); return Array.from((await c.startRendering()).getChannelData(0)) }
  }
}
