// HoTeL StoRy II's original characters and content. Rules that use them live in the feature modules.
import type { Role } from './catalog.ts'

export const ATTRIBUTES = ['comfort', 'luxury', 'atmosphere', 'entertainment', 'privacy'] as const
export type Attribute = (typeof ATTRIBUTES)[number] | 'cleanliness'
export const THEMES = ['rustic', 'nature', 'elegant', 'playful'] as const
export type Theme = (typeof THEMES)[number]

/** [comfort, luxury, atmosphere, entertainment, privacy] plus the theme a piece belongs to. */
export type Style = { a: [number, number, number, number, number]; theme?: Theme }
const s = (a: Style['a'], theme?: Theme): Style => ({ a, theme })

export const furnitureStyle: Style[] = [
  s([0, 0, 8, 0, 4], 'nature'), // fig
  s([8, 2, 6, 0, 0], 'rustic'), // lamp
  s([14, 8, 0, 0, 0], 'elegant'), // chair
  s([4, 2, 8, 6, 8], 'rustic'), // bookshelf
  s([0, 8, 16, 6, -2], 'nature'), // aquarium
  s([6, 6, 6, 0, 0], 'elegant'), // tea table
  s([0, 0, 8, 20, -8], 'playful'), // record player
  // Earned pieces
  s([6, 0, 12, 0, 10], 'nature'), // moss terrarium wall
  s([4, 18, 10, 0, 4], 'elegant'), // gilt mirror
  s([0, 0, 6, 22, -4], 'playful'), // rocking horse
  s([16, 4, 8, 0, 8], 'rustic'), // hearth stove
  s([10, 14, 14, 0, 6], 'elegant'), // harp
  s([8, 0, 10, 14, 0], 'playful'), // kite chest
]
export const bedStyle: Style[] = [
  s([0, 0, 0, 0, 0]),
  s([14, 0, 4, 0, 0], 'rustic'),
  s([14, 18, 6, 0, 8], 'elegant'),
  s([22, 14, 8, 0, 6], 'rustic'),
]
export const pictureStyle: Style[] = [
  s([0, 0, 0, 0, 0]),
  s([0, 2, 6, 4, -2], 'rustic'),
  s([0, 0, 10, 4, 0], 'nature'),
  s([0, 8, 10, 6, 0], 'elegant'),
  s([0, 2, 12, 2, 0], 'nature'),
  s([2, 8, 10, 0, 2], 'elegant'),
  s([0, 6, 12, 0, 2], 'nature'),
  s([0, 0, 6, 14, 0], 'playful'),
]
export const wallStyle: Style[] = [
  s([0, 0, 0, 0, 0]),
  s([2, 2, 4, 0, 4], 'nature'),
  s([4, 6, 4, 0, 6], 'elegant'),
  s([2, 4, 6, 6, 0], 'playful'),
]
export const floorStyle: Style[] = [
  s([0, 0, 0, 0, 0]),
  s([2, 6, 4, 0, 2], 'rustic'),
  s([0, 6, 2, 6, 0], 'playful'),
  s([10, 0, 4, 0, 8], 'nature'),
]

