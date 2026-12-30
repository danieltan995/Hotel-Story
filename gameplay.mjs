// Plays the running game in a real browser, on desktop with a mouse and on a phone-sized touch screen.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { createHash, randomBytes } from 'node:crypto'
import { act, hotel } from './game.ts'

const url = 'http://127.0.0.1:5173/'
const shots = process.env.SHOTS
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome' })
const errors = []

/** Saves a prepared hotel behind a browser cookie. */
function seed(token, h) {
  const db = new DatabaseSync('haven.sqlite')
  db.exec('PRAGMA busy_timeout=3000')
  db.prepare('INSERT INTO hotels VALUES (?,0,?)').run(
    createHash('sha256').update(token).digest('hex'),
    JSON.stringify(h),
  )
  db.close()
}

async function open(viewport, touch = false, token) {
  const context = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch })
  if (token) await context.addCookies([{ name: 'haven', value: token, url }])
  const page = await context.newPage()
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(15000)
  await page.goto(url)
  await page.locator('canvas').waitFor()
  const press = async (target, options = {}) => {
    const found =
      typeof target === 'string' ? page.getByRole('button', { name: target, exact: true }) : target
    // Characters and bubbles keep moving, so skip Playwright's stillness check.
    if (touch) await found.tap({ force: true, ...options })
    else await found.click({ force: true, ...options })
    // Place and Apply disappear once the change is saved; wait so the next tap is not swallowed.
    if (target === 'Apply' || target === 'Place') await found.waitFor({ state: 'detached' })
  }
  // Characters stand in the middle of rooms, so pick a room by its upper corner.
  const room = (no) =>
    press(page.getByRole('button', { name: new RegExp(`^Room ${no},`) }), { position: { x: 12, y: 8 } })
  // Wait for a refresh requested from now on, not one already in flight.
  const state = async () => {
    const request = await page.waitForRequest(
      (r) => r.url().endsWith('/api/hotel') && !r.postDataJSON().action,
    )
    return (await (await request.response()).json()).state
  }
  const shot = (name) => shots && page.screenshot({ path: `${shots}\\${name}.png` })
  return { context, page, press, room, state, shot }
}

