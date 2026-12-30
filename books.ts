// Day-by-day takings and demand, so pricing choices can be judged (priority 9).
import { DAY_CYCLE, travelers, weatherAt } from './content.ts'
import { kinds, type Kind } from './catalog.ts'
import { guestRooms, type Hotel, type Room } from './game.ts'
import { affordable, arrivalDelay, rateOf, RATES } from './guests.ts'

export type Day = {
  day: number
  stays: number
  lodging: number
  facility: number
  tips: number
  wages: number
  shift: number
  satisfaction: number
  /** Room-seconds open for business, and those with a guest in them. */
  open: number
  used: number
}
export const DAYS_KEPT = 7

/** Today's page of the books, starting a fresh one each game day. */
export function book(h: Hotel): Day {
  const day = Math.floor(h.last / DAY_CYCLE)
  let page = h.books[h.books.length - 1]
  if (!page || page.day !== day) {
    page = {
      day,
      stays: 0,
      lodging: 0,
      facility: 0,
      tips: 0,
      wages: 0,
      shift: 0,
      satisfaction: 0,
      open: 0,
      used: 0,
    }
    h.books = [...h.books, page].slice(-DAYS_KEPT)
  }
  return page
}

export function totals(h: Hotel) {
  const sum = h.books.reduce(
    (t, d) => {
      for (const key of Object.keys(t) as (keyof typeof t)[]) t[key] += d[key]
      return t
    },
    { stays: 0, lodging: 0, facility: 0, tips: 0, wages: 0, shift: 0, satisfaction: 0, open: 0, used: 0 },
  )
  const revenue = sum.lodging + sum.facility + sum.tips
  const expenses = sum.wages + sum.shift
  return {
    ...sum,
    revenue,
    expenses,
    profit: revenue - expenses,
    occupancy: sum.open ? Math.round((sum.used * 100) / sum.open) : 0,
    averageRate: sum.stays ? Math.round(sum.lodging / sum.stays) : 0,
    mood: sum.stays ? Math.round(sum.satisfaction / sum.stays) : 0,
  }
}

/** How many travelers would pay the current rate for each kind of guest room, and how soon one arrives. */
export function demand(h: Hotel) {
  const byKind = new Map<Kind, Room[]>()
  for (const r of guestRooms(h)) byKind.set(r.kind, [...(byKind.get(r.kind) ?? []), r])
  return [...byKind].map(([kind, rooms]) => ({
    kind,
    name: kinds[kind].name,
    rooms: rooms.length,
    rate: rateOf(h, kind),
    willing: Math.round(
      rooms.reduce((n, r) => n + travelers.filter((t) => affordable(h, r, t) >= rateOf(h, kind)).length, 0) /
        rooms.length,
    ),
    of: travelers.length,
    wait: arrivalDelay(h, rooms[0]),
    weather: weatherAt(h.last),
  }))
}

export function setRate(h: Hotel, kind: Kind, value: number): string | undefined {
  if (!Object.hasOwn(kinds, kind) || !kinds[kind].sleeps) return 'Only guest rooms have nightly rates'
  if (!RATES.includes(value)) return 'Choose one of the listed rates'
  h.rates[kind] = value
}
