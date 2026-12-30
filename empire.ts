// Several hotels, one player (priorities 13 and 14). The active hotel is the save itself; the others are
// parked beside it. A parked hotel with a manager keeps earning; one without waits exactly as you left it.
import { locations, travelers, type LocationId } from './content.ts'
import { kinds, roles, type Role } from './catalog.ts'
import {
  earn,
  facilities,
  guestRooms,
  hotel,
  level,
  note,
  placed,
  shiftCost,
  spend,
  stayPay,
  type Hotel,
  type Room,
  type Staff,
} from './game.ts'
import { affordable, rateOf } from './guests.ts'

/** Everything that belongs to one building. Anything not listed here follows the player. */
export const PROPERTY_KEYS = [
  'name',
  'uniform',
  'cash',
  'cells',
  'rooms',
  'nextId',
  'staff',
  'visitors',
  'nextVisitor',
  'stock',
  'bedStock',
  'pictureStock',
  'owned',
  'carry',
  'shift',
  'mascot',
  'rep',
  'served',
  'missed',
  'welcomeWait',
  'treatWait',
  'arrivals',
  'stays',
  'lodging',
  'cafe',
  'tips',
  'gifts',
  'sold',
  'wages',
  'purchases',
  'shiftSpend',
  'seconds',
  'notes',
  'noteN',
  'rates',
  'offer',
  'booking',
  'eventResult',
  'design',
  'books',
  'puzzle',
  'reviews',
  'transfers',
  'empire',
] as const
export type Property = Pick<Hotel, (typeof PROPERTY_KEYS)[number]>
/** Managed earnings build up for at most this long between collections. */
export const MANAGED_CAP = 24 * 3600

const take = (h: Hotel | Property) =>
  Object.fromEntries(PROPERTY_KEYS.map((key) => [key, h[key]])) as unknown as Property
/** The save as it would be if this parked hotel were the active one. */
export const viewOf = (h: Hotel, id: LocationId): Hotel =>
  id === h.location ? h : { ...h, ...h.properties[id]!, location: id }

export const owned = (h: Hotel) => [h.location, ...(Object.keys(h.properties) as LocationId[])]

const crews: Record<Exclude<LocationId, 'lodge'>, string[]> = {
  cove: ['Marlow', 'Shelly', 'Reed'],
  city: ['Indigo', 'Sterling', 'Vesper'],
}

/** A small working hotel to start a new place with. */
function founded(h: Hotel, id: Exclude<LocationId, 'lodge'>): Property {
  const fresh = hotel(h.last)
  const left = id === 'city' ? 0 : 1
  const rooms = fresh.rooms
    .filter((r) => r.no !== 103)
    .map((r) => ({ ...r, x: r.x - 1 + left, guest: null, dirty: false }))
  return {
    ...take(fresh),
    name: id === 'cove' ? 'Haven Cove' : 'Haven Towers',
    cash: locations[id].funds,
    // The starting purse comes with the purchase, so the books still balance.
    transfers: locations[id].funds - fresh.cash,
    cells: fresh.cells
      .filter((c) => c !== '3,1')
      .map((c) => `${+c.split(',')[0] - 1 + left},${c.split(',')[1]}`),
    rooms,
    staff: fresh.staff.map((s, i) => ({ ...s, name: crews[id][i], at: { ...s.at, x: s.at.x - 1 + left } })),
  }
}

export function acquireError(h: Hotel, id: LocationId) {
  const place = locations[id]
  if (!place || !Object.hasOwn(locations, id)) return 'Unknown place'
  if (owned(h).includes(id)) return 'Already yours'
  if (level(h) < place.level) return `Unlocks at level ${place.level}`
  if (h.cash < place.cost) return `Needs ${place.cost} coins`
}

function park(h: Hotel) {
  h.carry = null
  h.puzzle = null
  h.properties[h.location] = take(h)
}

function travel(h: Hotel, id: LocationId) {
  if (id === h.location || !h.properties[id]) return 'You do not own a hotel there'
  park(h)
  Object.assign(h, h.properties[id])
  delete h.properties[id]
  h.location = id
  if (h.managers[id]) {
    // The manager kept the place in order while you were away.
    for (const r of h.rooms)
      Object.assign(r, { guest: null, dirty: false, infested: false, neglect: 0, fault: 0 })
    h.visitors = []
    for (const s of h.staff) s.task = null
  }
}