export type TypeId = 'business' | 'family' | 'backpacker' | 'critic' | 'influencer' | 'couple' | 'retiree'
export type TravelerType = {
  label: string
  /** Highest nightly rate, as a percent of the standard rate, they accept for an unfurnished room. */
  budget: number
  wants: Attribute[]
  facilities: string[]
  theme: Theme
  habit: string
  /** Effects on the stay. */
  patience: number
  tip: number
  mess: number
  repWeight: number
}
export const types: Record<TypeId, TravelerType> = {
  business: {
    label: 'Business traveler',
    budget: 140,
    wants: ['comfort', 'privacy'],
    facilities: ['cafe', 'gym'],
    theme: 'elegant',
    habit: 'Short on time: requests run out faster.',
    patience: 0.8,
    tip: 1.2,
    mess: 0,
    repWeight: 1,
  },
  family: {
    label: 'Family',
    budget: 115,
    wants: ['entertainment', 'comfort'],
    facilities: ['arcade', 'pool'],
    theme: 'playful',
    habit: 'Leaves a bigger mess, but forgives waiting.',
    patience: 1.4,
    tip: 1,
    mess: 4,
    repWeight: 1,
  },
  backpacker: {
    label: 'Backpacker',
    budget: 100,
    wants: ['cleanliness', 'atmosphere'],
    facilities: ['lounge', 'cafe'],
    theme: 'nature',
    habit: 'Counts coins; happy with simple, clean rooms.',
    patience: 1.3,
    tip: 0.6,
    mess: 0,
    repWeight: 0.8,
  },
  critic: {
    label: 'Critic',
    budget: 160,
    wants: ['luxury', 'cleanliness'],
    facilities: ['bistro', 'bar'],
    theme: 'elegant',
    habit: 'Their review counts double.',
    patience: 0.9,
    tip: 1,
    mess: 0,
    repWeight: 2.2,
  },
  influencer: {
    label: 'Influencer',
    budget: 130,
    wants: ['atmosphere', 'entertainment'],
    facilities: ['pool', 'bar', 'cinema'],
    theme: 'playful',
    habit: 'A delighted stay brings walk-in visitors.',
    patience: 1,
    tip: 1.1,
    mess: 1,
    repWeight: 1.4,
  },
  couple: {
    label: 'Couple',
    budget: 135,
    wants: ['privacy', 'atmosphere'],
    facilities: ['bistro', 'cinema'],
    theme: 'rustic',
    habit: 'Loves quiet rooms away from noisy facilities.',
    patience: 1.1,
    tip: 1.2,
    mess: 0,
    repWeight: 1,
  },
  retiree: {
    label: 'Retiree',
    budget: 120,
    wants: ['comfort', 'atmosphere'],
    facilities: ['lounge', 'bistro'],
    theme: 'rustic',
    habit: 'Patient and loyal; returns often.',
    patience: 1.5,
    tip: 1,
    mess: 0,
    repWeight: 1,
  },
}

export type Traveler = { id: string; name: string; type: TypeId; bio: string }
const t = (name: string, type: TypeId, bio: string): Traveler => ({ id: name.toLowerCase(), name, type, bio })
export const travelers: Traveler[] = [
  t('Mira', 'critic', 'Writes a mountain travel column in green ink.'),
  t('Otto', 'business', 'Sells weather instruments between valleys.'),
  t('Juniper', 'influencer', 'Films sunrise from every balcony.'),
  t('Pax', 'backpacker', 'Carries one spoon and many stories.'),
  t('Nell', 'couple', 'Celebrating a tenth anniversary, again.'),
  t('Bram', 'family', 'Travels with three children and a kite.'),
  t('Sana', 'business', 'Designs bridges and checks yours.'),
  t('Teo', 'backpacker', 'Sketching every station on the line.'),
  t('Willa', 'retiree', 'Kept a lighthouse for thirty years.'),
  t('Koji', 'family', 'Teaching the twins to play cards.'),
  t('Ines', 'influencer', 'Reviews hot chocolate to two million mugs.'),
  t('Rune', 'retiree', 'Carves spoons on the porch.'),
  t('Ada', 'business', 'Drafts contracts on night trains.'),
  t('Bo', 'family', 'Brings a very large stuffed goat.'),
  t('Cleo', 'critic', 'Has never given a full five stars.'),
  t('Dario', 'couple', 'Plans proposals that keep slipping.'),
  t('Elke', 'retiree', 'Birdwatcher with a flask of tea.'),
  t('Fen', 'backpacker', 'Walking to the sea, slowly.'),
  t('Gus', 'business', 'Always on a call about cheese.'),
  t('Hana', 'couple', 'Here for the stars, together.'),
  t('Ivo', 'family', 'Lost a shoe in every hotel so far.'),
  t('Jun', 'influencer', 'Dances in every lift.'),
  t('Lior', 'critic', 'Inspects pillows with a ruler.'),
  t('Maren', 'backpacker', 'Collects postage stamps from inns.'),
]
export const travelerById = new Map(travelers.map((t) => [t.id, t]))

