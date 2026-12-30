// Optional hands-on jobs (priority 8). The puzzle lives in the save and the server checks the answer.
import { ingredients, recipes } from './content.ts'
import { earn, guestRooms, note, placed, type Hotel } from './game.ts'

export type GameKind = 'coffee' | 'repair' | 'luggage'
export type Puzzle = { game: GameKind; seed: number; room: number }
export const COOLDOWN: Record<GameKind, number> = { coffee: 90, repair: 0, luggage: 120 }
export const PRIZE: Record<GameKind, number> = { coffee: 40, repair: 40, luggage: 30 }
export const VALVES = 4
export const TAGS = ['Red', 'Blue', 'Green', 'Gold']

const roll = (seed: number, i: number, n: number) => (Math.imul(seed + i * 977 + 13, 2654435761) >>> 16) % n

export const recipeOf = (p: Puzzle) => recipes[roll(p.seed, 0, recipes.length)]
/** What the player has to tap, in order. */
export function solution(p: Puzzle): number[] {
  if (p.game === 'coffee') return recipeOf(p).steps.map((s) => ingredients.indexOf(s))
  if (p.game === 'repair') return Array.from({ length: 4 }, (_, i) => roll(p.seed, i, VALVES))
  const order = TAGS.map((_, i) => i)
  for (let i = order.length - 1; i > 0; i--) {
    const j = roll(p.seed, i, i + 1)
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  return order
}

export function startError(h: Hotel, game: GameKind, room = 0) {
  if (!Object.hasOwn(COOLDOWN, game)) return 'Unknown game'
  if (h.cooldowns[game]) return `Ready again in ${h.cooldowns[game]}s`
  if (game === 'coffee' && !placed(h, 'cafe').length) return 'Build a Café first'
  if (game === 'repair' && !guestRooms(h).some((r) => r.id === room && r.fault))
    return 'Nothing is broken there'
  if (game === 'luggage' && !guestRooms(h).some((r) => r.guest)) return 'No luggage without guests'
}

export function startPuzzle(h: Hotel, game: GameKind, room = 0): string | undefined {
  const error = startError(h, game, room)
  if (error) return error
  h.puzzle = { game, room, seed: h.clock * 31 + h.stays * 7 + ++h.puzzles }
}

export function solvePuzzle(h: Hotel, answer: unknown): string | undefined {
  const p = h.puzzle
  if (!p) return 'No job in hand'
  // One try each: the puzzle is gone before anything is paid.
  h.puzzle = null
  h.cooldowns[p.game] = COOLDOWN[p.game]
  const want = solution(p)
  const right =
    Array.isArray(answer) && answer.length === want.length && want.every((v, i) => answer[i] === v)
  const lobby = placed(h, 'lobby')[0]
  if (!right) {
    note(
      h,
      lobby.id,
      p.game === 'coffee' ? 'Not quite the recipe' : p.game === 'repair' ? 'Still leaking' : 'Wrong bag!',
    )
    return
  }
  if (p.game === 'repair') {
    const r = guestRooms(h).find((r) => r.id === p.room && r.fault)
    if (!r) return 'Someone already fixed it'
    r.fault = 0
    r.patched = false
    earn(h, PRIZE.repair, 'gifts')
    note(h, r.id, `You fixed room ${r.no}  +${PRIZE.repair}`)
    return
  }
  const staying = guestRooms(h).find((r) => r.guest)
  if (staying) staying.guest!.mood += p.game === 'coffee' ? 8 : 6
  earn(h, PRIZE[p.game], 'tips')
  if (p.game === 'coffee') {
    const recipe = recipeOf(p)
    h.recipes[recipe.id] = (h.recipes[recipe.id] ?? 0) + 1
    note(h, placed(h, 'cafe')[0]?.id ?? lobby.id, `${recipe.name} served  +${PRIZE.coffee}`)
  } else note(h, lobby.id, `Every bag found its owner  +${PRIZE.luggage}`)
}
