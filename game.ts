// Shared, deterministic rules. The server is authoritative; the client only reads and previews them.
import {
  BLOCKS,
  BUYABLE,
  FEATURE_OFF,
  LEVELS,
  RESALE,
  ROOM_RESALE,
  SHIFTS,
  beds,
  floors,
  furniture,
  kinds,
  pictures,
  requests,
  roles,
  uniforms,
  walls,
  type Kind,
  type Role,
  type Want,
} from './catalog.ts'
export * from './catalog.ts'
import { locations, travelers, types, weatherAt, type TraitId } from './content.ts'
import { accrue, actEmpire, type EmpireAction } from './empire.ts'
import {
  arrivalDelay,
  chooseTraveler,
  memoryOf,
  rateOf,
  remember,
  satisfaction,
  travelerOf,
  typeOf,
  wishOf,
  type Memory,
} from './guests.ts'
import {
  answerComplaint,
  actEvent,
  fixFault,
  tickEvents,
  type Booking,
  type ComplaintAnswer,
  type EventChoice,
  type Offer,
} from './events.ts'
import {
  candidate,
  facilityPrice,
  freshSkills,
  gain,
  moodBonus,
  promote,
  scrubTime,
  shineBy,
  tickTraining,
  tipBonus,
  train,
  travelFactor,
  wageAdjustment,
  type Skills,
} from './staff.ts'
import { actChallenge, type ChallengeChoice } from './challenges.ts'
import { claimAchievement, observe, type Seen } from './collection.ts'
import { book, setRate, type Day } from './books.ts'
import { solvePuzzle, startPuzzle, type GameKind, type Puzzle } from './minigames.ts'
import type { LocationId, Skill } from './content.ts'

export const COLS = 6
export const FLOORS = 5
export const SPOTS = 4
export const SCRUB = 8
export const HANDOVER = 2
export const PATIENCE = 35
export const REQUEST_AT = 10
export const VISIT_AT = 24
export const TREAT_COST = 25
/** Each hire beyond the three founding staff adds to the wage bill of every stay. */
export const EXTRA_WAGE = 4
export const PICKUP = 1
export const VIP_EVERY = 6
export const VIP_BONUS = 150
export const VIP_REQUEST_AT = 3
export const VIP_PATIENCE = 50
/** Seconds to come along the street, through the entrance and check in. */
export const CHECK_IN = 7
/** A dirty room left this long attracts pests. */
export const NEGLECT = 4 * 3600
export const PEST_COST = 120
/** Seconds Sprig the squirrel takes to climb the building; waiting earns more, but not too long. */
export const CLIMB = 60
export const TUTORIAL_REWARD = 250
export const TUCK_REWARD = 5
export const MAX_AHEAD = 48 * 3600
const MAX_AWAY = 72 * 3600
const LIVE_GAP = 30
const DAY = 86_400_000

export type Pos = { x: number; y: number }
export type Guest = {
  name: string
  walk: number
  total: number
  t: number
  mood: number
  vip?: boolean
  request?: { kind: Want; left: number }
  /** The facility this guest would love to find. */
  wish?: Kind
  wished?: boolean
  visit?: { room: number; left: number }
  visited?: boolean
  tucked?: boolean
  /** Which recurring traveler this is. */
  who?: string
  complaint?: { text: string; left: number }
  comped?: boolean
  event?: string
}
export type Room = {
  id: number
  no: number
  kind: Kind
  x: number // leftmost bay
  y: number // -1 while in storage
  wall: number
  floor: number
  bed: number
  picture: number
  items: (number | null)[]
  guest: Guest | null
  dirty: boolean
  neglect: number
  infested: boolean
  wait: number
  /** Extra freshness left by the last clean. */
  shine: number
  /** Extra scrubbing left by the last guests. */
  mess: number
  /** Seconds since something broke here, or 0. */
  fault: number
  patched: boolean
}
export type Task = {
  kind: 'clean' | 'deliver' | 'return' | 'repair'
  room: number
  path: Pos[]
  travel: number
  t: number
  /** Deliveries stop to collect the item first. */
  pickup?: number
  want?: Want
  guest?: string
}
export type Staff = {
  id: number
  name: string
  role: Role
  at: Pos
  task: Task | null
  trait: TraitId
  skills: Skills
  xp: number
  grade: number
  training: { skill: Skill; left: number } | null
}
export type Visitor = {
  id: number
  name: string
  room: number
  walk: number
  total: number
  t: number
}
export type Helper = { account: string; name: string; role: Role }
export type Note = { n: number; room: number; text: string }

export type Action =
  | { type: 'expand'; x: number; y: number }
  | { type: 'demolish'; x: number; y: number }
  | { type: 'build'; kind: Kind; x: number; y: number }
  | { type: 'move'; id: number; x: number; y: number }
  | { type: 'store'; id: number }
  | { type: 'sellRoom'; id: number }
  | { type: 'sell'; list: 'furniture' | 'bed' | 'picture'; item: number }
  | { type: 'finish'; id: number; surface: 'wall' | 'floor'; style: number }
  | { type: 'bed'; id: number; style: number }
  | { type: 'picture'; id: number; style: number }
  | { type: 'furnish'; id: number; spot: number; item: number }
  | { type: 'shift'; id: number; from: number; to: number }
  | { type: 'unfurnish'; id: number; spot: number }
  | { type: 'clean'; id: number }
  | { type: 'pest'; id: number }
  | { type: 'tuck'; id: number }
  | { type: 'mascot' }
  | { type: 'tutorial'; choice: 'claim' | 'skip' | 'replay' }
  | { type: 'daily' }
  | { type: 'open'; hours: number }
  | { type: 'rename'; name: string }
  | { type: 'uniform'; style: number }
  | { type: 'assign'; staff: number; id: number }
  | { type: 'pickup'; want: Want }
  | { type: 'serve'; id: number }
  | { type: 'send'; staff: number; id: number }
  | { type: 'hire'; role: Role }
  | { type: 'welcome' }
  | { type: 'treats' }
  | { type: 'event'; choice: EventChoice; need?: string }
  | { type: 'fix'; id: number; how: 'patch' | 'repair' }
  | { type: 'complaint'; id: number; how: ComplaintAnswer }
  | { type: 'train'; staff: number; skill: Skill }
  | { type: 'promote'; staff: number }
  | { type: 'challenge'; choice: ChallengeChoice; key?: string; room?: number }
  | { type: 'rate'; kind: Kind; value: number }
  | { type: 'play'; game: GameKind; room?: number }
  | { type: 'solve'; answer: number[] }
  | { type: 'achievement'; key: string }
  | ({ type: 'empire' } & EmpireAction)

export type Review = { who: string; name: string; score: number; bonus: number }

const names = [
  'Mira',
  'Otto',
  'Juniper',
  'Pax',
  'Nell',
  'Bram',
  'Sana',
  'Teo',
  'Willa',
  'Koji',
  'Ines',
  'Rune',
]
const DELIVERING: Role[] = ['housekeeper', 'server', 'concierge']

export const GAME_NAME = 'HoTeL StoRy II'
/** Hotels still carrying the game's previous default name follow the rename; chosen names are kept. */
const renamed = (hotel?: { name?: string }) => {
  if (hotel?.name === 'Haven Heights') hotel.name = GAME_NAME
}
export const cellKey = (x: number, y: number) => `${x},${y}`
export const level = (h: Hotel) => LEVELS.filter((xp) => h.xp >= xp).length
export const nextLevelXp = (h: Hotel): number | undefined => LEVELS[level(h)]
export const stars = (h: Hotel) => Math.min(5, 1 + Math.floor(h.rep / 20))
export const maxFloor = (h: Hotel) => Math.min(FLOORS - 1, level(h) + 1)
export const blocks = (h: Hotel) => BLOCKS[level(h) - 1]
export const widthOf = (kind: Kind) => kinds[kind].width
export const heightOf = (kind: Kind) => kinds[kind].height
export const sleeps = (r: { kind: Kind }) => !!kinds[r.kind].sleeps
export const hasCell = (h: Hotel, x: number, y: number) => h.cells.includes(cellKey(x, y))
const covers = (r: Room, x: number, y: number) =>
  r.y >= 0 && x >= r.x && x < r.x + widthOf(r.kind) && y >= r.y && y < r.y + heightOf(r.kind)
