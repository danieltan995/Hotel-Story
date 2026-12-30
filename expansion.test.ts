import test from 'node:test'
import assert from 'node:assert/strict'
import { act, hotel, placed, settle, upgrade, type Action, type Hotel, type Kind } from './game'
import { arrivalDelay, chooseTraveler, remember, satisfaction } from './guests'
import { attributes, fit, identity, themeOf } from './rooms'
import { OFFER_FOR, PREPARE } from './events'
import { travelers } from './content'
import { demand, totals } from './books'
import { solution } from './minigames'
import { achievements, chapters } from './collection'
import { furniture } from './catalog'
import { server } from './server'
import { due, managedRate } from './empire'
import { cellCost } from './game'

const ok = (h: Hotel, a: Action) => assert.equal(act(h, a), undefined, JSON.stringify(a))
const run = (h: Hotel, seconds: number) => {
  for (let i = 0; i < seconds; i++) settle(h, h.last + 1000)
}
const roomOf = (h: Hotel, kind: Kind) => placed(h, kind)[0]
const ledger = (h: Hotel) =>
  1250 +
  h.lodging +
  h.cafe +
  h.tips +
  h.gifts +
  h.sold +
  h.transfers +
  h.empire -
  h.wages -
  h.purchases -
  h.shiftSpend
function rich() {
  const h = hotel(0)
  h.cash = 100_000
  h.xp = 5000
  return h
}

test('travelers differ: price, theme, noise and preferences change who comes and how happy they are', () => {
  const h = rich()
  const room = placed(h, 'guest')[2]
  h.rates.guest = 180
  assert.equal(chooseTraveler(h, room), undefined, 'nobody pays that for a bare room')
  h.rates.guest = 150
  assert.equal(chooseTraveler(h, room)!.type, 'critic', 'only the biggest budgets remain')
  h.rates.guest = 100
  assert.ok(arrivalDelay(h, room) >= 1)

  const before = fit(h, room, 'backpacker').score
  room.items = [0, 0, 4, null]
  assert.equal(themeOf(room).theme, 'nature')
  assert.ok(fit(h, room, 'backpacker').score > before)

  const quiet = attributes(h, room).privacy
  h.cells.push('4,1')
  ok(h, { type: 'build', kind: 'arcade', x: 4, y: 1 })
  assert.ok(attributes(h, room).privacy < quiet, 'a games room next door is noisy')

  const guest = placed(h, 'guest')[0]
  const fair = satisfaction(h, guest, guest.guest!).score
  h.rates.guest = 180
  assert.ok(satisfaction(h, guest, guest.guest!).score < fair)
})

test('loyalty stages and story steps each pay once', () => {
  const h = hotel(0)
  const room = placed(h, 'guest')[0]
  const mira = { ...room.guest!, who: 'mira', name: 'Mira' }
  const first = remember(h, room, mira, 65)
  assert.equal(h.guestbook.mira.stage, 1)
  assert.equal(h.guestbook.mira.step, 1)
  assert.equal(first.bonus, 50 + 200)
  assert.equal(remember(h, room, mira, 65).bonus, 0, 'the next step needs an elegant room')
  assert.equal(remember(h, room, mira, 20).bonus, 0)
  assert.equal(h.guestbook.mira.stage, 1, 'a poor stay does not advance loyalty')
  assert.equal(h.guestbook.mira.visits, 3)
})

test('group bookings are optional, need preparation and pay exactly once', () => {
  const h = hotel(0)
  run(h, 60)
  assert.equal(h.offer!.id, 'wedding')
  ok(h, { type: 'event', choice: 'accept' })
  assert.ok(act(h, { type: 'event', choice: 'accept' }))
  assert.ok(act(h, { type: 'event', choice: 'begin' }), 'two empty rooms are not ready yet')
  for (const r of placed(h, 'guest')) Object.assign(r, { guest: null, dirty: false })
  const room = placed(h, 'guest')[0]
  room.items = [0, 0, null, null]
  const cash = h.cash
  ok(h, { type: 'event', choice: 'begin' })
  assert.equal(h.cash, cash + 900)
  assert.equal(h.souvenirs['Pressed edelweiss'], 1)
  assert.equal(placed(h, 'guest').filter((r) => r.guest?.event === 'wedding').length, 2)
  assert.ok(act(h, { type: 'event', choice: 'begin' }))
  assert.equal(h.cash, cash + 900)

  const quiet = hotel(0)
  run(quiet, 60)
  run(quiet, OFFER_FOR)
  assert.equal(quiet.offer, null, 'an ignored offer simply lapses')
  assert.equal(quiet.rep > 0, true)
})

