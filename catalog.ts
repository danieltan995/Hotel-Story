// Everything a player can buy, hire or unlock. Prices and limits are HoTeL StoRy II's own balance.

export const furniture = [
  { name: 'Fiddle leaf fig', cost: 120, appeal: 6, level: 1 },
  { name: 'Reading lamp', cost: 220, appeal: 12, level: 1 },
  { name: 'Velvet chair', cost: 350, appeal: 20, level: 1 },
  { name: 'Story bookshelf', cost: 450, appeal: 24, level: 2 },
  { name: 'Lantern aquarium', cost: 700, appeal: 36, level: 3 },
  { name: 'Tea table', cost: 180, appeal: 9, level: 1 },
  { name: 'Record player', cost: 380, appeal: 22, level: 2 },
  // Earned through design challenges and achievements; never sold.
  { name: 'Moss terrarium', cost: 0, appeal: 30, level: 1, reward: true },
  { name: 'Gilt mirror', cost: 0, appeal: 34, level: 1, reward: true },
  { name: 'Rocking horse', cost: 0, appeal: 28, level: 1, reward: true },
  { name: 'Hearth stove', cost: 0, appeal: 34, level: 1, reward: true },
  { name: 'Meadow harp', cost: 0, appeal: 44, level: 1, reward: true },
  { name: 'Kite chest', cost: 0, appeal: 32, level: 1, reward: true },
]
/** Furniture that can be bought: the rest is earned. */
export const BUYABLE = furniture.filter((f) => !f.reward).length
export const beds = [
  { name: 'Lodge bed', cost: 0, appeal: 0, level: 1 },
  { name: 'Patchwork bed', cost: 220, appeal: 10, level: 1 },
  { name: 'Canopy bed', cost: 500, appeal: 22, level: 2 },
  { name: 'Timber four-poster', cost: 850, appeal: 36, level: 4 },
]
export const pictures: {
  name: string
  cost: number
  appeal: number
  level: number
  /** Limited pieces are only on sale in their week of the four-week rotation. */
  season?: number
}[] = [
  { name: 'Mountain print', cost: 0, appeal: 0, level: 1 },
  { name: 'Cuckoo clock', cost: 250, appeal: 9, level: 1 },
  { name: 'Woven snowshoes', cost: 300, appeal: 11, level: 2 },
  { name: 'Star chart', cost: 520, appeal: 19, level: 3 },
  { name: 'Autumn wreath', cost: 340, appeal: 15, level: 1, season: 0 },
  { name: 'Frost lantern', cost: 360, appeal: 16, level: 1, season: 1 },
  { name: 'Blossom scroll', cost: 360, appeal: 16, level: 1, season: 2 },
  { name: 'Trail kite', cost: 340, appeal: 15, level: 1, season: 3 },
]
/** This share off the week's featured furniture. */
export const FEATURE_OFF = 0.3
export const walls = [
  { name: 'Lodge classic', cost: 0, appeal: 0, level: 1 },
  { name: 'Sage stripe', cost: 150, appeal: 4, level: 1 },
  { name: 'Alpine blue', cost: 300, appeal: 8, level: 1 },
  { name: 'Berry blossom', cost: 450, appeal: 12, level: 2 },
]
export const floors = [
  { name: 'Honey planks', cost: 0, appeal: 0, level: 1 },
  { name: 'Walnut boards', cost: 150, appeal: 4, level: 1 },
  { name: 'Checker tiles', cost: 250, appeal: 7, level: 2 },
  { name: 'Moss carpet', cost: 350, appeal: 10, level: 2 },
]
/** Unused decorations sell back for this share of their price. */
export const RESALE = 0.4
/** A whole stored room sells back for this share of its building price. */
export const ROOM_RESALE = 0.5

type Sleeps = { stay: number; pay: number; xp: number; meter: number }
type Facility = { price: number; capacity: number; time: number; role: string; blurb: string }
type RoomKind = {
  name: string
  cost: number
  max: number
  level: number
  width: number
  height: number // floors it spans; tall rooms keep a gallery walkway upstairs
  sleeps?: Sleeps
  facility?: Facility
}
const kind = (name: string, cost: number, max: number, level: number, extra: Partial<RoomKind> = {}) =>
  ({ name, cost, max, level, width: 1, height: 1, ...extra }) as RoomKind
const earns = (price: number, capacity: number, time: number, role: string, blurb: string) => ({
  facility: { price, capacity, time, role, blurb },
})