export const roomAt = (h: Hotel, x: number, y: number) => h.rooms.find((r) => covers(r, x, y))
export const placed = (h: Hotel, kind?: Kind) => h.rooms.filter((r) => r.y >= 0 && (!kind || r.kind === kind))
export const guestRooms = (h: Hotel) => placed(h).filter(sleeps)
export const facilities = (h: Hotel) => placed(h).filter((r) => kinds[r.kind].facility)
export const decorable = (r: Room) => sleeps(r) || r.kind === 'lounge'
export const appeal = (r: Room) =>
  r.items.reduce<number>((n, i) => n + (i === null ? 0 : furniture[i].appeal), 0) +
  walls[r.wall].appeal +
  floors[r.floor].appeal +
  (sleeps(r) ? beds[r.bed].appeal : 0) +
  pictures[r.picture].appeal
/** Appeal at which a room's value meter is full; bigger rooms need more. */
export const meter = (r: Room) => kinds[r.kind].sleeps?.meter ?? 60
export const fill = (r: Room) => Math.min(1, appeal(r) / meter(r))
export const loungeBonus = (h: Hotel) =>
  Math.min(
    15,
    placed(h, 'lounge').reduce((n, r) => n + 5 + Math.floor(appeal(r) / 8), 0),
  )
export function stayPay(h: Hotel, r: Room) {
  const full = appeal(r) >= meter(r) ? 10 : 0
  return kinds[r.kind].sleeps!.pay + Math.min(appeal(r), meter(r)) + Math.floor(h.rep / 10) + full
}
export const cellCost = (h: Hotel, y: number) =>
  Math.round((150 + y * 100 + Math.max(0, h.cells.length - 6) * 25) * (h.location === 'city' ? 1.5 : 1))
export const roomCost = (h: Hotel, kind: Kind) =>
  kinds[kind].cost +
  (kind === 'guest' ? Math.max(0, h.rooms.filter((r) => r.kind === 'guest').length - 3) * 100 : 0)

/** Shortest indoor walk through the built bays, or undefined when they are not connected. */
export function route(cells: string[], a: Pos, b: Pos): Pos[] | undefined {
  const goal = cellKey(b.x, b.y)
  const best = new Map([[cellKey(a.x, a.y), { cost: 0, path: [{ x: a.x, y: a.y }] }]])
  const open = [cellKey(a.x, a.y)]
  while (open.length) {
    open.sort((p, q) => best.get(p)!.cost - best.get(q)!.cost)
    const key = open.shift()!
    if (key === goal) break
    const { cost, path } = best.get(key)!
    const from = path[path.length - 1]
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const next = { x: from.x + dx, y: from.y + dy }
      const id = cellKey(next.x, next.y)
      const total = cost + legTime(from, next)
      if (!cells.includes(id) || (best.get(id)?.cost ?? Infinity) <= total) continue
      best.set(id, { cost: total, path: [...path, next] })
      open.push(id)
    }
  }
  return best.get(goal)?.path
}
export const legTime = (a: Pos, b: Pos) => Math.abs(b.x - a.x) * 2 + Math.abs(b.y - a.y) * 3
export const travelTime = (path: Pos[]) =>
  Math.max(
    1,
    path.slice(1).reduce((n, p, i) => n + legTime(path[i], p), 0),
  )
const pos = (r: Room): Pos => ({ x: r.x, y: r.y })

function room(id: number, no: number, kind: Kind, x: number, y: number): Room {
  return {
    id,
    no,
    kind,
    x,
    y,
    wall: 0,
    floor: 0,
    bed: 0,
    picture: 0,
    items: Array(SPOTS).fill(null),
    guest: null,
    dirty: false,
    neglect: 0,
    infested: false,
    wait: 0,
    shine: 5,
    mess: 0,
    fault: 0,
    patched: false,
  }
}
function guest(id: number, t: number): Guest {
  const name = names[id % names.length]
  return { name, who: name.toLowerCase(), walk: 1, total: 1, t, mood: 0 }
}
const worker = (id: number, name: string, role: Role, at: Pos, trait: TraitId = 'steady'): Staff => ({
  id,
  name,
  role,
  at,
  task: null,
  trait,
  skills: freshSkills(),
  xp: 0,
  grade: 0,
  training: null,
})

/** A hotel you own but are not in. It carries every per-building field; these are the ones read directly. */
export type Parked = { cash: number; transfers: number; cells: string[]; rooms: Room[]; staff: Staff[] }

export function hotel(now: number) {
  const rooms = [
    room(1, 101, 'guest', 1, 1),
    room(2, 102, 'guest', 2, 1),
    room(3, 103, 'guest', 3, 1),
    room(4, 1, 'cafe', 1, 0),
    room(5, 1, 'lobby', 2, 0),
    room(6, 1, 'housekeeping', 3, 0),
  ]
  rooms[0].guest = guest(1, 5)
  rooms[1].guest = guest(2, 24)
  rooms[2].dirty = true
  return {
    v: 2 as const,
    name: GAME_NAME,
    uniform: 0,
    last: now,
    cash: 1250,
    cells: ['1,0', '2,0', '3,0', '1,1', '2,1', '3,1'],
    rooms,
    nextId: 7,
    staff: [
      worker(1, 'Poppy', 'housekeeper', { x: 3, y: 0 }),
      worker(2, 'Milo', 'server', { x: 1, y: 0 }),
      worker(3, 'Hazel', 'concierge', { x: 2, y: 0 }),
    ],
    visitors: [] as Visitor[],
    nextVisitor: 1,
    stock: furniture.map(() => 0),
    bedStock: beds.map(() => 0),
    pictureStock: pictures.map(() => 0),
    owned: { wall: [0], floor: [0] },
    carry: null as Want | null,
    shift: 8 * 3600, // paid opening time left; the first shift is on the house
    daily: { day: -1, streak: 0 },
    mascot: 0, // seconds left of Sprig's climb
    tutorial: 0, // -1 once finished or skipped
    tutorialPaid: false,
    /** Friends employed to run a facility; the social service adds them. */
    helpers: [] as Helper[],
    clock: 0,
    rep: 40,
    xp: 0,
    served: 0,
    missed: 0,
    welcomeWait: 0,
    treatWait: 0,
    arrivals: 0, // while the player is around; the first and every sixth is a VIP
    stays: 0,
    lodging: 0,
    cafe: 0, // earnings from facilities and breakfasts
    tips: 0,
    gifts: 0,
    sold: 0,
    wages: 0,
    purchases: 0,
    shiftSpend: 0,
    seconds: 0,
    notes: [] as Note[],
    noteN: 0,
    location: 'lodge' as LocationId,
    /** What each recurring traveler remembers. */
    guestbook: {} as Record<string, Memory>,
    reviews: [] as Review[],
    rates: {} as Partial<Record<Kind, number>>,
    offer: null as Offer | null,
    booking: null as Booking | null,
    eventResult: null as { name: string; text: string; coins: number; met: number; of: number } | null,
    eventsSeen: 0,
    eventsDone: 0,
    souvenirs: {} as Record<string, number>,
    design: null as { id: string; room: number } | null,
    completed: [] as string[],
    books: [] as Day[],
    puzzle: null as Puzzle | null,
    puzzles: 0,
    cooldowns: {} as Partial<Record<GameKind, number>>,
    recipes: {} as Record<string, number>,
    seen: { traits: [], items: [], themes: [] } as Seen,
    achieved: [] as string[],
    /** Other hotels, their managers and the seconds of managed trade not yet collected. */
    properties: {} as Partial<Record<LocationId, Parked>>,
    managers: {} as Partial<Record<LocationId, Staff>>,
    managed: {} as Partial<Record<LocationId, number>>,
    managedTotal: 0,
    milestones: [] as string[],
    transfers: 0,
    empire: 0,
  }
}
export type Hotel = ReturnType<typeof hotel>