test('hired-in catering, lighter plans and unfinished preparation', () => {
  const h = hotel(0)
  run(h, 60)
  ok(h, { type: 'event', choice: 'light' })
  assert.ok(act(h, { type: 'event', choice: 'hire', need: 'cafe' }), 'we already have a café')
  h.booking!.left = 1
  for (const r of placed(h, 'guest')) r.dirty = true
  const [rep, cash] = [h.rep, h.cash]
  settle(h, h.last + 1000)
  assert.equal(h.booking, null)
  assert.ok(h.cash < cash + 350, 'half ready earns a partial reward at most')
  assert.ok(h.eventResult && h.rep !== rep)

  const away = hotel(0)
  run(away, 60)
  ok(away, { type: 'event', choice: 'accept' })
  settle(away, away.last + 3_600_000)
  assert.equal(away.booking!.left, PREPARE, 'preparation time waits for you')
})

test('breakdowns and complaints can be handled several ways', () => {
  const h = rich()
  const [a, b] = placed(h, 'guest')
  a.fault = 1
  const comfort = attributes(h, a).comfort
  ok(h, { type: 'fix', id: a.id, how: 'patch' })
  assert.ok(a.patched && !a.fault && attributes(h, a).comfort > comfort - 1)
  assert.ok(act(h, { type: 'fix', id: a.id, how: 'repair' }))
  a.fault = 61
  run(h, 30)
  assert.equal(a.fault, 0, 'an idle housekeeper repairs it')

  b.guest!.complaint = { text: 'Noise', left: 90 }
  const mood = b.guest!.mood
  ok(h, { type: 'complaint', id: b.id, how: 'comp' })
  assert.ok(b.guest!.comped && b.guest!.mood === mood + 25)
  assert.ok(act(h, { type: 'complaint', id: b.id, how: 'apologise' }))
})

test('staff train, earn experience and earn promotion', () => {
  const h = rich()
  const poppy = h.staff[0]
  assert.match(act(h, { type: 'promote', staff: 1 })!, /experience/)
  ok(h, { type: 'train', staff: 1, skill: 'care' })
  assert.ok(act(h, { type: 'train', staff: 1, skill: 'care' }))
  const room = placed(h, 'guest')[2]
  assert.match(act(h, { type: 'assign', staff: 1, id: room.id })!, /course/)
  run(h, 46)
  assert.deepEqual([poppy.skills.care, poppy.training], [2, null])
  run(h, 200)
  assert.ok(poppy.xp > 0, 'work earns experience')
  poppy.xp = 120
  ok(h, { type: 'promote', staff: 1 })
  ok(h, { type: 'promote', staff: 1 })
  assert.equal(poppy.grade, 2)
  assert.match(act(h, { type: 'promote', staff: 1 })!, /office/)
  ok(h, { type: 'hire', role: 'concierge' })
  assert.notEqual(h.staff.at(-1)!.trait, 'steady')
})

test('design challenges check theme, qualities and budget, and reward once', () => {
  const h = rich()
  const room = placed(h, 'guest')[0]
  assert.ok(act(h, { type: 'challenge', choice: 'start', key: 'summit', room: room.id }), 'wrong room type')
  ok(h, { type: 'challenge', choice: 'start', key: 'green', room: room.id })
  assert.match(act(h, { type: 'challenge', choice: 'claim' })!, /not met/)
  room.items = [0, 0, 4, 4]
  assert.match(act(h, { type: 'challenge', choice: 'claim' })!, /not met/, 'two aquariums break the budget')
  room.items = [0, 0, 4, null]
  const cash = h.cash
  ok(h, { type: 'challenge', choice: 'claim' })
  assert.deepEqual([h.cash - cash, h.stock[7], h.completed], [250, 1, ['green']])
  assert.ok(act(h, { type: 'challenge', choice: 'claim' }))
  assert.ok(act(h, { type: 'challenge', choice: 'start', key: 'green', room: room.id }))
  assert.match(act(h, { type: 'sell', list: 'furniture', item: 7 })!, /keepsakes/)
  ok(h, { type: 'furnish', id: room.id, spot: 3, item: 7 })
  assert.ok(act(h, { type: 'furnish', id: room.id, spot: 3, item: 8 }), 'earned pieces are not sold')
})