export const LOYALTY = [
  { name: 'New face', visits: 0 },
  { name: 'Familiar', visits: 1 },
  { name: 'Regular', visits: 3 },
  { name: 'Devotee', visits: 6 },
] as const

/** Recurring characters' story chains, checked when they check out. */
export type Goal =
  | { type: 'stay'; min: number }
  | { type: 'theme'; theme: Theme; min: number }
  | { type: 'facility'; min: number }
export type Story = {
  who: string
  title: string
  steps: { text: string; goal: Goal; reward: number; line: string }[]
}
export const stories: Story[] = [
  {
    who: 'mira',
    title: 'The green ink column',
    steps: [
      {
        text: 'Give Mira a stay with satisfaction 60+',
        goal: { type: 'stay', min: 60 },
        reward: 200,
        line: '“Promising. I will be back.”',
      },
      {
        text: 'Host her in an elegant room with satisfaction 70+',
        goal: { type: 'theme', theme: 'elegant', min: 70 },
        reward: 400,
        line: '“Someone here has taste.”',
      },
      {
        text: 'Give her a stay with satisfaction 85+',
        goal: { type: 'stay', min: 85 },
        reward: 900,
        line: 'Her column calls you the valley’s best-kept secret.',
      },
    ],
  },
  {
    who: 'bram',
    title: 'The runaway kite',
    steps: [
      {
        text: 'Give Bram’s family a stay with satisfaction 55+',
        goal: { type: 'stay', min: 55 },
        reward: 200,
        line: '“The children want to live here.”',
      },
      {
        text: 'Let them use a facility they love',
        goal: { type: 'facility', min: 50 },
        reward: 350,
        line: 'The kite is found behind the pinball machine.',
      },
      {
        text: 'Host them in a playful room with satisfaction 70+',
        goal: { type: 'theme', theme: 'playful', min: 70 },
        reward: 700,
        line: 'They leave you the kite.',
      },
    ],
  },
  {
    who: 'willa',
    title: 'Lighthouse letters',
    steps: [
      {
        text: 'Give Willa a stay with satisfaction 60+',
        goal: { type: 'stay', min: 60 },
        reward: 200,
        line: '“It is quiet here. Like the lamp room.”',
      },
      {
        text: 'Host her in a rustic room with satisfaction 70+',
        goal: { type: 'theme', theme: 'rustic', min: 70 },
        reward: 400,
        line: 'She reads you a letter she never sent.',
      },
      {
        text: 'Give her a stay with satisfaction 80+',
        goal: { type: 'stay', min: 80 },
        reward: 800,
        line: 'Her old lamp now lights your porch.',
      },
    ],
  },
]

export type TraitId = 'steady' | 'brisk' | 'charming' | 'meticulous' | 'thrifty' | 'handy' | 'quick'
export const traits: Record<TraitId, { label: string; effect: string }> = {
  steady: { label: 'Steady', effect: 'Reliable, no special effect' },
  brisk: { label: 'Brisk', effect: 'Walks 20% faster' },
  charming: { label: 'Charming', effect: '+4 guest mood and +3 tip on deliveries' },
  meticulous: { label: 'Meticulous', effect: 'Cleans 3 seconds faster' },
  thrifty: { label: 'Thrifty', effect: 'Saves 2 wage coins on every stay' },
  handy: { label: 'Handy', effect: 'Repairs faults in half the time' },
  quick: { label: 'Quick study', effect: '50% more work experience' },
}
export const SKILLS = ['speed', 'charm', 'care'] as const
export type Skill = (typeof SKILLS)[number]
export const GRADES = [
  { name: 'Trainee', xp: 0, cost: 0 },
  { name: 'Senior', xp: 20, cost: 300 },
  { name: 'Lead', xp: 60, cost: 800 },
  { name: 'Manager', xp: 100, cost: 1500 },
]
export const MAX_SKILL = 5

export type Need =
  | { type: 'rooms'; n: number }
  | { type: 'facility'; kind: string; hire: number }
  | { type: 'attribute'; attribute: Attribute; min: number }
  | { type: 'staff'; role: Role }
