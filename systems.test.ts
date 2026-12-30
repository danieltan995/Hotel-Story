import test from 'node:test'
import assert from 'node:assert/strict'
import {
  NEGLECT,
  act,
  appeal,
  asleep,
  blocks,
  expandError,
  featured,
  furniture,
  hotel,
  load,
  openError,
  placed,
  price,
  settle,
  shiftCost,
  stayPay,
  temps,
  upgrade,
  type Action,
  type Hotel,
  type Kind,
} from './game'
import { server } from './server'

const ledger = (h: Hotel) =>
  1250 + h.lodging + h.cafe + h.tips + h.gifts + h.sold - h.wages - h.purchases - h.shiftSpend
const ok = (h: Hotel, a: Action) => assert.equal(act(h, a), undefined, JSON.stringify(a))
const run = (h: Hotel, seconds: number) => {
  for (let i = 0; i < seconds; i++) settle(h, h.last + 1000)
}
/** A roomy level-8 hotel with a long ground floor and money to spend. */
function rich() {
  const h = hotel(0)
  h.cash = 100_000
  h.xp = 5000
  h.staff = []
  for (const x of [0, 4, 5]) ok(h, { type: 'expand', x, y: 0 })
  for (const x of [0, 1, 2, 3, 4, 5]) if (!h.cells.includes(`${x},1`)) ok(h, { type: 'expand', x, y: 1 })
  for (const x of [0, 1, 2, 3, 4, 5]) ok(h, { type: 'expand', x, y: 2 })
  return h
}
const build = (h: Hotel, kind: Kind, x: number, y: number) => {
  ok(h, { type: 'build', kind, x, y })
  return h.rooms.at(-1)!
}

test('wide rooms take neighbouring bays, move as one and swap only like for like', () => {
  const h = rich()
  assert.match(act(h, { type: 'build', kind: 'suite', x: 3, y: 1 })!, /occupied/)
  assert.match(act(h, { type: 'build', kind: 'suite', x: 5, y: 2 })!, /side by side/)
  const suite = build(h, 'suite', 4, 1)
  assert.match(act(h, { type: 'demolish', x: 5, y: 1 })!, /store/)
  assert.ok(act(h, { type: 'build', kind: 'guest', x: 5, y: 1 }))
  const cinema = build(h, 'cinema', 0, 2)
  ok(h, { type: 'move', id: suite.id, x: 0, y: 2 })
  assert.deepEqual([suite.x, suite.y, cinema.x, cinema.y], [0, 2, 4, 1])
  const cozy = placed(h, 'guest')[0]
  assert.match(act(h, { type: 'move', id: cozy.id, x: 1, y: 2 })!, /occupied/)
  ok(h, { type: 'move', id: suite.id, x: 1, y: 2 })
  assert.equal(suite.x, 1, 'a wide room can slide over its own bay')
})

test('building blocks, unlocks and resale', () => {
  const h = hotel(0)
  h.cash = 50_000
  assert.equal(blocks(h), 9)
  for (const x of [0, 4, 5]) ok(h, { type: 'expand', x, y: 0 })
  assert.match(expandError(h, 0, 1)!, /All 9 blocks/)
  assert.match(act(h, { type: 'build', kind: 'suite', x: 4, y: 0 })!, /level 3/)
  h.xp = 70
  assert.equal(expandError(h, 0, 1), undefined)

  const [a] = placed(h, 'guest')
  ok(h, { type: 'bed', id: a.id, style: 1 })
  ok(h, { type: 'picture', id: a.id, style: 1 })
  assert.equal(appeal(a), 19)
  ok(h, { type: 'bed', id: a.id, style: 0 })
  assert.deepEqual(h.bedStock, [0, 1, 0, 0], 'the replaced bed is kept')
  const before = h.cash
  ok(h, { type: 'sell', list: 'bed', item: 1 })
  assert.equal(h.cash - before, 88)
  assert.ok(act(h, { type: 'sell', list: 'bed', item: 1 }))
  assert.ok(act(h, { type: 'sell', list: 'x' as 'bed', item: 1 }))
  assert.match(act(h, { type: 'sellRoom', id: a.id })!, /Store/)
  ok(h, { type: 'furnish', id: a.id, spot: 0, item: 0 })
  ok(h, { type: 'store', id: a.id })
  const rooms = h.rooms.length
  ok(h, { type: 'sellRoom', id: a.id })
  assert.ok(act(h, { type: 'sellRoom', id: a.id }))
  assert.deepEqual([h.rooms.length, h.stock[0], h.pictureStock[1]], [rooms - 1, 1, 1])
  assert.equal(h.cash - 48_750, ledger(h))
})