test('a hotel becomes known for what its rooms suit', () => {
  const h = hotel(0)
  assert.equal(identity(h).type, undefined)
  for (const r of placed(h, 'guest')) Object.assign(r, { items: [6, 2, 6, null], picture: 7, floor: 3 })
  h.cells.push('4,0')
  h.xp = 5000
  h.cash = 100_000
  ok(h, { type: 'build', kind: 'arcade', x: 4, y: 0 })
  assert.equal(identity(h).type, 'family')
  const scores = Object.fromEntries(identity(h).scores)
  assert.ok(scores.family > scores.business, 'a lively hotel suits families over business travelers')
})

test('pricing changes demand and takings, and the books add up', () => {
  const h = hotel(0)
  assert.ok(act(h, { type: 'rate', kind: 'cafe', value: 120 }))
  assert.ok(act(h, { type: 'rate', kind: 'guest', value: 1000 }))
  ok(h, { type: 'rate', kind: 'guest', value: 130 })
  const dear = demand(h)[0]
  ok(h, { type: 'rate', kind: 'guest', value: 80 })
  const cheap = demand(h)[0]
  assert.ok(cheap.willing > dear.willing && cheap.wait < dear.wait)
  const before = h.cash
  run(h, 600)
  const sum = totals(h)
  assert.ok(sum.stays > 0 && sum.occupancy > 0 && sum.occupancy <= 100)
  assert.equal(h.cash - before, sum.profit)
  assert.equal(sum.lodging, h.lodging)
})

test('mini-games are optional, judged by the server and pay once', () => {
  const h = hotel(0)
  ok(h, { type: 'play', game: 'coffee' })
  const answer = solution(h.puzzle!)
  const cash = h.cash
  ok(h, { type: 'solve', answer })
  assert.equal(h.cash, cash + 40)
  assert.equal(Object.keys(h.recipes).length, 1)
  assert.ok(act(h, { type: 'solve', answer }))
  assert.match(act(h, { type: 'play', game: 'coffee' })!, /Ready again/)
  ok(h, { type: 'play', game: 'luggage' })
  ok(h, { type: 'solve', answer: [9, 9, 9, 9] })
  assert.equal(h.cash, cash + 40, 'a wrong answer pays nothing')
  assert.ok(act(h, { type: 'play', game: 'repair', room: 1 }))
  h.rooms[0].fault = 1
  ok(h, { type: 'play', game: 'repair', room: 1 })
  ok(h, { type: 'solve', answer: solution(h.puzzle!) })
  assert.equal(h.rooms[0].fault, 0)
})

test('returning guests remember a good room and theme', () => {
  const h = hotel(0)
  const room = placed(h, 'guest')[0]
  room.items = [0, 0, 4, null]
  remember(h, room, { ...room.guest!, who: 'pax', name: 'Pax' }, 80)
  assert.deepEqual([h.guestbook.pax.room, h.guestbook.pax.theme], [room.id, 'nature'])
})

test('the collection records what was found and pays achievements once', () => {
  const h = hotel(0)
  assert.equal(act(h, { type: 'achievement', key: 'first' }), 'Not earned yet')
  run(h, 120)
  assert.ok(h.seen.traits.includes('steady'))
  const cash = h.cash
  ok(h, { type: 'achievement', key: 'first' })
  assert.equal(h.cash, cash + 50)
  assert.ok(act(h, { type: 'achievement', key: 'first' }))
  assert.ok(chapters(h).some((c) => c.entries.some((e) => e.found)))
  assert.ok(achievements.every((a) => a.item === undefined || 'reward' in furniture[a.item]))
})

