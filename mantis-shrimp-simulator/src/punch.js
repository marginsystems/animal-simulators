// One strike, worked out step by step in millionths of a second. The spring, the club and the bubble are simple models
// whose few constants were set so that a full strike lands inside what was measured on this species:
// 14 to 23 m/s, 400 to 1,501 N for the club, up to 504 N for the bubble, 390 to 480 microseconds between the two
// (Patek and Caldwell 2005; Patek, Nowroozi, Baio, Caldwell and Summers 2007). See README.md.
const ARM = .031 // metres from the wrist to the heel of the club
const I = 1.0e-6 // moment of inertia of the club with the water it drags along, kg m2
const WATER = 1025, PRESSURE = 101325 + 1025 * 9.81 * .2, VAPOUR = 3170
// `cocked` is 0 to 1, how far the spring was bent. `fed` adds muscle. `hard` is the target, 1 for glass.
export function strike(cocked, fed = 0, hard = 1) {
  const energy = (.10 + .55 * cocked ** 1.4) * (1 + .06 * fed), bend = 1.15, stiff = 2 * energy / bend ** 2 // joules in the spring
  let turn = 0, spin = 0, t = 0, top = 0; const dt = 1e-6, sweep = .62, latch = 9e-4
  while (turn < sweep && t < .02) { // the latch slides away over .9 ms, so the push comes on softly
    const open = Math.min(1, t / latch), push = stiff * Math.max(0, bend - turn) * open * open, drag = .5 * WATER * 0.6e-4 * 1.1 * (spin * ARM) ** 2 * ARM, a = (push - drag) / I
    spin += a * dt; turn += spin * dt; t += dt; top = Math.max(top, a * ARM)
  }
  const speed = spin * ARM, force = 64.5 * speed * (.72 + .28 * hard)
  // Behind the club the water cannot follow and tears. Rayleigh 1917: an empty bubble falls shut in .915 R sqrt(rho / p).
  const radius = 1.32e-4 * speed * (speed > 9 ? 1 : .4), shut = .915 * radius * Math.sqrt(WATER / (PRESSURE - VAPOUR)), gap = 1.55 * shut, second = force * .335 * Math.min(1, (radius / .003) ** 2)
  return {speed, kmh: speed * 3.6, g: top / 9.81, force, second, gap, flight: t, radius}
}