export const kinds = {
  lobby: kind('Lobby', 0, 1, 1),
  guest: kind('Guest room', 500, 18, 1, { sleeps: { stay: 60, pay: 30, xp: 5, meter: 60 } }),
  suite: kind('Mountain suite', 1600, 6, 3, {
    width: 2,
    sleeps: { stay: 90, pay: 80, xp: 12, meter: 130 },
  }),
  cafe: kind('Café', 600, 2, 1, earns(10, 3, 12, 'server', 'Coffee and pastries')),
  gym: kind('Fitness room', 900, 2, 2, earns(16, 2, 15, 'trainer', 'Climbing wall and weights')),
  arcade: kind('Games room', 1100, 2, 3, earns(14, 3, 14, 'host', 'Pinball and board games')),
  bistro: kind('Bistro', 1800, 2, 3, { width: 2, ...earns(26, 4, 18, 'chef', 'Hearty mountain suppers') }),
  cinema: kind('Cinema', 2200, 1, 4, { width: 2, ...earns(24, 6, 22, 'usher', 'Films under the stars') }),
  pool: kind('Hot spring pool', 2800, 1, 5, {
    width: 2,
    ...earns(34, 4, 20, 'lifeguard', 'A steaming soak'),
  }),
  housekeeping: kind('Housekeeping', 400, 2, 1),
  lounge: kind('Fireside lounge', 700, 2, 2),
  office: kind("Manager's office", 800, 1, 2),
  booking: kind('Booking desk', 600, 1, 2),
  bar: kind('Cocoa bar', 1200, 2, 3, earns(18, 3, 14, 'bartender', 'Spiced cocoa and cider')),
  loft: kind('Treetop loft', 2000, 4, 4, {
    height: 2,
    sleeps: { stay: 80, pay: 60, xp: 10, meter: 100 },
  }),
  penthouse: kind('Summit penthouse', 4500, 2, 6, {
    width: 2,
    height: 2,
    sleeps: { stay: 120, pay: 160, xp: 25, meter: 170 },
  }),
}
export type Kind = keyof typeof kinds

/** Total bays a hotel may own at each level. */
export const BLOCKS = [9, 12, 16, 20, 24, 27, 30, 30]
export const LEVELS = [0, 60, 180, 400, 800, 1400, 2200, 3200]

export const requests = {
  towels: { item: 'Fresh towels', from: 'housekeeping', role: 'housekeeper', icon: '🧺' },
  snack: { item: 'Snack tray', from: 'cafe', role: 'server', icon: '☕' },
  map: { item: 'Trail map', from: 'lobby', role: 'concierge', icon: '🗺️' },
  basket: { item: 'Golden welcome basket', from: 'lobby', role: 'concierge', icon: '🧺✨' }, // VIP guests only
} as const
export type Want = keyof typeof requests

const job = (title: string, base: Kind, cost: number, duties: string, names: string[]) => ({
  title,
  base,
  cost,
  duties,
  names,
})
export const roles = {
  housekeeper: job('Housekeeper', 'housekeeping', 600, 'Cleans rooms and delivers fresh towels', [
    'Poppy',
    'Fern',
    'Tansy',
  ]),
  server: job('Café server', 'cafe', 500, 'Runs the café and brings snack trays', [
    'Milo',
    'Basil',
    'Clover',
  ]),
  concierge: job('Concierge', 'lobby', 450, 'Delivers trail maps and VIP welcome baskets', [
    'Hazel',
    'Rowan',
    'Linden',
  ]),
  trainer: job('Trainer', 'gym', 500, 'Staffs the fitness room', ['Ash', 'Cedar']),
  host: job('Games host', 'arcade', 500, 'Staffs the games room', ['Juno', 'Pip']),
  chef: job('Chef', 'bistro', 700, 'Cooks in the bistro', ['Sorrel', 'Basque']),
  usher: job('Usher', 'cinema', 650, 'Runs the cinema', ['Orla']),
  lifeguard: job('Lifeguard', 'pool', 700, 'Watches the pool', ['Brook']),
  bartender: job('Bartender', 'bar', 600, 'Mixes drinks at the cocoa bar', ['Nico', 'Wren']),
}
export type Role = keyof typeof roles

/** Paid opening hours. Longer shifts save visits but cost more per hour. */
export const SHIFTS = [
  { hours: 1, factor: 1 },
  { hours: 8, factor: 1.15 },
  { hours: 24, factor: 1.3 },
  { hours: 48, factor: 1.45 },
]
export const uniforms = [
  { name: 'Pine green', color: '#357a76' },
  { name: 'Mulberry', color: '#8c3f5b' },
  { name: 'Lake blue', color: '#3d5a80' },
  { name: 'Larch gold', color: '#8a6d1f' },
]