export type EventDef = {
  id: string
  name: string
  blurb: string
  level: number
  needs: Need[]
  reward: number
  xp: number
  souvenir: string
  /** A smaller alternative with easier needs and a smaller reward. */
  lighter: { name: string; needs: Need[]; reward: number }
}
export const events: EventDef[] = [
  {
    id: 'wedding',
    name: 'Mountain wedding',
    blurb: 'Nell’s cousin wants to marry under your roof.',
    level: 1,
    needs: [
      { type: 'rooms', n: 2 },
      { type: 'facility', kind: 'cafe', hire: 250 },
      { type: 'attribute', attribute: 'atmosphere', min: 20 },
    ],
    reward: 900,
    xp: 60,
    souvenir: 'Pressed edelweiss',
    lighter: {
      name: 'Small elopement',
      needs: [
        { type: 'rooms', n: 1 },
        { type: 'facility', kind: 'cafe', hire: 120 },
      ],
      reward: 350,
    },
  },
  {
    id: 'conference',
    name: 'Cartographers’ conference',
    blurb: 'Twelve mapmakers, one very long table.',
    level: 2,
    needs: [
      { type: 'rooms', n: 3 },
      { type: 'attribute', attribute: 'privacy', min: 12 },
      { type: 'staff', role: 'concierge' },
    ],
    reward: 1200,
    xp: 80,
    souvenir: 'Hand-drawn valley map',
    lighter: {
      name: 'Working lunch',
      needs: [
        { type: 'facility', kind: 'cafe', hire: 180 },
        { type: 'staff', role: 'server' },
      ],
      reward: 400,
    },
  },
  {
    id: 'reunion',
    name: 'Family reunion',
    blurb: 'Four generations and one card game.',
    level: 2,
    needs: [
      { type: 'rooms', n: 3 },
      { type: 'facility', kind: 'arcade', hire: 300 },
      { type: 'attribute', attribute: 'entertainment', min: 12 },
    ],
    reward: 1300,
    xp: 80,
    souvenir: 'Family photo in a tin frame',
    lighter: {
      name: 'Birthday tea',
      needs: [
        { type: 'rooms', n: 1 },
        { type: 'facility', kind: 'cafe', hire: 150 },
      ],
      reward: 350,
    },
  },
  {
    id: 'festival',
    name: 'Lantern film festival',
    blurb: 'A weekend of short films about snow.',
    level: 4,
    needs: [
      { type: 'rooms', n: 4 },
      { type: 'facility', kind: 'cinema', hire: 800 },
      { type: 'attribute', attribute: 'luxury', min: 20 },
    ],
    reward: 2600,
    xp: 150,
    souvenir: 'Golden lantern ticket',
    lighter: {
      name: 'One-night screening',
      needs: [
        { type: 'rooms', n: 2 },
        { type: 'attribute', attribute: 'comfort', min: 16 },
      ],
      reward: 800,
    },
  },
]

export type Challenge = {
  id: string
  name: string
  brief: string
  room: 'guest' | 'suite' | 'lounge' | 'loft' | 'penthouse'
  level: number
  theme: Theme
  pieces: number
  min: Partial<Record<Attribute, number>>
  budget: number
  reward: number
  item?: number
}
export const challenges: Challenge[] = [
  {
    id: 'green',
    name: 'A breath of green',
    brief: 'A calm nature room for walkers.',
    room: 'guest',
    level: 1,
    theme: 'nature',
    pieces: 3,
    min: { atmosphere: 20 },
    budget: 1000,
    reward: 250,
    item: 7,
  },
  {
    id: 'reading',
    name: 'The reading nook',
    brief: 'Rustic, comfortable and private.',
    room: 'guest',
    level: 1,
    theme: 'rustic',
    pieces: 3,
    min: { comfort: 20, privacy: 10 },
    budget: 1100,
    reward: 350,
    item: 10,
  },
  {
    id: 'parlour',
    name: 'A proper parlour',
    brief: 'An elegant lounge on a sensible budget.',
    room: 'lounge',
    level: 2,
    theme: 'elegant',
    pieces: 3,
    min: { luxury: 22 },
    budget: 1200,
    reward: 400,
    item: 8,
  },
  {
    id: 'den',
    name: 'The rainy-day den',
    brief: 'A playful room children will not leave.',
    room: 'guest',
    level: 2,
    theme: 'playful',
    pieces: 3,
    min: { entertainment: 30 },
    budget: 1000,
    reward: 400,
    item: 9,
  },
  {
    id: 'summit',
    name: 'Summit soirée',
    brief: 'An elegant suite fit for a column.',
    room: 'suite',
    level: 3,
    theme: 'elegant',
    pieces: 5,
    min: { luxury: 50, comfort: 30 },
    budget: 2600,
    reward: 900,
    item: 11,
  },
  {
    id: 'kites',
    name: 'Treetop playroom',
    brief: 'A playful loft in the branches.',
    room: 'loft',
    level: 4,
    theme: 'playful',
    pieces: 4,
    min: { entertainment: 40, atmosphere: 24 },
    budget: 1600,
    reward: 800,
    item: 12,
  },
]

