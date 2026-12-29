// Regression weights distilled from the tracked cats. The speed / phase
// features here match the two design matrices used by the offline fit.
import weights from './model.json' with {type: 'json'}
const clamp = (v, a, b) => Math.max(a, Math.min(v, b))
const smooth = x => x * x * (3 - 2 * x)
const tau = Math.PI * 2

export function createPredictor() {
  const output = new Float64Array(weights.walk[0].length)
  const wave = new Float64Array(7)
  function accumulate(row, weight) {
    for (let k = 0; k < output.length; k++) output[k] += row[k] * weight
  }
  return function predict(speed, cycle, event) {
    const s = clamp(speed / 1.25, 0, 1), a = cycle * tau
    const jumping = event != null
    const mix = jumping ? smooth(clamp(Math.min(event / .16, (1 - event) / .22), 0, 1)) : 0
    output.fill(0)
    wave[0] = 1
    wave[1] = s
    wave[2] = s * s
    for (let h = 1; h <= 2; h++) {
      wave[2*h+1] = s * Math.sin(h * a)
      wave[2*h+2] = s * Math.cos(h * a)
    }
    for (let i = 0; i < wave.length; i++) accumulate(weights.walk[i], wave[i] * (1 - mix))
    if (mix) weights.jump.forEach((row, i) => {
      const r = (event - .1 * i) / .092
      accumulate(row, mix * Math.exp(-.5 * r * r))
    })
    // Pelvis, chest, back arch, head pitch, lift, then 11 pairs of
    // cosines and sines. Use the result before the next call.
    return output
  }
}

export function jumpPhase(g) {
  if (g.launch) return .30 * g.launch.at / g.launch.time
  if (g.air) return .30 + .38 * clamp(g.air.at / (g.air.time || .38), 0, 1)
  if (g.landing) return .68 + .32 * g.landing.at / g.landing.duration
  return null
}
