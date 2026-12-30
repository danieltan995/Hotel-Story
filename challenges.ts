// Design briefs with a budget and a theme, paid out once (priority 6).
import {
  challenges,
  THEMES,
  bedStyle,
  floorStyle,
  furnitureStyle,
  pictureStyle,
  wallStyle,
  type Challenge,
} from './content.ts'
import { beds, floors, furniture, pictures, walls } from './catalog.ts'
import { earn, level, note, placed, type Hotel, type Room } from './game.ts'
import { attributes } from './rooms.ts'

export const challengeById = (id: string) => challenges.find((c) => c.id === id)

/** What the decor in a room would cost to buy; earned pieces count for nothing. */
export const decorValue = (r: Room) =>
  r.items.reduce<number>((n, i) => n + (i === null ? 0 : furniture[i].cost), 0) +
  (r.bed ? beds[r.bed].cost : 0) +
  (r.picture ? pictures[r.picture].cost : 0) +
  walls[r.wall].cost +
  floors[r.floor].cost

export const themePieces = (r: Room, theme: (typeof THEMES)[number]) =>
  [
    ...r.items.map((i) => (i === null ? undefined : furnitureStyle[i])),
    r.bed ? bedStyle[r.bed] : undefined,
    r.picture ? pictureStyle[r.picture] : undefined,
    r.wall ? wallStyle[r.wall] : undefined,
    r.floor ? floorStyle[r.floor] : undefined,
  ].filter((s) => s?.theme === theme).length

export function progress(h: Hotel, c: Challenge, r: Room) {
  const values = attributes(h, r)
  const count = themePieces(r, c.theme)
  const value = decorValue(r)
  return [
    { text: `${c.pieces} ${c.theme} pieces (${count})`, done: count >= c.pieces },
    ...Object.entries(c.min).map(([name, min]) => ({
      text: `${name} ${min}+ (${values[name as keyof typeof values]})`,
      done: values[name as keyof typeof values] >= min,
    })),
    { text: `Decor worth ${c.budget} or less (${value})`, done: value <= c.budget },
  ]
}

export type ChallengeChoice = 'start' | 'claim' | 'abandon'
export function actChallenge(
  h: Hotel,
  choice: ChallengeChoice,
  id?: string,
  roomId?: number,
): string | undefined {
  if (choice === 'start') {
    const c = challengeById(id ?? '')
    if (!c) return 'Unknown challenge'
    if (h.completed.includes(c.id)) return 'Already completed'
    if (level(h) < c.level) return `Unlocks at level ${c.level}`
    const r = placed(h, c.room).find((r) => r.id === roomId)
    if (!r) return 'Choose a suitable room'
    h.design = { id: c.id, room: r.id }
    return
  }
  if (choice === 'abandon') {
    h.design = null
    return
  }
  if (choice !== 'claim') return 'Unknown choice'
  const c = h.design && challengeById(h.design.id)
  const r = h.design && placed(h).find((r) => r.id === h.design!.room)
  if (!c || !r) return 'No challenge in progress'
  if (h.completed.includes(c.id)) return 'Already completed'
  if (!progress(h, c, r).every((s) => s.done)) return 'The brief is not met yet'
  h.completed.push(c.id)
  h.design = null
  earn(h, c.reward, 'gifts')
  h.xp += 30
  if (c.item !== undefined) h.stock[c.item]++
  note(h, r.id, `${c.name} complete  +${c.reward}`)
}