try {
  // Desktop with a fresh hotel: serve a guest, shape the building, design a room, reload.
  {
    const { page, press, room, state, shot, context } = await open({ width: 1440, height: 900 })
    const canvas = page.locator('canvas')
    const before = await canvas.screenshot()
    await page.waitForTimeout(700)
    assert.notDeepEqual(before, await canvas.screenshot(), 'scene animates')

    const wanting = page.getByRole('button', { name: /^Guest .*, wants/ })
    await wanting.first().waitFor({ timeout: 20000 })
    await press(wanting.first())
    await shot('v2-guest-request')
    await press(page.getByRole('button', { name: /^1\. Fetch from/ }))
    await press(page.getByRole('button', { name: /^Hand over/ }))
    await page.getByRole('status').getByText('A very happy guest!').waitFor()
    assert.ok((await state()).tips >= 15, 'helping in person still earns the bigger tip')

    await press('Build')
    await press('Add bay')
    await press('Choose column 5, floor 1')
    await press('Cancel')
    assert.equal((await state()).cells.length, 6, 'cancel spends nothing')
    await press('Choose column 5, floor 1')
    await press('Confirm')
    await page.getByRole('button', { name: 'Empty bay, column 5, floor 1' }).waitFor()

    await press('Done') // Now move room 103 into the new bay.
    await room(103)
    await press(page.getByRole('button', { name: 'Move', exact: true }))
    await press('Choose column 5, floor 1')
    await shot('v2-move-preview')
    await press('Confirm')
    await page.getByRole('button', { name: /^Room 103,/ }).waitFor()
    let s = await state()
    assert.deepEqual(
      s.rooms.filter((r) => r.no === 103).map((r) => [r.x, r.y]),
      [[4, 0]],
    )

    await press('Design')
    await press('Room 101')
    await press(page.locator('.catalog button', { hasText: 'Fiddle leaf fig' }))
    await press('Spot 1, empty')
    await shot('v2-design-preview')
    await press('Place')
    await press('Spot 1, Fiddle leaf fig')
    await press('Spot 3, empty')
    await page.getByRole('button', { name: 'Spot 3, Fiddle leaf fig' }).waitFor()
    await press(page.getByRole('button', { name: 'Walls', exact: true }))
    await press(page.locator('.catalog button', { hasText: 'Sage stripe' }))
    await press('Apply')
    await press(page.getByRole('button', { name: 'Floors', exact: true }))
    await press(page.locator('.catalog button', { hasText: 'Walnut boards' }))
    await press('Apply')
    await press('Close')

    await page.reload()
    await canvas.waitFor()
    s = await state()
    const saved = s.rooms.find((r) => r.no === 101)
    assert.deepEqual([saved.items, saved.wall, saved.floor], [[null, null, 0, null], 1, 1])
    assert.ok(s.cells.includes('4,0'))
    await page.waitForTimeout(800)
    await shot('v2-desktop')
    await context.close()
  }

  // A save written by the first release opens with its coins, rooms and furniture.
  {
    const token = randomBytes(32).toString('hex')
    const db = new DatabaseSync('haven.sqlite')
    db.exec('PRAGMA busy_timeout=3000')
    db.prepare('INSERT INTO hotels VALUES (?,0,?)').run(
      createHash('sha256').update(token).digest('hex'),
      JSON.stringify({
        last: Date.now(),
        cash: 4321,
        rooms: [
          { phase: 1, slots: [2, 1] },
          { phase: 20, slots: [null, null] },
          { phase: 50, slots: [null, null] },
          { phase: 5, slots: [0, null] },
        ],
        stays: 40,
        lodging: 1400,
        cafe: 400,
        wages: 320,
        purchases: 1591,
        seconds: 800,
      }),
    )
    db.close()
    // Touch phone, using that old save.
    const { page, press, room, state, shot, context } = await open({ width: 390, height: 844 }, true, token)
    let s = await state()
    assert.equal(s.v, 2)
    assert.ok(s.cash >= 4321)
    assert.deepEqual(s.rooms.find((r) => r.no === 101).items, [2, null, null, 1])
    assert.ok(s.rooms.some((r) => r.no === 201))
    await page.getByRole('button', { name: /^Room 201,/ }).waitFor()

    await press(page.getByRole('button', { name: /^Housekeeper Poppy/ }))
    await page.getByRole('complementary', { name: 'Details' }).waitFor()
    await shot('v2-phone-staff')
    await press('Close details')

    // Store two rooms, open the sky under the third floor, then bridge a room over it, all by touch.
    for (const no of [201, 102]) {
      await room(no)
      await press('Store')
      const confirmLeave = page.getByRole('button', { name: /^Yes, pack it/ })
      if (await confirmLeave.isVisible().catch(() => false)) await press(confirmLeave)
      await page.getByRole('button', { name: new RegExp(`^Room ${no},`) }).waitFor({ state: 'detached' })
    }
    await press('Build')
    await press('Remove')
    await press('Choose column 3, floor 2')
    await press('Confirm')
    await press('Add bay')
    await press('Choose column 4, floor 3')
    await press('Confirm')
    await press('Choose column 3, floor 3')
    await press('Confirm')
    await press('Done')
    await press('Rooms')
    await press(page.getByRole('button', { name: /^Place stored Room 201/ }))
    await press('Choose column 3, floor 3')
    await shot('v2-phone-placing')
    await press('Confirm')
    await page.getByRole('button', { name: /^Room 201,/ }).waitFor()

    await page.reload()
    await page.locator('canvas').waitFor()
    s = await state()
    assert.ok(!s.cells.includes('2,1') && s.cells.includes('2,2'), 'open sky under the bridge')
    assert.deepEqual(
      s.rooms.filter((r) => r.no === 201).map((r) => [r.x, r.y, r.items[0]]),
      [[2, 2, 0]],
    )
    await shot('v2-phone-bridge')
    await press('Zoom in')
    await press('Zoom out')
    await press('Design')
    await press('Room 201')
    await press('Spot 1, Fiddle leaf fig')
    await press('Store item')
    await page.getByRole('button', { name: 'Spot 1, empty' }).waitFor()
    await shot('v2-phone-design')
    await press('Close')
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390)
    await page.waitForTimeout(800)
    await shot('v2-phone')
    await context.close()
  }
  // Watch real trips: lobby to the top floor, and the housekeeper from room to room across floors.
  {
    const token = randomBytes(32).toString('hex')
    // Start the server clock a moment from now, so both cleaners set off while the page is watching.
    const h = hotel(Date.now() + 5000)
    h.cash = 5000
    h.xp = 200
    h.cells.push('1,2', '2,2', '3,2')
    const [a, b, c] = h.rooms
    Object.assign(a, { no: 301, x: 1, y: 2, guest: null, dirty: false })
    Object.assign(b, { x: 2, y: 1, guest: null, dirty: true })
    Object.assign(c, { no: 303, x: 3, y: 2, guest: null, dirty: true })
    // A second empty room so two guests set off together, and two cleaners leave the closet together.
    h.cells.push('1,1')
    h.rooms.push({ ...a, id: h.nextId++, no: 201, x: 1, y: 1, items: [...a.items] })
    h.staff.push({ id: 4, name: 'Fern', role: 'housekeeper', at: { x: 3, y: 0 }, task: null })
    const db = new DatabaseSync('haven.sqlite')
    db.exec('PRAGMA busy_timeout=3000')
    db.prepare('INSERT INTO hotels VALUES (?,0,?)').run(
      createHash('sha256').update(token).digest('hex'),
      JSON.stringify(h),
    )
    db.close()
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    await context.addCookies([{ name: 'haven', value: token, url }])
    // Record every animation frame, so a quick pass through a doorway cannot slip between samples.
    await context.addInitScript(() => {
      window.trace = []
      const sample = () => {
        const entries = (document.querySelector('.scene')?.dataset.doors ?? '').split(';').filter(Boolean)
        window.trace.push({
          people: [...document.querySelectorAll('.npc[data-x]')].map((n) => ({
            who: n.ariaLabel.split(',')[0],
            x: +n.dataset.x,
            floor: +n.dataset.floor,
            drop: +n.dataset.drop,
          })),
          doors: entries.filter((d) => !d.startsWith('front')).map((d) => d.split(',').map(Number)),
          front: +(entries.find((d) => d.startsWith('front'))?.split(',')[1] ?? 0),
        })
        requestAnimationFrame(sample)
      }
      requestAnimationFrame(sample)
    })
    const page = await context.newPage()
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto(url)
    await page.locator('canvas').waitFor()
    for (let frame = 0; frame < 60; frame++) {
      if (shots) await page.screenshot({ path: `${shots}\\trip-${String(frame).padStart(2, '0')}.png` })
      await page.waitForTimeout(450)
    }
    const trace = await page.evaluate(() => window.trace)

    const ENTRY = 2 * 370 + 46 // the lobby is in the third column
    const rode = new Set()
    const floorsSeen = new Map()
    const passed = new Map()
    const opened = new Set()
    const arrivals = new Map()
    const entered = new Set()
    let shared = 0
    for (const { people, doors, front } of trace) {
      for (const p of people) {
        const column = Math.floor((p.x + 70) / 370)
        if (p.who.includes('uest')) {
          if (!arrivals.has(p.who)) arrivals.set(p.who, [])
          arrivals.get(p.who).push(p)
        }
        if (p.drop > 0) {
          // Outside: on the pavement, or climbing the steps at the front door.
          assert.equal(p.floor, 0, `${p.who} is outside above the ground`)
          if (p.drop < 43) assert.ok(Math.abs(p.x - ENTRY) < 2, `${p.who} left the steps at ${p.x}`)
          if (p.drop > 4 && p.drop < 26) {
            assert.ok(front >= 0.85, `${p.who} walked into the closed front door (${front})`)
            entered.add(p.who)
          }
          continue
        }
        for (const y of [Math.floor(p.floor), Math.ceil(p.floor)])
          assert.ok(h.cells.includes(`${column},${y}`), `${p.who} left the building at ${p.x},${p.floor}`)
        if (!Number.isInteger(p.floor)) {
          assert.ok(Math.abs(p.x - column * 370 + 35) < 1, `${p.who} floated outside a lift at ${p.x}`)
          rode.add(p.who)
          continue
        }
        floorsSeen.set(p.who, (floorsSeen.get(p.who) ?? new Set()).add(p.floor))
        for (const x of [column * 370 - 70, column * 370, (column + 1) * 370 - 70]) {
          if (Math.abs(p.x - x) >= 14) continue
          const door = doors.find((d) => d[0] === x && d[1] === p.floor)
          assert.ok(door?.[2] >= 0.85, `${p.who} walked into a closed door at ${x},${p.floor}`)
          const key = `${x},${p.floor}`
          passed.set(key, (passed.get(key) ?? new Set()).add(p.who))
        }
      }
      for (const [x, floor] of doors) {
        opened.add(`${x},${floor}`)
        if (people.filter((p) => p.floor === floor && Math.abs(p.x - x) < 80).length > 1) shared++
      }
    }
    const last = trace.at(-1).doors.map(([x, floor]) => `${x},${floor}`)
    const closedAgain = [...opened].filter((key) => !last.includes(key)).length
    const guest = [...rode].find((who) => /uest/.test(who))
    assert.ok(guest, 'a guest rode the lift up from the lobby')
    assert.ok(floorsSeen.get(guest).has(0))
    const cleaned = ['Housekeeper Poppy', 'Housekeeper Fern'].flatMap((who) => [...floorsSeen.get(who)])
    assert.deepEqual([...new Set(cleaned)].sort(), [0, 1, 2])
    const users = [...passed.values()]
    assert.ok(
      users.some((s) => [...s].some((w) => /uest/.test(w))),
      'a guest went through a door',
    )
    assert.ok(
      users.some((s) => [...s].some((w) => w.startsWith('Housekeeper'))),
      'a cleaner did too',
    )
    assert.ok(
      users.some((s) => s.size > 1),
      'several people used one door',
    )
    assert.ok(shared > 0, 'two people were at an open door together')
    assert.ok(closedAgain > 0, 'doors shut once clear')
    // Each new guest: pavement, front door, reception, then upstairs.
    const complete = [...arrivals].filter(([, trail]) => {
      const inOrder = [
        (p) => p.drop > 43 && Math.abs(p.x - ENTRY) > 150,
        (p) => p.drop > 4 && p.drop < 40,
        (p) => !p.drop && !p.floor && Math.abs(p.x - (2 * 370 + 108)) < 4,
        (p) => !p.drop && p.floor > 0,
      ]
      let stage = 0
      for (const p of trail) if (stage < 4 && inOrder[stage](p)) stage++
      return stage === 4
    })
    assert.ok(complete.length, 'watched a full arrival: street, door, reception, room')
    assert.ok(entered.size, 'the front door was open for people coming in')
    console.log(`PASS street: full arrivals by ${complete.map(([who]) => who).join(', ')}`)
    console.log(`PASS trips: ${trace.length} frames stayed indoors; lift used by ${[...rode].join(', ')}`)
    console.log(
      `PASS doors: ${opened.size} opened, ${closedAgain} shut again at the end, ${shared} shared frames`,
    )
    await context.close()
  }
  // A new hotel on a phone: the first arrival is a VIP. Watch them come in, then earn the one-time bonus.
  {
    const { page, press, state, shot, context } = await open({ width: 390, height: 844 }, true)
    const vip = page.getByRole('button', { name: /^VIP guest/ })
    await vip.waitFor({ timeout: 40000 })
    for (let i = 0; i < 6; i++) {
      await shot(`vip-arrival-${i}`)
      await page.waitForTimeout(900)
    }
    const wanting = page.getByRole('button', { name: /^VIP guest .*, wants Golden welcome basket/ })
    await wanting.waitFor({ timeout: 45000 })
    await press(wanting)
    await shot('vip-request')
    const before = await state()
    await press(page.getByRole('button', { name: /^1\. Fetch from lobby/ }))
    await press(page.getByRole('button', { name: /^Hand over golden welcome basket \(\+165\)/ }))
    await page.getByRole('status').getByText('A very happy guest!').waitFor()
    await shot('vip-reward')
    const after = await state()
    assert.equal(after.tips - before.tips, 165)
    await page.reload()
    await page.locator('canvas').waitFor()
    assert.equal((await state()).tips, after.tips, 'reloading does not pay again')
    assert.equal(await page.getByRole('button', { name: /wants Golden/ }).count(), 0)
    console.log('PASS VIP: arrived from the street, request fulfilled by touch, 165 paid once')
    await context.close()
  }
  // A busy afternoon on a phone: requests queue, the player hires help, and staff do the rest.
  {
    const token = randomBytes(32).toString('hex')
    const h = hotel(Date.now() + 5000)
    h.cash = 2000
    h.xp = 100
    h.cells.push('1,2')
    h.rooms.push({ ...h.rooms[0], id: h.nextId++, no: 201, x: 1, y: 2, items: [...h.rooms[0].items] })
    const wants = ['snack', 'snack', 'towels', 'map']
    h.rooms
      .filter((r) => r.kind === 'guest')
      .forEach((r, i) => {
        r.dirty = false
        const request = { kind: wants[i], left: 45 }
        r.guest = { name: ['Ada', 'Bo', 'Cy', 'Dee'][i], walk: 1, total: 1, t: 12, mood: 0, request }
      })
    const db = new DatabaseSync('haven.sqlite')
    db.exec('PRAGMA busy_timeout=3000')
    db.prepare('INSERT INTO hotels VALUES (?,0,?)').run(
      createHash('sha256').update(token).digest('hex'),
      JSON.stringify(h),
    )
    db.close()
    const { page, press, state, shot, context } = await open({ width: 390, height: 844 }, true, token)
    // Where each worker has been, sampled from what is actually drawn.
    await page.evaluate(() => {
      window.visits = {}
      setInterval(() => {
        for (const n of document.querySelectorAll('.npc[data-x]')) {
          const column = Math.floor((+n.dataset.x + 70) / 370),
            floor = +n.dataset.floor
          if (!Number.isInteger(floor)) continue
          const seen = (window.visits[n.ariaLabel] ??= [])
          if (seen.at(-1) !== `${column},${floor}`) seen.push(`${column},${floor}`)
        }
      }, 60)
    })
    await page.getByRole('status').getByText('1 request waiting for help').waitFor({ timeout: 15000 })
    await press('Team')
    await page.getByText('Every café server is busy · number 1 in line').waitFor()
    await shot('staff-team-queue')
    await press(page.getByRole('button', { name: /^Hire café server/ }))
    await page.getByRole('region', { name: 'Café servers' }).getByText('2/3 hired · 2 busy').waitFor()
    await shot('staff-team-hired')
    await press('Close')
    let s = await state()
    assert.equal(s.cash, 2000 - 500 + s.tips)
    await page.waitForTimeout(2500)
    await shot('staff-delivering')
    for (let i = 0; i < 25 && s.served < 4; i++) s = await state()
    assert.deepEqual([s.served, s.missed, s.tips], [4, 0, 40], 'each request answered and paid once')
    await page.waitForTimeout(9000)
    const visits = await page.evaluate(() => window.visits)
    for (const [who, stops] of [
      ['Café server Milo', ['1,0', '1,1']],
      ['Café server Basil', ['1,0', '2,1']],
      ['Housekeeper Poppy', ['3,0', '3,1']],
      ['Concierge Hazel', ['2,0', '1,2', '2,0']],
    ]) {
      const trail = Object.entries(visits).find(([label]) => label.startsWith(who))?.[1] ?? []
      let next = 0
      for (const bay of trail) if (bay === stops[next]) next++
      assert.equal(next, stops.length, `${who} walked ${trail.join(' > ')}`)
    }
    await page.reload()
    await page.locator('canvas').waitFor()
    s = await state()
    assert.deepEqual(
      s.staff.map((w) => w.name),
      ['Poppy', 'Milo', 'Hazel', 'Basil'],
    )
    assert.equal(s.tips, 40)
    await press(page.getByRole('button', { name: /^Café server Basil/ }))
    await shot('staff-worker-card')
    console.log(
      'PASS staff: queue shown, server hired by touch, 4 roles served once each, hire kept on reload',
    )
    await context.close()
  }
  // A grown lodge: facilities, a wide suite, shifts, pests, resale, gifts and the sign, then a reload.
  {
    const token = randomBytes(32).toString('hex')
    const h = hotel(Date.now())
    Object.assign(h, { cash: 90_000, xp: 5000, shift: 3600 })
    h.stock[0] = 1
    const build = (kind, x, y) => assert.equal(act(h, { type: 'build', kind, x, y }), undefined, kind)
    for (const [x, y] of [
      [0, 0],
      [4, 0],
      [5, 0],
      [0, 1],
      [4, 1],
      [5, 1],
      [0, 2],
      [1, 2],
      [2, 2],
      [3, 2],
      [4, 2],
      [5, 2],
    ])
      assert.equal(act(h, { type: 'expand', x, y }), undefined)
    build('arcade', 0, 0)
    build('gym', 4, 0)
    build('office', 5, 0)
    build('guest', 0, 1)
    build('bistro', 4, 1)
    build('pool', 0, 2)
    build('cinema', 2, 2)
    const pests = h.rooms.find((r) => r.x === 0 && r.y === 1)
    Object.assign(pests, { dirty: true, infested: true })
    const db = new DatabaseSync('haven.sqlite')
    db.exec('PRAGMA busy_timeout=3000')
    db.prepare('INSERT INTO hotels VALUES (?,0,?)').run(
      createHash('sha256').update(token).digest('hex'),
      JSON.stringify(h),
    )
    db.close()
    const { page, press, state, shot, context } = await open({ width: 1440, height: 900 }, false, token)
    const button = (name) => page.getByRole('button', { name })
    const told = (text) => page.getByRole('status').getByText(text).first().waitFor()
    await page.waitForTimeout(14000)
    await shot('systems-hotel')

    await press('Front desk')
    await press('Collect gift')
    await told('Gift collected!')
    await page.getByRole('textbox', { name: 'Hotel name' }).fill('Pine Summit')
    await press('Rename')
    await told('Your new sign is up!')
    await press(button(/^Open 8h/))
    await told('The hotel is open for business!')
    await press(button(/Mulberry/))
    await told('Smart new uniforms!')
    await shot('systems-front-desk')
    await press('Close')

    await press('Build')
    await press(button(/^Mountain suite/))
    await press('Choose column 5, floor 3')
    await shot('systems-suite-preview')
    await press('Confirm')
    await button(/^Suite 201,/).waitFor()
    await press('Done')
    await press('Design')
    await press('Suite 201')
    await press(page.getByRole('button', { name: 'Beds', exact: true }))
    await press(page.locator('.catalog button', { hasText: 'Canopy bed' }))
    await press('Apply')
    await press(page.getByRole('button', { name: 'Wall decor', exact: true }))
    await press(page.locator('.catalog button', { hasText: 'Star chart' }))
    await press('Apply')
    await shot('systems-suite-design')
    await press('Close')

    await press(button(new RegExp(`^Room ${pests.no}, Pests`)), { position: { x: 12, y: 8 } })
    await press(button(/^Call pest control/))
    await told('Pest control cleared the room')

    await press('Rooms')
    await press('Sell Fiddle leaf fig')
    await press('Sell Fiddle leaf fig')
    await told('Sold from storage')
    await shot('systems-storage')
    await press('Close')
    await press('Goals')
    await page.getByText('building blocks now').waitFor()
    await shot('systems-goals')
    await press('Close')
    await press('Team')
    await press(button(/^Hire chef/))
    await told('Welcome to the team!')
    await shot('systems-team')
    await press('Close')

    await page.reload()
    await page.locator('canvas').waitFor()
    const s = await state()
    const suite = s.rooms.find((r) => r.kind === 'suite')
    assert.deepEqual([suite.x, suite.y, suite.bed, suite.picture], [4, 2, 2, 3])
    assert.deepEqual([s.name, s.uniform, s.daily.streak, s.sold], ['Pine Summit', 1, 1, 48])
    assert.ok(s.shift > 8 * 3600 && s.gifts >= 100 && s.shiftSpend > 0)
    assert.ok(s.cafe > 0, 'facilities earned')
    assert.ok(!s.rooms.find((r) => r.no === pests.no).infested)
    assert.ok(s.staff.some((w) => w.role === 'chef'))
    assert.equal(
      s.cash,
      1250 +
        s.lodging +
        s.cafe +
        s.tips +
        s.gifts +
        s.sold -
        s.wages -
        s.purchases -
        s.shiftSpend +
        h.cash -
        (1250 - h.purchases),
      'every coin is in the ledger',
    )
    await page.waitForTimeout(9000)
    await shot('systems-after')
    await page.setViewportSize({ width: 390, height: 844 })
    await page.waitForTimeout(1500)
    await shot('systems-phone')
    await press('Front desk')
    await shot('systems-phone-desk')
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390)
    console.log('PASS systems: gift, rename, shift, uniforms, suite, bed, pests, resale, chef, reload')
    await context.close()
  }
  // Introduction, settings, two-storey rooms, the climbing squirrel, seasonal art.
  {
    const token = randomBytes(32).toString('hex')
    const h = hotel(Date.now())
    Object.assign(h, { cash: 100_000, xp: 5000 })
    for (const [x, y] of [
      [0, 0],
      [0, 1],
      [4, 0],
      [5, 0],
      [4, 1],
      [5, 1],
      [4, 2],
      [5, 2],
    ])
      assert.equal(act(h, { type: 'expand', x, y }), undefined, `expand ${x},${y}`)
    for (const [kind, x, y] of [
      ['booking', 4, 0],
      ['bar', 5, 0],
      ['penthouse', 4, 1],
    ])
      assert.equal(act(h, { type: 'build', kind, x, y }), undefined, kind)
    h.mascot = 60
    const db = new DatabaseSync('haven.sqlite')
    db.exec('PRAGMA busy_timeout=3000')
    db.prepare('INSERT INTO hotels VALUES (?,0,?)').run(
      createHash('sha256').update(token).digest('hex'),
      JSON.stringify(h),
    )
    db.close()
    const { page, press, state, shot, context } = await open({ width: 1440, height: 900 }, false, token)
    const button = (name) => page.getByRole('button', { name })
    const told = (text) => page.getByRole('status').getByText(text).first().waitFor()
    await press('Sprig the squirrel is climbing')
    await told('Sprig dropped some coins!')
    assert.ok((await state()).gifts > 0)

    await page.getByRole('complementary', { name: 'Getting started' }).waitFor()
    await shot('r4-tutorial')
    await press('Skip')
    await page.getByRole('complementary', { name: 'Getting started' }).waitFor({ state: 'detached' })

    await press('Build')
    await press(button(/^Treetop loft/))
    await press('Choose column 1, floor 1')
    await shot('r4-loft-preview')
    await press('Confirm')
    await button(/^Treetop loft 1,/).waitFor()
    await press('Done')
    await page.waitForTimeout(1500)
    await shot('r4-tall-rooms')
    await press(button(/^Treetop loft 1,/), { position: { x: 12, y: 8 } })
    await press(page.getByRole('button', { name: 'Design', exact: true }).first())
    await press('Treetop loft 1')
    await press(page.locator('.catalog button', { hasText: 'Fiddle leaf fig' }))
    await press('Spot 1, empty')
    await press('Place')
    await press(page.getByRole('button', { name: 'Wall decor', exact: true }))
    assert.equal(
      await page.locator('.catalog button:disabled', { hasText: 'another week' }).count(),
      3,
      'only this week’s limited picture is on sale',
    )
    await press(page.locator('.catalog button', { hasText: 'this week only' }))
    await press('Apply')
    await shot('r4-loft-design')
    await press('Close')

    await press('Settings')
    await page.getByRole('checkbox', { name: 'Lodge music' }).check()
    await page.getByRole('checkbox', { name: /^Low detail/ }).check()
    await press('Test sound')
    await shot('r4-settings')
    await press('Close')
    await page.reload()
    await page.locator('canvas').waitFor()
    await press('Settings')
    assert.ok(await page.getByRole('checkbox', { name: 'Lodge music' }).isChecked())
    assert.ok(await page.getByRole('checkbox', { name: /^Low detail/ }).isChecked())
    await press('Close')
    const s = await state()
    const loft = s.rooms.find((r) => r.kind === 'loft')
    assert.equal(loft.items[0], 0)
    assert.ok(loft.picture >= 4)
    assert.equal(s.tutorial, -1)
    console.log('PASS features: squirrel, introduction, tall rooms, seasonal art, settings, reload')
    await context.close()
  }

  // Two real accounts in separate browsers: register, befriend, gift, hire, visit, delete.
  {
    const run = randomBytes(3).toString('hex')
    const password = 'lantern-meadow-42'
    const ada = await open({ width: 1440, height: 900 })
    const bo = await open({ width: 390, height: 844 }, true)
    const register = async ({ page, press }, username) => {
      await press('Friends')
      await page.getByRole('textbox', { name: 'Username' }).fill(username)
      await page.getByLabel(/^Password/).fill(password)
      await press('Create account')
      await page.getByRole('dialog').waitFor({ state: 'hidden' })
      await press('Friends')
      await page.getByText(`Signed in as ${username}`).waitFor()
    }
    await ada.press('Skip')
    const before = (await ada.state()).cash
    await register(ada, `ada_${run}`)
    assert.ok((await ada.state()).cash >= before, 'the played hotel moved into the account')
    await register(bo, `bo_${run}`)

    await ada.page.getByRole('textbox', { name: 'Friend’s username' }).fill(`bo_${run}`)
    await ada.press('Send request')
    await ada.page.getByText(`Waiting for bo_${run}`).waitFor()
    await bo.press('Close')
    await bo.press('Friends')
    await bo.press('Accept')
    await bo.page.getByRole('heading', { name: new RegExp(`^ada_${run} ·`) }).waitFor()
    await bo.shot('r4-friends-phone')
    await bo.press('Gift Fiddle leaf fig')
    await bo.page.getByText('Gift sent', { exact: true }).waitFor()

    await ada.press('Close')
    await ada.press('Friends')
    await ada.press('Accept gift')
    await ada.page.getByText('Fiddle leaf fig is in your storage').waitFor()
    await ada.shot('r4-friends')
    const coins = (await ada.state()).cash
    await ada.press('Visit')
    await ada.page.getByText(`Visiting bo_${run}`).waitFor()
    await ada.press(ada.page.getByRole('button', { name: /Take the money bag/ }))
    await ada.page.getByRole('button', { name: /Money bag taken/ }).waitFor()
    await ada.page.waitForTimeout(1500)
    await ada.shot('r4-visit')
    assert.equal(await ada.page.getByRole('button', { name: 'Build' }).count(), 0, 'visits are read only')
    await ada.press('Back home')
    const mine = await ada.state()
    assert.equal(mine.cash - coins >= 250, true, 'first visit and money bag paid')
    assert.ok(mine.stock[0] >= 1)

    for (const who of [ada, bo]) {
      await who.page.reload()
      await who.page.locator('canvas').waitFor()
      await who.press('Friends')
      await who.page.getByText('Delete account').click()
      await who.page.getByLabel('Confirm password').fill(password)
      await who.press('Delete hotel and account forever')
      await who.page.getByRole('dialog').waitFor({ state: 'hidden' })
      await who.context.close()
    }
    console.log('PASS social: register, friend request, gift, visit, money bag, delete account')
  }
  // Milestone 1: traveler preferences, an optional booking, a breakdown, a complaint and staff growth.
  {
    const token = randomBytes(32).toString('hex')
    const h = hotel(Date.now())
    Object.assign(h, { cash: 20_000, xp: 500, tutorial: -1 })
    h.offer = { id: 'wedding', left: 180 }
    h.rooms[0].fault = 1
    h.rooms[1].guest.complaint = { text: 'The pillow is terribly flat.', left: 90 }
    h.rooms[2].dirty = false
    h.clock = 61
    seed(token, h)
    const { page, press, state, shot, context } = await open({ width: 1440, height: 900 }, false, token)
    const button = (name) => page.getByRole('button', { name })
    const told = (text) => page.getByRole('status').getByText(text).first().waitFor()
    await shot('m1-alerts')

    await press(button(/has a complaint/))
    await shot('m1-complaint')
    await press('Comp the night')
    await told('Handled')
    await press('Close details')
    await press(button(/needs a repair/))
    await press(button(/^Proper repair/))
    await told('Fixed up!')
    await press('Close details')

    await press(button(/Booking request: Mountain wedding/))
    await shot('m1-booking-offer')
    await press('Accept full booking')
    await page.getByRole('region', { name: 'Booking preparation' }).waitFor()
    await press('Close')
    await press('Design')
    await press('Room 101')
    await press(page.locator('.catalog button', { hasText: 'Fiddle leaf fig' }))
    await press('Spot 1, empty')
    await press('Place')
    await page.getByRole('button', { name: 'Spot 1, Fiddle leaf fig' }).waitFor()
    await press(page.locator('.catalog button', { hasText: 'Reading lamp' }))
    await press('Spot 2, empty')
    await press('Place')
    await press('Close')

    await press('Hub')
    await press(page.getByRole('tab', { name: 'Guests' }))
    await page
      .getByRole('region', { name: 'Staying now' })
      .getByText(/satisfaction/)
      .first()
      .waitFor()
    await shot('m1-guests')
    await press(page.getByRole('tab', { name: 'Staff' }))
    const poppy = page.getByRole('region', { name: 'Poppy growth' })
    await press(poppy.getByRole('button', { name: /^Train care/ }))
    await poppy.getByText(/care course/).waitFor()
    await shot('m1-staff')
    await press('Close')
    await page.reload()
    await page.locator('canvas').waitFor()
    const s = await state()
    assert.ok(!s.rooms[0].fault && s.booking.id === 'wedding')
    assert.ok(s.staff[0].training || s.staff[0].skills.care === 2)
    await page.setViewportSize({ width: 390, height: 844 })
    await press('Hub')
    await shot('m1-hub-phone')
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390)
    console.log('PASS m1: complaint, repair, booking prep, preferences, training, reload, phone')
    await context.close()
  }
  // Milestone 2: visible actions, hotel identity and a design challenge.
  {
    const token = randomBytes(32).toString('hex')
    const h = hotel(Date.now())
    Object.assign(h, { cash: 20_000, xp: 500, tutorial: -1, clock: 100 })
    h.rooms[2].dirty = true
    h.rooms[0].guest = {
      name: 'Bram',
      who: 'bram',
      walk: 9,
      total: 9,
      t: 40,
      mood: 0,
      visit: { room: 4, left: 60 },
    }
    seed(token, h)
    const { page, press, state, shot, context } = await open({ width: 1440, height: 900 }, false, token)
    const button = (name) => page.getByRole('button', { name })
    const seen = new Set()
    for (let i = 0; i < 80 && !(seen.has('scrub') && seen.has('eat') && seen.has('luggage')); i++) {
      for (const act of await page.locator('.npc').evaluateAll((all) => all.map((b) => b.dataset.act)))
        if (act) {
          if (!seen.has(act)) await shot(`m2-act-${act}`)
          seen.add(act)
        }
      await page.waitForTimeout(500)
    }
    assert.ok(seen.has('scrub') && seen.has('eat') && seen.has('luggage'), [...seen].join())

    await press('Hub')
    await press(page.getByRole('tab', { name: 'Design' }))
    const green = page.locator('[aria-label="A breath of green"]')
    await press(green.getByRole('button', { name: 'Try it in Room 102' }))
    await green.getByRole('button', { name: 'Claim reward' }).waitFor()
    assert.ok(await green.getByRole('button', { name: 'Claim reward' }).isDisabled())
    await shot('m2-challenge')
    await press('Close')
    await press('Design')
    await press('Room 102')
    for (const [name, spot] of [
      ['Fiddle leaf fig', 1],
      ['Fiddle leaf fig', 2],
      ['Lantern aquarium', 3],
    ]) {
      await press(page.locator('.catalog button', { hasText: name }))
      await press(`Spot ${spot}, empty`)
      await press('Place')
      await page.getByRole('button', { name: `Spot ${spot}, ${name}` }).waitFor()
    }
    await shot('m2-designer')
    await press('Close')
    await press('Hub')
    await press(green.getByRole('button', { name: 'Claim reward' }))
    await green.getByText('✓ A breath of green').waitFor()
    await press('Close')
    await page.reload()
    await page.locator('canvas').waitFor()
    const s = await state()
    assert.deepEqual([s.completed, s.stock[7]], [['green'], 1])
    console.log(`PASS m2: actions seen (${[...seen].join(', ')}), challenge claimed once, reload`)
    await context.close()
  }
  // Milestone 3: a returning guest, two mini-games, pricing and the business report.
  {
    const token = randomBytes(32).toString('hex')
    const h = hotel(Date.now())
    Object.assign(h, { cash: 5000, tutorial: -1, clock: 100 })
    h.guestbook.mira = { visits: 3, score: 240, last: 80, stage: 2, step: 1, room: 1, theme: 'elegant' }
    seed(token, h)
    const { page, press, state, shot, context } = await open({ width: 390, height: 844 }, true, token)
    const button = (name) => page.getByRole('button', { name })
    await press('Hub')
    await press(page.getByRole('tab', { name: 'Guests' }))
    await page.getByText(/Remembers the elegant theme/).waitFor()
    await press(page.getByRole('tab', { name: 'Play' }))
    await press('Start barista')
    const order = await page.locator('[aria-label="Job in hand"] p b').innerText()
    const steps = await page.locator('[aria-label="Job in hand"] p').first().innerText()
    for (const item of steps.split(': add ')[1].replace('.', '').split(', then '))
      await press(page.getByRole('region', { name: 'Job in hand' }).getByRole('button', { name: item }))
    await shot('m3-coffee')
    await press('Done')
    await button(/Ready again/).waitFor()
    await press('Start bag match')
    const peek = await page.getByTestId('peek').innerText()
    await shot('m3-luggage')
    await page.getByTestId('peek').waitFor({ state: 'detached' })
    for (const bag of peek.split(' → '))
      await press(page.getByRole('region', { name: 'Job in hand' }).getByRole('button', { name: bag }))
    await press('Done')
    await page.getByRole('region', { name: 'Job in hand' }).waitFor({ state: 'detached' })
    let s = await state()
    assert.equal(s.tips - h.tips >= 70, true, `both jobs paid for ${order}`)
    await press(page.getByRole('tab', { name: 'Money' }))
    await press('Raise Guest room rate')
    await page.getByText('Guest room ×3 · 110%').waitFor()
    await shot('m3-money')
    await press('Close')
    await page.reload()
    await page.locator('canvas').waitFor()
    s = await state()
    assert.equal(s.rates.guest, 110)
    assert.equal(Object.keys(s.recipes).length, 1)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390)
    console.log('PASS m3: remembered guest, coffee and luggage games, rate change, report, phone, reload')
    await context.close()
  }
  // Milestone 4: night and rain, the collection book and entering a contest with a real account.
  {
    const token = randomBytes(32).toString('hex')
    const h = hotel(Date.now())
    Object.assign(h, { cash: 5000, tutorial: -1, stays: 3 })
    const theme = ['rustic', 'nature', 'elegant', 'playful'][Math.floor(Date.now() / 604_800_000) % 4]
    const piece = { rustic: 1, nature: 0, elegant: 2, playful: 6 }[theme]
    h.rooms[0].items = [piece, piece, piece, null]
    seed(token, h)
    const { page, press, state, shot, context } = await open({ width: 1440, height: 900 }, false, token)
    for (const [weather, phase] of [
      ['rain', 'night'],
      ['snow', 'dusk'],
    ]) {
      await page.evaluate((v) => localStorage.setItem('haven-sky', v), `${weather},${phase}`)
      await page.reload()
      await page.locator(`.valley[data-weather="${weather}"][data-phase="${phase}"]`).waitFor()
      await page.locator('canvas').waitFor()
      await page.waitForTimeout(3500)
      await shot(`m4-${weather}-${phase}`)
    }
    await page.evaluate(() => localStorage.removeItem('haven-sky'))
    await press('Hub')
    await press(page.getByRole('tab', { name: 'Book' }))
    await press('Claim First night')
    await page.getByText('✓ First night').waitFor()
    await page.locator('summary', { hasText: 'Travelers' }).click()
    await shot('m4-book')
    await press('Close')
    const name = `art_${randomBytes(3).toString('hex')}`
    await press('Friends')
    await page.getByRole('textbox', { name: 'Username' }).fill(name)
    await page.getByLabel(/^Password/).fill('lantern-meadow-42')
    await press('Create account')
    await page.getByRole('dialog').waitFor({ state: 'hidden' })
    await press('Hub')
    await press(page.getByRole('tab', { name: 'Contest' }))
    await press('Enter room 101')
    await page.getByRole('img', { name: 'Your entry' }).waitFor()
    await shot('m4-contest')
    await press('Close')
    assert.deepEqual((await state()).achieved, ['first'])
    await press('Friends')
    await page.getByText('Delete account').click()
    await page.getByLabel('Confirm password').fill('lantern-meadow-42')
    await press('Delete hotel and account forever')
    await page.getByRole('dialog').waitFor({ state: 'hidden' })
    console.log('PASS m4: rain at night, snow at dusk, collection claim, contest entry, account removed')
    await context.close()
  }
  // Milestone 5: buy a second hotel, put a manager in charge, travel, collect and reload.
  {
    const token = randomBytes(32).toString('hex')
    const h = hotel(Date.now())
    Object.assign(h, { cash: 30_000, xp: 5000, tutorial: -1 })
    h.staff.push({ ...structuredClone(h.staff[1]), id: 4, name: 'Basil', grade: 3 })
    seed(token, h)
    const { page, press, state, shot, context } = await open({ width: 1440, height: 900 }, false, token)
    const button = (name) => page.getByRole('button', { name })
    const empire = async () => {
      await press('Hub')
      await press(page.getByRole('tab', { name: 'Empire' }))
    }
    await empire()
    await press(page.getByRole('region', { name: 'Seaside cove' }).getByRole('button', { name: /^Buy for/ }))
    await button('Travel to Seaside cove').waitFor()
    await press(
      page.getByRole('region', { name: 'Canal city tower' }).getByRole('button', { name: /^Buy for/ }),
    )
    await button('Travel to Canal city tower').waitFor()
    await shot('m5-empire')
    await press('Travel to Seaside cove')
    await button('Travel to Mountain lodge').waitFor()
    await press('Close')
    await page.locator('main.at-cove').waitFor()
    await page.waitForTimeout(3500)
    await shot('m5-cove')
    let s = await state()
    assert.deepEqual([s.location, s.name, s.rooms.length], ['cove', 'Haven Cove', 5])
    await empire()
    await press('Travel to Canal city tower')
    await button('Travel to Seaside cove').waitFor()
    await press('Close')
    await page.locator('main.at-city').waitFor()
    await page.waitForTimeout(3500)
    await shot('m5-city')
    await empire()
    await press('Travel to Mountain lodge')
    await button('Travel to Canal city tower').waitFor()
    await press(
      page.getByRole('region', { name: 'Seaside cove' }).getByRole('button', { name: 'Put Basil in charge' }),
    )
    await button('Recall Basil').waitFor()
    s = await state()
    assert.ok(!s.staff.some((w) => w.name === 'Basil') && s.managers.cove.name === 'Basil')
    await page.waitForTimeout(8000)
    await press('Close')
    await empire()
    await press(button(/^Collect [1-9]\d*/))
    // Not forced, so the tap waits for the collection to finish saving.
    await press(page.getByRole('button', { name: /^Claim 500/ }), { force: false })
    await page.getByText(/✓ Delegator/).waitFor()
    await press('Close')
    await page.reload()
    await page.locator('canvas').waitFor()
    s = await state()
    assert.equal(s.location, 'lodge')
    assert.deepEqual(Object.keys(s.properties).sort(), ['city', 'cove'])
    assert.ok(s.empire > 0 && s.managedTotal === s.empire)
    await page.setViewportSize({ width: 390, height: 844 })
    await empire()
    await shot('m5-empire-phone')
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390)
    console.log('PASS m5: two hotels bought, travel, manager, collection, milestone, reload, phone')
    await context.close()
  }
  // Walking: watch every drawn frame of every character, with a mouse and on a touch phone.
  for (const [label, viewport, touch] of [
    ['desktop', { width: 1440, height: 900 }, false],
    ['touch', { width: 390, height: 844 }, true],
  ]) {
    const token = randomBytes(32).toString('hex')
    const h = hotel(Date.now())
    h.tutorial = -1
    seed(token, h)
    const { page, shot, context } = await open(viewport, touch, token)
    await page.evaluate(() => {
      const feet = new Map()
      window.gait = { frames: 0, steps: 0, both: [], airborne: [], hops: [] }
      new MutationObserver((changes) => {
        for (const { target: n } of changes) {
          const { gait, floor, act, stand } = n.dataset
          const who = n.ariaLabel.split(',')[0]
          if (!Number.isInteger(+floor) || act === 'sleep' || act === 'swim') {
            feet.delete(who)
            continue
          }
          const now = gait.split(';').map((f) => f.split(',').map(Number))
          if (['', 'luggage', 'tray'].includes(act) && +stand !== -5) window.gait.hops.push([who, stand])
          if (now[0][2] && now[1][2]) window.gait.airborne.push(who)
          const before = feet.get(who)
          feet.set(who, now)
          if (!before || Math.abs(now[0][0] - before[0][0]) > 45) continue
          const moved = now.map((f, i) => f.join() !== before[i].join())
          if (moved[0] && moved[1]) window.gait.both.push(who)
          if (moved[0] || moved[1]) window.gait.frames++
          window.gait.steps += now.filter((f, i) => before[i][2] && !f[2]).length
        }
      }).observe(document.querySelector('.world'), { subtree: true, attributeFilter: ['data-gait'] })
    })
    for (let i = 0; i < 3; i++) {
      await page.waitForFunction(() =>
        [...document.querySelectorAll('.npc[data-gait]')].some((n) =>
          n.dataset.gait.split(';').some((f) => +f.split(',')[2] > 1.5),
        ),
      )
      const box = await page.evaluate(() => {
        const n = [...document.querySelectorAll('.npc[data-gait]')].find((n) =>
          n.dataset.gait.split(';').some((f) => +f.split(',')[2] > 1.5),
        )
        const r = n.getBoundingClientRect()
        return { x: r.x + r.width / 2, y: r.bottom }
      })
      await shot(`walk-${label}-${i}`)
      if (shots)
        await page.screenshot({
          path: `${shots}\\walk-${label}-close-${i}.png`,
          clip: {
            x: Math.max(0, Math.min(viewport.width - 120, box.x - 60)),
            y: Math.max(0, box.y - 80),
            width: 120,
            height: 100,
          },
        })
      await page.waitForTimeout(1300)
    }
    await page.waitForTimeout(8000)
    const seen = await page.evaluate(() => window.gait)
    assert.deepEqual([seen.both, seen.airborne, seen.hops], [[], [], []])
    assert.ok(seen.frames > 100 && seen.steps > 20, `${seen.frames} frames, ${seen.steps} steps`)
    console.log(`PASS walk ${label}: ${seen.steps} steps over ${seen.frames} frames, never both feet, no hop`)
    await context.close()
  }
  assert.deepEqual(errors, [])
  console.log('PASS desktop: request, expand/cancel, move, design, reload')
  console.log('PASS touch: old save, inspect staff, store, sky bridge, design, zoom, reload')
} catch (error) {
  let n = 0
  if (shots)
    for (const context of browser.contexts())
      for (const page of context.pages())
        await page.screenshot({ path: `${shots}\\failure-${n++}.png` }).catch(() => {})
  throw error
} finally {
  await browser.close()
}
