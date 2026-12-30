// What a room is like: attributes from its decor and position, its theme, and the hotel's identity.
import {
  ATTRIBUTES,
  THEMES,
  bedStyle,
  floorStyle,
  furnitureStyle,
  pictureStyle,
  types,
  wallStyle,
  type Attribute,
  type Style,
  type Theme,
  type TypeId,
} from './content.ts'
import { cellKey, guestRooms, placed, widthOf, type Hotel, type Room } from './game.ts'

const LOUD = ['arcade', 'cinema', 'bistro', 'bar']
export type Attributes = Record<Attribute, number>

const stylesOf = (r: Room): Style[] => [
  ...r.items.flatMap((i) => (i === null ? [] : [furnitureStyle[i]])),
  ...(r.bed ? [bedStyle[r.bed]] : []),
  ...(r.picture ? [pictureStyle[r.picture]] : []),
  ...(r.wall ? [wallStyle[r.wall]] : []),
  ...(r.floor ? [floorStyle[r.floor]] : []),
]

/** Cleanliness: freshly scrubbed rooms sparkle; dirty rooms get worse the longer they wait. */
export const cleanliness = (r: Room) =>
  r.infested ? 0 : r.dirty ? Math.max(10, 40 - Math.floor(r.neglect / 600)) : Math.min(100, 65 + r.shine)

export function attributes(h: Hotel, r: Room): Attributes {
  const total: Attributes = {
    comfort: 8,
    luxury: 0,
    atmosphere: 4,
    entertainment: 0,
    privacy: 4,
    cleanliness: 0,
  }
  for (const style of stylesOf(r)) ATTRIBUTES.forEach((name, i) => (total[name] += style.a[i]))
  if (r.kind === 'suite') total.luxury += 10
  if (r.kind === 'suite') total.comfort += 6
  if (r.kind === 'suite') total.privacy += 8
  if (r.kind === 'loft') ((total.atmosphere += 12), (total.entertainment += 8))
  if (r.kind === 'penthouse') ((total.luxury += 22), (total.privacy += 10), (total.comfort += 10))
  if (r.y >= 0) {
    const width = widthOf(r.kind)
    // Upper floors and corner rooms are quieter; loud neighbours and city streets are not.
    total.privacy += Math.min(12, r.y * 6)
    if (!h.cells.includes(cellKey(r.x - 1, r.y)) || !h.cells.includes(cellKey(r.x + width, r.y)))
      total.privacy += 8
    const beside = placed(h).filter(
      (o) =>
        LOUD.includes(o.kind) &&
        ((o.y === r.y && (o.x + widthOf(o.kind) === r.x || o.x === r.x + width)) ||
          (o.y === r.y - 1 && o.x < r.x + width && o.x + widthOf(o.kind) > r.x)),
    ).length
    total.privacy -= 12 * beside
    if (h.location === 'city' && r.y < 2) total.privacy -= 10
  }
  if (r.fault) ((total.comfort -= 16), (total.luxury -= 10))
  for (const name of ATTRIBUTES) total[name] = Math.max(0, total[name])
  total.cleanliness = cleanliness(r)
  return total
}

/** A room has a theme when at least three of its pieces share it. */
export function themeOf(r: Room): { theme?: Theme; pieces: number } {
  const counts = THEMES.map((theme) => stylesOf(r).filter((s) => s.theme === theme).length)
  const pieces = Math.max(...counts)
  return pieces >= 3 ? { theme: THEMES[counts.indexOf(pieces)], pieces } : { pieces }
}

export const TARGETS: Record<Attribute, number> = {
  comfort: 24,
  luxury: 24,
  atmosphere: 22,
  entertainment: 16,
  privacy: 18,
  cleanliness: 70,
}

/** How well a room and the hotel's facilities suit a kind of traveler, with the reasons shown to players. */
export function fit(h: Hotel, r: Room, type: TypeId) {
  const want = types[type]
  const values = attributes(h, r)
  const reasons = want.wants.map((a) => ({
    text: `${a} ${values[a]}/${TARGETS[a]}`,
    met: values[a] >= TARGETS[a],
  }))
  let score = reasons.reduce((n, o) => n + (o.met ? 9 : -5), 0)
  const themed = themeOf(r).theme === want.theme
  reasons.push({ text: `${want.theme} theme`, met: themed })
  if (themed) score += 12
  const found = want.facilities.filter((kind) => placed(h).some((o) => o.kind === kind))
  reasons.push({ text: `likes a ${want.facilities.join(' or ')}`, met: !!found.length })
  score += Math.min(12, found.length * 6)
  return { score, reasons }
}

export const IDENTITIES: Record<TypeId, string> = {
  business: 'Business retreat',
  family: 'Family lodge',
  backpacker: 'Walkers’ hostel',
  critic: 'Luxury hideaway',
  influencer: 'Creative hotspot',
  couple: 'Romantic escape',
  retiree: 'Quiet country house',
}
/** What the hotel is known for: the traveler type its rooms and facilities suit best, if any stands out. */
export function identity(h: Hotel): { type?: TypeId; name: string; scores: [TypeId, number][] } {
  const rooms = guestRooms(h)
  const scores = (Object.keys(types) as TypeId[])
    .map((type): [TypeId, number] => [
      type,
      rooms.length ? Math.round(rooms.reduce((n, r) => n + fit(h, r, type).score, 0) / rooms.length) : 0,
    ])
    .sort((a, b) => b[1] - a[1])
  const type = scores[0][1] >= 10 ? scores[0][0] : undefined
  return { type, name: type ? IDENTITIES[type] : 'Still finding its character', scores }
}
