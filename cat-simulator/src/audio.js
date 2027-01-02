import {FILM} from './film.js'
// All sound is worked out here, there are no recordings. Every cue takes any audio context, so the kit can render one
// offline and look at it. Nothing is heard before the player's first click.
const hz = n => 440 * Math.pow(2, (n - 69) / 12), R = () => Math.random()
const noises = new WeakMap(), noise = ctx => { let b = noises.get(ctx); if (!b) { b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1; noises.set(ctx, b) } return b }
function env(g, t, a, peak, d) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d) }
function tone(c, out, {f, f1 = f, d, v, type = 'sine', a = .002, t}) { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + d); env(g, t, a, v, d); o.connect(g).connect(out); o.start(t); o.stop(t + a + d + .05) }
function hiss(c, out, {f0, f1 = f0, d, v, q = 1, type = 'bandpass', a = .002, t}) { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = noise(c); s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + d); env(g, t, a, v, d); s.connect(f).connect(g).connect(out); s.start(t, R() * 1.5); s.stop(t + a + d + .05) }
// Struck glass and metal: a few partials that do not fit together.
const ping = (c, o, t, f, v, d) => [1, 2.32, 4.25, 6.63].forEach((k, i) => tone(c, o, {f: f * k * (1 + (R() - .5) * .01), d: d / (1 + i * .8), v: v / (1 + i * 1.3), t}))
const cues = {
  biscuit: (c, o, t, volume = 1, surface = 'crumb') => {
    const soft = surface === 'floor', v = volume * (soft ? .36 : 1)
    hiss(c, o, {f0: soft ? 560 : 2500 + R() * 800, f1: 950, d: .036, v: .16 * v, q: .9, t})
    tone(c, o, {f: surface === 'wood' ? 390 : 670, f1: 260, d: .028, v: .08 * v, t})
    if (surface === 'china') ping(c, o, t, 1360, .035 * v, .075)
  },
  tick: (c, o, t) => hiss(c, o, {f0: 3400, d: .018, v: .12, q: 6, t}),
  pad: (c, o, t, v = 1) => { tone(c, o, {f: 120, f1: 60, d: .05, v: .10 * v, t}); hiss(c, o, {f0: 700, d: .03, v: .03 * v, t}) },
  hop: (c, o, t) => { hiss(c, o, {f0: 420, f1: 1500, d: .16, v: .12, a: .03, t}); tone(c, o, {f: 560, f1: 830, d: .09, v: .05, type: 'triangle', t}) },
  reach: (c, o, t) => hiss(c, o, {f0: 900, f1: 1300, d: .22, v: .05, a: .1, t}),
  scrape: (c, o, t, v = 1) => { hiss(c, o, {f0: 1500 + R() * 700, d: .09, v: .5 * v, q: 4, a: .02, t}); tone(c, o, {f: 380 + R() * 90, d: .06, v: .04 * v, type: 'sawtooth', a: .015, t}) },
  whack: (c, o, t) => { hiss(c, o, {f0: 600, f1: 3000, d: .09, v: .4, a: .015, t}); tone(c, o, {f: 210, f1: 70, d: .11, v: .4, t: t + .03}) },
  tink: (c, o, t, v = 1) => ping(c, o, t, 1900 + R() * 900, .10 * v, .5),
  bell: (c, o, t, v = 1) => ping(c, o, t, 820 + R() * 120, .16 * v, 1.6),
  thud: (c, o, t, v = 1) => { tone(c, o, {f: 130, f1: 42, d: .22, v: .6 * v, t}); hiss(c, o, {f0: 420, d: .09, v: .25 * v, t}) },
  glass: (c, o, t, v = 1) => { hiss(c, o, {f0: 5200, f1: 2600, d: .16, v: .6 * v, q: .5, t}); tone(c, o, {f: 240, f1: 80, d: .07, v: .3 * v, t}); for (let i = 0; i < 18; i++) { const k = R() * R() * .55; tone(c, o, {f: 2200 + R() * 6200, d: .08 + R() * .4, v: .055 * v * (1 - k), t: t + k}) } },
  china: (c, o, t, v = 1) => { hiss(c, o, {f0: 2600, f1: 1200, d: .14, v: .7 * v, q: .6, t}); for (let i = 0; i < 14; i++) { const k = R() * R() * .5; tone(c, o, {f: 900 + R() * 2900, d: .05 + R() * .12, v: .09 * v * (1 - k), type: 'triangle', t: t + k}) } },
  wood: (c, o, t, v = 1) => { for (let i = 0; i < 5; i++) { const k = i * .05 + R() * .03; tone(c, o, {f: 300 + R() * 260, f1: 160, d: .07, v: .3 * v / (1 + i * .6), type: 'triangle', t: t + k}); hiss(c, o, {f0: 1500, d: .04, v: .2 * v / (1 + i), t: t + k}) } ping(c, o, t + .04, 620, .1 * v, 1.8) },
  rustle: (c, o, t, v = 1) => { for (let i = 0; i < 5; i++) hiss(c, o, {f0: 3000 + R() * 3600, d: .06 + R() * .09, v: .10 * v, q: .8, a: .02, t: t + i * .035}) },
  creak: (c, o, t) => { for (let i = 0; i < 16; i++) tone(c, o, {f: 95 + i * 5 + R() * 30, d: .05, v: .16, type: 'sawtooth', t: t + i * (.085 - i * .003)}) },
  timber: (c, o, t) => { tone(c, o, {f: 95, f1: 26, d: .9, v: .6, t}); hiss(c, o, {f0: 1600, f1: 240, d: .55, v: .6, q: .3, t}); for (let i = 0; i < 9; i++) cues.rustle(c, o, t + i * .06, 1.3); for (let i = 0; i < 46; i++) { const k = R() * 1.3; tone(c, o, {f: 1900 + R() * 6400, d: .1 + R() * .5, v: .05 * (1.3 - k), t: t + k}) } },
  fizz: (c, o, t) => { for (let i = 0; i < 18; i++) hiss(c, o, {f0: 5000 + R() * 4000, d: .02 + R() * .03, v: .16 * R(), q: 2, t: t + R() * 1.3}); tone(c, o, {f: 120, f1: 60, d: 1.1, v: .06, type: 'sawtooth', t}) },
  cash: (c, o, t, v = 1) => { const n = [84, 88, 91, 96]; n.slice(0, 2 + Math.min(2, v)).forEach((k, i) => tone(c, o, {f: hz(k), d: .28, v: .14, type: 'triangle', t: t + i * .05})) },
  count: (c, o, t, k = 0) => tone(c, o, {f: hz(76 + k), d: .05, v: .045, type: 'triangle', t}),
  step: (c, o, t, v = 1) => { tone(c, o, {f: 88, f1: 44, d: .16, v: .55 * v, t}); hiss(c, o, {f0: 300, d: .07, v: .16 * v, t}); tone(c, o, {f: 320, f1: 270, d: .1, v: .03 * v, type: 'sawtooth', t: t + .05}) },
  click: (c, o, t) => { hiss(c, o, {f0: 2600, d: .015, v: .35, q: 3, t}); hiss(c, o, {f0: 1700, d: .02, v: .25, q: 3, t: t + .05}) },
  flash: (c, o, t) => { cues.click(c, o, t); hiss(c, o, {f0: 3000, f1: 7000, d: .5, v: .10, a: .02, t: t + .05}) },
  // A meow is a sung vowel that opens and closes: a buzzing voice through two moving formants.
  meow(c, o, t, v = 1, p = 1) { const s = c.createOscillator(), g = c.createGain(), d = .62; s.type = 'sawtooth'; const f = s.frequency; f.setValueAtTime(430 * p, t); f.linearRampToValueAtTime(690 * p, t + .16); f.linearRampToValueAtTime(610 * p, t + .36); f.exponentialRampToValueAtTime(380 * p, t + d); const vib = c.createOscillator(), vg = c.createGain(); vib.frequency.value = 7; vg.gain.value = 9; vib.connect(vg).connect(f); vib.start(t); vib.stop(t + d)
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1.1 * v, t + .09); g.gain.setValueAtTime(1.1 * v, t + .3); g.gain.exponentialRampToValueAtTime(.001, t + d); for (const [a, b, e, q, k] of [[700, 1250, 620, 5, 1], [2100, 1700, 1100, 8, .55], [3400, 3200, 2800, 8, .22]]) { const b2 = c.createBiquadFilter(), k2 = c.createGain(); b2.type = 'bandpass'; b2.Q.value = q; b2.frequency.setValueAtTime(a, t); b2.frequency.linearRampToValueAtTime(b, t + .2); b2.frequency.linearRampToValueAtTime(e, t + d); k2.gain.value = k; s.connect(b2).connect(k2).connect(g) } g.connect(o); s.start(t); s.stop(t + d + .02) },
  woof: (c, o, t) => { for (const [k, p] of [[0, 1], [.24, .9]]) { tone(c, o, {f: 330 * p, f1: 130 * p, d: .13, v: .4, type: 'sawtooth', a: .012, t: t + k}); hiss(c, o, {f0: 700, f1: 380, d: .11, v: .5, q: 1.5, a: .01, t: t + k}) } },
  chirp: (c, o, t) => cues.meow(c, o, t, .5, 1.35),
  purr(c, o, t, v = 1, d = 2.4) { for (let i = 0; i < d * 25; i++) { const inn = Math.floor(i / 14) % 2, k = t + i / 25; hiss(c, o, {f0: inn ? 330 : 240, d: .034, v: .55 * v * Math.min(1, i / 9), q: 1.4, a: .006, t: k}); tone(c, o, {f: inn ? 54 : 48, d: .03, v: .16 * v * Math.min(1, i / 9), a: .006, t: k}) } },
  // Dance of the Sugar Plum Fairy, P. I. Tchaikovsky, 1892. Its first bars, on something like a celesta.
  theme(c, o, t, v = 1) { let k = t; for (const [n, d] of TUNE) { if (n) celesta(c, o, k, n, .13 * v); k += d * BEAT } }
}
const celesta = (c, o, t, n, v) => { tone(c, o, {f: hz(n), d: .55, v, t}); tone(c, o, {f: hz(n) * 2, d: .22, v: v * .28, t}); tone(c, o, {f: hz(n) * 4.02, d: .07, v: v * .22, t}) }
const pluck = (c, o, t, n, v) => { tone(c, o, {f: hz(n), d: .2, v, type: 'triangle', t}); tone(c, o, {f: hz(n) * 2, d: .07, v: v * .3, t}) }
const BEAT = .155
const TUNE = [[0, 4], [91, 1], [88, 1], [91, 2], [90, 2], [87, 2], [88, 2], [0, 2], [86, 1], [86, 1], [86, 2], [85, 1], [85, 1], [85, 2], [84, 1], [84, 1], [84, 2], [83, 1], [88, 1], [84, 1], [88, 1], [83, 2], [0, 4]]
const BASS = [52, 59, 55, 59, 51, 57, 54, 57, 50, 57, 53, 57, 52, 59, 55, 59]
// The room the sounds are played in: a soft echo, a limiter, and the fire, a low breath.
function room(c) {
  const master = c.createGain(), lim = c.createDynamicsCompressor(), ir = c.createBuffer(2, c.sampleRate * 1.1, c.sampleRate); master.gain.value = .85; lim.threshold.value = -12; lim.ratio.value = 6; master.connect(lim).connect(c.destination)
  for (let k = 0; k < 2; k++) { const x = ir.getChannelData(k); for (let i = 0; i < x.length; i++) x[i] = (R() * 2 - 1) * Math.pow(1 - i / x.length, 3.2) }
  const verb = c.createConvolver(), g = c.createGain(), wet = c.createGain(), music = c.createGain(); verb.buffer = ir; g.gain.value = .2; verb.connect(g).connect(master); wet.connect(master); wet.connect(verb); music.gain.value = .42; music.connect(wet)
  const s = c.createBufferSource(), f = c.createBiquadFilter(), bed = c.createGain(); s.buffer = noise(c); s.loop = true; f.type = 'lowpass'; f.frequency.value = 210; bed.gain.value = .05; s.connect(f).connect(bed).connect(master); s.start()
  return {master, wet, music}
}
const flat = []; for (const [n, d] of TUNE) { flat.push(n); for (let i = 1; i < d; i++) flat.push(-1) }
function bar(c, wet, music, t, beat) { const i = beat % 64, w = flat[i % flat.length], b = Math.floor(beat / 64) % 4; if (i % 2 === 0) pluck(c, music, t, BASS[(i / 2 | 0) % 16] + (i % 4 ? 12 : 0), .16); if (w > 0 && i < flat.length && b !== 3) celesta(c, music, t, w - (b === 1 ? 12 : 0), .11); if (R() < .02) hiss(c, wet, {f0: 1500 + R() * 2600, d: .02, v: .10 * R(), q: 3, t}) }
export function createAudio(muted = false) {
  let ctx = null, master, wet, music, on = !muted, timer = 0, suspendTimer = 0, next = 0, beat = 0, tense = 0, quiet = false
  const tape = [], log = (what, ...a) => { if (FILM) tape.push([api.now, what, a]) }
  const hidden = () => typeof document !== 'undefined' && document.hidden
  const stopTimer = () => { if (timer) { clearInterval(timer); timer = 0 } }
  const startTimer = () => { if (!timer && ctx && on && !hidden() && ctx.state === 'running') { next = Math.max(next, ctx.currentTime + .1); timer = setInterval(score, 60) } }
  const cancelSuspend = () => { if (suspendTimer) { clearTimeout(suspendTimer); suspendTimer = 0 } }
  const resumeCtx = () => {
    if (!ctx || !on || hidden()) return
    cancelSuspend()
    const p = ctx.resume?.()
    if (p && typeof p.then === 'function') p.then(startTimer).catch(() => {})
    else startTimer()
  }
  const suspendCtx = () => { stopTimer(); cancelSuspend(); ctx?.suspend?.()?.catch?.(() => {}) }
  const boot = () => {
    ctx = new (window.AudioContext || window.webkitAudioContext)(); ({master, wet, music} = room(ctx))
    next = ctx.currentTime + .2
    ctx.addEventListener?.('statechange', () => { if (ctx.state === 'running' && on && !hidden()) startTimer(); else { stopTimer(); if (ctx.state === 'interrupted' && on && !hidden()) resumeCtx() } })
    document.addEventListener('visibilitychange', () => { if (document.hidden) suspendCtx(); else if (on) resumeCtx() })
    window.addEventListener?.('pageshow', () => { if (on && !hidden()) resumeCtx() })
    startTimer()
  }
  function score() { if (!on || !ctx || ctx.state !== 'running') { stopTimer(); return } while (next < ctx.currentTime + .25) { bar(ctx, wet, music, next, beat++); next += BEAT * (1 - tense * .28) } }
  const api = {
    now: 0, get on() { return on },
    wake() { if (!on) return; if (!ctx) boot(); resumeCtx() },
    toggle() {
      on = !on; cancelSuspend()
      if (on) { if (!ctx) boot(); master.gain.setTargetAtTime(.85, ctx.currentTime, .05); resumeCtx() }
      else if (ctx) { stopTimer(); master.gain.setTargetAtTime(0, ctx.currentTime, .05); suspendTimer = setTimeout(() => { suspendTimer = 0; if (!on && ctx) ctx.suspend?.()?.catch?.(() => {}) }, 220) }
      return on
    },
    sleep(off) { if (!ctx) return; if (off) suspendCtx(); else if (on && !hidden()) resumeCtx() },
    set tense(v) { tense = v; log('!tense', v) }, hush(v) { quiet = !!v; log('!hush', v); if (ctx) music.gain.setTargetAtTime(v ? .05 : .42, ctx.currentTime, .3) },
    play(name, ...a) { api.later(0, name, ...a) },
    later(wait, name, ...a) { log(name, wait, ...a); if (on && ctx?.state === 'running') cues[name](ctx, wet, ctx.currentTime + wait, ...a) },
    // A stretch of film: the same cues, tune and room, worked out offline.
    rewind() { tape.length = 0; api.now = 0; api.from = {quiet, tense} },
    async track(from, seconds) {
      const rate = 44100, c = new OfflineAudioContext(2, Math.ceil((from + seconds + .1) * rate), rate), {wet, music} = room(c); let pace = api.from?.tense || 0, t = .05, i = 0; if (api.from?.quiet) music.gain.value = .05
      const paces = []; for (const [at, name, a] of tape) if (name === '!hush') music.gain.setTargetAtTime(a[0] ? .05 : .42, at, .3); else if (name === '!tense') paces.push([at, a[0]]); else cues[name](c, wet, at + a[0], ...a.slice(1))
      while (t < from + seconds) { while (paces.length && paces[0][0] <= t) pace = paces.shift()[1]; bar(c, wet, music, t, i++); t += BEAT * (1 - pace * .28) }
      const b = await c.startRendering(), cut = q => b.getChannelData(q).slice(Math.floor(from * rate), Math.floor((from + seconds) * rate)); return {rate, left: cut(0), right: cut(1)}
    },
    async offline(name, seconds = 1) { const c = new OfflineAudioContext(1, 44100 * seconds, 44100); cues[name](c, c.destination, .01, 1); return Array.from((await c.startRendering()).getChannelData(0)) }
  }
  return api
}