/** Estimated takings per hour for a managed hotel, after wages and opening costs. */
export function managedRate(h: Hotel, id: LocationId) {
  const manager = h.managers[id]
  if (!manager) return 0
  const place = viewOf(h, id)
  // Managers reach a fraction of what hands-on play earns; skills raise it.
  const skill = manager.skills.speed + manager.skills.charm + manager.skills.care - 3
  const share = 0.2 + Math.min(0.2, skill * 0.025)
  const cafe = placed(place, 'cafe').length ? 10 : 0
  const lodging = guestRooms(place).reduce((n, r: Room) => {
    const willing = travelers.filter((t) => affordable(place, r, t) >= rateOf(place, r.kind)).length
    const perStay = (stayPay(place, r) * rateOf(place, r.kind)) / 100 + cafe - 8
    return n + (perStay * 3600 * (willing / travelers.length)) / (kinds[r.kind].sleeps!.stay + 45)
  }, 0)
  const extras = facilities(place).reduce((n, r) => n + kinds[r.kind].facility!.price * 90, 0)
  return Math.max(0, Math.round((lodging + extras) * share - shiftCost(place, 1) * share))
}
export const due = (h: Hotel, id: LocationId) =>
  Math.floor((managedRate(h, id) * Math.min(MANAGED_CAP, h.managed[id] ?? 0)) / 3600)

/** Time passing for the parked, managed hotels. */
export function accrue(h: Hotel, seconds: number) {
  for (const id of Object.keys(h.properties) as LocationId[])
    if (h.managers[id]) h.managed[id] = Math.min(MANAGED_CAP, (h.managed[id] ?? 0) + seconds)
}

export const milestones = [
  {
    id: 'second',
    name: 'Hotelier: own two hotels',
    reward: 1000,
    have: (h: Hotel) => owned(h).length,
    need: 2,
  },
  {
    id: 'delegate',
    name: 'Delegator: put a manager in charge',
    reward: 500,
    have: (h: Hotel) => Object.keys(h.managers).length,
    need: 1,
  },
  {
    id: 'third',
    name: 'Magnate: own three hotels',
    reward: 3000,
    have: (h: Hotel) => owned(h).length,
    need: 3,
  },
  {
    id: 'income',
    name: 'Portfolio: collect 5,000 from managers',
    reward: 2000,
    have: (h: Hotel) => h.managedTotal,
    need: 5000,
  },
]

export type EmpireAction =
  | { choice: 'acquire' | 'travel' | 'collect' | 'recall'; location: LocationId }
  | { choice: 'manage'; location: LocationId; staff: number }
  | { choice: 'transfer'; location: LocationId; amount: number }
  | { choice: 'milestone'; key: string }

export function actEmpire(h: Hotel, a: EmpireAction): string | undefined {
  if (a.choice === 'milestone') {
    const goal = milestones.find((m) => m.id === a.key)
    if (!goal) return 'Unknown milestone'
    if (h.milestones.includes(goal.id)) return 'Already claimed'
    if (goal.have(h) < goal.need) return 'Not reached yet'
    h.milestones.push(goal.id)
    earn(h, goal.reward, 'gifts')
    return
  }
  const id = a.location
  if (!Object.hasOwn(locations, id)) return 'Unknown place'
  if (a.choice === 'acquire') {
    const error = acquireError(h, id)
    if (error) return error
    spend(h, locations[id].cost)
    h.properties[id] = id === 'lodge' ? undefined : founded(h, id)
    note(h, placed(h, 'lobby')[0].id, `${locations[id].name} is yours`)
    return
  }
  if (a.choice === 'travel') return travel(h, id)
  if (a.choice === 'recall') {
    const manager = h.managers[id]
    if (!manager) return 'Nobody manages that hotel'
    delete h.managers[id]
    delete h.managed[id]
    const lobby = placed(h, 'lobby')[0]
    manager.id = Math.max(0, ...h.staff.map((s) => s.id)) + 1
    h.staff.push({ ...manager, at: { x: lobby.x, y: lobby.y }, task: null })
    return
  }
  if (id === h.location) return 'You are running this one yourself'
  const other = h.properties[id]
  if (!other) return 'You do not own a hotel there'
  if (a.choice === 'manage') {
    const s = h.staff.find((s) => s.id === a.staff)
    if (!s || s.grade < 3) return 'Only a promoted property manager can run a hotel'
    if (h.managers[id]) return 'That hotel already has a manager'
    if (s.training) return 'They are on a course'
    h.staff = h.staff.filter((o) => o !== s)
    h.managers[id] = { ...s, task: null }
    h.managed[id] = 0
    return
  }
  if (a.choice === 'collect') {
    const amount = due(h, id)
    if (!amount) return 'Nothing to collect yet'
    h.managed[id] = 0
    h.cash += amount
    h.empire += amount
    h.managedTotal += amount
    note(h, placed(h, 'lobby')[0].id, `${locations[id].name} sent ${amount}`)
    return
  }
  if (a.choice !== 'transfer') return 'Unknown choice'
  const amount = a.amount
  if (!Number.isInteger(amount) || !amount) return 'Choose an amount'
  if (amount > h.cash || -amount > other.cash) return 'Not enough coins'
  h.cash -= amount
  h.transfers -= amount
  other.cash += amount
  other.transfers += amount
}

export const jobTitle = (s: Staff) => roles[s.role as Role].title