type V1 = {
  last: number
  cash: number
  rooms: { phase: number; slots: (number | null)[] }[]
  stays: number
  lodging: number
  cafe: number
  wages: number
  purchases: number
  seconds: number
}
/** Hotels that predate paid shifts get this much free opening time. */
const GRACE = 48 * 3600

/** Converts older saves, keeping coins, ledger totals, rooms and furniture. */
export function upgrade(saved: Hotel | V1): Hotel {
  if (!('v' in saved)) return fromFirstRelease(saved)
  const h = saved
  renamed(h)
  renamed(h.properties?.lodge as { name?: string } | undefined)
  const fresh = hotel(h.last)
  h.shift ??= GRACE
  h.tutorial ??= -1 // established hotels don't need the introduction
  for (const key of Object.keys(fresh) as (keyof Hotel)[]) (h as Record<string, unknown>)[key] ??= fresh[key]
  while (h.pictureStock.length < pictures.length) h.pictureStock.push(0)
  for (const r of h.rooms) {
    r.bed ??= 0
    r.picture ??= 0
    r.neglect ??= 0
    r.infested ??= false
    r.shine ??= 5
    r.mess ??= 0
    r.fault ??= 0
    r.patched ??= false
  }
  while (h.stock.length < furniture.length) h.stock.push(0)
  // Saves from before roles: every hire was a cleaner, and the café and desk people join the payroll.
  for (const s of h.staff) {
    s.role ??= 'housekeeper'
    s.trait ??= 'steady'
    s.skills ??= freshSkills()
    s.xp ??= 0
    s.grade ??= 0
    s.training ??= null
  }
  for (const role of ['server', 'concierge'] as const)
    if (!h.staff.some((s) => s.role === role)) join(h, role)
  return h
}
function fromFirstRelease(saved: V1) {
  const h = hotel(saved.last)
  const { cash, stays, lodging, cafe, wages, purchases, seconds } = saved
  Object.assign(h, {
    cash,
    stays,
    lodging,
    cafe,
    wages,
    purchases,
    seconds,
    shift: GRACE,
    tutorial: -1,
  })
  const services = h.rooms.filter((r) => !sleeps(r))
  const guests = saved.rooms.map((old, i) => {
    const x = 1 + (i % 3),
      y = i < 3 ? 1 : 2
    if (y === 2) h.cells.push(cellKey(x, y))
    const r = room(i < 3 ? i + 1 : i + 4, i < 3 ? 101 + i : 198 + i, 'guest', x, y)
    r.items[0] = old.slots[0]
    r.items[3] = old.slots[1]
    if (old.phase < 45) r.guest = guest(r.id, old.phase)
    else r.dirty = true
    return r
  })
  h.rooms = [...guests, ...services]
  h.nextId = Math.max(...h.rooms.map((r) => r.id)) + 1
  h.xp = Math.min(LEVELS[2], stays * 2 + Math.max(0, saved.rooms.length - 3) * 30)
  return h
}

export function note(h: Hotel, room: number, text: string) {
  h.notes = [...h.notes, { n: ++h.noteN, room, text }].slice(-12)
}
export function earn(h: Hotel, amount: number, into: 'tips' | 'gifts' | 'cafe' | 'sold') {
  h.cash += amount
  h[into] += amount
}
export function spend(h: Hotel, cost: number) {
  h.cash -= cost
  h.purchases += cost
}

export const week = (h: Hotel) => Math.floor(h.last / (7 * DAY))
/** One piece of furniture is discounted each week. */
export const featured = (h: Hotel) => week(h) % BUYABLE
export const price = (h: Hotel, item: number) =>
  Math.round(furniture[item].cost * (item === featured(h) ? 1 - FEATURE_OFF : 1))
export function climbReward(h: Hotel) {
  const storeys = 1 + Math.max(...h.cells.map((c) => +c.split(',')[1]))
  const climbed = 1 + Math.floor(((CLIMB - h.mascot) / CLIMB) * storeys)
  return 20 * Math.min(storeys, climbed)
}
export function tutorialSteps(h: Hotel) {
  return [
    {
      text: 'Help a guest: tap anyone with a request bubble, or let your team finish one',
      done: h.served > 0,
    },
    {
      text: 'Open Design and add furniture, a bed or wall art to a room',
      done: guestRooms(h).some((r) => r.bed || r.picture || r.items.some((i) => i !== null)),
    },
    { text: 'Open Build and add a new bay', done: h.cells.length > 6 },
    {
      text: 'Tap your hotel’s name and collect the daily gift',
      done: h.daily.day >= 0,
    },
  ]
}

export const home = (h: Hotel, s: Staff) => placed(h, roles[s.role].base)[0] ?? placed(h, 'lobby')[0]
export const busy = (s: Staff) => !!s.training || (!!s.task && s.task.kind !== 'return')
const serving = (h: Hotel, r: Room) => h.staff.find((s) => s.task?.kind === 'deliver' && s.task.room === r.id)

/** Delivery teams grow with level; facility teams need a facility each. */
export const teamLimit = (h: Hotel, role: Role) =>
  DELIVERING.includes(role) ? Math.min(3, level(h) + 1) : placed(h, roles[role].base).length
export function hireError(h: Hotel, role: Role) {
  if (!Object.hasOwn(roles, role)) return 'Unknown job'
  const { base, cost, title } = roles[role]
  if (!placed(h, base).length) return `Build a ${kinds[base].name} first`
  if (h.staff.filter((s) => s.role === role).length >= teamLimit(h, role))
    return DELIVERING.includes(role) && level(h) < 2
      ? `Reach level 2 for another ${title.toLowerCase()}`
      : 'That team is full'
  if (h.cash < cost) return `Needs ${cost} coins`
}
function join(h: Hotel, role: Role, trait: TraitId = 'steady') {
  const taken = h.staff.map((s) => s.name)
  const s = worker(
    Math.max(0, ...h.staff.map((s) => s.id)) + 1,
    roles[role].names.find((n) => !taken.includes(n)) ?? roles[role].title,
    role,
    { x: 0, y: 0 },
    trait,
  )
  s.at = pos(home(h, s))
  h.staff.push(s)
}

/** Facilities without their own worker or a friend are covered by a costlier temporary. */
export function temps(h: Hotel) {
  const left = new Map<Role, number>()
  for (const s of [...h.staff, ...h.helpers]) left.set(s.role, (left.get(s.role) ?? 0) + 1)
  return facilities(h).filter((r) => {
    const role = kinds[r.kind].facility!.role as Role
    const hired = left.get(role) ?? 0
    left.set(role, hired - 1)
    return hired <= 0
  })
}
export function shiftCost(h: Hotel, hours: number) {
  const factor = SHIFTS.find((s) => s.hours === hours)?.factor ?? 1
  const beds = guestRooms(h).reduce((n, r) => n + widthOf(r.kind), 0)
  const temporary = temps(h).length
  const rate = 400 + 120 * beds + 100 * (facilities(h).length - temporary) + 300 * temporary
  return Math.round(rate * hours * factor)
}
export function openError(h: Hotel, hours: number) {
  if (hours === 0)
    return !h.shift && h.cash < shiftCost(h, 1) ? undefined : 'The free shift is only for an empty till'
  if (!SHIFTS.some((s) => s.hours === hours)) return 'Choose a shift length'
  if (h.shift + hours * 3600 > MAX_AHEAD) return 'You can pay at most 48 hours ahead'
  if (h.cash < shiftCost(h, hours)) return `Needs ${shiftCost(h, hours)} coins`
}

