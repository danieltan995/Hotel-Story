// Small animated props and poses that show what a character is actually doing (priority 4).
import type { Graphics } from 'pixi.js'
import type { Kind, Role } from './game'

export type Act =
  | 'sleep'
  | 'eat'
  | 'exercise'
  | 'swim'
  | 'watch'
  | 'play'
  | 'scrub'
  | 'repair'
  | 'study'
  | 'cook'
  | 'mix'
  | 'luggage'
  | 'tray'

export const facilityAct: Partial<Record<Kind, Act>> = {
  cafe: 'eat',
  bistro: 'eat',
  bar: 'eat',
  gym: 'exercise',
  pool: 'swim',
  cinema: 'watch',
  arcade: 'play',
}
/** What a facility worker does while nobody has sent them elsewhere. */
export const dutyAct: Partial<Record<Role, Act>> = {
  server: 'tray',
  chef: 'cook',
  bartender: 'mix',
  trainer: 'exercise',
  host: 'play',
}

/** How the body moves for an action: offsets and turn, in scene units. */
export function pose(act: Act | undefined, t: number) {
  if (act === 'sleep') return { x: 0, y: -37, turn: -Math.PI / 2, squash: 1 }
  if (act === 'swim') return { x: Math.sin(t * 1.4) * 16, y: 20 + Math.sin(t * 3) * 2, turn: 0, squash: 1 }
  if (act === 'watch') return { x: 0, y: 6, turn: 0, squash: 0.9 }
  if (act === 'exercise') return { x: 0, y: 0, turn: 0, squash: 1 - Math.max(0, Math.sin(t * 4)) * 0.1 }
  if (act === 'play') return { x: Math.sin(t * 6) * 2.5, y: 0, turn: Math.sin(t * 6) * 0.06, squash: 1 }
  if (act === 'eat') return { x: 0, y: 0, turn: Math.max(0, Math.sin(t * 2.2)) * 0.07, squash: 1 }
  if (act === 'scrub') return { x: Math.sin(t * 7) * 3, y: 0, turn: Math.sin(t * 7) * 0.05, squash: 0.95 }
  return { x: 0, y: 0, turn: 0, squash: 1 }
}

const wood = '#8a5a44',
  cream = '#fff3dc'

