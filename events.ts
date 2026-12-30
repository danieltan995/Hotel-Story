// Optional group bookings and small operational troubles (priority 2). Timers only run while you play.
import { events, type EventDef, type Need } from './content.ts'
import { kinds, roles } from './catalog.ts'
import { arrive, earn, guestRooms, level, note, placed, spend, type Hotel, type Room } from './game.ts'
import { attributes } from './rooms.ts'

export const OFFER_EVERY = 420
export const OFFER_FOR = 180
export const PREPARE = 300
export const PATCH_COST = 60
export const REPAIR_COST = 220
export const COMPLAINT_FOR = 90
export type Offer = { id: string; left: number }
export type Booking = { id: string; light: boolean; left: number; hired: string[] }

export const eventById = (id: string) => events.find((e) => e.id === id)!
export const plan = (def: EventDef, light: boolean) =>
  light ? { ...def, ...def.lighter, xp: Math.round(def.xp * 0.4) } : def

const readyRooms = (h: Hotel) => guestRooms(h).filter((r) => !r.guest && !r.dirty && !r.infested && !r.fault)

export function checkNeeds(h: Hotel, needs: Need[], hired: string[] = []) {
  return needs.map((need) => {
    if (need.type === 'rooms') {
      const n = readyRooms(h).length
      return { text: `${need.n} clean, empty guest rooms (${Math.min(n, need.n)} ready)`, met: n >= need.n }
    }
    if (need.type === 'facility') {
      const name = kinds[need.kind as keyof typeof kinds].name
      const own = !!placed(h, need.kind as keyof typeof kinds).length
      return {
        text: own
          ? `${name} for the party`
          : hired.includes(need.kind)
            ? `Hired ${name.toLowerCase()} service`
            : `A ${name}`,
        met: own || hired.includes(need.kind),
        hire: own || hired.includes(need.kind) ? undefined : need.hire,
        kind: need.kind,
      }
    }
    if (need.type === 'attribute') {
      const best = Math.max(
        0,
        ...[...guestRooms(h), ...placed(h, 'lounge')].map((r) => attributes(h, r)[need.attribute]),
      )
      return { text: `A room with ${need.attribute} ${need.min}+ (best ${best})`, met: best >= need.min }
    }
    const met = h.staff.some((s) => s.role === need.role && !s.training)
    return { text: `A ${roles[need.role].title.toLowerCase()} on duty`, met }
  })
}

/** Pays out, seats the party's guests and clears the booking. Removing it first stops a second payout. */
function resolve(h: Hotel) {
  const booking = h.booking!
  h.booking = null
  const def = plan(eventById(booking.id), booking.light)
  const needs = checkNeeds(h, def.needs, booking.hired)
  const met = needs.filter((n) => n.met).length
  const share = met === needs.length ? 1 : met * 2 >= needs.length ? 0.4 : 0
  const lobby = placed(h, 'lobby')[0]
  if (!share) {
    h.rep = Math.max(0, h.rep - 3)
    h.eventResult = {
      name: def.name,
      text: 'It fell through. Reputation −3.',
      coins: 0,
      met,
      of: needs.length,
    }
  } else {
    const coins = Math.round(def.reward * share)
    earn(h, coins, 'gifts')
    h.xp += Math.round(def.xp * share)
    h.rep = Math.min(100, h.rep + 5 * share)
    const souvenir = share === 1 && !booking.light ? eventById(booking.id).souvenir : undefined
    if (souvenir) h.souvenirs[souvenir] = (h.souvenirs[souvenir] ?? 0) + 1
    const rooms = def.needs.find((n) => n.type === 'rooms')
    if (rooms?.type === 'rooms')
      for (const r of readyRooms(h).slice(0, rooms.n)) {
        arrive(h, r, false)
        if (r.guest) r.guest.event = booking.id
      }
    h.eventResult = {
      name: def.name,
      text: `${share === 1 ? 'A triumph' : 'It went well enough'}: +${coins}${souvenir ? `, and a souvenir: ${souvenir}` : ''}.`,
      coins,
      met,
      of: needs.length,
    }
    h.eventsDone++
  }
  note(h, lobby.id, `${def.name}: ${h.eventResult.text}`)
}