/** Unanswered requests nobody is carrying yet, most urgent first with VIPs at the front. */
export function queue(h: Hotel) {
  return placed(h)
    .filter((r) => r.guest?.request && !serving(h, r))
    .sort(
      (a, b) =>
        Number(!!b.guest!.vip) - Number(!!a.guest!.vip) || a.guest!.request!.left - b.guest!.request!.left,
    )
}
/** Who is dealing with a guest's request, or why nobody is yet. */
export function coverage(h: Hotel, r: Room) {
  const want = r.guest?.request?.kind
  if (!want) return ''
  const helper = serving(h, r)
  if (helper) return `${helper.name} is on the way`
  if (!h.shift) return 'Your team is off shift — help them yourself'
  const { from, role } = requests[want]
  const title = roles[role].title.toLowerCase()
  if (!placed(h, from).length) return `Staff need a ${kinds[from].name} to collect it`
  const team = h.staff.filter((s) => s.role === role)
  if (!team.length) return `No ${title} hired`
  if (team.every(busy)) {
    const place = queue(h)
      .filter((o) => requests[o.guest!.request!.kind].role === role)
      .indexOf(r)
    return `Every ${title} is busy · number ${place + 1} in line`
  }
  return `No ${title} can get there in time — help them yourself`
}

function fulfill(h: Hotel, r: Room, by?: Staff) {
  const g = r.guest!
  const self = !by
  const vip = g.request!.kind === 'basket'
  const tip = (self ? 15 : 10) + (by ? tipBonus(by) : 0) + (vip ? VIP_BONUS : 0)
  if (vip) {
    h.rep = Math.min(100, h.rep + 5)
    h.xp += 20
  }
  // Clearing the request is what stops a reward being paid twice.
  g.request = undefined
  g.mood += self ? 20 : 15 + moodBonus(by!)
  earn(h, tip, 'tips')
  book(h).tips += tip
  h.rep = Math.min(100, h.rep + (self ? 2 : 1.5))
  h.xp += self ? 8 : 4
  h.served++
  note(
    h,
    r.id,
    `${vip ? '⭐ VIP ' : ''}${g.name} is ${vip ? 'thrilled' : 'delighted'}${by ? ` with ${by.name}` : ''}  +${tip}`,
  )
}

function checkout(h: Hotel, r: Room, live: boolean) {
  const g = r.guest!
  const lodging = g.comped ? 0 : Math.round((stayPay(h, r) * rateOf(h, r.kind)) / 100)
  const breakfast = placed(h, 'cafe').length ? 10 : 0
  const wages = Math.max(0, 8 + Math.max(0, h.staff.length - 3) * EXTRA_WAGE + wageAdjustment(h))
  h.lodging += lodging
  h.cafe += breakfast
  h.wages += wages
  h.cash += lodging + breakfast - wages
  h.stays++
  h.xp += kinds[r.kind].sleeps!.xp
  const type = typeOf(g)
  const { score } = satisfaction(h, r, g)
  const weight = 0.06 * (type?.repWeight ?? 1)
  h.rep = Math.round((h.rep * (1 - weight) + score * weight) * 100) / 100
  const farewell = remember(h, r, g, score)
  if (farewell.bonus) earn(h, farewell.bonus, 'tips')
  const page = book(h)
  page.stays++
  page.lodging += lodging
  page.facility += breakfast
  page.wages += wages
  page.tips += farewell.bonus
  page.satisfaction += score
  if (g.who)
    h.reviews = [{ who: g.who, name: g.name, score, bonus: farewell.bonus }, ...h.reviews].slice(0, 8)
  const mess = type?.mess ?? 0
  r.guest = null
  r.dirty = true
  r.neglect = 0
  r.wait = 0
  r.mess = mess + (h.location === 'cove' ? 3 : 0)
  if (live) {
    note(h, r.id, `${g.name} checked out  +${lodging + breakfast - wages + farewell.bonus}`)
    for (const text of farewell.notes) note(h, r.id, text)
  }
  if (farewell.friend) referral(h)
}

/** A delighted regular or influencer sends a passer-by to a facility. */
function referral(h: Hotel) {
  const lobby = placed(h, 'lobby')[0]
  const f = facilities(h).find((f) => load(h, f.id) < kinds[f.kind].facility!.capacity)
  const path = f && route(h.cells, pos(lobby), pos(f))
  if (f && path && h.visitors.length < 8)
    h.visitors.push({
      id: h.nextVisitor++,
      name: names[h.nextVisitor % names.length],
      room: f.id,
      walk: 0,
      total: 5 + travelTime(path),
      t: 0,
    })
}

function startTask(h: Hotel, s: Staff, kind: 'clean' | 'return' | 'repair', r: Room) {
  const path = route(h.cells, whereabouts(s), pos(r))
  if (!path) return
  s.at = path[0]
  s.task = { kind, room: r.id, path, travel: walkTime(s, path), t: 0 }
}
const walkTime = (s: Staff, path: Pos[]) => Math.max(1, Math.ceil(travelTime(path) * travelFactor(s)))

/** Collect the item from its room, then take it to the guest. */
function deliveryPlan(h: Hotel, s: Staff, r: Room) {
  const want = r.guest!.request!.kind
  const facility = placed(h, requests[want].from)[0]
  if (!facility) return
  const first = route(h.cells, whereabouts(s), pos(facility)),
    second = route(h.cells, pos(facility), pos(r))
  if (!first || !second) return
  const pickup = walkTime(s, first) + PICKUP
  return {
    kind: 'deliver' as const,
    room: r.id,
    path: [...first, ...second.slice(1)],
    pickup,
    travel: pickup + walkTime(s, second),
    t: 0,
    want,
    guest: r.guest!.name,
  }
}
function startDelivery(h: Hotel, s: Staff, r: Room) {
  const plan = deliveryPlan(h, s, r)
  if (!plan) return
  s.at = plan.path[0]
  s.task = plan
}

/** The bay a staff member has reached so far. */
function whereabouts(s: Staff): Pos {
  if (!s.task) return s.at
  const { path, t, pickup } = s.task
  let left = (pickup && t >= pickup ? t - PICKUP : t) / travelFactor(s)
  for (let i = 1; i < path.length; i++) {
    const time = legTime(path[i - 1], path[i])
    if (left < time) return left * 2 < time ? path[i - 1] : path[i]
    left -= time
  }
  return path[path.length - 1]
}
/** Stops the current job where they stand. */
function release(s: Staff) {
  s.at = whereabouts(s)
  s.task = null
}

/** Free staff take waiting requests first, then cleaning, and otherwise head back to their post. */
function dispatch(h: Hotel) {
  for (const r of queue(h)) {
    const role = requests[r.guest!.request!.kind].role
    const best = h.staff
      .filter((s) => s.role === role && !busy(s))
      .map((s) => ({ s, plan: deliveryPlan(h, s, r) }))
      .filter((o) => o.plan && o.plan.travel + HANDOVER <= r.guest!.request!.left)
      .sort((a, b) => a.plan!.travel - b.plan!.travel)[0]
    if (best) startDelivery(h, best.s, r)
  }
  for (const s of h.staff) {
    if (busy(s)) continue
    const taken = (r: Room) => h.staff.some((o) => o.task?.room === r.id)
    if (s.role === 'housekeeper' && placed(h, 'housekeeping').length) {
      // Cleaners give the player a minute to deal with a breakdown, then see to it themselves.
      const broken = guestRooms(h).find((r) => r.fault > 60 && !taken(r))
      if (broken) {
        startTask(h, s, 'repair', broken)
        if (busy(s)) continue
      }
      const dirty = guestRooms(h).find((r) => r.dirty && !r.infested && !taken(r))
      if (dirty) {
        startTask(h, s, 'clean', dirty)
        continue
      }
    }
    const post = home(h, s)
    if (!s.task && (s.at.x !== post.x || s.at.y !== post.y)) startTask(h, s, 'return', post)
  }
}

