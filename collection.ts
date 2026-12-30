// The collection book and one-time achievements (priority 10). Everything listed is real, playable content.
import { THEMES, events, recipes, stories, traits, travelers } from './content.ts'
import { furniture } from './catalog.ts'
import { earn, guestRooms, note, placed, stars, type Hotel } from './game.ts'
import { themeOf } from './rooms.ts'

export type Seen = { traits: string[]; items: number[]; themes: string[] }

/** Remembers anything new the player has come across, even if it is later sold or dismissed. */
export function observe(h: Hotel) {
  const add = <T>(list: T[], value: T) => list.includes(value) || list.push(value)
  for (const s of h.staff) add(h.seen.traits, s.trait)
  h.stock.forEach((n, i) => n && add(h.seen.items, i))
  for (const r of h.rooms) {
    for (const i of r.items) if (i !== null) add(h.seen.items, i)
    const theme = themeOf(r).theme
    if (theme) add(h.seen.themes, theme)
  }
}

const met = (h: Hotel) => Object.keys(h.guestbook).length
type Achievement = {
  id: string
  name: string
  text: string
  reward: number
  item?: number
  progress: (h: Hotel) => [number, number]
}
const a = (
  id: string,
  name: string,
  text: string,
  reward: number,
  progress: Achievement['progress'],
  item?: number,
): Achievement => ({ id, name, text, reward, progress, item })
export const achievements: Achievement[] = [
  a('first', 'First night', 'Complete a stay', 50, (h) => [h.stays, 1]),
  a('busy', 'Full season', 'Complete 100 stays', 500, (h) => [h.stays, 100], 9),
  a('helper', 'At your service', 'Answer 25 guest requests', 300, (h) => [h.served, 25]),
  a('friends', 'Known faces', 'Meet 8 travelers', 200, (h) => [met(h), 8]),
  a('everyone', 'Valley register', 'Meet 20 travelers', 800, (h) => [met(h), 20], 11),
  a(
    'devotee',
    'Old friend',
    'Earn a Devotee',
    600,
    (h) => [Object.values(h.guestbook).filter((m) => m.stage === 3).length, 1],
    8,
  ),
  a('story', 'Storyteller', 'Finish a traveler’s story', 500, (h) => [
    stories.filter((s) => h.guestbook[s.who]?.step === s.steps.length).length,
    1,
  ]),
  a('host', 'Good host', 'Host 3 group bookings', 400, (h) => [h.eventsDone, 3], 10),
  a('designer', 'Designer’s eye', 'Complete 3 design challenges', 400, (h) => [h.completed.length, 3]),
  a(
    'themes',
    'Many moods',
    'Create all four room themes',
    300,
    (h) => [h.seen.themes.length, THEMES.length],
    7,
  ),
  a(
    'barista',
    'Barista',
    'Learn all six drinks',
    300,
    (h) => [Object.keys(h.recipes).length, recipes.length],
    12,
  ),
  a('team', 'Full house staff', 'Employ 6 people', 300, (h) => [h.staff.length, 6]),
  a('lead', 'Grown talent', 'Promote someone to Lead', 400, (h) => [
    Math.max(0, ...h.staff.map((s) => s.grade)),
    2,
  ]),
  a('stars', 'Five stars', 'Reach a five star reputation', 1000, (h) => [stars(h), 5]),
  a('rooms', 'Room for everyone', 'Open 10 guest rooms', 500, (h) => [guestRooms(h).length, 10]),
  a('lounge', 'Home comforts', 'Open a lounge', 150, (h) => [placed(h, 'lounge').length, 1]),
]

export function claimAchievement(h: Hotel, id: string): string | undefined {
  const goal = achievements.find((g) => g.id === id)
  if (!goal) return 'Unknown achievement'
  if (h.achieved.includes(id)) return 'Already claimed'
  const [have, need] = goal.progress(h)
  if (have < need) return 'Not earned yet'
  h.achieved.push(id)
  earn(h, goal.reward, 'gifts')
  if (goal.item !== undefined) h.stock[goal.item]++
  note(h, placed(h, 'lobby')[0].id, `${goal.name}  +${goal.reward}`)
}

/** The book's chapters, each entry either discovered or waiting to be. */
export function chapters(h: Hotel) {
  return [
    {
      title: 'Travelers',
      entries: travelers.map((t) => ({ name: t.name, found: !!h.guestbook[t.id], hint: 'Not met yet' })),
    },
    {
      title: 'Staff traits',
      entries: Object.entries(traits).map(([id, t]) => ({
        name: t.label,
        found: h.seen.traits.includes(id),
        hint: 'Hire more people',
      })),
    },
    {
      title: 'Furniture',
      entries: furniture.map((f, i) => ({
        name: f.name,
        found: h.seen.items.includes(i),
        hint: 'reward' in f ? 'Earned, not bought' : 'Sold in Design',
      })),
    },
    {
      title: 'Themes',
      entries: THEMES.map((t) => ({
        name: `${t} room`,
        found: h.seen.themes.includes(t),
        hint: 'Three pieces of one theme',
      })),
    },
    {
      title: 'Recipes',
      entries: recipes.map((r) => ({ name: r.name, found: !!h.recipes[r.id], hint: 'Make coffee orders' })),
    },
    {
      title: 'Souvenirs',
      entries: events.map((e) => ({ name: e.souvenir, found: !!h.souvenirs[e.souvenir], hint: e.name })),
    },
  ]
}
