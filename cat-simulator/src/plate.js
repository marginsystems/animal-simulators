// The turned profile of the china, in metres from the foot. The broad
// well holds four 54 mm biscuits with a narrow gap between neighbours.
export const WELL = .0075, RIM = .0885
export const china = [[0, 0], [.050, 0], [.055, .003], [.067, .004], [.088, .016],
  [.087, .019], [.067, WELL], [0, WELL]]
export const stripe = [[.0868, .0165], [RIM, .0175], [.0868, .0195]]

// Signed distance to the dish in a radial section. Ignore the axis of
// revolution, which isn't an exposed edge. Return an outward unit normal.
const outline = [...china.slice(0, 5), ...stripe.slice(1), ...china.slice(6)]
export function dishDistance(p, half, normal) {
  const r = Math.hypot(p.x, p.z), y = p.y + half
  if (r < .04) {
    const up = y > WELL / 2
    normal.set(0, up ? 1 : -1, 0)
    return up ? y - WELL : -y
  }
  let best = Infinity, dr, dy, inside = false
  for (let i = 1; i < outline.length; i++) {
    const [x0, y0] = outline[i - 1], [x1, y1] = outline[i]
    const dx = x1 - x0, h = y1 - y0
    if ((y0 > y) !== (y1 > y) && r < x0 + (y - y0) * dx / h) inside = !inside
    const t = Math.max(0, Math.min(1, ((r - x0) * dx + (y - y0) * h) / (dx * dx + h * h)))
    const a = r - (x0 + dx * t), b = y - (y0 + h * t), d = a * a + b * b
    if (d < best) {
      best = d
      dr = a
      dy = b
    }
  }
  const gap = Math.sqrt(best) * (inside ? -1 : 1)
  if (best < 1e-20) normal.set(0, y > .005 ? 1 : -1, 0)
  else normal.set(p.x * dr / r, dy, p.z * dr / r).divideScalar(gap)
  return gap
}
