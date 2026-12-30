// Where people can put their feet. Each bay is a hallway landing (with the lift) followed by the room.
// Horizontal movement stays on a floor and passes through doorways; floors only change inside a lift.
import { cellKey, route, type Pos } from './game'

export const LANDING = 70
export const PITCH = LANDING + 300
export const LIFT_X = -LANDING / 2
export const STREET_DROP = 44 // the pavement is this far below the ground floor
export const ENTRANCE = 46 // the front door's position within the lobby
export const RECEPTION = 108
const DOOR_PLANE = 12 // how far down the steps the front door hangs
const FLOOR_DISTANCE = 500

/** x is measured from the room edge of column 0; a fractional floor means riding the lift. */
export type Spot = { x: number; floor: number; drop?: number }

export const spot = (cell: Pos, local: number): Spot => ({ x: cell.x * PITCH + local, floor: cell.y })
export const street = (x: number): Spot => ({ x, floor: 0, drop: STREET_DROP })
export const columnOf = (x: number) => Math.floor((x + LANDING) / PITCH)

const dropOf = (s: Spot) => s.drop ?? 0
const length = (a: Spot, b: Spot) =>
  dropOf(a) !== dropOf(b)
    ? Math.abs(dropOf(b) - dropOf(a))
    : a.floor === b.floor
      ? Math.abs(b.x - a.x)
      : Math.abs(b.floor - a.floor) * FLOOR_DISTANCE

export const distance = (points: Spot[]) => points.slice(1).reduce((n, p, i) => n + length(points[i], p), 0)

/**
 * Points to walk through, or undefined when there is no indoor way there. `entry` is the front door's x,
 * needed when either end is out on the street.
 */
export function waypoints(cells: string[], from: Spot, to: Spot, entry?: number): Spot[] | undefined {
  if (dropOf(from) || dropOf(to)) {
    if (entry === undefined) return
    const inside = { x: entry, floor: 0 }
    if (dropOf(from)) {
      // Part way up the front steps we can carry straight on; otherwise go back along the pavement.
      const onSteps = dropOf(from) < STREET_DROP && Math.abs(from.x - entry) < 1
      const head = onSteps ? [from] : [from, street(from.x), street(entry)]
      if (dropOf(to)) return [from, street(from.x), to]
      const rest = waypoints(cells, inside, to)
      return rest && [...head, ...rest]
    }
    const out = waypoints(cells, from, inside)
    return out && [...out, street(entry), to]
  }
  const column = columnOf(from.x)
  if (!Number.isInteger(from.floor)) {
    // Mid-ride: finish at whichever end of this lift makes the shorter trip.
    const ends = [Math.floor(from.floor), Math.ceil(from.floor)]
    if (!ends.every((y) => cells.includes(cellKey(column, y)))) return
    return ends
      .map((floor) => {
        const rest = waypoints(cells, { x: from.x, floor }, to)
        return rest && [from, ...rest]
      })
      .filter((p) => p !== undefined)
      .sort((a, b) => distance(a) - distance(b))[0]
  }
  const start = { x: column, y: from.floor }
  const end = { x: columnOf(to.x), y: to.floor }
  if (!cells.includes(cellKey(start.x, start.y)) || !cells.includes(cellKey(end.x, end.y))) return
  const path = route(cells, start, end)
  if (!path) return
  const points = [from]
  path.slice(1).forEach((b, i) => {
    const a = path[i]
    if (a.y !== b.y) points.push(spot(a, LIFT_X), spot(b, LIFT_X))
  })
  points.push(to)
  return points
}

/** The position after walking `step` units along the points. */
export function advance(points: Spot[], step: number): Spot {
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i],
      leg = length(a, b)
    if (step < leg) {
      const f = step / leg
      const drop = dropOf(a) + (dropOf(b) - dropOf(a)) * f
      return {
        x: a.x + (b.x - a.x) * f,
        floor: a.floor + (b.floor - a.floor) * f,
        ...(drop && { drop }),
      }
    }
    step -= leg
  }
  return points[points.length - 1]
}

export const DOOR_REACH = 80 // start opening
export const DOOR_WAIT = 28 // stand here until it is open
export const DOORWAY = 22 // close enough to be in it
export const PASSABLE = 0.85

export type Door = { open: number; idle: number }

/** Every doorway: between each landing and its room, and between neighbouring bays. */
export function doorways(cells: string[]) {
  return cells.flatMap((key) => {
    const [x, floor] = key.split(',').map(Number)
    const inner = { x: x * PITCH, floor }
    return cells.includes(cellKey(x - 1, floor)) ? [inner, { x: x * PITCH - LANDING, floor }] : [inner]
  })
}

/** Doors a walk is about to go through, with how far off each one is. */
export function doorsAhead(points: Spot[], reach = DOOR_REACH) {
  const found: { x: number; floor: number; ahead: number; front?: boolean }[] = []
  let walked = 0
  for (let i = 1; i < points.length && walked <= reach; i++) {
    const a = points[i - 1],
      b = points[i]
    if ((dropOf(a) - DOOR_PLANE) * (dropOf(b) - DOOR_PLANE) < 0) {
      const ahead = walked + Math.abs(dropOf(a) - DOOR_PLANE)
      if (ahead <= reach) found.push({ x: a.x, floor: 0, ahead, front: true })
    } else if (!dropOf(a) && !dropOf(b) && a.floor === b.floor && Number.isInteger(a.floor) && a.x !== b.x) {
      const low = Math.min(a.x, b.x),
        high = Math.max(a.x, b.x)
      for (let column = columnOf(low); column <= columnOf(high) + 1; column++)
        for (const x of [column * PITCH - LANDING, column * PITCH]) {
          const ahead = walked + Math.abs(x - a.x)
          // Reaching a door counts only if the walk carries on past it.
          if (x >= low && x <= high && x !== b.x && ahead <= reach) found.push({ x, floor: a.floor, ahead })
        }
    }
    walked += length(a, b)
  }
  return found
}

/** Opens while wanted, then lingers a moment before swinging shut. */
export function swing(door: Door, wanted: boolean, dt: number) {
  door.idle = wanted ? 0 : door.idle + dt
  if (wanted) door.open = Math.min(1, door.open + dt * 4)
  else if (door.idle > 0.45) door.open = Math.max(0, door.open - dt * 2.5)
}