test('better rooms pay more until their meter is full; bigger rooms need more', () => {
  const h = rich()
  const cozy = placed(h, 'guest')[0],
    suite = build(h, 'suite', 4, 1)
  assert.equal(stayPay(h, cozy), 34)
  cozy.items = [4, 4, null, null]
  assert.equal(stayPay(h, cozy), 30 + 60 + 4 + 10, 'capped at the meter, plus a full-meter bonus')
  suite.items = [4, 4, null, null]
  assert.equal(stayPay(h, suite), 80 + 72 + 4)
})

test('guests and passers-by use facilities within capacity, paying each time', () => {
  const h = hotel(0)
  h.xp = 70
  h.cash = 5000
  ok(h, { type: 'expand', x: 4, y: 0 })
  const gym = build(h, 'gym', 4, 0)
  let busiest = 0
  for (let i = 0; i < 400; i++) {
    run(h, 1)
    busiest = Math.max(busiest, load(h, gym.id))
  }
  assert.ok(h.cafe > 300)
  assert.ok(busiest > 0 && busiest <= 2)
  ok(h, { type: 'store', id: gym.id })
  run(h, 1)
  assert.ok(h.visitors.every((v) => v.room !== gym.id))
  assert.equal(h.cash - 5000 + 1250, ledger(h))
})

test('paid shifts: guests stop arriving at closing time and longer shifts cost more per hour', () => {
  const h = hotel(0)
  assert.ok(shiftCost(h, 48) / 48 > shiftCost(h, 1))
  const away = settle(h, 40 * 3600 * 1000)
  assert.equal(h.shift, 0)
  const earned = away.earned
  assert.ok(earned > 0)
  assert.equal(settle(h, 70 * 3600 * 1000).earned, 0, 'nothing more while closed')
  assert.match(act(h, { type: 'welcome' })!, /closed/)
  assert.match(act(h, { type: 'open', hours: 3 })!, /length/)
  assert.match(openError(h, 0)!, /empty till/)
  h.cash += 100_000
  const cash = h.cash
  ok(h, { type: 'open', hours: 24 })
  assert.equal(cash - h.cash, shiftCost(h, 24))
  ok(h, { type: 'open', hours: 24 })
  assert.match(act(h, { type: 'open', hours: 1 })!, /48 hours/)
  assert.equal(h.cash - 100_000, ledger(h))

  const broke = hotel(0)
  broke.shift = 0
  broke.cash = 5
  assert.match(act(broke, { type: 'open', hours: 1 })!, /Needs/)
  ok(broke, { type: 'open', hours: 0 })
  assert.equal(broke.shift, 900)
  assert.ok(act(broke, { type: 'open', hours: 0 }))
})

test('temporary cover costs more than a hired facility worker', () => {
  const h = rich()
  build(h, 'gym', 4, 1)
  const before = shiftCost(h, 1)
  assert.equal(temps(h).length, 2, 'café and gym')
  ok(h, { type: 'hire', role: 'trainer' })
  assert.equal(before - shiftCost(h, 1), 200)
  assert.ok(act(h, { type: 'hire', role: 'trainer' }), 'one per facility')
  assert.match(act(h, { type: 'hire', role: 'chef' })!, /Bistro/)
})