/** Facilities a hotel of this level could offer, which is what guests wish for. */
export const wishable = (h: Hotel) =>
  (Object.keys(kinds) as Kind[]).filter((k) => kinds[k].facility && kinds[k].level <= level(h))
/** How many people are using, or on their way to, a facility. */
export const load = (h: Hotel, id: number) =>
  h.visitors.filter((v) => v.room === id).length + h.rooms.filter((r) => r.guest?.visit?.room === id).length

function startVisit(h: Hotel, r: Room) {
  const g = r.guest!
  const free = facilities(h).filter((f) => load(h, f.id) < kinds[f.kind].facility!.capacity)
  const pick =
    free.find((f) => f.kind === g.wish) ?? ((r.id + h.stays) % 2 ? free[h.stays % free.length] : null)
  const path = pick && route(h.cells, pos(r), pos(pick))
  if (!pick || !path) return
  const { price, time } = kinds[pick.kind].facility!
  g.visited = true
  g.visit = { room: pick.id, left: travelTime(path) * 2 + time }
  g.wished ||= pick.kind === g.wish
  serveVisit(h, pick)
}

/** Takes a visit's payment and gives the facility's team some experience. */
function serveVisit(h: Hotel, f: Room) {
  const paid = facilityPrice(h, f.kind)
  earn(h, paid, 'cafe')
  book(h).facility += paid
  h.xp += 1
  for (const s of h.staff) if (s.role === kinds[f.kind].facility!.role && !s.training) gain(s, 1)
}

export function arrive(h: Hotel, r: Room, live: boolean, invited = false) {
  const lobby = placed(h, 'lobby')[0]
  const path = route(h.cells, pos(lobby), pos(r))
  if (!path) return
  const who = chooseTraveler(h, r) ?? (invited ? travelers[(r.id + h.stays) % travelers.length] : undefined)
  // Nobody will pay this room's asking rate.
  if (!who) return
  r.guest = {
    ...guest(r.id + h.stays, 0),
    name: who.name,
    who: who.id,
    walk: 0,
    total: CHECK_IN + travelTime(path),
  }
  const wishes = wishable(h)
  r.guest.wish = wishOf(who, wishes, r.id + h.stays)
  if (live && h.arrivals++ % VIP_EVERY === 0 && !h.rooms.some((o) => o.guest?.vip)) r.guest.vip = true
  const memory = memoryOf(h, who.id)
  if (live && memory.visits)
    note(
      h,
      lobby.id,
      memory.room === r.id ? `${who.name} asked for room ${r.no} again!` : `Welcome back, ${who.name}!`,
    )
  r.wait = 0
}

function walkIns(h: Hotel) {
  // Passers-by drop in to use facilities; a better reputation brings them more often.
  h.visitors = h.visitors.filter((v) => {
    const f = facilities(h).find((r) => r.id === v.room)
    if (!f) return false
    const { time } = kinds[f.kind].facility!
    if (v.walk < v.total) v.walk++
    else if (++v.t === 1) serveVisit(h, f)
    return v.t < time
  })
  if (!h.shift) return
  const weather = weatherAt(h.last)
  const every = 40 - 4 * stars(h)
  const lobby = placed(h, 'lobby')[0]
  for (const f of facilities(h)) {
    // Bad weather sends passers-by indoors for something warm or something to do.
    const indoors =
      (weather === 'rain' || weather === 'snow') && ['cafe', 'bar', 'cinema', 'arcade'].includes(f.kind)
    // The cove's pool is the beach on a clear day.
    const beach = h.location === 'cove' && weather === 'clear' && f.kind === 'pool'
    const wait = beach ? Math.ceil(every / 2) : indoors ? Math.ceil(every * 0.7) : every
    if ((h.clock + f.id * 7) % wait || h.visitors.length >= 8) continue
    const path = route(h.cells, pos(lobby), pos(f))
    if (!path || load(h, f.id) >= kinds[f.kind].facility!.capacity) continue
    const id = h.nextVisitor++
    h.visitors.push({
      id,
      name: names[(id * 5) % names.length],
      room: f.id,
      walk: 0,
      total: 5 + travelTime(path),
      t: 0,
    })
  }
}

function neglect(h: Hotel, r: Room, seconds: number) {
  if (!r.dirty || r.infested) return
  r.neglect += seconds
  if (r.neglect >= NEGLECT) {
    r.infested = true
    note(h, r.id, `Pests have moved into room ${r.no}`)
  }
}

function tick(h: Hotel, live: boolean) {
  const open = h.shift > 0
  h.clock++
  if (open && !--h.shift) note(h, placed(h, 'lobby')[0].id, 'The paid shift has ended')
  h.welcomeWait = Math.max(0, h.welcomeWait - 1)
  h.treatWait = Math.max(0, h.treatWait - 1)
  h.mascot = Math.max(0, h.mascot - 1)
  if (live && open && h.clock % 300 === 90) h.mascot = CLIMB
  // Bookings and breakdowns only happen, and only count down, while you are playing.
  if (live && open) tickEvents(h)
  for (const game of Object.keys(h.cooldowns) as GameKind[])
    h.cooldowns[game] = Math.max(0, h.cooldowns[game]! - 1)
  if (open) {
    const rooms = guestRooms(h)
    const page = book(h)
    page.open += rooms.length
    page.used += rooms.filter((r) => r.guest).length
  }
  for (const s of h.staff) {
    tickTraining(s)
    const task = s.task
    if (!task) continue
    const r = h.rooms.find((r) => r.id === task.room)!
    // Someone else got there first, or the guest gave up: never deliver or reward twice.
    if (
      (task.kind === 'deliver' && (r.guest?.name !== task.guest || r.guest?.request?.kind !== task.want)) ||
      (task.kind === 'repair' && !r.fault)
    ) {
      release(s)
      continue
    }
    task.t++
    const extra =
      task.kind === 'clean'
        ? scrubTime(s, r)
        : task.kind === 'deliver'
          ? HANDOVER
          : task.kind === 'repair'
            ? s.trait === 'handy'
              ? 6
              : 12
            : 0
    if (task.t < task.travel + extra) continue
    s.task = null
    s.at = pos(r)
    if (task.kind === 'clean') {
      r.dirty = false
      r.neglect = 0
      r.mess = 0
      r.shine = shineBy(s)
      gain(s, 2)
      if (live) note(h, r.id, `${s.name} made room ${r.no} sparkle`)
    } else if (task.kind === 'deliver') {
      fulfill(h, r, s)
      gain(s, 2)
    } else if (task.kind === 'repair') {
      r.fault = 0
      gain(s, 2)
      if (live) note(h, r.id, `${s.name} fixed room ${r.no}`)
    }
  }
  for (const r of guestRooms(h)) {
    neglect(h, r, 1)
    const g = r.guest
    if (!g) {
      if (open && !r.dirty && ++r.wait >= arrivalDelay(h, r)) arrive(h, r, live)
      continue
    }
    if (g.walk < g.total) {
      g.walk++
      continue
    }
    g.t++
    if (g.visit && --g.visit.left <= 0) g.visit = undefined
    if (g.request && --g.request.left <= 0) {
      g.request = undefined
      g.mood -= 30
      h.rep = Math.max(0, h.rep - 2)
      h.missed++
      note(h, r.id, `${g.name} gave up waiting`)
    }
    const { stay } = kinds[r.kind].sleeps!
    if (live && g.vip && g.t === VIP_REQUEST_AT) g.request = { kind: 'basket', left: VIP_PATIENCE }
    if (live && !g.vip && !g.visit && g.t === REQUEST_AT && (r.id + h.stays) % 3) {
      const wanted = (Object.keys(requests) as Want[]).filter(
        (w) => w !== 'basket' && placed(h, requests[w].from).length,
      )
      g.request = {
        kind: wanted[(r.id + h.stays) % wanted.length],
        left: Math.round(PATIENCE * (typeOf(g)?.patience ?? 1)),
      }
    }
    if (open && !g.visit && !g.visited && !g.request && g.t >= VISIT_AT && g.t <= stay - 24) startVisit(h, r)
    if (g.t >= stay) checkout(h, r, live)
  }
  walkIns(h)
  if (h.shift) dispatch(h)
}