export const recipes = [
  { id: 'cocoa', name: 'Summit cocoa', steps: ['cocoa', 'milk', 'cream'] },
  { id: 'latte', name: 'Pine honey latte', steps: ['espresso', 'honey', 'milk'] },
  { id: 'chai', name: 'Cabin chai', steps: ['tea', 'spice', 'milk'] },
  { id: 'mocha', name: 'Avalanche mocha', steps: ['espresso', 'cocoa', 'milk', 'cream'] },
  { id: 'toddy', name: 'Lantern toddy', steps: ['tea', 'honey', 'lemon'] },
  { id: 'frost', name: 'First frost', steps: ['milk', 'spice', 'honey', 'cream'] },
]
export const ingredients = ['espresso', 'tea', 'cocoa', 'milk', 'honey', 'spice', 'lemon', 'cream']

export const WEATHERS = ['clear', 'cloudy', 'rain', 'snow', 'fog'] as const
export type Weather = (typeof WEATHERS)[number]
/** Weather changes every ten minutes; a full day and night lasts twenty-four. */
export function weatherAt(ms: number): Weather {
  const block = Math.floor(ms / 600_000)
  const roll = (Math.imul(block, 2654435761) >>> 16) % 10
  return roll < 4 ? 'clear' : roll < 6 ? 'cloudy' : roll < 8 ? 'rain' : roll < 9 ? 'snow' : 'fog'
}
export const DAY_CYCLE = 24 * 60_000
export function phaseAt(ms: number): 'dawn' | 'day' | 'dusk' | 'night' {
  const f = (ms % DAY_CYCLE) / DAY_CYCLE
  return f < 0.1 ? 'dawn' : f < 0.6 ? 'day' : f < 0.7 ? 'dusk' : 'night'
}

export type LocationId = 'lodge' | 'cove' | 'city'
export const locations: Record<
  LocationId,
  {
    name: string
    level: number
    cost: number
    funds: number
    cols: number
    blurb: string
    mechanic: string
    favors: TypeId[]
    tolerance: number
  }
> = {
  lodge: {
    name: 'Mountain lodge',
    level: 1,
    cost: 0,
    funds: 0,
    cols: 6,
    blurb: 'Where HoTeL StoRy II began.',
    mechanic: 'Balanced demand. Snow fills the rooms.',
    favors: ['retiree', 'couple'],
    tolerance: 0,
  },
  cove: {
    name: 'Seaside cove',
    level: 4,
    cost: 4000,
    funds: 1500,
    cols: 6,
    blurb: 'A low, breezy house above the shingle.',
    mechanic:
      'Demand follows the weather: clear days are packed, rain is quiet. Sand makes cleaning take longer.',
    favors: ['family', 'influencer'],
    tolerance: -5,
  },
  city: {
    name: 'Canal city tower',
    level: 6,
    cost: 9000,
    funds: 3000,
    cols: 4,
    blurb: 'A narrow tower between two canals.',
    mechanic:
      'Only four bays wide, so build upward. Guests pay more, but street noise cuts privacy on the two lowest floors.',
    favors: ['business', 'critic'],
    tolerance: 20,
  },
}