test('neglected rooms get pests, which only pest control clears', () => {
  const h = hotel(0)
  h.staff = []
  h.shift = 0
  const [a, b, c] = placed(h, 'guest')
  a.guest = b.guest = null
  settle(h, (NEGLECT - 10) * 1000)
  assert.equal(c.infested, false)
  settle(h, (NEGLECT + 10) * 1000)
  assert.equal(c.infested, true)
  assert.match(act(h, { type: 'clean', id: c.id })!, /pest control/)
  ok(h, { type: 'store', id: c.id })
  assert.ok(c.infested && c.dirty, 'storing is not a free clean')
  ok(h, { type: 'move', id: c.id, x: 3, y: 1 })
  ok(h, { type: 'pest', id: c.id })
  assert.ok(!c.infested && !c.dirty)
  assert.equal(h.cash, 1130)
  assert.ok(act(h, { type: 'pest', id: c.id }))
})

test('daily gift streaks, sleeping guests and the lodge cat pay once', () => {
  const day = 86_400_000
  const h = hotel(10 * day)
  ok(h, { type: 'daily' })
  assert.ok(act(h, { type: 'daily' }))
  h.last = 11 * day
  ok(h, { type: 'daily' })
  assert.equal(h.gifts, 100 + 150)
  h.last = 13 * day
  ok(h, { type: 'daily' })
  assert.equal(h.gifts, 350, 'a missed day restarts the streak')

  const room = placed(h, 'guest')[0]
  room.guest!.t = 40
  assert.ok(asleep(room))
  ok(h, { type: 'tuck', id: room.id })
  assert.ok(act(h, { type: 'tuck', id: room.id }))
  h.mascot = 5
  ok(h, { type: 'mascot' })
  assert.ok(act(h, { type: 'mascot' }))
  assert.equal(h.cash, ledger(h))
})

test('hotel names are validated and uniforms need an office', () => {
  const h = rich()
  ok(h, { type: 'rename', name: '  Pine   & Peak  ' })
  assert.equal(h.name, 'Pine & Peak')
  for (const name of ['', '<svg>', 'x'.repeat(19), 5 as unknown as string])
    assert.ok(act(h, { type: 'rename', name }))
  assert.match(act(h, { type: 'uniform', style: 1 })!, /office/)
  build(h, 'office', 4, 1)
  ok(h, { type: 'uniform', style: 1 })
  assert.ok(act(h, { type: 'uniform', style: 9 }))
})

test('saves from the previous release gain the new systems without losing anything', () => {
  const current = hotel(0)
  current.cash = 777
  current.stock = [1, 0, 0, 0, 0]
  const old = JSON.parse(JSON.stringify(current))
  for (const key of [
    'name',
    'shift',
    'daily',
    'bedStock',
    'visitors',
    'gifts',
    'sold',
    'shiftSpend',
    'clock',
  ])
    delete old[key]
  for (const r of old.rooms) for (const key of ['bed', 'picture', 'neglect', 'infested']) delete r[key]
  const h = upgrade(old)
  assert.deepEqual([h.cash, h.shift, h.name, h.gifts], [777, 48 * 3600, 'HoTeL StoRy II', 0])
  // A save still carrying the old default name is renamed; a name the player chose is not.
  assert.equal(upgrade({ ...h, name: 'Haven Heights' }).name, 'HoTeL StoRy II')
  assert.equal(upgrade({ ...h, name: 'Pine Summit' }).name, 'Pine Summit')
  assert.equal(h.stock.length, furniture.length)
  assert.ok(h.rooms.every((r) => r.bed === 0 && !r.infested))
  assert.equal(upgrade(h).shift, 48 * 3600)
})

test('the server rejects forged new actions', async (t) => {
  const app = await server(':memory:', undefined, () => 0)
  t.after(() => app.close())
  const post = (cookie = '', payload = {}) =>
    app.inject({
      method: 'POST',
      url: '/api/hotel',
      headers: { cookie, 'x-haven': '1' },
      payload,
    })
  const cookie = `haven=${(await post()).cookies[0].value}`
  for (const action of [
    { type: 'open', hours: -8 },
    { type: 'sell', list: 'furniture', item: -1 },
    { type: 'bed', id: 1, style: -1 },
    { type: 'rename', name: { length: 1 } },
    { type: 'uniform', style: 0 },
    { type: 'hire', role: 'owner' },
  ])
    assert.equal((await post(cookie, { action, revision: 0 })).statusCode, 409, JSON.stringify(action))
  assert.equal((await post(cookie)).json().state.cash, 1250)
})

