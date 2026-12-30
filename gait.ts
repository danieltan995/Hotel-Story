// A planted-foot walk: one foot stays exactly where it is while the other steps past it.
import type { Graphics } from 'pixi.js'

export type Foot = { x: number; y: number; lift: number }
type Point = { x: number; y: number }
export type Gait = {
  feet: [Foot, Foot]
  at: Point
  walking: boolean
  swing: 0 | 1
  from: Point
  travelled: number
  /** Ground the body covers during the current step, and the distance between the feet it aims for. */
  length: number
  stride: number
  steps: number
  /** Fades the sway in and out. */
  weight: number
  /** A foot being brought home after stopping. */
  settle: { foot: 0 | 1; from: Point; t: number } | null
}

const planted = (x: number, y: number): Foot => ({ x, y, lift: 0 })
export const createGait = (x: number, y: number): Gait => ({
  feet: [planted(x, y), planted(x, y)],
  at: { x, y },
  walking: false,
  swing: 0,
  from: { x, y },
  travelled: 0,
  length: 1,
  stride: 1,
  steps: 0,
  weight: 0,
  settle: null,
})

const strideFor = (speed: number, size: number) => Math.max(11, Math.min(19, speed * 0.1)) * size
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/** Advances the feet for a body that is now at x, y. */
export function stepGait(g: Gait, x: number, y: number, dt: number, size = 1) {
  const dx = x - g.at.x,
    dy = y - g.at.y,
    moved = Math.hypot(dx, dy)
  if (moved > 45) return Object.assign(g, createGait(x, y)) // put somewhere else, not walked there
  g.at = { x, y }
  g.weight = Math.max(0, Math.min(1, g.weight + (moved > 0.05 ? dt : -dt) * 6))
  if (moved > 0.05) {
    const ux = dx / moved,
      uy = dy / moved
    const stride = strideFor(moved / Math.max(dt, 0.001), size)
    if (!g.walking) {
      // Set off with a foot still in the air if there is one, else whichever is further back.
      // The first step is a half step.
      g.swing = g.feet[0].lift
        ? 0
        : g.feet[1].lift
          ? 1
          : g.feet[0].x * ux + g.feet[0].y * uy <= g.feet[1].x * ux + g.feet[1].y * uy
            ? 0
            : 1
      Object.assign(g, { walking: true, settle: null, travelled: 0, stride, length: stride / 2 })
      g.from = { x: g.feet[g.swing].x, y: g.feet[g.swing].y }
    }
    g.travelled += moved
    const u = Math.min(1, g.travelled / g.length)
    const ahead = g.length - Math.min(g.travelled, g.length) + g.stride / 2
    const foot = g.feet[g.swing]
    foot.x = lerp(g.from.x, x + ux * ahead, u)
    foot.y = lerp(g.from.y, y + uy * ahead, u)
    foot.lift = u < 1 ? Math.sin(Math.PI * u) * 3 * size : 0
    const other = g.feet[1 - g.swing]
    // Swap feet when the step lands, or early if the planted one is being left behind.
    if (u >= 1 || Math.hypot(other.x - x, other.y - y) > g.stride * 0.65) {
      foot.lift = 0
      g.swing = g.swing ? 0 : 1
      g.from = { ...g.feet[g.swing] }
      Object.assign(g, { travelled: 0, stride, length: stride, steps: g.steps + 1 })
    }
    return g
  }
  if (g.walking) {
    g.walking = false
    // A foot caught in the air comes down first.
    const foot = g.feet[g.swing]
    if (foot.lift) g.settle = { foot: g.swing, from: { ...foot }, t: 0 }
  }
  if (!g.settle) {
    const away = g.feet.map((f) => Math.hypot(f.x - x, f.y - y))
    const far = away[0] >= away[1] ? 0 : 1
    if (away[far] > 0.5) g.settle = { foot: far, from: { ...g.feet[far] }, t: 0 }
  }
  if (g.settle) {
    const s = g.settle
    s.t = Math.min(1, s.t + dt / 0.13)
    const foot = g.feet[s.foot]
    foot.x = lerp(s.from.x, x, s.t)
    foot.y = lerp(s.from.y, y, s.t)
    foot.lift = s.t < 1 ? Math.sin(Math.PI * s.t) * 2 * size : 0
    if (s.t === 1) g.settle = null
  }
  return g
}

/** Side to side over the standing foot, alternating each step: -1 to 1, with no vertical part. */
export const sway = (g: Gait) =>
  Math.sin(Math.PI * (g.steps + Math.min(1, g.travelled / g.length))) * g.weight

export type Legs = { trousers: string; shoes: string }

/** Draws shadow, legs and shoes. `origin` is where the gait's 0,0 sits on screen. */
export function drawLegs(
  g: Graphics,
  gait: Gait,
  origin: Point,
  hip: Point,
  legs: Legs,
  facing: number,
  size = 1,
) {
  g.clear()
    .ellipse(origin.x + gait.at.x, origin.y + gait.at.y - 2 * size, 11 * size, 2.6 * size)
    .fill({ color: '#3a1c14', alpha: 0.22 })
  gait.feet.forEach((foot, i) => {
    const side = (i ? 3.1 : -3.1) * size
    const x = origin.x + foot.x + side,
      y = origin.y + foot.y - foot.lift - 3 * size
    g.moveTo(hip.x + side, hip.y)
      .lineTo(x, y - size)
      .stroke({ width: 5.4 * size, color: legs.trousers, cap: 'round' })
      .ellipse(x + facing * 1.2 * size, y, 4 * size, 2.5 * size)
      .fill(legs.shoes)
      .stroke({ width: 0.8 * size, color: '#5a3c30' })
  })
}