export function settle(h: Hotel, now: number) {
  const elapsed = Math.max(0, Math.floor((now - h.last) / 1000))
  const seconds = Math.min(elapsed, MAX_AWAY)
  const before = h.cash
  h.last += elapsed * 1000
  h.seconds += seconds
  const live = elapsed <= LIVE_GAP
  // Guests never ask for things (or get upset) while the player is away.
  if (!live) for (const r of h.rooms) if (r.guest) r.guest.request = undefined
  for (let i = 0; i < seconds; i++) {
    // Closed and empty: nothing happens but the dirt settling, so skip ahead.
    if (!h.shift && !h.visitors.length && !h.rooms.some((r) => r.guest) && !h.staff.some((s) => s.task)) {
      for (const r of guestRooms(h)) neglect(h, r, seconds - i)
      break
    }
    tick(h, live)
  }
  observe(h)
  accrue(h, elapsed)
  return { seconds, earned: h.cash - before }
}

export const cols = (h: Hotel) => locations[h.location].cols
const inGrid = (x: number, y: number, width = COLS) =>
  Number.isInteger(x) && Number.isInteger(y) && x >= 0 && x < width && y >= 0 && y < FLOORS

/**
 * Upper bays stand on the bay below, or hang off the side of a tower that is solid to the ground.
 * That allows one-bay overhangs and bridges over open sky.
 */
export function supported(cells: string[], x: number, y: number) {
  const has = (x: number, y: number) => cells.includes(cellKey(x, y))
  const tower = (x: number) => Array.from({ length: y + 1 }, (_, i) => i).every((i) => has(x, i))
  return y === 0 || has(x, y - 1) || tower(x - 1) || tower(x + 1)
}
export const NO_SUPPORT = 'Needs a bay below, or a full tower beside it'

export function expandError(h: Hotel, x: number, y: number) {
  if (!inGrid(x, y, cols(h))) return 'Outside your plot'
  if (hasCell(h, x, y)) return 'Already built'
  if (y > maxFloor(h)) return `Reach level ${y - 1} to build that high`
  if (y === 0 && !hasCell(h, x - 1, 0) && !hasCell(h, x + 1, 0)) return 'Build next to the ground floor'
  if (!supported(h.cells, x, y)) return NO_SUPPORT
  if (h.cells.length >= blocks(h)) return `All ${blocks(h)} blocks are used — level up for more`
  if (h.cash < cellCost(h, y)) return `Needs ${cellCost(h, y)} coins`
}
export function demolishError(h: Hotel, x: number, y: number) {
  if (!inGrid(x, y) || !hasCell(h, x, y)) return 'Nothing to remove'
  if (roomAt(h, x, y)) return 'Move or store the room first'
  if (y === 0 && hasCell(h, x - 1, 0) && hasCell(h, x + 1, 0)) return 'Would split the ground floor'
  const rest = h.cells.filter((c) => c !== cellKey(x, y))
  if (rest.some((c) => !supported(rest, ...(c.split(',').map(Number) as [number, number]))))
    return 'Another bay rests on this one'
}
/** Rooms in the way of putting a room `width` by `height` bays at x, y. */
const inTheWay = (h: Hotel, x: number, y: number, width: number, height: number, moving?: Room) => [
  ...new Set(
    Array.from({ length: width * height }, (_, i) =>
      roomAt(h, x + (i % width), y + Math.floor(i / width)),
    ).filter((r): r is Room => !!r && r !== moving),
  ),
]
/** Why a room of this kind cannot start at the bay. `moving` is an existing room being moved or unstored. */
export function placeError(h: Hotel, kind: Kind, x: number, y: number, moving?: Room) {
  const width = widthOf(kind),
    height = heightOf(kind)
  for (let i = 0; i < width; i++)
    for (let j = 0; j < height; j++)
      if (!inGrid(x + i, y + j, cols(h)) || !hasCell(h, x + i, y + j))
        return width * height > 1
          ? `Needs ${width > 1 ? `${width} bays side by side` : 'a bay'}${height > 1 ? ' with bays above' : ''}`
          : 'Add a bay here first'
  if (moving && moving.x === x && moving.y === y) return 'Already here'
  const others = inTheWay(h, x, y, width, height, moving)
  // Two placed rooms of the same size can trade places.
  const other = others[0]
  if (
    other &&
    (!moving ||
      moving.y < 0 ||
      others.length > 1 ||
      widthOf(other.kind) !== width ||
      heightOf(other.kind) !== height ||
      other.x !== x ||
      other.y !== y)
  )
    return 'Bay is occupied'
  if (kind === 'lobby' && y !== 0) return 'The lobby stays on the ground floor'
  if (other?.kind === 'lobby' && moving!.y !== 0) return 'The lobby stays on the ground floor'
  if (!moving) {
    const k = kinds[kind]
    if (level(h) < k.level) return `Unlocks at level ${k.level}`
    if (h.rooms.filter((r) => r.kind === kind).length >= k.max) return `Only ${k.max} allowed (check storage)`
    if (h.cash < roomCost(h, kind)) return `Needs ${roomCost(h, kind)} coins`
  }
}

// After a layout change staff carry on from the bay they are in and re-plan their job from there.
function regroup(h: Hotel) {
  for (const s of h.staff) {
    const task = s.task
    release(s)
    if (!hasCell(h, s.at.x, s.at.y)) s.at = pos(home(h, s))
    const r = task && h.rooms.find((r) => r.id === task.room)
    if (!task || !r || r.y < 0) continue
    if (task.kind === 'clean' && r.dirty && placed(h, 'housekeeping').length) startTask(h, s, 'clean', r)
    if (task.kind === 'deliver' && r.guest?.request) startDelivery(h, s, r)
  }
}

/** Swaps a bed or wall piece: the old one goes to storage and owned pieces are reused for free. */
function restyle(h: Hotel, r: Room, part: 'bed' | 'picture', style: number) {
  const catalogue = part === 'bed' ? beds : pictures
  const stock = part === 'bed' ? h.bedStock : h.pictureStock
  if (!(part === 'bed' ? sleeps(r) : decorable(r)) || !Number.isInteger(style) || !catalogue[style])
    return 'Cannot decorate that'
  if (r[part] === style) return 'Already there'
  if (style) {
    if (stock[style]) stock[style]--
    else {
      const season = part === 'picture' ? pictures[style].season : undefined
      if (season !== undefined && season !== week(h) % 4) return 'Only on sale in its own week'
      if (level(h) < catalogue[style].level) return `Unlocks at level ${catalogue[style].level}`
      if (h.cash < catalogue[style].cost) return 'Not enough coins'
      spend(h, catalogue[style].cost)
      h.xp += 8
    }
  }
  if (r[part]) stock[r[part]]++
  r[part] = style
}