test('tall rooms claim the bays above and cannot overlap or poke out of the building', () => {
  const h = rich()
  assert.match(act(h, { type: 'build', kind: 'loft', x: 4, y: 2 })!, /./)
  const loft = build(h, 'loft', 0, 1)
  assert.match(act(h, { type: 'build', kind: 'guest', x: 0, y: 2 })!, /occupied/)
  const suite = build(h, 'penthouse', 4, 0)
  for (const [x, y] of [
    [4, 1],
    [5, 1],
  ])
    assert.match(act(h, { type: 'build', kind: 'guest', x, y })!, /occupied/)
  ok(h, { type: 'move', id: loft.id, x: 0, y: 0 })
  assert.deepEqual([loft.x, loft.y, suite.x], [0, 0, 4])
  ok(h, { type: 'open', hours: 8 })
  const balance = h.cash - ledger(h)
  run(h, 400)
  assert.ok(h.stays > 0)
  assert.equal(h.cash - ledger(h), balance)
})

test('the tutorial pays once and the climbing squirrel rewards a single catch', () => {
  const h = hotel(0)
  assert.match(act(h, { type: 'tutorial', choice: 'claim' })!, /every step/)
  h.served = 1
  h.daily = { day: 0, streak: 1 }
  ok(h, { type: 'expand', x: 0, y: 0 })
  ok(h, { type: 'picture', id: placed(h, 'guest')[0].id, style: 1 })
  const before = h.cash
  ok(h, { type: 'tutorial', choice: 'claim' })
  assert.equal(h.cash, before + 250)
  ok(h, { type: 'tutorial', choice: 'replay' })
  ok(h, { type: 'tutorial', choice: 'claim' })
  assert.equal(h.cash, before + 250)
  assert.match(act(h, { type: 'mascot' })!, /scampered/)
  h.mascot = 1
  ok(h, { type: 'mascot' })
  assert.match(act(h, { type: 'mascot' })!, /scampered/)
  assert.equal(h.cash, ledger(h))
})

test('seasonal art is only sold in its own week and the featured piece is discounted', () => {
  const h = rich()
  const room = placed(h, 'guest')[0]
  assert.match(act(h, { type: 'picture', id: room.id, style: 5 })!, /own week/)
  ok(h, { type: 'picture', id: room.id, style: 4 })
  assert.equal(price(h, featured(h)), Math.round(furniture[featured(h)].cost * 0.7))
})

