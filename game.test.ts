import test from 'node:test'
import assert from 'node:assert/strict'
import {
  VIP_BONUS,
  act,
  coverage,
  hotel,
  placed,
  route,
  settle,
  stars,
  travelTime,
  upgrade,
  type Action,
} from './game'
import { server } from './server'
import { createGait, stepGait, sway } from './gait'
import {
  ENTRANCE,
  LIFT_X,
  PASSABLE,
  PITCH,
  advance,
  columnOf,
  distance,
  doorsAhead,
  doorways,
  spot,
  street,
  swing,
  waypoints,
  type Spot,
} from './walk'

const ledger = (h: ReturnType<typeof hotel>) => 1250 + h.lodging + h.cafe + h.tips - h.wages - h.purchases
const run = (h: ReturnType<typeof hotel>, seconds: number) => {
  for (let i = 0; i < seconds; i++) settle(h, h.last + 1000)
}
const ok = (h: ReturnType<typeof hotel>, a: Action) => assert.equal(act(h, a), undefined, JSON.stringify(a))

test('a first-release save keeps coins, rooms, furniture and totals', () => {
  const old = {
    last: 5000,
    cash: 7010,
    rooms: [
      { phase: 2, slots: [0, null] },
      { phase: 21, slots: [null, 2] },
      { phase: 45, slots: [null, null] },
      { phase: 3, slots: [1, null] },
    ],
    stays: 180,
    lodging: 5400,
    cafe: 1800,
    wages: 1440,
    purchases: 0,
    seconds: 3597,
  }
  const h = upgrade(old)
  assert.equal(h.cash, 7010)
  assert.equal(h.lodging, 5400)
  const guests = placed(h, 'guest')
  assert.deepEqual(
    guests.map((r) => [r.no, r.x, r.y]),
    [
      [101, 1, 1],
      [102, 2, 1],
      [103, 3, 1],
      [201, 1, 2],
    ],
  )
  assert.deepEqual(guests[1].items, [null, null, null, 2])
  assert.equal(guests[2].dirty, true)
  assert.equal(new Set(h.rooms.map((r) => r.id)).size, h.rooms.length)
  assert.equal(upgrade(h), h)
})

test('silhouette rules: support, adjacency, safe removal and refunds', () => {
  const h = hotel(0)
  h.cash = 5000
  assert.match(act(h, { type: 'expand', x: 0, y: 2 })!, /tower/)
  assert.ok(act(h, { type: 'expand', x: 5, y: 0 }))
  ok(h, { type: 'expand', x: 4, y: 0 })
  ok(h, { type: 'expand', x: 0, y: 0 })
  ok(h, { type: 'expand', x: 0, y: 1 })
  assert.match(act(h, { type: 'demolish', x: 2, y: 1 })!, /store/)
  ok(h, { type: 'demolish', x: 0, y: 1 })
  ok(h, { type: 'demolish', x: 0, y: 0 })
  assert.ok(act(h, { type: 'demolish', x: 9, y: 0 }))
  assert.equal(h.cash - 3750, ledger(h))
})

test('wings can frame open sky, with bridges and one-bay overhangs', () => {
  const h = hotel(0)
  h.cash = 9000
  h.xp = 800
  ok(h, { type: 'store', id: placed(h, 'guest')[1].id })
  ok(h, { type: 'demolish', x: 2, y: 1 })
  ok(h, { type: 'expand', x: 1, y: 2 })
  ok(h, { type: 'expand', x: 3, y: 2 })
  ok(h, { type: 'expand', x: 2, y: 2 })
  ok(h, { type: 'expand', x: 4, y: 0 })
  assert.match(act(h, { type: 'expand', x: 5, y: 2 })!, /tower/)
  ok(h, { type: 'store', id: placed(h, 'guest')[0].id })
  assert.match(act(h, { type: 'demolish', x: 1, y: 1 })!, /rests/)
  const walk = route(h.cells, { x: 1, y: 2 }, { x: 3, y: 2 })!
  assert.deepEqual(
    walk.map((p) => [p.x, p.y]),
    [
      [1, 2],
      [2, 2],
      [3, 2],
    ],
  )
  ok(h, { type: 'demolish', x: 2, y: 2 })
  assert.ok(route(h.cells, { x: 1, y: 2 }, { x: 3, y: 2 })!.some((p) => p.y === 0))
})