export function act(h: Hotel, a: Action): string | undefined {
  if (!a || typeof a !== 'object') return 'Invalid action'
  const spot = (n: number) => Number.isInteger(n) && n >= 0 && n < SPOTS

  if (a.type === 'expand') {
    const error = expandError(h, a.x, a.y)
    if (error) return error
    spend(h, cellCost(h, a.y))
    h.cells.push(cellKey(a.x, a.y))
    h.xp += 10
    return
  }
  if (a.type === 'demolish') {
    const error = demolishError(h, a.x, a.y)
    if (error) return error
    h.cells = h.cells.filter((c) => c !== cellKey(a.x, a.y))
    spend(h, -75)
    regroup(h)
    return
  }
  if (a.type === 'build') {
    if (!Object.hasOwn(kinds, a.kind) || a.kind === 'lobby') return 'Unknown room type'
    const error = placeError(h, a.kind, a.x, a.y)
    if (error) return error
    spend(h, roomCost(h, a.kind))
    const numbered = !!kinds[a.kind].sleeps
    let no = numbered ? a.y * 100 + 1 : 1
    while (h.rooms.some((r) => r.no === no && (numbered ? sleeps(r) : r.kind === a.kind))) no++
    h.rooms.push(room(h.nextId++, no, a.kind, a.x, a.y))
    h.xp += 20
    return
  }
  if (a.type === 'hire') {
    const error = hireError(h, a.role)
    if (error) return error
    spend(h, roles[a.role].cost)
    join(h, a.role, candidate(h))
    if (h.shift) dispatch(h)
    return
  }
  if (a.type === 'welcome') {
    if (!h.shift) return 'The hotel is closed — pay for a shift first'
    if (h.welcomeWait) return `The bell is ready in ${h.welcomeWait}s`
    const ready = guestRooms(h).filter((r) => !r.guest && !r.dirty)
    if (!ready.length) return 'No clean room is waiting for a guest'
    ready.forEach((r) => arrive(h, r, true))
    h.welcomeWait = 45
    return
  }
  if (a.type === 'treats') {
    if (h.treatWait) return `Fresh treats in ${h.treatWait}s`
    if (!placed(h, 'cafe').length) return 'Build a Café first'
    const staying = guestRooms(h).filter((r) => r.guest)
    if (!staying.length) return 'No guests to treat right now'
    if (h.cash < TREAT_COST) return 'Not enough coins'
    spend(h, TREAT_COST)
    for (const r of staying) {
      r.guest!.mood += 12
      note(h, r.id, `${r.guest!.name} loved the treat`)
    }
    h.rep = Math.min(100, h.rep + staying.length * 0.5)
    h.treatWait = 60
    return
  }
  if (a.type === 'pickup') {
    if (!Object.hasOwn(requests, a.want)) return 'Unknown item'
    if (!placed(h, requests[a.want].from).length) return `Build a ${kinds[requests[a.want].from].name} first`
    h.carry = a.want
    return
  }
  if (a.type === 'open') {
    const error = openError(h, a.hours)
    if (error) return error
    const cost = a.hours ? shiftCost(h, a.hours) : 0
    h.cash -= cost
    h.shiftSpend += cost
    book(h).shift += cost
    h.shift += a.hours ? a.hours * 3600 : 900
    dispatch(h)
    return
  }
  if (a.type === 'daily') {
    const day = Math.floor(h.last / DAY)
    if (h.daily.day >= day) return 'Come back tomorrow for the next gift'
    const streak = h.daily.day === day - 1 ? h.daily.streak + 1 : 1
    h.daily = { day, streak }
    earn(h, 100 + 50 * Math.min(streak - 1, 6), 'gifts')
    // The seventh day in a row also brings the week's featured piece.
    if (streak % 7 === 0) h.stock[featured(h)]++
    return
  }
  if (a.type === 'mascot') {
    if (!h.mascot) return 'Sprig has scampered off'
    const reward = climbReward(h)
    h.mascot = 0
    earn(h, reward, 'gifts')
    return
  }
  if (a.type === 'tutorial') {
    if (a.choice === 'replay') {
      h.tutorial = 0
      return
    }
    if (h.tutorial < 0) return 'The introduction is already over'
    if (a.choice === 'claim') {
      if (tutorialSteps(h).some((s) => !s.done)) return 'Finish every step first'
      if (!h.tutorialPaid) earn(h, TUTORIAL_REWARD, 'gifts')
      h.tutorialPaid = true
    } else if (a.choice !== 'skip') return 'Unknown choice'
    h.tutorial = -1
    return
  }
  if (a.type === 'rename') {
    const name = typeof a.name === 'string' ? a.name.trim().replace(/\s+/g, ' ') : ''
    if (!/^[\p{L}\p{N} '&-]{1,18}$/u.test(name)) return 'Use up to 18 letters, numbers or spaces'
    h.name = name
    return
  }
  if (a.type === 'uniform') {
    if (!placed(h, 'office').length) return "Build a Manager's office first"
    if (!Number.isInteger(a.style) || !uniforms[a.style]) return 'Unknown uniform'
    h.uniform = a.style
    return
  }
  if (a.type === 'sell') {
    const [catalogue, stock] =
      a.list === 'furniture'
        ? [furniture, h.stock]
        : a.list === 'bed'
          ? [beds, h.bedStock]
          : a.list === 'picture'
            ? [pictures, h.pictureStock]
            : []
    if (!catalogue || !stock || !Number.isInteger(a.item) || !stock[a.item]) return 'Nothing to sell'
    if (!catalogue[a.item].cost) return 'Earned pieces are keepsakes'
    stock[a.item]--
    earn(h, Math.floor(catalogue[a.item].cost * RESALE), 'sold')
    return
  }

  if (a.type === 'event') return actEvent(h, a.choice, a.need)
  if (a.type === 'challenge') return actChallenge(h, a.choice, a.key, a.room)
  if (a.type === 'rate') return setRate(h, a.kind, a.value)
  if (a.type === 'play') return startPuzzle(h, a.game, a.room)
  if (a.type === 'solve') return solvePuzzle(h, a.answer)
  if (a.type === 'achievement') return claimAchievement(h, a.key)
  if (a.type === 'empire') return actEmpire(h, a)
  if (a.type === 'train' || a.type === 'promote') {
    const s = h.staff.find((s) => s.id === a.staff)
    if (!s) return 'Unknown worker'
    const error = a.type === 'train' ? train(h, s, a.skill) : promote(h, s)
    if (!error && h.shift) dispatch(h)
    return error
  }

  const r = h.rooms.find((r) => r.id === a.id)
  if (!r) return 'Unknown room'
  if (a.type === 'fix') {
    if (r.y < 0) return 'Place the room first'
    return fixFault(h, r, a.how)
  }
  if (a.type === 'complaint') return answerComplaint(h, r, a.how)
  if (a.type === 'move') {
    const error = placeError(h, r.kind, a.x, a.y, r)
    if (error) return error
    const [other] = inTheWay(h, a.x, a.y, widthOf(r.kind), heightOf(r.kind), r)
    if (other) Object.assign(other, pos(r))
    r.x = a.x
    r.y = a.y
    regroup(h)
    return
  }
  if (a.type === 'store') {
    if (r.kind === 'lobby') return 'The lobby cannot be stored'
    if (r.y < 0) return 'Already stored'
    if (r.guest) {
      h.rep = Math.max(0, h.rep - 3)
      note(h, r.id, `${r.guest.name} left early`)
    }
    for (const o of h.rooms) if (o.guest?.visit?.room === r.id) o.guest.visit = undefined
    h.visitors = h.visitors.filter((v) => v.room !== r.id)
    r.guest = null
    // Pests travel with a room, so packing it away is not a free clean.
    if (!r.infested) {
      r.dirty = false
      r.neglect = 0
    }
    r.x = r.y = -1
    regroup(h)
    return
  }
  if (a.type === 'sellRoom') {
    if (r.y >= 0 || r.kind === 'lobby') return 'Store the room before selling it'
    for (const item of r.items) if (item !== null) h.stock[item]++
    if (r.bed) h.bedStock[r.bed]++
    if (r.picture) h.pictureStock[r.picture]++
    h.rooms = h.rooms.filter((o) => o !== r)
    earn(h, Math.floor(kinds[r.kind].cost * ROOM_RESALE), 'sold')
    return
  }
  if (r.y < 0) return 'Place the room first'
  if (a.type === 'finish') {
    const styles = a.surface === 'wall' ? walls : a.surface === 'floor' ? floors : undefined
    if (!styles || !decorable(r) || !Number.isInteger(a.style) || !styles[a.style])
      return 'Cannot decorate that'
    if (r[a.surface] === a.style) return 'Already applied'
    if (!h.owned[a.surface].includes(a.style)) {
      if (level(h) < styles[a.style].level) return `Unlocks at level ${styles[a.style].level}`
      if (h.cash < styles[a.style].cost) return 'Not enough coins'
      spend(h, styles[a.style].cost)
      h.owned[a.surface].push(a.style)
      h.xp += 5
    }
    r[a.surface] = a.style
    return
  }
  if (a.type === 'bed' || a.type === 'picture') return restyle(h, r, a.type, a.style)
  if (a.type === 'furnish') {
    const item = Number.isInteger(a.item) ? furniture[a.item] : undefined
    if (!item || !decorable(r) || !spot(a.spot)) return 'Cannot place that'
    if (r.items[a.spot] !== null) return 'Choose an empty spot'
    if (h.stock[a.item]) h.stock[a.item]--
    else {
      if ('reward' in item) return 'Earn this piece first'
      if (level(h) < item.level) return `Unlocks at level ${item.level}`
      if (h.cash < price(h, a.item)) return 'Not enough coins'
      spend(h, price(h, a.item))
      h.xp += 8
    }
    r.items[a.spot] = a.item
    return
  }
  if (a.type === 'shift') {
    if (!spot(a.from) || !spot(a.to) || a.from === a.to || r.items[a.from] === null) return 'Nothing to move'
    ;[r.items[a.from], r.items[a.to]] = [r.items[a.to], r.items[a.from]]
    return
  }
  if (a.type === 'unfurnish') {
    const item = spot(a.spot) ? r.items[a.spot] : null
    if (item === null) return 'Nothing to store'
    h.stock[item]++
    r.items[a.spot] = null
    return
  }
  if (a.type === 'pest') {
    if (!r.infested) return 'No pests here'
    // Never a dead end: an empty till still gets the pests removed.
    spend(h, Math.max(0, Math.min(PEST_COST, h.cash)))
    r.infested = r.dirty = false
    r.neglect = 0
    note(h, r.id, `Pest control cleared room ${r.no}`)
    return
  }
  if (a.type === 'tuck') {
    if (!asleep(r) || r.guest!.tucked) return 'No one to tuck in'
    r.guest!.tucked = true
    earn(h, TUCK_REWARD, 'gifts')
    return
  }
  if (a.type === 'clean') {
    if (r.infested) return 'Pests! Only pest control can clear this room'
    if (!r.dirty) return 'That room is already clean'
    r.dirty = false
    r.neglect = 0
    r.mess = 0
    r.shine = 18
    for (const s of h.staff) if (s.task?.kind === 'clean' && s.task.room === r.id) release(s)
    h.xp += 1
    note(h, r.id, `You tidied room ${r.no}`)
    return
  }
  if (a.type === 'serve') {
    if (!r.guest?.request) return 'No request here'
    if (h.carry !== r.guest.request.kind)
      return `Pick up ${requests[r.guest.request.kind].item.toLowerCase()} first`
    h.carry = null
    const helper = serving(h, r)
    if (helper) release(helper)
    fulfill(h, r)
    return
  }
  if (a.type === 'assign' || a.type === 'send') {
    const s = h.staff.find((s) => s.id === a.staff)
    if (!s) return 'Unknown staff member'
    if (!h.shift) return 'Your team is off shift — pay for a shift first'
    if (s.training) return `${s.name} is on a course`
    if (a.type === 'assign') {
      if (r.infested) return 'Pests! Only pest control can clear this room'
      if (!r.dirty) return 'That room is already clean'
      if (s.role !== 'housekeeper') return 'Only housekeepers clean rooms'
      if (h.staff.some((o) => o.task?.kind === 'clean' && o.task.room === r.id)) return 'Already on the way'
      startTask(h, s, 'clean', r)
    } else {
      if (!r.guest?.request) return 'No request here'
      const { role, from } = requests[r.guest.request.kind]
      if (s.role !== role) return `That is a job for a ${roles[role].title.toLowerCase()}`
      if (!placed(h, from).length) return `Build a ${kinds[from].name} first`
      if (serving(h, r)) return 'Already on the way'
      startDelivery(h, s, r)
    }
    return
  }
  return 'Unknown action'
}

export type Grant =
  | { kind: 'coins'; amount: number; xp?: number; text: string }
  | { kind: 'item'; item: number; text: string }
  | { kind: 'visitor'; from: string }
  | { kind: 'helper'; helper: Helper }
  | { kind: 'dismiss'; account: string }

/** Effects of other players. Only the social service calls this; clients cannot send grants. */
export function grant(h: Hotel, g: Grant): string | undefined {
  const lobby = placed(h, 'lobby')[0]
  if (g.kind === 'coins') {
    earn(h, g.amount, 'gifts')
    h.xp += g.xp ?? 0
    note(h, lobby.id, g.text)
  } else if (g.kind === 'item') {
    if (!furniture[g.item]) return 'Unknown gift'
    h.stock[g.item]++
    note(h, lobby.id, g.text)
  } else if (g.kind === 'visitor') {
    const f = facilities(h).find((f) => load(h, f.id) < kinds[f.kind].facility!.capacity)
    const path = f && route(h.cells, pos(lobby), pos(f))
    if (f && path)
      h.visitors.push({
        id: h.nextVisitor++,
        name: g.from,
        room: f.id,
        walk: 0,
        total: 5 + travelTime(path),
        t: 0,
      })
    note(h, lobby.id, `${g.from} sent a guest your way`)
  } else if (g.kind === 'helper') {
    if (!temps(h).some((r) => kinds[r.kind].facility!.role === g.helper.role))
      return 'No facility needs that worker'
    if (h.helpers.some((o) => o.account === g.helper.account)) return 'That friend already works here'
    h.helpers.push(g.helper)
  } else h.helpers = h.helpers.filter((o) => o.account !== g.account)
}

/** Roles a friend can be hired into: running a facility. */
export const friendRoles = (Object.keys(roles) as Role[]).filter((role) => !!kinds[roles[role].base].facility)
/** Gifts are modest pieces from the current level. */
export const giftable = (h: Hotel) =>
  furniture
    .map((f, i) => ({ f, i }))
    .filter(({ f }) => !('reward' in f) && f.cost <= 250 && f.level <= level(h))
    .map(({ i }) => i)

/** Guests doze for a while late in their stay. */
export function asleep(r: Room) {
  const g = r.guest
  if (!g || g.walk < g.total || g.request || g.visit) return false
  const start = Math.floor(kinds[r.kind].sleeps!.stay * 0.65)
  return g.t >= start && g.t < start + 12
}