test('accounts keep hotels private and social rewards are paid once', async (t) => {
  let now = 0
  const app = await server(':memory:', undefined, () => now, {
    register: 50,
    login: 3,
    social: 1000,
  })
  t.after(() => app.close())
  const post = (url: string, cookie = '', payload: object = {}) =>
    app.inject({
      method: 'POST',
      url,
      headers: { cookie, 'x-haven': '1' },
      payload,
    })
  const session = (r: Awaited<ReturnType<typeof post>>) =>
    `haven_session=${r.cookies.find((c) => c.name === 'haven_session')!.value}`
  const join = async (username: string) => {
    const anonymous = `haven=${(await post('/api/hotel')).cookies[0].value}`
    const r = await post('/api/account/register', anonymous, {
      username,
      password: 'correct horse battery',
    })
    assert.equal(r.statusCode, 200, r.body)
    return { anonymous, cookie: session(r) }
  }
  const ada = await join('ada')
  const bo = await join('bo_bo')
  const cy = await join('cyrus')
  assert.equal((await post('/api/hotel', ada.anonymous)).statusCode, 401, 'the old cookie no longer opens it')
  assert.equal((await post('/api/hotel', ada.cookie)).json().account, 'ada')
  assert.equal(
    (
      await post('/api/account/register', '', {
        username: 'ADA',
        password: 'correct horse battery',
      })
    ).statusCode,
    409,
  )
  const social = async (who: { cookie: string }, body: object, status = 200) => {
    const r = await post('/api/social', who.cookie, body)
    assert.equal(r.statusCode, status, `${JSON.stringify(body)} ${r.body}`)
    return r.json()
  }
  assert.equal((await post('/api/social', '', { op: 'overview' })).statusCode, 401)
  await social(ada, { op: 'visit', username: 'bo_bo' }, 403)
  await social(ada, { op: 'request', username: 'bo_bo' })
  assert.deepEqual((await social(bo, { op: 'overview' })).incoming, ['ada'])
  await social(ada, { op: 'respond', username: 'bo_bo', accept: true }, 409)
  await social(bo, { op: 'respond', username: 'ada', accept: true })

  const first = await social(ada, { op: 'visit', username: 'bo_bo' })
  assert.equal(first.state.cash, 1450)
  assert.equal(first.visit.hotel.cash, 0)
  assert.equal((await social(ada, { op: 'visit', username: 'bo_bo' })).state, undefined)
  assert.equal((await social(ada, { op: 'bag', username: 'bo_bo' })).state.cash, 1500)
  await social(ada, { op: 'bag', username: 'bo_bo' }, 409)
  await social(cy, { op: 'bag', username: 'bo_bo' }, 403)

  await social(ada, { op: 'gift', username: 'bo_bo', item: 0 })
  await social(ada, { op: 'gift', username: 'bo_bo', item: 0 }, 409)
  const [gift] = (await social(bo, { op: 'overview' })).gifts
  await social(cy, { op: 'accept', id: gift.id }, 409)
  assert.equal((await social(bo, { op: 'accept', id: gift.id })).state.stock[0], 1)
  await social(bo, { op: 'accept', id: gift.id }, 409)

  await social(ada, { op: 'refer', username: 'bo_bo' }, 409)
  // A second café needs a second server, which a friend can be.
  for (const action of [
    { type: 'expand', x: 0, y: 0 },
    { type: 'build', kind: 'cafe', x: 0, y: 0 },
  ]) {
    const { revision } = (await post('/api/hotel', bo.cookie)).json()
    const r = await post('/api/hotel', bo.cookie, { action, revision })
    assert.equal(r.statusCode, 200, r.body)
  }
  await social(bo, { op: 'advertise', role: 'server' })
  await social(ada, { op: 'apply', username: 'bo_bo', role: 'server' })
  await social(ada, { op: 'apply', username: 'bo_bo', role: 'server' }, 409)
  const [application] = (await social(bo, { op: 'overview' })).applications
  const hired = await social(bo, {
    op: 'decide',
    id: application.id,
    accept: true,
  })
  assert.equal(hired.state.helpers[0].name, 'ada')
  await social(ada, { op: 'tip', username: 'bo_bo' })
  await social(ada, { op: 'tip', username: 'bo_bo' }, 409)
  await social(bo, { op: 'remove', username: 'ada' })
  assert.deepEqual((await post('/api/hotel', bo.cookie)).json().state.helpers, [])
  await social(ada, { op: 'visit', username: 'bo_bo' }, 403)

  // Re-friending cannot replay once-only rewards.
  await social(ada, { op: 'request', username: 'bo_bo' })
  await social(bo, { op: 'request', username: 'ada' })
  assert.equal((await social(ada, { op: 'visit', username: 'bo_bo' })).state, undefined)

  const login = (password: string) => post('/api/account/login', '', { username: 'cyrus', password })
  assert.equal((await login('correct horse battery')).statusCode, 200)
  assert.equal(
    (
      await post('/api/account/delete', cy.cookie, {
        password: 'wrong password!',
      })
    ).statusCode,
    401,
  )
  assert.equal(
    (
      await post('/api/account/delete', cy.cookie, {
        password: 'correct horse battery',
      })
    ).statusCode,
    200,
  )
  assert.equal((await post('/api/social', cy.cookie, { op: 'overview' })).statusCode, 401)
  assert.equal((await login('correct horse battery')).statusCode, 401)
  assert.equal((await login('correct horse battery')).statusCode, 401)
  assert.equal((await login('correct horse battery')).statusCode, 429)
  await post('/api/account/logout', ada.cookie)
  assert.equal((await post('/api/social', ada.cookie, { op: 'overview' })).statusCode, 401)
  now = 31 * 86_400_000
  assert.equal((await post('/api/social', bo.cookie, { op: 'overview' })).statusCode, 401, 'sessions expire')
})