test('design contests use real accounts, hide votes, forbid self votes and pay prizes once', async (t) => {
  const week = 3_600_000
  let now = 0
  process.env.CONTEST_HOURS = '1'
  const app = await server(':memory:', undefined, () => now, { register: 50, login: 50, social: 1000 })
  delete process.env.CONTEST_HOURS
  t.after(() => app.close())
  const post = (url: string, cookie: string, payload: object = {}) =>
    app.inject({ method: 'POST', url, headers: { cookie, 'x-haven': '1' }, payload })
  const players: string[] = []
  const register = async (name: string) => {
    const anonymous = `haven=${(await post('/api/hotel', '')).cookies[0].value}`
    const r = await post('/api/account/register', anonymous, {
      username: name,
      password: 'correct horse battery',
    })
    players.push(`haven_session=${r.cookies.find((c) => c.name === 'haven_session')!.value}`)
  }
  for (const name of ['ada', 'bo_bo', 'cyrus', 'dee_d']) await register(name)
  const social = async (who: number, body: object, status = 200) => {
    const r = await post('/api/social', players[who], body)
    assert.equal(r.statusCode, status, `${JSON.stringify(body)} ${r.body}`)
    return r.json()
  }
  const hotelAct = async (who: number, action: object) => {
    const { revision } = (await post('/api/hotel', players[who])).json()
    const r = await post('/api/hotel', players[who], { action, revision })
    assert.equal(r.statusCode, 200, r.body)
    return r.json().state
  }
  const theme = (await social(0, { op: 'contest' })).contest.theme
  assert.equal(theme, 'rustic')
  await social(0, { op: 'enter', room: 1 }, 409)
  // Three rustic pieces each: two reading lamps and walnut boards.
  for (let who = 0; who < 3; who++) {
    for (const spot of [0, 1]) await hotelAct(who, { type: 'furnish', id: 1, spot, item: 1 })
    await hotelAct(who, { type: 'finish', id: 1, surface: 'floor', style: 1 })
    await social(who, { op: 'enter', room: 1, design: { kind: 'penthouse' } })
  }
  now = week + 1000
  await social(0, { op: 'vote', entry: 'nope' }, 409)
  await register('newcomer')
  assert.equal((await social(4, { op: 'contest' })).contest.voting.canVote, false)
  const voting = (await social(0, { op: 'contest' })).contest.voting
  assert.equal(voting.entries.length, 3)
  assert.ok(!JSON.stringify(voting).includes('bo_bo') && !JSON.stringify(voting).includes('votes"'))
  await social(4, { op: 'vote', entry: voting.entries[0].id }, 409)
  const own = voting.entries.find((e: { mine: boolean }) => e.mine).id
  await social(0, { op: 'vote', entry: own }, 409)
  const view = (await social(3, { op: 'contest' })).contest.voting
  const target = (await social(0, { op: 'contest' })).contest.voting.entries.find(
    (e: { mine: boolean }) => e.mine,
  ).id
  assert.ok(view.canVote)
  await social(3, { op: 'vote', entry: target })
  await social(3, { op: 'vote', entry: target }, 409)
  await social(1, { op: 'vote', entry: target })
  await social(0, { op: 'prize' }, 409)
  now = 2 * week + 1000
  const results = (await social(0, { op: 'contest' })).contest.results
  assert.deepEqual(
    [results.ranked[0].username, results.ranked[0].votes, results.ranked[0].prize],
    ['ada', 2, 500],
  )
  const won = await social(0, { op: 'prize' })
  assert.match(won.message, /500/)
  await social(0, { op: 'prize' }, 409)
  await social(1, { op: 'prize' }, 409)
})

