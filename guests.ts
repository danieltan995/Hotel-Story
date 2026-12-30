// Who comes to stay, what they think of it, and what they remember (priorities 1, 7 and 9).
import {
  LOYALTY,
  locations,
  stories,
  travelerById,
  travelers,
  types,
  weatherAt,
  type Traveler,
  type TypeId,
} from './content.ts'
import { kinds, type Kind } from './catalog.ts'
import { fill, loungeBonus, placed, stars, type Guest, type Hotel, type Room } from './game.ts'
import { attributes, fit, identity, themeOf } from './rooms.ts'

export type Memory = {
  visits: number
  score: number
  last: number
  stage: number
  step: number
  /** What they liked about the last good stay. */
  room?: number
  theme?: string
}
export const NEUTRAL: TypeId = 'retiree'

export const travelerOf = (g: Guest) => (g.who ? travelerById.get(g.who) : undefined)
export const typeOf = (g: Guest) => {
  const who = travelerOf(g)
  return who ? types[who.type] : undefined
}
export const stageOf = (visits: number) => LOYALTY.filter((l) => visits >= l.visits).length - 1
export const memoryOf = (h: Hotel, id: string): Memory =>
  h.guestbook[id] ?? { visits: 0, score: 0, last: 0, stage: 0, step: 0 }

/** Nightly rate for a room kind, as a percentage of the standard rate. */
export const rateOf = (h: Hotel, kind: Kind) => h.rates[kind] ?? 100
export const RATES = [60, 70, 80, 90, 100, 110, 120, 130, 140, 150, 160, 180]

/** The highest rate this traveler will pay for this room: decor, loyalty and place all raise it. */
export function affordable(h: Hotel, r: Room, who: Traveler) {
  const loyalty = stageOf(memoryOf(h, who.id).visits)
  return types[who.type].budget + Math.round(fill(r) * 50) + loyalty * 8 + locations[h.location].tolerance
}

const hash = (a: number, b: number, c: number) =>
  (Math.imul(a * 73 + b * 19 + c * 7 + 11, 2654435761) >>> 16) % 1000

/** Picks who takes a freshly made room: fit, loyalty, reputation for a style, price and a little luck. */
export function chooseTraveler(h: Hotel, r: Room) {
  const staying = new Set(h.rooms.map((o) => o.guest?.who))
  const rate = rateOf(h, r.kind)
  const known = identity(h).type
  const favored = locations[h.location].favors
  let best: Traveler | undefined,
    score = -Infinity
  travelers.forEach((who, i) => {
    if (staying.has(who.id) || affordable(h, r, who) < rate) return
    const memory = memoryOf(h, who.id)
    // A poor last stay keeps someone away for a while.
    if (memory.visits && memory.last < 40 && h.stays % 6) return
    const value =
      fit(h, r, who.type).score +
      memory.stage * 14 +
      (memory.room === r.id ? 14 : 0) +
      (memory.theme && themeOf(r).theme === memory.theme ? 10 : 0) +
      (known === who.type ? 15 : 0) +
      (favored.includes(who.type) ? 10 : 0) +
      (hash(h.stays, r.id, i) % 60)
    if (value > score) ((score = value), (best = who))
  })
  return best
}

/** Seconds a clean room waits for someone, or undefined when nobody will pay the asking rate. */
export function arrivalDelay(h: Hotel, r: Room) {
  const rate = rateOf(h, r.kind)
  const weather = weatherAt(h.last)
  const climate =
    h.location === 'cove'
      ? weather === 'clear'
        ? 0.5
        : weather === 'rain'
          ? 2
          : 1
      : weather === 'snow'
        ? 0.6
        : 1
  const pricing = Math.max(0.5, 1 + (rate - 100) / 40)
  return Math.max(1, Math.round((8 - stars(h)) * climate * pricing))
}

/** Satisfaction from 0 to 100, and where it came from. */
export function satisfaction(h: Hotel, r: Room, g: Guest) {
  const who = travelerOf(g)
  const rate = rateOf(h, r.kind)
  const fair = 100 + Math.round(fill(r) * 60)
  const parts: [string, number][] = [
    ['A roof and a bed', 50],
    ['Decor', Math.round(30 * fill(r))],
    ['Service', g.mood],
    ['Lounge', loungeBonus(h)],
    ['Found their wish', g.wished ? 10 : 0],
    ['Preferences', who ? Math.round(fit(h, r, who.type).score / 2) : 0],
    ['Cleanliness', Math.round((attributes(h, r).cleanliness - 70) / 4)],
    ['Price', rate > fair ? -Math.round((rate - fair) / 2) : Math.round((100 - Math.min(100, rate)) / 4)],
  ]
  const total = parts.reduce((n, [, v]) => n + v, 0)
  return { score: Math.max(0, Math.min(100, total)), parts: parts.filter(([, v]) => v) }
}

export type Farewell = { bonus: number; notes: string[]; friend: boolean }
/** Writes the guestbook at checkout and advances loyalty and stories. Each stage and step pays once. */
export function remember(h: Hotel, r: Room, g: Guest, score: number): Farewell {
  const who = travelerOf(g)
  const out: Farewell = { bonus: 0, notes: [], friend: false }
  if (!who) return out
  const memory = { ...memoryOf(h, who.id) }
  memory.visits++
  memory.score += score
  memory.last = score
  if (score >= 70) {
    memory.room = r.id
    memory.theme = themeOf(r).theme
  }
  // Only good stays build loyalty.
  const stage = score >= 55 ? stageOf(memory.visits) : memory.stage
  if (stage > memory.stage) {
    memory.stage = stage
    out.bonus += [0, 50, 150, 500][stage]
    out.notes.push(`💛 ${who.name} is now ${stage === 3 ? 'a Devotee' : `a ${LOYALTY[stage].name}`}`)
  }
  if (score >= 80) out.bonus += Math.round(((score - 70) / 2) * types[who.type].tip)
  out.friend = score >= 70 && (memory.stage === 3 || (who.type === 'influencer' && score >= 80))
  const story = stories.find((s) => s.who === who.id)
  const step = story?.steps[memory.step]
  if (step) {
    const { goal } = step
    const done =
      score >= goal.min &&
      (goal.type === 'stay' ||
        (goal.type === 'theme' && themeOf(r).theme === goal.theme) ||
        (goal.type === 'facility' &&
          types[who.type].facilities.some((k) => placed(h).some((o) => o.kind === k)) &&
          !!g.visited))
    if (done) {
      memory.step++
      out.bonus += step.reward
      out.notes.push(`📖 ${story!.title}: ${step.line}`)
    }
  }
  h.guestbook[who.id] = memory
  return out
}

/** The facility this traveler hopes to find, from those a hotel of this level could offer. */
export function wishOf(who: Traveler | undefined, wishes: Kind[], fallback: number) {
  const liked = who ? wishes.filter((k) => types[who.type].facilities.includes(k)) : []
  return liked.length
    ? liked[fallback % liked.length]
    : wishes.filter((k) => kinds[k].facility)[fallback % wishes.length]
}