/** Draws the prop around a character whose feet are at 0,0 and who faces `side` (1 right, -1 left). */
export function drawProp(g: Graphics, act: Act | undefined, t: number, side: number) {
  g.clear()
  if (!act) return
  const swing = Math.sin(t * 7)
  if (act === 'luggage') {
    const x = -side * 24
    g.moveTo(x - 4, -24)
      .lineTo(x - 4, -34)
      .lineTo(x + 5, -34)
      .lineTo(x + 5, -24)
      .stroke({ width: 2.5, color: wood })
      .roundRect(x - 10, -26, 20, 24, 5)
      .fill('#2b7894')
      .stroke({ width: 2, color: '#1d5468' })
      .roundRect(x - 7, -22, 14, 3, 1.5)
      .fill({ color: cream, alpha: 0.6 })
      .circle(x - 6, -1, 3)
      .circle(x + 6, -1, 3)
      .fill(wood)
  } else if (act === 'tray') {
    const x = side * 20
    g.roundRect(x - 13, -28, 26, 4, 2)
      .fill('#c9a15c')
      .roundRect(x - 7, -37, 9, 9, 2)
      .fill(cream)
      .circle(x + 7, -32, 4)
      .fill('#e59a6a')
  } else if (act === 'eat') {
    const lift = Math.max(0, Math.sin(t * 2.2)) * 14
    g.roundRect(side * 12 - 5, -28 - lift, 10, 10, 3)
      .fill(cream)
      .stroke({ width: 1.5, color: wood })
      .circle(side * 12, -34 - lift - (t % 1) * 6, 2)
      .fill({ color: '#ffffff', alpha: 0.7 })
  } else if (act === 'exercise') {
    const y = -44 - Math.max(0, Math.sin(t * 4)) * 22
    g.roundRect(-22, y - 2, 44, 4, 2)
      .fill('#6e6a76')
      .roundRect(-27, y - 9, 8, 18, 3)
      .roundRect(19, y - 9, 8, 18, 3)
      .fill('#46505e')
  } else if (act === 'swim') {
    g.ellipse(0, -22, 27, 9)
      .fill({ color: '#63c3da', alpha: 0.96 })
      .ellipse(Math.sin(t * 3) * 6, -24, 34, 4)
      .stroke({ width: 2, color: '#d9f6fa' })
      .roundRect(-27, -22, 54, 16, 8)
      .fill({ color: '#4fb3c9', alpha: 0.96 })
  } else if (act === 'watch') {
    g.poly([side * 8, -26, side * 24, -26, side * 21, -10, side * 11, -10])
      .fill('#d4574e')
      .circle(side * 12, -28, 4)
      .circle(side * 18, -30, 4)
      .circle(side * 22, -27, 3.5)
      .fill('#ffe3a6')
  } else if (act === 'play') {
    const n = Math.floor(t * 3) % 3
    g.star(-18 + n * 18, -66 - n * 3, 4, 7, 3)
      .fill('#ffd35c')
      .roundRect(side * 8 - 8, -28, 16, 8, 4)
      .fill('#46505e')
      .circle(side * 8 + 4, -24, 2)
      .fill('#f08f7c')
  } else if (act === 'scrub') {
    const x = side * (18 + swing * 7)
    g.moveTo(side * 9, -34)
      .lineTo(x, -5)
      .stroke({ width: 3.5, color: wood })
      .roundRect(x - 10, -7, 20, 7, 3)
      .fill(cream)
      .circle(x + swing * 12, -10, 2.5)
      .circle(x - swing * 9, -16, 2)
      .fill({ color: '#d9f6fa', alpha: 0.9 })
  } else if (act === 'repair') {
    const angle = Math.sin(t * 8) * 0.5 - 0.8
    const x = side * 16,
      y = -30
    const tip = [x + Math.cos(angle) * 18 * side, y + Math.sin(angle) * 18]
    g.moveTo(x, y)
      .lineTo(tip[0], tip[1])
      .stroke({ width: 5, color: '#8f969c', cap: 'round' })
      .circle(tip[0], tip[1], 6)
      .stroke({ width: 3.5, color: '#8f969c' })
  } else if (act === 'study') {
    g.roundRect(-14, -34, 13, 18, 2)
      .roundRect(1, -34, 13, 18, 2)
      .fill(cream)
      .stroke({ width: 2, color: '#34507a' })
  } else if (act === 'cook') {
    const x = side * 20
    g.roundRect(x - 11, -26, 22, 8, 3)
      .fill('#57545e')
      .moveTo(x + side * 10, -23)
      .lineTo(x + side * 21, -25)
      .stroke({ width: 3, color: '#57545e' })
    for (let i = 0; i < 3; i++) {
      const rise = (t * 14 + i * 9) % 24
      g.circle(x - 6 + i * 6, -30 - rise, 3 + rise / 9).fill({ color: '#ffffff', alpha: 0.55 - rise / 50 })
    }
  } else if (act === 'mix') {
    const y = -34 + Math.sin(t * 12) * 5
    g.roundRect(side * 16 - 5, y - 9, 10, 18, 4)
      .fill('#c9d3d8')
      .stroke({ width: 1.5, color: '#6e6a76' })
  }
}

/** A sleeper's blanket, drawn over their middle. */
export function drawBlanket(g: Graphics) {
  g.roundRect(-46, -52, 40, 30, 11)
    .fill('#7fc0d0')
    .stroke({ width: 2, color: '#4f93a6' })
    .roundRect(-14, -50, 7, 26, 3)
    .fill(cream)
}