test('rooms move, swap, store and return without losing their design', () => {
  const h = hotel(0)
  h.cash = 5000
  const [a, b] = placed(h, 'guest')
  ok(h, { type: 'furnish', id: a.id, spot: 0, item: 2 })
  ok(h, { type: 'finish', id: a.id, surface: 'wall', style: 2 })
  ok(h, { type: 'move', id: a.id, x: 2, y: 1 })
  assert.deepEqual([a.x, b.x], [2, 1])
  const lobby = placed(h, 'lobby')[0]
  assert.match(act(h, { type: 'move', id: lobby.id, x: 1, y: 1 })!, /ground/)
  assert.match(act(h, { type: 'move', id: a.id, x: 2, y: 0 })!, /ground/)
  assert.ok(act(h, { type: 'store', id: lobby.id }))
  ok(h, { type: 'store', id: a.id })
  assert.equal(a.guest, null)
  assert.ok(act(h, { type: 'furnish', id: a.id, spot: 1, item: 0 }))
  assert.ok(act(h, { type: 'move', id: a.id, x: 1, y: 1 }), 'cannot drop a stored room on another')
  const cash = h.cash
  ok(h, { type: 'move', id: a.id, x: 2, y: 1 })
  assert.equal(h.cash, cash)
  assert.deepEqual([a.items[0], a.wall], [2, 2])
})

test('furniture can be repositioned and reused; finishes are bought once', () => {
  const h = hotel(0)
  const [a, b] = placed(h, 'guest')
  ok(h, { type: 'furnish', id: a.id, spot: 0, item: 1 })
  ok(h, { type: 'shift', id: a.id, from: 0, to: 2 })
  ok(h, { type: 'unfurnish', id: a.id, spot: 2 })
  const cash = h.cash
  ok(h, { type: 'furnish', id: b.id, spot: 3, item: 1 })
  assert.equal(h.cash, cash)
  ok(h, { type: 'finish', id: a.id, surface: 'floor', style: 1 })
  ok(h, { type: 'finish', id: b.id, surface: 'floor', style: 1 })
  assert.equal(h.cash, cash - 150)
  assert.ok(act(h, { type: 'furnish', id: a.id, spot: 4, item: 0 }))
  assert.ok(act(h, { type: 'furnish', id: a.id, spot: 0, item: 4 }), 'locked until level 3')
  assert.ok(act(h, { type: 'finish', id: a.id, surface: 'x' as 'wall', style: 1 }))
  assert.equal(h.cash, ledger(h))
})

test('requests need the right item, or the worker whose job it is', () => {
  const h = hotel(0)
  run(h, 5)
  const room = placed(h, 'guest')[0]
  const want = room.guest!.request!.kind
  assert.equal(want, 'snack')
  assert.match(act(h, { type: 'serve', id: room.id })!, /Pick up/)
  ok(h, { type: 'pickup', want })
  ok(h, { type: 'serve', id: room.id })
  assert.equal(h.carry, null)
  run(h, 20)
  assert.deepEqual([h.tips, h.served], [15, 1], 'the server turns back instead of delivering again')

  const staffed = hotel(0)
  run(staffed, 5)
  const r = placed(staffed, 'guest')[0]
  const server = staffed.staff.find((s) => s.role === 'server')!
  assert.deepEqual([server.task!.kind, server.task!.room], ['deliver', r.id])
  assert.match(act(staffed, { type: 'send', staff: 1, id: r.id })!, /café server/)
  assert.equal(staffed.tips, 0)
  run(staffed, server.task!.travel + 2)
  assert.equal(staffed.tips, 10)
  run(staffed, 15)
  assert.deepEqual([server.task, server.at, staffed.tips], [null, { x: 1, y: 0 }, 10], 'back at the café')

  const ignored = hotel(0)
  ignored.staff = []
  run(ignored, 41)
  assert.equal(ignored.missed, 1)
  assert.ok(ignored.rep < 40)
})

const ask = (h: ReturnType<typeof hotel>, index: number, kind: 'towels' | 'snack' | 'map' | 'basket') => {
  const r = placed(h, 'guest')[index]
  r.dirty = false
  r.guest = { name: `G${index}`, walk: 1, total: 1, t: 20, mood: 0, request: { kind, left: 40 } }
  return r
}
const worker = (h: ReturnType<typeof hotel>, name: string) => h.staff.find((s) => s.name === name)!