export type EventChoice = 'accept' | 'light' | 'decline' | 'hire' | 'begin' | 'cancel' | 'dismiss'
export function actEvent(h: Hotel, choice: EventChoice, kind?: string): string | undefined {
  if (choice === 'dismiss') {
    h.eventResult = null
    return
  }
  if (choice === 'accept' || choice === 'light' || choice === 'decline') {
    if (!h.offer) return 'That booking is no longer on offer'
    const id = h.offer.id
    h.offer = null
    if (choice !== 'decline') h.booking = { id, light: choice === 'light', left: PREPARE, hired: [] }
    return
  }
  const booking = h.booking
  if (!booking) return 'No booking in preparation'
  const def = plan(eventById(booking.id), booking.light)
  if (choice === 'hire') {
    const need = def.needs.find((n) => n.type === 'facility' && n.kind === kind)
    if (
      !need ||
      need.type !== 'facility' ||
      booking.hired.includes(need.kind) ||
      placed(h, need.kind as 'cafe').length
    )
      return 'Nothing to hire in'
    if (h.cash < need.hire) return `Needs ${need.hire} coins`
    spend(h, need.hire)
    booking.hired.push(need.kind)
    return
  }
  if (choice === 'cancel') {
    h.booking = null
    h.rep = Math.max(0, h.rep - 1)
    return
  }
  if (choice !== 'begin') return 'Unknown choice'
  if (!checkNeeds(h, def.needs, booking.hired).every((n) => n.met)) return 'Not everything is ready yet'
  resolve(h)
}

export function tickEvents(h: Hotel) {
  if (h.offer && --h.offer.left <= 0) h.offer = null
  if (h.booking && --h.booking.left <= 0) resolve(h)
  if (!h.offer && !h.booking && h.clock % OFFER_EVERY === 60) {
    const open = events.filter((e) => e.level <= level(h))
    h.offer = { id: open[h.eventsSeen++ % open.length].id, left: OFFER_FOR }
  }
  tickTroubles(h)
}

const lounging = (h: Hotel) =>
  guestRooms(h).filter((r) => r.guest && r.guest.walk >= r.guest.total && !r.guest.complaint)

function tickTroubles(h: Hotel) {
  for (const r of guestRooms(h)) {
    if (r.fault) r.fault++
    const c = r.guest?.complaint
    if (c && --c.left <= 0) {
      r.guest!.complaint = undefined
      r.guest!.mood -= 15
      note(h, r.id, `${r.guest!.name} is still unhappy`)
    }
  }
  // Nothing goes wrong until the hotel has found its feet.
  if (h.stays < 4) return
  if (h.clock % 540 === 300 && !h.rooms.some((r) => r.fault)) {
    const rooms = guestRooms(h)
    const r = rooms.find((r) => r.patched) ?? rooms[h.clock % rooms.length]
    if (r) {
      r.fault = 1
      r.patched = false
      note(h, r.id, `The radiator broke in room ${r.no}`)
    }
  }
  if (h.clock % 660 === 500) {
    const staying = lounging(h)
    const r = staying.find((r) => attributes(h, r).privacy < 12) ?? staying[h.clock % (staying.length || 1)]
    if (r?.guest)
      r.guest.complaint = {
        text:
          attributes(h, r).privacy < 12 ? 'I can hear everything next door!' : 'The pillow is terribly flat.',
        left: COMPLAINT_FOR,
      }
  }
}

export function fixFault(h: Hotel, r: Room, how: 'patch' | 'repair'): string | undefined {
  if (!r.fault) return 'Nothing is broken there'
  const cost = how === 'patch' ? PATCH_COST : how === 'repair' ? REPAIR_COST : undefined
  if (cost === undefined) return 'Unknown repair'
  if (h.cash < cost) return `Needs ${cost} coins`
  spend(h, cost)
  r.fault = 0
  // A patch is cheaper, but that room is first in line for the next breakdown.
  r.patched = how === 'patch'
  note(h, r.id, how === 'patch' ? `Room ${r.no} is patched up` : `Room ${r.no} is properly repaired`)
}

export type ComplaintAnswer = 'apologise' | 'comp' | 'move'
export function answerComplaint(h: Hotel, r: Room, how: ComplaintAnswer): string | undefined {
  const g = r.guest
  if (!g?.complaint) return 'No complaint to answer'
  if (how === 'apologise') g.mood += 4
  else if (how === 'comp') {
    g.comped = true
    g.mood += 25
  } else if (how === 'move') {
    const other = readyRooms(h).find((o) => o !== r && o.kind === r.kind)
    if (!other) return 'No clean room of that kind is free'
    other.guest = { ...g, visit: undefined, request: undefined }
    other.guest.mood += 18
    r.guest = null
    r.dirty = true
    r.neglect = 0
  } else return 'Unknown answer'
  g.complaint = undefined
  if (how === 'move') for (const o of guestRooms(h)) if (o.guest) o.guest.complaint = undefined
  note(
    h,
    r.id,
    how === 'comp'
      ? `${g.name}: “That is very kind.”`
      : how === 'move'
        ? `${g.name} moved rooms`
        : `${g.name} accepts the apology`,
  )
}