test('separate hotels keep their own state, money moves only by transfer, managers earn while away', () => {
  const h = rich()
  const gap = h.cash - ledger(h)
  const empire = (action: object) => act(h, { type: 'empire', ...action } as Action)
  assert.equal(empire({ choice: 'travel', location: 'cove' }), 'You do not own a hotel there')
  const lodge = JSON.stringify([h.cells, h.rooms.map((r) => r.id)])
  assert.equal(empire({ choice: 'acquire', location: 'cove' }), undefined)
  assert.ok(empire({ choice: 'acquire', location: 'cove' }))
  const cash = h.cash
  assert.equal(empire({ choice: 'travel', location: 'cove' }), undefined)
  assert.deepEqual([h.location, h.name, h.cash, h.stays], ['cove', 'Haven Cove', 1500, 0])
  assert.equal(h.cash, ledger(h))
  ok(h, { type: 'furnish', id: placed(h, 'guest')[0].id, spot: 0, item: 0 })
  run(h, 200)
  assert.ok(h.stays > 0)
  assert.equal(h.cash, ledger(h), 'the new hotel keeps balanced books')
  const parked = JSON.stringify(h.properties.lodge)
  run(h, 100)
  assert.equal(JSON.stringify(h.properties.lodge), parked, 'an unmanaged hotel simply waits')
  assert.equal(empire({ choice: 'transfer', location: 'lodge', amount: 1e9 }), 'Not enough coins')
  assert.equal(empire({ choice: 'transfer', location: 'lodge', amount: 100 }), undefined)
  assert.equal(h.cash, ledger(h), 'transfers are booked on both sides')
  assert.equal(empire({ choice: 'travel', location: 'lodge' }), undefined)
  assert.equal(h.cash, cash + 100)
  assert.equal(JSON.stringify([h.cells, h.rooms.map((r) => r.id)]), lodge)

  // A promoted manager runs the hotel left behind.
  assert.match(empire({ choice: 'manage', location: 'cove', staff: 99 })!, /manager/)
  ok(h, { type: 'hire', role: 'concierge' })
  const boss = h.staff.at(-1)!
  boss.grade = 3
  assert.equal(empire({ choice: 'manage', location: 'cove', staff: boss.id }), undefined)
  assert.ok(!h.staff.some((s) => s.name === boss.name))
  assert.equal(empire({ choice: 'collect', location: 'cove' }), 'Nothing to collect yet')
  settle(h, h.last + 3600_000)
  const hour = due(h, 'cove')
  assert.ok(hour > 0 && hour === managedRate(h, 'cove'))
  settle(h, h.last + 90 * 86_400_000)
  assert.equal(due(h, 'cove'), managedRate(h, 'cove') * 24, 'absence is capped at a day')
  const before = h.cash
  assert.equal(empire({ choice: 'collect', location: 'cove' }), undefined)
  assert.ok(empire({ choice: 'collect', location: 'cove' }))
  assert.equal(h.cash - before, h.empire)
  assert.equal(h.cash, ledger(h) + gap)
  assert.equal(empire({ choice: 'milestone', key: 'delegate' }), undefined)
  assert.ok(empire({ choice: 'milestone', key: 'delegate' }))
  assert.ok(empire({ choice: 'milestone', key: 'third' }))
  assert.equal(empire({ choice: 'recall', location: 'cove' }), undefined)
  assert.ok(h.staff.some((s) => s.name === boss.name))
})

test('the city tower is narrow and pricier to build', () => {
  const h = rich()
  assert.equal(act(h, { type: 'empire', choice: 'acquire', location: 'city' }), undefined)
  assert.equal(act(h, { type: 'empire', choice: 'travel', location: 'city' }), undefined)
  h.cash = 10_000
  h.xp = 5000
  assert.match(act(h, { type: 'expand', x: 4, y: 0 })!, /Outside/)
  assert.equal(cellCost(h, 0), 225)
})

test('older saves gain guests, staff growth and bookings without losing anything', () => {
  const current = hotel(0)
  current.cash = 4321
  const old = JSON.parse(JSON.stringify(current))
  for (const key of [
    'location',
    'guestbook',
    'reviews',
    'rates',
    'offer',
    'booking',
    'eventResult',
    'eventsSeen',
    'eventsDone',
    'souvenirs',
  ])
    delete old[key]
  for (const r of old.rooms) for (const key of ['shine', 'mess', 'fault', 'patched']) delete r[key]
  for (const s of old.staff) for (const key of ['trait', 'skills', 'xp', 'grade', 'training']) delete s[key]
  delete old.rooms[0].guest.who
  const h = upgrade(old)
  assert.equal(h.cash, 4321)
  assert.deepEqual([h.location, h.staff[0].trait, h.rooms[0].fault], ['lodge', 'steady', 0])
  run(h, 500)
  assert.ok(h.stays > 0)
  assert.ok(travelers.length >= 24)
  assert.ok(roomOf(h, 'lobby'))
})