test('each role takes its own requests, and the rest wait in line', () => {
  const h = hotel(0)
  const [a, b, c] = [ask(h, 0, 'towels'), ask(h, 1, 'snack'), ask(h, 2, 'snack')]
  c.guest!.vip = true
  run(h, 1)
  assert.equal(worker(h, 'Poppy').task!.room, a.id)
  assert.equal(worker(h, 'Milo').task!.room, c.id, 'VIPs go first')
  assert.equal(worker(h, 'Hazel').task, null)
  assert.match(coverage(h, b), /busy · number 1 in line/)
  run(h, 30)
  assert.deepEqual([h.served, h.missed], [3, 0], 'one server works through the queue')
  assert.equal(h.tips, 30)
  assert.equal(h.cash, ledger(h))

  const none = hotel(0)
  ok(none, { type: 'store', id: placed(none, 'cafe')[0].id })
  const waiting = ask(none, 0, 'snack')
  run(none, 3)
  assert.equal(worker(none, 'Milo').task, null)
  assert.match(coverage(none, waiting), /need a Café/)
})

test('hiring is priced, limited and takes on waiting work straight away', () => {
  const h = hotel(0)
  h.cash = 400
  assert.match(act(h, { type: 'hire', role: 'server' })!, /500/)
  assert.ok(act(h, { type: 'hire', role: '__proto__' as 'server' }))
  h.cash = 5000
  const [a, b] = [ask(h, 0, 'snack'), ask(h, 1, 'snack')]
  run(h, 1)
  ok(h, { type: 'hire', role: 'server' })
  assert.equal(h.cash, 4500)
  assert.deepEqual(
    h.staff.filter((s) => s.role === 'server').map((s) => [s.name, s.task!.room]),
    [
      ['Milo', a.id],
      ['Basil', b.id],
    ],
  )
  assert.match(act(h, { type: 'hire', role: 'server' })!, /level 2/)
  h.xp = 100
  ok(h, { type: 'hire', role: 'server' })
  assert.ok(act(h, { type: 'hire', role: 'server' }))
  assert.equal(new Set(h.staff.map((s) => s.id)).size, h.staff.length)
  ok(h, { type: 'store', id: placed(h, 'housekeeping')[0].id })
  assert.match(act(h, { type: 'hire', role: 'housekeeper' })!, /Build a Housekeeping/)
  assert.equal(h.cash, 4000)
})

test('saves from before roles keep their team and gain the café and desk staff', () => {
  const old = hotel(0)
  old.staff = [
    { id: 1, name: 'Poppy', at: { x: 3, y: 0 }, task: null },
    { id: 2, name: 'Fern', at: { x: 3, y: 0 }, task: null },
  ] as unknown as typeof old.staff
  const h = upgrade(old)
  assert.deepEqual(
    h.staff.map((s) => [s.name, s.role]),
    [
      ['Poppy', 'housekeeper'],
      ['Fern', 'housekeeper'],
      ['Milo', 'server'],
      ['Hazel', 'concierge'],
    ],
  )
  assert.equal(upgrade(h).staff.length, 4)
})

test('layout drives housekeeping travel and can be directed', () => {
  const h = hotel(0)
  h.cash = 9000
  const near = travelTime(route(h.cells, { x: 3, y: 0 }, { x: 3, y: 1 })!)
  assert.ok(near < travelTime(route(h.cells, { x: 3, y: 0 }, { x: 1, y: 1 })!))
  const [a, , c] = placed(h, 'guest')
  a.guest = null
  a.dirty = true
  run(h, 1)
  assert.equal(h.staff[0].task!.room, a.id)
  ok(h, { type: 'assign', staff: 1, id: c.id })
  run(h, h.staff[0].task!.travel + 8)
  assert.equal(c.dirty, false)
  assert.deepEqual(h.staff[0].at, { x: 3, y: 1 })
  ok(h, { type: 'store', id: placed(h, 'housekeeping')[0].id })
  a.dirty = true
  a.guest = null
  run(h, 30)
  assert.equal(a.dirty, true, 'no closet, no automatic cleaning')
  ok(h, { type: 'clean', id: a.id })
})

/** Follows a walk in small steps and checks nobody floats, clips through a wall gap or leaves the building. */
function assertGrounded(cells: string[], points: Spot[]) {
  const total = distance(points)
  for (let d = 0; d <= total; d += 5) {
    const { x, floor } = advance(points, d)
    const column = columnOf(x)
    for (const y of [Math.floor(floor), Math.ceil(floor)])
      assert.ok(cells.includes(`${column},${y}`), `outside the building at ${x},${floor}`)
    if (!Number.isInteger(floor))
      assert.equal(x, column * PITCH + LIFT_X, `changed floor outside a lift at ${x},${floor}`)
  }
}

