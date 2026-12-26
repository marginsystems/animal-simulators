// Seconds on the simulation clock. Each behaviour has its own random stream so a
// pointer movement, a blocked blink or an extra draw cannot change the others.
import {clamp, damp, dice, lerp, ss} from './util.js'

const pulse = (t, rise, hold, end) => ss(0, rise, t) * ss(end, rise + hold, t)
const marks = [[.24, -.16], [-.68, .23], [-.51, -.65], [.69, -.38], [-.10, .35]]

export function createIdle(seed = 1) {
  const lungs = dice(seed), eyes = dice(seed + 1), lids = dice(seed + 2), ears = dice(seed + 3), nose = dice(seed + 4)
  const a = {
    breath: 0, chest: -.38, chin: -.38, rest: 1, open: 1, soften: 0, nod: 0, sniff: 0,
    x: marks[0][0], y: marks[0][1], neckX: marks[0][0], neckY: marks[0][1], tilt: 0, interest: 0,
    pinnae: [0, 1].map(() => ({swivel: 0, flick: 0, time: 2, strength: 0})),
    whisk: [0, 0, 0, 0]
  }

  let phase = 0, period = 2.55, depth = .94, inhale = .36
  function breathe(dt, asleep) {
    phase += dt / (period * (asleep ? 1.26 : 1))
    if (phase >= 1) {
      phase -= 1
      period = 2.18 + .77 * lungs()
      depth = .78 + .22 * lungs()
      inhale = .32 + .08 * lungs()
    }
    // The ribs lift first. The neck follows, then comes a short, quiet rest.
    a.breath = depth * pulse(phase, inhale, .018, .93)
    a.chest = a.breath - .38
    a.chin = damp(a.chin, a.chest, 7, dt)
  }

  let first = true, mark = 0, hold = .81 + .28 * eyes(), tilt = 0, lead = 0
  let targetX = a.x, targetY = a.y, fixX = a.x, fixY = a.y
  let settle = -1, correctionX = 0, correctionY = 0
  function attend(dt, focus) {
    // A short second look within the same target, using just the eyes.
    if (!focus && settle > 0 && (settle -= dt) <= 0) {
      targetX += correctionX
      targetY += correctionY
    }
    if (!focus && (hold -= dt) <= 0) {
      // Pause on a real point of interest. Often return to the viewer.
      mark = first ? 1 : mark && eyes() < .58 ? 0 : (mark + 1 + Math.floor(eyes() * 4)) % marks.length
      first = false
      targetX = marks[mark][0] + (eyes() - .5) * .09
      targetY = marks[mark][1] + (eyes() - .5) * .07
      tilt = (eyes() - .5) * .16
      hold = 1.25 + eyes() * 1.65
      settle = .48 + .37 * hold
      correctionX = -.09 * targetX
      correctionY = -.12 * targetY
    }
    const x = focus ? focus.x : targetX, y = focus ? focus.y : targetY
    // Hold the neck for the first part of a large eye movement. Updating the
    // destination continuously must not postpone the head turn indefinitely.
    const shift = Math.hypot(x - a.x, y - a.y)
    if (shift > .24 && lead <= 0) lead = .095
    a.x = x; a.y = y
    a.interest = Math.max(a.interest * Math.exp(-dt * 3.6), Math.min(1, shift * 1.6))
    lead -= dt
    if (lead <= 0 && (focus || Math.hypot(fixX - x, fixY - y) > .10)) { fixX = x; fixY = y }
    a.neckX = damp(a.neckX, fixX, 12, dt)
    a.neckY = damp(a.neckY, fixY, 10, dt)
    a.tilt = damp(a.tilt, focus ? 0 : tilt, 4, dt)
  }

  let wait = 2.74 + .4 * lids(), time = -1, count = 0, close, holdShut, duration, amount
  function blink(dt, free, alert, busy) {
    if (!free) { time = -1; wait = Math.max(wait, .55); a.open = 1; return }
    if (time < 0 && !busy && (wait -= dt) <= 0 && a.interest < .42) {
      const slow = !alert && (count === 0 || (count > 1 && lids() < .31))
      close = slow ? .22 + .09 * lids() : .056 + .03 * lids()
      holdShut = slow ? .11 + .09 * lids() : .025 + .025 * lids()
      duration = close + holdShut + (slow ? .39 + .12 * lids() : .13 + .05 * lids())
      amount = count > 1 && !slow && lids() < .24 ? .65 : 1
      time = 0
      wait = count++ === 0 ? 2.42 + .42 * lids() : 2.8 + 3.6 * lids()
    }
    if (time >= 0) {
      time += dt
      a.open = 1 - amount * pulse(time, close, holdShut, duration)
      if (time >= duration) time = -1
    }
  }

  let listen = .52 + .26 * ears(), side = ears() < .85 ? 0 : 1
  function listenFor(dt, gaze, asleep) {
    if ((listen -= dt) <= 0) {
      const ear = a.pinnae[side]
      ear.time = 0
      ear.strength = (.65 + .35 * ears()) * (asleep ? .5 : 1)
      ear.echo = ears() < .28
      side = ears() < .76 ? 1 - side : side
      listen = 1.65 + 3.1 * ears()
    }
    for (let i = 0; i < 2; i++) {
      const e = a.pinnae[i], t = e.time += dt
      const flick = pulse(t, .073, .018, .24) - .22 * pulse(t - .18, .085, 0, .24)
      e.flick = e.strength * (flick + (e.echo ? .58 * pulse(t - .29, .06, .015, .21) : 0))
      const turn = (i ? gaze : -gaze) * .21 + .30 * e.strength * pulse(t, .14, .24, .94)
      e.swivel = damp(e.swivel, turn, 14, dt)
    }
  }

  let sniffIn = 1.25 + .34 * nose(), sniffTime = 2, strength = 0
  function scent(dt, gaze, asleep, intent, touch) {
    if ((sniffIn -= dt) <= 0) {
      sniffTime = 0
      strength = (.72 + .28 * nose()) * (asleep ? .22 : 1)
      sniffIn = 2.7 + 4.2 * nose()
    }
    const t = sniffTime += dt
    a.sniff = strength * (pulse(t, .105, .014, .31) + .74 * pulse(t - .26, .08, .04, .38))
    for (let i = 0; i < 2; i++) {
      const toward = i ? gaze : -gaze
      const brush = Math.max(0, i ? touch : -touch)
      const lift = .024 * a.chest - .053 * a.nod + (.086 + .027 * toward) * a.sniff - .10 * brush
      const sweep = .046 * a.chest - .064 * a.nod + .15 * a.sniff + .085 * toward + .09 * intent - .54 * brush
      a.whisk[i * 2] = damp(a.whisk[i * 2], sweep * a.rest, 25, dt)
      a.whisk[i * 2 + 1] = damp(a.whisk[i * 2 + 1], (lift + .024 * toward) * a.rest, 28, dt)
    }
  }

  a.step = (dt, {mode = 'menu', focus, active = false, scripted = false, intent = 0, touch = 0} = {}) => {
    const asleep = mode === 'alibi', menu = mode === 'menu', portrait = mode === 'mug'
    const free = menu || portrait
    a.rest = damp(a.rest, active ? 0 : 1, active ? 15 : 5, dt)
    breathe(dt, asleep)
    if (free) attend(dt, focus)
    blink(dt, free, !!focus, scripted || intent > 0)
    // A slow blink softens the whole face. A reflex blink hardly moves the head.
    a.nod = damp(a.nod, free && duration > .5 ? 1 - a.open : 0, 6.5, dt)
    a.soften = damp(a.soften, free ? lerp(.23, 0, Math.max(intent, a.interest)) : 0, 6, dt)
    const gaze = free ? clamp(a.x, -1, 1) * (1 - .65 * a.nod) : 0
    listenFor(dt, gaze, asleep)
    scent(dt, gaze, asleep, free ? Math.max(a.interest, intent) : 0, touch)
  }
  return a
}
