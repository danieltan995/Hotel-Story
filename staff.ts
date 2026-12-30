// Staff traits, skills, experience, training and promotion (priority 3).
import { GRADES, MAX_SKILL, SKILLS, traits, type Skill, type TraitId } from './content.ts'
import { placed, spend, type Hotel, type Room, type Staff } from './game.ts'
import { SCRUB } from './game.ts'
import { kinds, type Kind, type Role } from './catalog.ts'

export type Skills = Record<Skill, number>
export const freshSkills = (): Skills => ({ speed: 1, charm: 1, care: 1 })

/** The trait the next person hired into this hotel will bring, so it can be shown before paying. */
export function candidate(h: Hotel): TraitId {
  const pool = (Object.keys(traits) as TraitId[]).filter((t) => t !== 'steady')
  return pool[(Math.max(0, ...h.staff.map((s) => s.id)) + h.stays) % pool.length]
}

export function gain(s: Staff, amount: number) {
  s.xp += s.trait === 'quick' ? amount * 1.5 : amount
}
export const travelFactor = (s: Staff) =>
  Math.max(0.5, 1 - 0.07 * (s.skills.speed - 1) - (s.trait === 'brisk' ? 0.2 : 0))
export const moodBonus = (s: Staff) =>
  (s.skills.charm - 1) * 3 + (s.trait === 'charming' ? 4 : 0) + s.grade * 2
export const tipBonus = (s: Staff) => (s.skills.charm - 1) * 2 + (s.trait === 'charming' ? 3 : 0)
export const scrubTime = (s: Staff, r: Room) =>
  Math.max(3, SCRUB + r.mess - (s.skills.care - 1) - (s.trait === 'meticulous' ? 3 : 0))
/** How much extra freshness this cleaner leaves behind. */
export const shineBy = (s: Staff) => 5 + (s.skills.care - 1) * 6 + s.grade * 3

/** Promotions cost more in wages; thrifty people cost less. */
export const wageAdjustment = (h: Hotel) =>
  h.staff.reduce((n, s) => n + s.grade * 2 - (s.trait === 'thrifty' ? 2 : 0), 0)

/** Skilled facility staff let the hotel charge more per visit. */
export function facilityPrice(h: Hotel, kind: Kind) {
  const facility = kinds[kind].facility!
  const team = h.staff.filter((s) => s.role === (facility.role as Role) && !s.training)
  const best = Math.max(0, ...team.map((s) => (s.skills.charm - 1) * 0.04 + s.grade * 0.08))
  return Math.round(facility.price * (1 + best))
}

export const trainingCost = (s: Staff, skill: Skill) => 120 * s.skills[skill]
export const trainingTime = (s: Staff, skill: Skill) => 45 * s.skills[skill]
export function trainError(h: Hotel, s: Staff, skill: Skill) {
  if (!SKILLS.includes(skill)) return 'Unknown skill'
  if (s.training) return 'Already on a course'
  if (s.skills[skill] >= MAX_SKILL) return 'Already a master'
  if (h.cash < trainingCost(s, skill)) return `Needs ${trainingCost(s, skill)} coins`
}
export function train(h: Hotel, s: Staff, skill: Skill): string | undefined {
  const error = trainError(h, s, skill)
  if (error) return error
  spend(h, trainingCost(s, skill))
  s.training = { skill, left: trainingTime(s, skill) }
  s.task = null
}
export function tickTraining(s: Staff) {
  if (!s.training || --s.training.left > 0) return false
  s.skills[s.training.skill]++
  s.training = null
  return true
}

export function promoteError(h: Hotel, s: Staff) {
  const next = GRADES[s.grade + 1]
  if (!next) return 'Already a property manager'
  if (s.xp < next.xp) return `Needs ${next.xp} work experience (has ${Math.floor(s.xp)})`
  if (next.name === 'Manager' && !placed(h, 'office').length) return "Build a Manager's office first"
  if (h.cash < next.cost) return `Needs ${next.cost} coins`
}
export function promote(h: Hotel, s: Staff): string | undefined {
  const error = promoteError(h, s)
  if (error) return error
  spend(h, GRADES[s.grade + 1].cost)
  s.grade++
}