test('walkers stay on floors, use lifts between them and never cross open sky', () => {
  const towers = ['1,0', '2,0', '3,0', '1,1', '3,1', '1,2', '2,2', '3,2']
  const from = spot({ x: 1, y: 1 }, 132),
    to = spot({ x: 3, y: 1 }, 242)
  const around = waypoints(towers, from, to)!
  assertGrounded(towers, around)
  assert.ok(
    around.some((p) => p.floor !== 1),
    'goes round the gap rather than across it',
  )
  assertGrounded(towers, waypoints(towers, spot({ x: 2, y: 0 }, 150), to)!)
  const overhang = ['1,0', '2,0', '1,1', '2,1', '1,2', '2,2', '3,2']
  assertGrounded(overhang, waypoints(overhang, spot({ x: 2, y: 0 }, 150), spot({ x: 3, y: 2 }, 132))!)
  assert.equal(waypoints(towers, from, spot({ x: 5, y: 0 }, 100)), undefined)
  assert.equal(waypoints(['1,0', '3,0'], spot({ x: 1, y: 0 }, 0), spot({ x: 3, y: 0 }, 0)), undefined)

  // Re-planning halfway up a lift finishes the ride instead of stepping out into the air.
  const riding = { x: PITCH + LIFT_X, floor: 1.4 }
  for (const goal of [spot({ x: 1, y: 0 }, 100), spot({ x: 3, y: 2 }, 100)])
    assertGrounded(towers, waypoints(towers, riding, goal)!)
})

test('doors open before anyone crosses and stay open until the last person is through', () => {
  const cells = ['1,0', '2,0']
  assert.equal(doorways(cells).length, 3)
  const path = waypoints(cells, spot({ x: 1, y: 0 }, 260), spot({ x: 2, y: 0 }, 100))!
  assert.deepEqual(
    doorsAhead(path, 400).map((d) => d.x - PITCH),
    [300, 370],
  )
  assert.deepEqual(doorsAhead(path, 30), [])
  // Stopping in front of a door is not going through it.
  assert.deepEqual(doorsAhead([spot({ x: 1, y: 0 }, 260), spot({ x: 1, y: 0 }, 300)]), [])

  const door = { open: 0, idle: 0 }
  for (let i = 0; i < 6; i++) swing(door, true, 0.05)
  assert.ok(door.open >= PASSABLE)
  for (let i = 0; i < 8; i++) swing(door, false, 0.05)
  assert.equal(door.open, 1, 'lingers for someone close behind')
  swing(door, true, 0.05)
  for (let i = 0; i < 40; i++) swing(door, false, 0.05)
  assert.equal(door.open, 0)
})

test('the first arrival is a VIP whose basket pays its bonus exactly once', () => {
  const h = hotel(0)
  const vips = () => placed(h, 'guest').filter((r) => r.guest?.vip)
  for (let i = 0; i < 60 && !vips()[0]?.guest!.request; i++) run(h, 1)
  const room = vips()[0]
  assert.equal(vips().length, 1)
  assert.equal(room.guest!.request!.kind, 'basket')
  ok(h, { type: 'pickup', want: 'basket' })
  const cash = h.cash
  ok(h, { type: 'serve', id: room.id })
  assert.equal(h.cash, cash + 15 + VIP_BONUS)
  ok(h, { type: 'pickup', want: 'basket' })
  assert.ok(act(h, { type: 'serve', id: room.id }))
  assert.ok(act(h, { type: 'send', staff: 1, id: room.id }))
  assert.equal(h.cash, cash + 15 + VIP_BONUS)
  assert.equal(h.cash, ledger(h))

  const away = hotel(0)
  settle(away, 3_600_000)
  assert.equal(away.arrivals, 0, 'nobody famous turns up while you are away')
  const { arrivals: _, ...older } = hotel(0)
  assert.equal(upgrade(older as ReturnType<typeof hotel>).arrivals, 0)
})

test('walking plants one foot while the other steps, and never hops', () => {
  const g = createGait(0, 0)
  const lifted = new Set<number>()
  let x = 0
  const tick = (speed: number) => {
    const before = g.feet.map((f) => ({ ...f }))
    x += speed / 30
    stepGait(g, x, 0, 1 / 30)
    const moved = g.feet.map((f, i) => f.x !== before[i].x || f.lift !== before[i].lift)
    assert.ok(!(moved[0] && moved[1]), 'only one foot moves at a time')
    assert.ok(!(g.feet[0].lift && g.feet[1].lift), 'one foot is always on the ground')
    assert.ok(g.feet.every((f) => f.y === 0 && Math.abs(f.x - x) <= 40))
    g.feet.forEach((f, i) => f.lift && lifted.add(i))
    assert.ok(Math.abs(sway(g)) <= 1)
  }
  for (const speed of [190, 190, -190, 20, 600]) for (let i = 0; i < 60; i++) tick(speed)
  assert.equal(lifted.size, 2, 'both feet take turns')
  // Stopping and setting off again, including while a foot is still coming down.
  for (let i = 0; i < 300; i++) tick((i * 7) % 11 < 4 ? 0 : i % 90 < 45 ? 150 : -30)
  for (let i = 0; i < 30; i++) tick(0)
  assert.ok(
    g.feet.every((f) => f.x === x && !f.lift),
    'both feet come to rest under the body',
  )
  stepGait(g, x + 500, 0, 1 / 30)
  assert.ok(
    g.feet.every((f) => f.x === x + 500),
    'moved there, not walked',
  )
})

