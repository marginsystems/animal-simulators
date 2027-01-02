// All sound is worked out here, there are no recordings. Nothing is heard before the player's first click.
// In the tank everything passes a low-pass filter, the carol from the living room too. When the glass goes, the filter opens.
import {FILM} from './film.js'
const hz = n => 440 * 2 ** ((n - 69) / 12)
const noises = new WeakMap()
function noiseOf(ctx) {
  let b = noises.get(ctx)
  if (!b) { const len = ctx.sampleRate * 2; b = ctx.createBuffer(1, len, ctx.sampleRate); const d = b.getChannelData(0); let s = 7; for (let i = 0; i < len; i++) { s = Math.imul(s, 1664525) + 1013904223 | 0; d[i] = s / 2147483648 } noises.set(ctx, b) }
  return b
}
function kit(ctx, out, t0) {
  const noise = noiseOf(ctx)
  const env = (g, a, v, dur, t) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + dur) }
  const hiss = ({f, f1 = f, d: dur, v, q = 1, type = 'bandpass', a = .002, t = 0, to = out}) => { const b = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); t += t0(); b.buffer = noise; b.loop = true; fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t); fl.frequency.exponentialRampToValueAtTime(f1, t + dur); env(g, a, v, dur, t); b.connect(fl).connect(g).connect(to); b.start(t, (t * 7.3) % 1.5); b.stop(t + a + dur + .05) }
  const tone = ({f, f1 = f, d: dur, v, type = 'sine', a = .002, t = 0, to = out}) => { const o = ctx.createOscillator(), g = ctx.createGain(); t += t0(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); env(g, a, v, dur, t); o.connect(g).connect(to); o.start(t); o.stop(t + a + dur + .05) }
  return {hiss, tone}
}
const r = () => Math.random()
// The last thing in the chain: straight up to 0.6, then it bends, and nothing gets above 0.78. Takes the needles off the blows.
const ceiling = ctx => { const a = ctx.createGain(), w = ctx.createWaveShaper(), n = 2049, c = new Float32Array(n); a.gain.value = .4; for (let i = 0; i < n; i++) { const x = (i / (n - 1) * 2 - 1) / .4, m = Math.abs(x); c[i] = Math.sign(x) * (m < .6 ? m : .6 + .18 * Math.tanh((m - .6) / .18)) } w.curve = c; w.oversample = '4x'; a.connect(w); return {in: a, out: w} }
export const cues = {
  click: k => k.tone({f: 1300, f1: 700, d: .04, v: .10}),
  step: (k, v = 1) => k.hiss({f: 2200 + r() * 1800, d: .012, v: .05 * v, q: 4}),
  cock: k => { for (let i = 0; i < 8; i++) { k.hiss({f: 1100 + i * 260, d: .016, v: 1.5 + .25 * i, q: 5, t: i * .055}); k.tone({f: 310 + i * 46, f1: 250 + i * 46, d: .03, v: .10 + .012 * i, type: 'square', t: i * .055}) } k.tone({f: 105, f1: 260, d: .44, v: .16, type: 'triangle', a: .05}) },
  latch: k => { k.hiss({f: 3200, d: .018, v: 1.6, q: 2}); k.tone({f: 880, f1: 520, d: .05, v: .24, type: 'square'}); k.tone({f: 2300, d: .05, v: .08}) },
  // time stretches: a falling whoosh, then almost nothing
  swing: k => { k.hiss({f: 2400, f1: 170, d: .50, v: .84, q: 1.1, a: .03}); k.tone({f: 380, f1: 60, d: .5, v: .20, type: 'triangle', a: .02}); k.tone({f: 170, f1: 38, d: .6, v: .18, a: .02}) },
  hit: (k, p = 1) => { k.tone({f: 180, f1: 40, d: .30, v: .45 * p}); k.tone({f: 520, f1: 150, d: .12, v: .30 * p, type: 'triangle'}); k.hiss({f: 2600, f1: 500, d: .07, v: 1.10 * p, q: .6}); k.hiss({f: 700, f1: 200, d: .22, v: .9 * p, q: .8}) },
  // `low` falls with every joint: a pane in pieces rings lower than a whole one
  glass: (k, a = 1) => { const [p, low = 1] = [].concat(a); k.tone({f: 165, f1: 52, d: .34, v: .42 * p}); k.tone({f: 430, f1: 190, d: .16, v: .28 * p, type: 'triangle'}); k.hiss({f: 5600, f1: 2600, d: .06, v: 1.0 * p, q: .5}); [623, 947, 1431, 2218, 3307, 4703, 6120].forEach((f, i) => k.tone({f: f * low * (.98 + .04 * r()), d: (.9 - i * .09) * (.35 + .65 * low), v: .085 * p / (1 + i * .22), t: .002})); for (let i = 0; i < 9; i++) k.hiss({f: 3000 + 5000 * r(), d: .012, v: .8 * p * r(), q: 3, t: .03 + .28 * r()}) },
  // two cracks meet: a hard tick, and the pane drops in pitch
  joint: (k, low = 1) => { k.hiss({f: 7200, f1: 3800, d: .014, v: 1.35, q: .7, a: .0006}); k.tone({f: 2900 * low, f1: 1700 * low, d: .035, v: .24, type: 'square', a: .0008}); [623, 947, 1431].forEach((f, i) => k.tone({f: f * low * 1.06, f1: f * low * .94, d: .55 - i * .12, v: .10 / (1 + i * .4), t: .004})); k.hiss({f: 1900, f1: 3400, d: .5, v: .16, q: 1.4, a: .12, t: .05}) },
  gush: k => { k.hiss({f: 900, f1: 2300, d: 1.5, v: .80, q: .6, a: .05}); k.tone({f: 150, f1: 60, d: .3, v: .24}); [1900, 2700, 4100].forEach((f, i) => k.tone({f, d: .3, v: .08, t: .35 + i * .05})) },
  run: k => { for (let i = 0; i < 34; i++) { const t = (i / 34) ** 1.4 * .85; k.hiss({f: 2200 + r() * 5000, d: .010 + .02 * r(), v: .7 + .9 * r(), q: 2.5, t}); if (i % 3 === 0) k.tone({f: 1500 + r() * 3600, d: .16, v: .06, t}) } k.tone({f: 240, f1: 120, d: .8, v: .16, type: 'triangle', a: .1}) },
  collapse: (k, p = 1) => { k.hiss({f: 6500, f1: 1500, d: .035, v: 1.05 * p, q: .4, a: .0008}); k.tone({f: 1500, f1: 160, d: .06, v: .29 * p, type: 'triangle'}); k.tone({f: 340, f1: 85, d: .20, v: .34 * p}); k.tone({f: 66, f1: 32, d: .45, v: .26 * p}); k.hiss({f: 1100, f1: 300, d: .5, v: .5 * p, q: .9, t: .03}); for (let i = 0; i < 5; i++) { const f = 500 + 900 * r(); k.tone({f, f1: f * 1.7, d: .06, v: .05 * p, t: .12 + .5 * r()}) } },
  shell: k => { for (let i = 0; i < 13; i++) { const t = .005 + .26 * r() ** 1.6; k.hiss({f: 1500 + 3000 * r(), d: .02 + .05 * r(), v: 1.7 * r() + .6, q: 2.5, t}); k.tone({f: 700 + 1500 * r(), d: .07, v: .11, t, type: 'triangle'}) } k.tone({f: 260, f1: 120, d: .12, v: .3}) },
  snack: k => { [67, 72, 76].forEach((n, i) => k.tone({f: hz(n), d: .30, v: .20, type: 'triangle', t: .06 * i})); for (let i = 0; i < 4; i++) k.hiss({f: 1300 + 500 * r(), d: .03, v: .15, q: 3, t: .12 + i * .1}) },
  bubble: (k, t = 0) => { const f = 420 + 700 * r(); k.tone({f, f1: f * 1.9, d: .05, v: .12, t}) },
  flick: k => { k.hiss({f: 300, f1: 1600, d: .16, v: .34, a: .02}); k.tone({f: 120, f1: 70, d: .15, v: .2}) },
  meow: k => { k.tone({f: 480, f1: 820, d: .14, v: .32, type: 'sawtooth', a: .04}); k.tone({f: 820, f1: 460, d: .34, v: .35, type: 'sawtooth', a: .03, t: .13}); k.tone({f: 1640, f1: 930, d: .30, v: .10, a: .03, t: .13}); k.hiss({f: 1500, f1: 900, d: .4, v: .3, q: 4, a: .08, t: .05}) },
  tape: k => { for (let i = 0; i < 26; i++) k.hiss({f: 2000 + i * 110, d: .03, v: .9 + .9 * r(), q: 2, t: i * .028}); k.tone({f: 210, f1: 110, d: .12, v: .5, t: .9}); k.hiss({f: 700, d: .06, v: 1.2, q: 1, t: .9}) },
  eyes: k => { [62, 69, 74, 81].forEach((n, i) => k.tone({f: hz(n), f1: hz(n) * 1.006, d: .9, v: .045, a: .08, t: i * .05})) },
  burst: k => { k.hiss({f: 5200, f1: 900, d: .5, v: .62, q: .3}); k.tone({f: 95, f1: 30, d: 1.2, v: .22}); k.tone({f: 330, f1: 90, d: .6, v: .26, type: 'triangle'}); for (let i = 0; i < 60; i++) { const t = .02 + 1.7 * r() ** 1.5; k.tone({f: 1100 + 5200 * r(), d: .10 + .5 * r(), v: .060 * (1.4 - t * .6), t}); if (i % 2) k.hiss({f: 2600 + 5000 * r(), d: .03, v: .5, q: 2.5, t}) } k.hiss({f: 500, f1: 1300, d: 2.8, v: .85, q: .5, a: .22, t: .08}) },
  drip: k => { k.tone({f: 900, f1: 1700, d: .06, v: .16}); k.tone({f: 1500, f1: 2400, d: .05, v: .07, t: .09}) },
  win: k => { [60, 64, 67, 72, 76, 79].forEach((n, i) => k.tone({f: hz(n), d: 1, v: .16, type: 'triangle', t: i * .09})) }
}
// Deck the Halls, an old Welsh tune in nobody's hands: note, length in eighths
const CAROL = [[79, 3], [77, 1], [76, 2], [74, 2], [72, 2], [74, 2], [76, 2], [72, 2], [74, 1], [76, 1], [77, 1], [74, 1], [76, 3], [74, 1], [72, 2], [71, 2], [72, 4]], TUNE = [...CAROL, ...CAROL, [74, 3], [76, 1], [77, 2], [74, 2], [76, 3], [77, 1], [79, 2], [74, 2], [76, 1], [78, 1], [79, 2], [81, 1], [83, 1], [84, 2], [83, 2], [81, 2], [79, 4], ...CAROL.slice(0, 8), [81, 1], [81, 1], [81, 1], [81, 1], [79, 3], [77, 1], [76, 2], [74, 2], [72, 4], [0, 8]]
export function createAudio() {
  let ctx = null, master, wet, low, music, k, mk, next = 0, at = 0, timer = 0, suspendTimer = 0, on = false, asleep = false, slow = 1, wanted = true, lastLow = 5200, lastMusic = 520
  const hidden = () => typeof document !== 'undefined' && document.hidden
  const stopTimer = () => { if (timer) { clearInterval(timer); timer = 0 } }
  const startTimer = () => { if (!timer && ctx && on && !asleep && !hidden() && ctx.state === 'running') { next = Math.max(next, ctx.currentTime + .1); timer = setInterval(tick, 60) } }
  const cancelSuspend = () => { if (suspendTimer) { clearTimeout(suspendTimer); suspendTimer = 0 } }
  const resumeCtx = () => {
    if (!ctx || !on || asleep || hidden()) return
    cancelSuspend()
    const p = ctx.resume?.()
    if (p && typeof p.then === 'function') p.then(startTimer).catch(() => {})
    else startTimer()
  }
  const suspendCtx = () => { stopTimer(); cancelSuspend(); ctx?.suspend?.()?.catch?.(() => {}) }
  function tick() {
    if (!on || asleep || !ctx || ctx.state !== 'running') { stopTimer(); return }
    while (next < ctx.currentTime + .25) { const [n, l] = TUNE[at++ % TUNE.length]; if (n) { mk.tone({f: hz(n), d: .30 + l * .09, v: .13, type: 'triangle', t: next}); mk.tone({f: hz(n) * 2.001, d: .35, v: .05, t: next}); mk.tone({f: hz(n - 24), d: .3, v: .10, t: next, type: 'triangle'}) } next += l * .165 * slow }
    if (r() < .05) cues.bubble(k); if (r() < .018) for (let i = 0, n = 3 + r() * 5; i < n; i++) cues.bubble(k, i * (.05 + .05 * r()))
  }
  function boot() {
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext
    if (!AC) return false
    ctx = new AC(); master = ctx.createGain(); master.gain.value = 0; const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -12; lim.ratio.value = 7; const top = ceiling(ctx); master.connect(lim).connect(top.in); top.out.connect(ctx.destination)
    low = ctx.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 5200; low.connect(master); lastLow = 5200
    const ir = ctx.createBuffer(2, ctx.sampleRate * 1.4, ctx.sampleRate); for (let c = 0; c < 2; c++) { const x = ir.getChannelData(c); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / x.length) ** 3.2 } wet = ctx.createConvolver(); wet.buffer = ir; const send = ctx.createGain(); send.gain.value = .22; low.connect(send).connect(wet).connect(master)
    k = kit(ctx, low, () => ctx.currentTime)
    music = ctx.createBiquadFilter(); music.type = 'lowpass'; music.frequency.value = 520; const mg = ctx.createGain(); mg.gain.value = .72; music.connect(mg).connect(master); mk = kit(ctx, music, () => 0); lastMusic = 520
    // the pump: a hum, and water running
    const hum = ctx.createOscillator(), hg = ctx.createGain(); hum.frequency.value = 98; hg.gain.value = .0057; hum.connect(hg).connect(master); hum.start(); const hum2 = ctx.createOscillator(), h2 = ctx.createGain(); hum2.type = 'triangle'; hum2.frequency.value = 196.6; h2.gain.value = .0019; hum2.connect(h2).connect(master); hum2.start()
    next = ctx.currentTime + .4
    ctx.addEventListener?.('statechange', () => { if (ctx.state === 'running' && on && !asleep && !hidden()) startTimer(); else { stopTimer(); if (ctx.state === 'interrupted' && on && !asleep && !hidden()) resumeCtx() } })
    if (typeof globalThis.document?.addEventListener === 'function') globalThis.document.addEventListener('visibilitychange', rest)
    if (typeof globalThis.addEventListener === 'function') globalThis.addEventListener('pageshow', rest)
    startTimer()
    return true
  }
  const rest = () => { if (!ctx) return; if (on && !asleep && !hidden()) resumeCtx(); else suspendCtx() }
  return {
    get on() { return on }, get wanted() { return wanted },
    wake() { if (wanted && !on) this.set(true); else if (on && ctx && ctx.state !== 'running') resumeCtx() },
    set(x) {
      wanted = on = !!x; cancelSuspend()
      if (on) {
        if (!ctx && !boot()) return on
        master.gain.setTargetAtTime(.95, ctx.currentTime, .05); resumeCtx()
      } else if (ctx) {
        stopTimer()
        master.gain.setTargetAtTime(0, ctx.currentTime, .05)
        suspendTimer = setTimeout(() => { suspendTimer = 0; if (!on && ctx && ctx.state === 'running') ctx.suspend?.()?.catch?.(() => {}) }, 220)
      }
      return on
    },
    toggle() { return this.set(!on) },
    sleep(off) { asleep = !!off; if (!ctx) return; if (asleep) suspendCtx(); else if (on && !hidden()) resumeCtx() },
    tape: [], now: 0,
    play(name, a) { if (FILM) this.tape.push([this.now, name, a]); if (on && ctx?.state === 'running') cues[name](k, a) },
    // `deep` 0 to 1: how far time has slowed. `open`: the glass is gone.
    mood(deep, open) {
      if (FILM && this.last !== (this.last = `${deep > .5} ${!!open}`)) this.tape.push([this.now, '', deep > .5, !!open])
      slow = deep > .5 ? 3 : 1
      if (!on || !ctx) return
      const lowTarget = open ? 16000 : 5200 - 3600 * deep, musicTarget = open ? 6500 : deep > .5 ? 160 : 520, t = ctx.currentTime
      if (Math.abs(lowTarget - lastLow) > 1) { lastLow = lowTarget; low.frequency.setTargetAtTime(lowTarget, t, .05) }
      if (Math.abs(musicTarget - lastMusic) > 1) { lastMusic = musicTarget; music.frequency.setTargetAtTime(musicTarget, t, open ? .25 : .06) }
    },
    // The same cues, pump, carol and filters, for a stretch of film.
    async track(from, seconds) {
      const rate = 44100, c = new OfflineAudioContext(2, Math.ceil((from + seconds + .1) * rate), rate), out = c.createGain(), low = c.createBiquadFilter(), mus = c.createBiquadFilter(), mg = c.createGain(), lim = c.createDynamicsCompressor(); lim.threshold.value = -12; lim.ratio.value = 7; out.gain.value = .95; const top = ceiling(c); out.connect(lim).connect(top.in); top.out.connect(c.destination); low.type = mus.type = 'lowpass'; low.frequency.value = 5200; mus.frequency.value = 520; mg.gain.value = .72; low.connect(out); mus.connect(mg).connect(out)
      const ir = c.createBuffer(2, rate * 1.4, rate); for (let q = 0; q < 2; q++) { const x = ir.getChannelData(q); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / x.length) ** 3.2 } const wet = c.createConvolver(), send = c.createGain(); wet.buffer = ir; send.gain.value = .22; low.connect(send).connect(wet).connect(out)
      const hum = c.createOscillator(), hg = c.createGain(); hum.frequency.value = 98; hg.gain.value = .0057; hum.connect(hg).connect(out); hum.start(); let at = 0; const k = kit(c, low, () => at), mk = kit(c, mus, () => 0)
      const moods = []; for (const [t, name, a, open] of this.tape) { at = t; if (name) cues[name](k, a); else { moods.push([t, a]); low.frequency.setTargetAtTime(open ? 16000 : a ? 1600 : 5200, t, .05); mus.frequency.setTargetAtTime(open ? 6500 : a ? 160 : 520, t, open ? .25 : .06) } }
      for (at = .2; at < from + seconds; at += .25 + 1.1 * r()) for (let q = 0, n = r() < .3 ? 5 : 1; q < n; q++) cues.bubble(k, q * .07)
      let t = .05, i = 0; while (t < from + seconds) { const deep = moods.filter(m => m[0] <= t).at(-1)?.[1], [n, l] = TUNE[i++ % TUNE.length]; if (n) { mk.tone({f: hz(n), d: .30 + l * .09, v: .13, type: 'triangle', t}); mk.tone({f: hz(n) * 2.001, d: .35, v: .05, t}); mk.tone({f: hz(n - 24), d: .3, v: .10, t, type: 'triangle'}) } t += l * .165 * (deep ? 3 : 1) }
      const b = await c.startRendering(), cut = q => b.getChannelData(q).slice(Math.floor(from * rate), Math.floor((from + seconds) * rate)); return {rate, left: cut(0), right: cut(1)}
    },
    async offline(name, seconds = 1) { const c = new OfflineAudioContext(1, 44100 * seconds, 44100), g = c.createGain(); g.gain.value = .8; g.connect(c.destination); cues[name](kit(c, g, () => 0), 1); return Array.from((await c.startRendering()).getChannelData(0)) }
  }
}
