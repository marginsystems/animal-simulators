// How sharp the picture can be. It gives up sharpness only when that makes the game run better, and it
// takes it back when things are calm: some screens are held at 30 frames a second by the phone, and one
// slow moment says nothing about the next. A little too slow goes down in small steps. Far too slow goes
// down at once, by as much as the numbers say: nobody waits a minute for a game to get smooth.
export const LEAST = .5, LONGEST = 1000 // the usual limit; a frame counts for this much at most (ms), because after a tab switch it can be hours
const LAST = .35, STEP = .1, SLOW = 21, FAR = 45, GOAL = 24, SETTLE = 12, LOOK = 45, CALM = 600, SOON = 120, REST = 180000 // ms, frames, and ms again for the rest
export function createPace() {
  let quality = 1, before = 1, from = 1, base = 0, usual = 16.7, rest = 0, stuck = 0, tired = 1, slow = 0, calm = 0, patience = CALM, soon = false
  let was = 0, watch = 0, rising = false, jumped = false, seen = 0, time = 0, sum = 0, top = 0, second = 0, heavy = 0, load = 0, at = 0, full = 0
  const last = new Float64Array(8), sorted = new Float64Array(8)
  const set = q => { before = quality; quality = Math.round(Math.min(1, Math.max(LAST, q)) * 20) / 20; watch = 2; seen = time = sum = top = second = slow = calm = heavy = load = full = 0 }
  // What a frame takes when the device is far too slow, otherwise 0. Then even the short frames are long. With hitches only some are.
  // Eight frames have to agree, or five when they take almost half a second each: that is a browser without a graphics card.
  const crawl = ms => {
    last[at = (at + 1) % 8] = ms; full++; let a = 1e9, b = 1e9; for (let i = 0; i < 5; i++) { const v = last[(at + 8 - i) % 8]; if (v < a) { b = a; a = v } else if (v < b) b = v }
    if (full >= 5 && b > 400) { heavy = 9; return b }
    if (full < 8) return 0; sorted.set(last); sorted.sort(); return sorted[1] > FAR ? (sorted[1] + sorted[2] + sorted[3] + sorted[4] + sorted[5]) / 5 : 0
  }
  const giveUp = () => { const q = from; stuck = base; base = 0; rest = REST * tired; tired = Math.min(8, tired * 2); set(q); watch = 0 } // no faster with far fewer pixels: it is something else
  // Perhaps that something else was only the start of the game. When frames take clearly less or more than then, it may look again.
  const rested = ms => { rest = Math.max(0, rest - ms); if (rest && (usual < stuck * .75 || usual > stuck * 2)) { rest = 0; tired = 1 } }
  // Takes the length of one frame, gives back how sharp to draw, .35 to 1.
  const pace = ms => {
    // One long frame says nothing. After another long one it is how slow this machine is, and then only its true length shows whether fewer pixels help.
    const most = was > LONGEST ? 5 * LONGEST : LONGEST; was = ms; ms = Math.min(ms, most)
    if (watch) { // just changed: the first frames do not count, then it looks whether it helped
      seen++; time += ms
      if (watch === 2) { if (seen >= SETTLE || time > 350) { watch = 1; seen = time = 0 } return quality }
      sum += ms; if (ms > top) { second = top; top = ms } else if (ms > second) second = ms
      if (seen < LOOK && (time < 900 || seen < 5)) return quality
      const now = usual = (sum - top - second) / (seen - 2); watch = 0
      if (rising) { rising = false; base = 0; if (now > SLOW) { patience = Math.min(14400, patience * (soon ? 4 : 2)); soon = false; set(before) } }
      else if (base && now < base - .3 * (base - base * (quality / from) ** 2)) { base = now; from = quality } // it helped
      else if (base && (jumped ? quality <= LEAST : from - quality > STEP * 2.5)) giveUp()
      else if (base && jumped) set(LEAST) // a screen can hide a small gain, so it looks once more at the least
      return quality
    }
    usual += (ms - usual) * .05; slow = ms > SLOW ? slow + 1 : Math.max(0, slow - 1); calm = slow ? 0 : calm + 1; if (rest) rested(ms)
    const typ = crawl(ms); if (typ) { heavy++; load += ms } else heavy = load = 0
    if (heavy > 3 && load > 400 && !rest && quality > LAST) {
      const q = quality * Math.sqrt(GOAL / typ); base = typ; from = quality; jumped = soon = true; patience = SOON
      set(q >= LEAST ? Math.min(q, quality - STEP) : quality > LEAST && typ * (LEAST / quality) ** 2 < FAR ? LEAST : LAST)
    } else if (slow > 45 && !rest && quality > LEAST) { if (!base) { base = usual; from = quality; jumped = false } set(Math.max(LEAST, quality - STEP)) }
    else if (calm > patience && quality < 1) { base = 0; rising = true; set(quality + (soon ? Math.max(STEP, (1 - quality) / 2) : STEP)) }
    else if (calm > 120) base = 0
    return quality
  }
  // The game calls this when the picture itself has become much heavier or lighter, for instance when the room appears around
  // an animal that stood alone. Frames from before then say nothing about whether fewer pixels help, so it compares afresh.
  pace.anew = () => { watch = seen = time = sum = top = second = slow = calm = heavy = load = full = base = rest = 0; rising = jumped = false; tired = 1 }
  return pace
}
