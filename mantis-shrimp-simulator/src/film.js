// Opened with ?film the page never moves by itself: a tool outside says when time passes and when a picture is drawn,
// so the same shot is the same picture every time. Everything random goes through random(), which can be seeded.
let seed = 1, round = 1
export const reseed = n => { round = n; seed = (n * 2654435761) >>> 0 || 1 }
// A stream of its own for things that must come out the same in every take, whatever else drew numbers before.
export function stream() { let s = 0; const f = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }; f.rewind = () => { s = FILM ? round * 7919 : random() * 4294967296 | 0 }; return f }
export function random() { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
export const FILM = typeof location !== 'undefined' && new URLSearchParams(location.search).has('film')
if (FILM) Math.random = random
else if (typeof window !== 'undefined') reseed(Date.now() % 1e9 + 1)

export function film(game) {
  if (!FILM) return
  // Page transitions run on real time, which stands still here. Without this a picture catches them halfway.
  document.head.append(Object.assign(document.createElement('style'), {textContent: '*,*:before,*:after{transition:none!important;animation-duration:.001s!important;animation-delay:0s!important}'}))
  const done = Promise.resolve(game.ready)
  window.film = {
    ready: done.then(() => true),
    shots: Object.fromEntries(Object.entries(game.shots).map(([name, s]) => [name, s.about])),
    size(w, h) { game.lens.hold(w, h) },
    shot(name, n = 1) { reseed(n); game.reset(n); game.shots[name].set(); game.lens.forget(); game.rewind?.() },
    step(seconds) { game.advance(seconds) },
    draw(times = 1) { for (let i = 0; i < times; i++) game.draw() },
    press: (name, on = true) => game.press(name, on),
    look: (x, y) => game.look(x, y),
    bot(on = true) { game.bot = on },
    state: () => game.state(), aims: () => game.aims?.(),
    info() { const {render, memory, programs} = game.lens.renderer.info; return {calls: render.calls, triangles: render.triangles, points: render.points, geometries: memory.geometries, textures: memory.textures, programs: programs.length} },
    // One sound, or a stretch of the mix, worked out offline: mono samples at 44.1 kHz as numbers from -1 to 1.
    sound: (name, seconds) => game.sound?.(name, seconds),
    // Everything that was played since the shot was set, worked out offline.
    track: (from, seconds) => game.track?.(from, seconds)
  }
}
