// How far the start has come, for the line in the button's place. Each step has its share of the line.
const STEPS = [['cat', 10], ['cat shaders', 5], ['awake', 15], ['player', 20], ['room shaders', 32], ['room', 8], ['dog', 10]]
const SUM = STEPS.reduce((n, [, share]) => n + share, 0)

// `at(step, part)` tells that a step is `part` (0 to 1) done. Steps before it count as done, and the line never goes back.
export function createProgress(tell) {
  let shown = -1
  return {
    at(step, part = 1) {
      const i = STEPS.findIndex(([name]) => name === step)
      if (i < 0) throw new Error(`No such step: ${step}`)
      let n = 0
      for (let k = 0; k < i; k++) n += STEPS[k][1]
      const now = Math.floor((n + STEPS[i][1] * Math.min(1, Math.max(0, part))) / SUM * 100)
      if (now > shown) tell(shown = now)
    },
  }
}