test('street arrivals climb the steps through the front door, then use the building', () => {
  const cells = ['1,0', '2,0', '1,1', '2,1']
  const entry = 2 * PITCH + ENTRANCE
  const path = waypoints(cells, street(-200), spot({ x: 1, y: 1 }, 132), entry)!
  const doorway = path.findIndex((p) => !p.drop)
  for (const p of path.slice(0, doorway)) assert.deepEqual([p.floor, p.drop], [0, 44])
  assert.equal(path[doorway - 1].x, entry)
  assert.equal(path[doorway].x, entry)
  assertGrounded(cells, path.slice(doorway))
  assert.equal(doorsAhead(path, 2000)[0].front, true)

  const out = waypoints(cells, spot({ x: 1, y: 1 }, 132), street(2000), entry)!
  assert.deepEqual(out.at(-2), street(entry))
  assert.equal(waypoints(cells, street(0), spot({ x: 1, y: 0 }, 9)), undefined)
  // Turning back on the steps does not cut across through the wall.
  const turning = waypoints(cells, { x: entry, floor: 0, drop: 20 }, street(-200), entry)!
  assert.ok(turning.every((p) => p.x === entry || p.drop === 44))
})

test('moving the room a cleaner is heading to re-aims them without teleporting', () => {
  const h = hotel(0)
  h.cash = 9000
  ok(h, { type: 'expand', x: 4, y: 0 })
  const target = placed(h, 'guest')[2]
  run(h, 1)
  run(h, 2)
  assert.equal(h.staff[0].task!.room, target.id)
  ok(h, { type: 'move', id: target.id, x: 4, y: 0 })
  const task = h.staff[0].task!
  assert.equal(task.room, target.id)
  assert.deepEqual(task.path.at(-1), { x: 4, y: 0 })
  assert.ok(h.cells.includes(`${task.path[0].x},${task.path[0].y}`))
  run(h, task.travel + 8)
  assert.equal(target.dirty, false)
  ok(h, { type: 'demolish', x: 3, y: 1 })
  assert.ok(h.cells.includes(`${h.staff[0].at.x},${h.staff[0].at.y}`))
})

test('offline earnings are capped, never double paid, and penalty free', () => {
  const h = hotel(0)
  const first = settle(h, 86_400_000)
  assert.equal(first.seconds, 86_400)
  assert.equal(h.shift, 0)
  assert.ok(first.earned > 1000)
  assert.equal(h.missed, 0)
  assert.equal(settle(h, 86_400_000).earned, 0)
  assert.equal(h.cash, ledger(h))
  assert.ok(stars(h) >= 1 && stars(h) <= 5)
})

test('isolated saves, stale command rejection and authoritative clock', async (t) => {
  let now = 0
  const app = await server(':memory:', undefined, () => now)
  t.after(() => app.close())
  const post = (cookie = '', payload = {}) =>
    app.inject({ method: 'POST', url: '/api/hotel', headers: { cookie, 'x-haven': '1' }, payload })
  const a = (await post()).cookies[0]
  const cookie = `haven=${a.value}`
  const command = { action: { type: 'expand', x: 4, y: 0 }, revision: 0, cash: 9999 }
  const results = await Promise.all([post(cookie, command), post(cookie, command)])
  assert.deepEqual(results.map((r) => r.statusCode).sort(), [200, 409])
  assert.equal((await post(cookie)).json().state.cash, 1100)
  assert.equal((await post()).json().state.cells.length, 6)
  now = 120_000
  assert.ok((await post(cookie)).json().state.cash > 1100)
  for (const action of [null, 5, { type: 'build', kind: '__proto__', x: 4, y: 0 }, { type: 'move', id: 1 }])
    assert.equal((await post(cookie, { action, revision: 2 })).statusCode, 409)
})
