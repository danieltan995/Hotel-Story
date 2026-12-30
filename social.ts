// Accounts and friends. Every effect on a hotel goes through the same server-side rules and revisions.
import type {} from '@fastify/cookie'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import argon2 from 'argon2'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { VOTES_EACH, forget, prizeFor, snapshot, standings, themeOfRound, type Design } from './contest'
import type { Db, Sql } from './db'
import {
  asleep,
  friendRoles,
  giftable,
  grant,
  home,
  hotel,
  kinds,
  placed,
  roles,
  settle,
  temps,
  upgrade,
  furniture,
  type Grant,
  type Hotel,
  type Role,
} from './game'

const SESSION_DAYS = 30
const DAY = 86_400_000
export const FIRST_VISIT = 200
export const MONEY_BAG = 50
export const BAGS_A_DAY = 20
export const NAP_REWARD = 15
export const SIGN_ON = 150
export const TIP_JAR = 60
export const REFERRAL = 40

export const digest = (token: string) => createHash('sha256').update(token).digest('hex')
export class Refusal extends Error {
  constructor(
    message: string,
    public status = 409,
  ) {
    super(message)
  }
}
type Account = {
  id: string
  username: string
  password: string
  hotel_id: string
  created: number
}
type Row = { revision: number; state: string }
type Body = Record<string, unknown>

const cookie = (days: number) => ({
  httpOnly: true,
  sameSite: 'strict' as const,
  secure: process.env.NODE_ENV === 'production',
  path: '/',
  maxAge: days * 86_400,
})

export async function sessionAccount(db: Sql, req: FastifyRequest, now: number) {
  const token = req.cookies.haven_session
  if (!token) return
  const [account] = await db.query<Account>(
    'SELECT a.* FROM sessions s JOIN accounts a ON a.id = s.account_id WHERE s.token = $1 AND s.expires > $2',
    [digest(token), now],
  )
  return account
}

/** Changes a hotel inside a transaction, settling time first. Refusals roll everything back. */
async function change(tx: Sql, hotelId: string, now: number, work: (h: Hotel) => string | undefined | void) {
  const [row] = await tx.query<Row>('SELECT revision, state FROM hotels WHERE id = $1', [hotelId])
  if (!row) throw new Refusal('That hotel no longer exists')
  const h = upgrade(JSON.parse(row.state))
  settle(h, now)
  const error = work(h)
  if (error) throw new Refusal(error)
  const saved = await tx.run(
    'UPDATE hotels SET revision = revision + 1, state = $1 WHERE id = $2 AND revision = $3',
    [JSON.stringify(h), hotelId, row.revision],
  )
  if (!saved) throw new Refusal('Hotel busy. Try again.')
  return { state: h, revision: Number(row.revision) + 1 }
}
const give = (tx: Sql, hotelId: string, now: number, g: Grant) => change(tx, hotelId, now, (h) => grant(h, g))

async function read(db: Sql, hotelId: string, now: number) {
  const [row] = await db.query<Row>('SELECT state FROM hotels WHERE id = $1', [hotelId])
  if (!row) throw new Refusal('That hotel no longer exists')
  const h = upgrade(JSON.parse(row.state))
  settle(h, now)
  return h
}

/** Records a once-only reward; false if it was already taken. */
const claim = async (tx: Sql, key: string, now: number) =>
  !!(await tx.run('INSERT INTO claims (key, created) VALUES ($1, $2) ON CONFLICT (key) DO NOTHING', [
    key,
    now,
  ]))
const claimed = async (db: Sql, key: string) =>
  !!(await db.query('SELECT 1 FROM claims WHERE key = $1', [key])).length

const pair = (x: string, y: string) => (x < y ? [x, y] : [y, x])
async function friendNamed(db: Sql, me: Account, username: unknown) {
  if (typeof username !== 'string') throw new Refusal('Choose a friend')
  const [them] = await db.query<Account>(
    "SELECT a.* FROM accounts a JOIN friendships f ON (f.a = a.id AND f.b = $2) OR (f.b = a.id AND f.a = $2) WHERE a.username = $1 AND f.status = 'friends'",
    [username.toLowerCase(), me.id],
  )
  // Never reveal whether a non-friend exists.
  if (!them) throw new Refusal('You are not friends with that player', 403)
  return them
}
const asRole = (value: unknown) => {
  if (!friendRoles.includes(value as Role)) throw new Refusal('Friends can only run facilities')
  return value as Role
}

/** What a friend may see: the building and people, never money, requests or notes. */
function publicView(h: Hotel, now: number): Hotel {
  return {
    ...hotel(now),
    location: h.location,
    name: h.name,
    uniform: h.uniform,
    cells: h.cells,
    rooms: h.rooms
      .filter((r) => r.y >= 0)
      .map((r) => ({
        ...r,
        neglect: 0,
        guest: r.guest && {
          name: r.guest.name,
          walk: r.guest.walk,
          total: r.guest.total,
          t: r.guest.t,
          mood: 0,
          vip: r.guest.vip,
        },
      })),
    staff: h.staff.map((s) => ({
      ...s,
      at: { x: home(h, s).x, y: home(h, s).y },
      task: null,
    })),
    helpers: h.helpers.map((o) => ({
      account: '',
      name: o.name,
      role: o.role,
    })),
    visitors: h.visitors,
    shift: h.shift ? 1 : 0,
    xp: h.xp,
    rep: h.rep,
    cash: 0,
    carry: null,
    tutorial: -1,
    mascot: 0,
    notes: [],
  }
}

async function removeBond(tx: Sql, x: string, y: string, now: number) {
  const [a, b] = pair(x, y)
  await tx.run('DELETE FROM friendships WHERE a = $1 AND b = $2', [a, b])
  await tx.run(
    'DELETE FROM inbox WHERE (recipient = $1 AND sender = $2) OR (recipient = $2 AND sender = $1)',
    [x, y],
  )
  for (const [owner, worker] of [
    [x, y],
    [y, x],
  ]) {
    if (!(await tx.run('DELETE FROM jobs WHERE owner = $1 AND worker = $2', [owner, worker]))) continue
    const [o] = await tx.query<Account>('SELECT * FROM accounts WHERE id = $1', [owner])
    await give(tx, o.hotel_id, now, { kind: 'dismiss', account: worker })
  }
}

type Limits = { register: number; login: number; social: number }
export function accounts(
  app: FastifyInstance,
  db: Db,
  clock: () => number,
  limits: Limits,
  /** Length of one contest round. */
  period = 7 * DAY,
) {
  const failures = new Map<string, { count: number; since: number }>()
  const limited = (max: number) => ({
    config: { rateLimit: { max, timeWindow: '1 minute' } },
  })
  const dummy = argon2.hash(randomBytes(16).toString('hex'))

  const credentials = (body: unknown) => {
    const { username, password } = (body ?? {}) as Body
    if (typeof username !== 'string' || !/^[a-z0-9_]{3,16}$/.test(username.toLowerCase()))
      throw new Refusal('Usernames are 3–16 letters, numbers or underscores', 400)
    if (typeof password !== 'string' || password.length < 10 || password.length > 128)
      throw new Refusal('Passwords need 10 to 128 characters', 400)
    return { username: username.toLowerCase(), password }
  }
  const signIn = async (tx: Sql, reply: FastifyReply, accountId: string) => {
    const token = randomBytes(32).toString('hex')
    await tx.run('DELETE FROM sessions WHERE expires <= $1', [clock()])
    await tx.run('INSERT INTO sessions (token, account_id, expires) VALUES ($1, $2, $3)', [
      digest(token),
      accountId,
      clock() + SESSION_DAYS * DAY,
    ])
    reply.setCookie('haven_session', token, cookie(SESSION_DAYS))
    reply.clearCookie('haven', { path: '/' })
  }
  const guard = (req: FastifyRequest) => {
    // A custom header cannot be sent cross-site without a CORS preflight, which we never allow.
    if (req.headers['x-haven'] !== '1') throw new Refusal('Invalid request', 400)
  }
  const signedIn = async (req: FastifyRequest) => {
    const me = await sessionAccount(db, req, clock())
    if (!me) throw new Refusal('Sign in first', 401)
    return me
  }

  app.post('/api/account/register', limited(limits.register), async (req, reply) => {
    guard(req)
    const { username, password } = credentials(req.body)
    const hash = await argon2.hash(password)
    const anonymous = req.cookies.haven
    await db.tx(async (tx) => {
      if ((await tx.query('SELECT 1 FROM accounts WHERE username = $1', [username])).length)
        throw new Refusal('That username is taken')
      // The hotel you have been playing moves into the new account.
      let hotelId = anonymous ? digest(anonymous) : ''
      const usable =
        hotelId &&
        (await tx.query('SELECT 1 FROM hotels WHERE id = $1', [hotelId])).length &&
        !(await tx.query('SELECT 1 FROM accounts WHERE hotel_id = $1', [hotelId])).length
      if (!usable) {
        hotelId = digest(randomBytes(32).toString('hex'))
        await tx.run('INSERT INTO hotels (id, revision, state) VALUES ($1, 0, $2)', [
          hotelId,
          JSON.stringify(hotel(clock())),
        ])
      }
      const id = randomUUID()
      await tx.run(
        'INSERT INTO accounts (id, username, password, hotel_id, created) VALUES ($1, $2, $3, $4, $5)',
        [id, username, hash, hotelId, clock()],
      )
      await signIn(tx, reply, id)
    })
    return { username }
  })

  app.post('/api/account/login', limited(limits.login), async (req, reply) => {
    guard(req)
    const { username, password } = credentials(req.body)
    const recent = failures.get(username)
    if (recent && recent.count >= 10 && clock() - recent.since < 15 * 60_000)
      throw new Refusal('Too many attempts. Try again later.', 429)
    const [account] = await db.query<Account>('SELECT * FROM accounts WHERE username = $1', [username])
    // Verify even for unknown names so timing does not reveal which exist.
    const ok = await argon2.verify(account?.password ?? (await dummy), password)
    if (!account || !ok) {
      const fresh = !recent || clock() - recent.since >= 15 * 60_000
      failures.set(username, {
        count: fresh ? 1 : recent.count + 1,
        since: fresh ? clock() : recent.since,
      })
      throw new Refusal('Wrong username or password', 401)
    }
    failures.delete(username)
    await db.tx((tx) => signIn(tx, reply, account.id))
    return { username }
  })

  app.post('/api/account/logout', async (req, reply) => {
    guard(req)
    const token = req.cookies.haven_session
    if (token) await db.run('DELETE FROM sessions WHERE token = $1', [digest(token)])
    reply.clearCookie('haven_session', { path: '/' })
    reply.clearCookie('haven', { path: '/' })
    return { ok: true }
  })

  app.post('/api/account/delete', limited(limits.login), async (req, reply) => {
    guard(req)
    const me = await signedIn(req)
    const password = (req.body as Body)?.password
    if (typeof password !== 'string' || !(await argon2.verify(me.password, password)))
      throw new Refusal('Wrong password', 401)
    await db.tx(async (tx) => {
      const bonds = await tx.query<{ a: string; b: string }>(
        'SELECT a, b FROM friendships WHERE a = $1 OR b = $1',
        [me.id],
      )
      for (const { a, b } of bonds) await removeBond(tx, a, b, clock())
      await forget(tx, me.id)
      for (const table of ['sessions WHERE account_id', 'vacancies WHERE owner', 'accounts WHERE id'])
        await tx.run(`DELETE FROM ${table} = $1`, [me.id])
      await tx.run('DELETE FROM hotels WHERE id = $1', [me.hotel_id])
    })
    reply.clearCookie('haven_session', { path: '/' })
    return { ok: true }
  })

  app.post('/api/social', limited(limits.social), async (req) => {
    guard(req)
    const me = await signedIn(req)
    const body = (req.body ?? {}) as Body
    const now = clock()
    const day = Math.floor(now / DAY)

    if (body.op === 'overview') return overview(me, now, day)
    if (body.op === 'contest') return contest(me, now)

    if (body.op === 'visit') {
      const them = await friendNamed(db, me, body.username)
      const mine = await db.tx(async (tx) =>
        (await claim(tx, `visit:${me.id}:${them.id}`, now))
          ? change(tx, me.hotel_id, now, (h) =>
              grant(h, {
                kind: 'coins',
                amount: FIRST_VISIT,
                xp: 10,
                text: `First visit to ${them.username}  +${FIRST_VISIT}`,
              }),
            )
          : undefined,
      )
      const theirs = await read(db, them.hotel_id, now)
      const [job] = await db.query<{ role: Role }>('SELECT role FROM jobs WHERE owner = $1 AND worker = $2', [
        them.id,
        me.id,
      ])
      return {
        ...mine,
        visit: {
          username: them.username,
          hotel: publicView(theirs, now),
          welcomed: !!mine,
          bag: !(await claimed(db, `bag:${me.id}:${day}:${them.id}`)),
          nap: (await claimed(db, `nap:${me.id}:${them.id}:${day}`))
            ? []
            : placed(theirs)
                .filter(asleep)
                .map((r) => r.id),
          tip: !!job && !(await claimed(db, `tip:${me.id}:${them.id}:${day}`)),
        },
      }
    }

    // Everything else changes something, atomically.
    return db.tx(async (tx) => {
      const mine = () => read(tx, me.hotel_id, now)
      const reward = (g: Grant) => give(tx, me.hotel_id, now, g)

      if (body.op === 'request') {
        const name = typeof body.username === 'string' ? body.username.toLowerCase() : ''
        const [them] = await tx.query<Account>('SELECT * FROM accounts WHERE username = $1', [name])
        const message = 'If that player exists, they will see your request.'
        if (!them || them.id === me.id) return { message }
        const [a, b] = pair(me.id, them.id)
        const [existing] = await tx.query<{
          requester: string
          status: string
        }>('SELECT requester, status FROM friendships WHERE a = $1 AND b = $2', [a, b])
        if (!existing) {
          const [{ n }] = await tx.query<{ n: number }>(
            "SELECT COUNT(*) AS n FROM friendships WHERE requester = $1 AND status = 'pending'",
            [me.id],
          )
          if (Number(n) >= 50) throw new Refusal('Too many requests are waiting')
          await tx.run("INSERT INTO friendships (a, b, requester, status) VALUES ($1, $2, $3, 'pending')", [
            a,
            b,
            me.id,
          ])
        } else if (existing.status === 'pending' && existing.requester !== me.id)
          await tx.run("UPDATE friendships SET status = 'friends' WHERE a = $1 AND b = $2", [a, b])
        return { message }
      }

      if (body.op === 'respond') {
        const [them] = await tx.query<Account>('SELECT * FROM accounts WHERE username = $1', [
          String(body.username),
        ])
        const [a, b] = pair(me.id, them?.id ?? '')
        const query =
          body.accept === true
            ? "UPDATE friendships SET status = 'friends' WHERE a = $1 AND b = $2 AND requester <> $3 AND status = 'pending'"
            : "DELETE FROM friendships WHERE a = $1 AND b = $2 AND requester <> $3 AND status = 'pending'"
        if (!them || !(await tx.run(query, [a, b, me.id]))) throw new Refusal('No request from that player')
        return {
          message: body.accept === true ? `You and ${them.username} are friends` : 'Request declined',
        }
      }

      if (body.op === 'accept') {
        const id = String(body.id)
        const [gift] = await tx.query<{
          data: string
          sender: string
          username: string
        }>(
          "SELECT i.data, i.sender, a.username FROM inbox i JOIN accounts a ON a.id = i.sender WHERE i.id = $1 AND i.recipient = $2 AND i.kind = 'gift'",
          [id, me.id],
        )
        if (!gift || !(await tx.run('DELETE FROM inbox WHERE id = $1 AND recipient = $2', [id, me.id])))
          throw new Refusal('That gift is gone')
        const item = Number(gift.data)
        return {
          ...(await reward({
            kind: 'item',
            item,
            text: `${gift.username} sent a ${furniture[item]?.name}`,
          })),
          message: `${furniture[item]?.name} is in your storage`,
        }
      }

      if (body.op === 'advertise' || body.op === 'withdraw') {
        const role = asRole(body.role)
        if (body.op === 'withdraw') {
          await tx.run('DELETE FROM vacancies WHERE owner = $1 AND role = $2', [me.id, role])
          return { message: 'Vacancy closed' }
        }
        const h = await mine()
        if (!temps(h).some((r) => kinds[r.kind].facility!.role === role))
          throw new Refusal(`No ${kinds[roles[role].base].name.toLowerCase()} needs a worker`)
        await tx.run(
          'INSERT INTO vacancies (owner, role) VALUES ($1, $2) ON CONFLICT (owner, role) DO NOTHING',
          [me.id, role],
        )
        return { message: 'Friends can now apply' }
      }

      if (body.op === 'decide') {
        const [application] = await tx.query<{ sender: string; data: string }>(
          "SELECT sender, data FROM inbox WHERE id = $1 AND recipient = $2 AND kind = 'application'",
          [String(body.id), me.id],
        )
        if (!application) throw new Refusal('That application is gone')
        await tx.run('DELETE FROM inbox WHERE id = $1', [String(body.id)])
        if (body.accept !== true) return { message: 'Application declined' }
        const [worker] = await tx.query<Account>('SELECT * FROM accounts WHERE id = $1', [application.sender])
        const role = asRole(application.data)
        await friendNamed(tx, me, worker?.username)
        const saved = await reward({
          kind: 'helper',
          helper: { account: worker.id, name: worker.username, role },
        })
        await tx.run('INSERT INTO jobs (owner, worker, role) VALUES ($1, $2, $3)', [me.id, worker.id, role])
        await tx.run('DELETE FROM vacancies WHERE owner = $1 AND role = $2', [me.id, role])
        if (await claim(tx, `signon:${me.id}:${worker.id}`, now))
          await give(tx, worker.hotel_id, now, {
            kind: 'coins',
            amount: SIGN_ON,
            text: `${me.username} hired you  +${SIGN_ON}`,
          })
        return { ...saved, message: `${worker.username} works for you` }
      }

      if (body.op === 'enter') {
        const round = Math.floor(now / period)
        const design = snapshot(await mine(), body.room, themeOfRound(round))
        if (typeof design === 'string') throw new Refusal(design)
        // One entry a round; it can be replaced until entries close.
        await tx.run(
          'INSERT INTO entries (round, account_id, data, created) VALUES ($1, $2, $3, $4) ON CONFLICT (round, account_id) DO UPDATE SET data = excluded.data',
          [round, me.id, JSON.stringify(design), now],
        )
        return { message: 'Your room is entered' }
      }
      if (body.op === 'vote') {
        const round = Math.floor(now / period) - 1
        if (Number(me.created) >= (round + 1) * period)
          throw new Refusal('New accounts can judge from the next round')
        const entry = (await standings(tx, round)).find((e) => entryId(round, e.account_id) === body.entry)
        if (!entry) throw new Refusal('That entry is not open for votes')
        if (entry.account_id === me.id) throw new Refusal('You cannot vote for your own room')
        const [{ n }] = await tx.query<{ n: number }>(
          'SELECT COUNT(*) AS n FROM votes WHERE round = $1 AND voter = $2',
          [round, me.id],
        )
        if (Number(n) >= VOTES_EACH) throw new Refusal('All your votes are used')
        const added = await tx.run(
          'INSERT INTO votes (round, voter, entrant, created) VALUES ($1, $2, $3, $4) ON CONFLICT (round, voter, entrant) DO NOTHING',
          [round, me.id, entry.account_id, now],
        )
        if (!added) throw new Refusal('You already voted for that room')
        return { message: 'Vote counted' }
      }
      if (body.op === 'prize') {
        const round = Math.floor(now / period) - 2
        const ranked = await standings(tx, round)
        const place = ranked.findIndex((e) => e.account_id === me.id)
        const prize = place < 0 ? 0 : prizeFor(place, ranked.length, ranked[place].votes)
        if (!prize) throw new Refusal('No prize to collect')
        if (!(await claim(tx, `contest:${round}:${me.id}`, now))) throw new Refusal('Already collected')
        return {
          ...(await reward({ kind: 'coins', amount: prize, xp: 20, text: `Contest prize  +${prize}` })),
          message: `+${prize} coins for place ${place + 1}`,
        }
      }

      const them = await friendNamed(tx, me, body.username)

      if (body.op === 'remove') {
        await removeBond(tx, me.id, them.id, now)
        return { message: `${them.username} is no longer a friend` }
      }
      if (body.op === 'bag') {
        const [{ n }] = await tx.query<{ n: number }>('SELECT COUNT(*) AS n FROM claims WHERE key LIKE $1', [
          `bag:${me.id}:${day}:%`,
        ])
        if (Number(n) >= BAGS_A_DAY) throw new Refusal('That is enough money bags for today')
        if (!(await claim(tx, `bag:${me.id}:${day}:${them.id}`, now)))
          throw new Refusal('You already took today’s bag here')
        return {
          ...(await reward({
            kind: 'coins',
            amount: MONEY_BAG,
            text: `Money bag  +${MONEY_BAG}`,
          })),
          message: `+${MONEY_BAG} coins from the lobby`,
        }
      }
      if (body.op === 'nap') {
        const theirs = await read(tx, them.hotel_id, now)
        if (!placed(theirs).some((r) => r.id === body.room && asleep(r)))
          throw new Refusal('That guest is awake')
        if (!(await claim(tx, `nap:${me.id}:${them.id}:${day}`, now)))
          throw new Refusal('You already woke a guest here today')
        return {
          ...(await reward({
            kind: 'coins',
            amount: NAP_REWARD,
            text: `A sleepy tip  +${NAP_REWARD}`,
          })),
          message: `The guest stirred and left you ${NAP_REWARD} coins`,
        }
      }
      if (body.op === 'gift') {
        const item = Number(body.item)
        if (!giftable(await mine()).includes(item)) throw new Refusal('That cannot be sent as a gift')
        if (!(await claim(tx, `gift:${me.id}:${them.id}:${day}`, now)))
          throw new Refusal('One gift per friend each day')
        await tx.run('INSERT INTO inbox (id, recipient, sender, kind, data) VALUES ($1, $2, $3, $4, $5)', [
          randomUUID(),
          them.id,
          me.id,
          'gift',
          String(item),
        ])
        return {
          ...(await reward({
            kind: 'coins',
            amount: 0,
            xp: 5,
            text: `Gift sent to ${them.username}`,
          })),
          message: 'Gift sent',
        }
      }
      if (body.op === 'apply') {
        const role = asRole(body.role)
        if (
          !(await tx.query('SELECT 1 FROM vacancies WHERE owner = $1 AND role = $2', [them.id, role])).length
        )
          throw new Refusal('That job is not open')
        const open = await tx.query(
          "SELECT 1 FROM inbox WHERE recipient = $1 AND sender = $2 AND kind = 'application' UNION SELECT 1 FROM jobs WHERE owner = $1 AND worker = $2",
          [them.id, me.id],
        )
        if (open.length) throw new Refusal('You have already applied or work there')
        await tx.run('INSERT INTO inbox (id, recipient, sender, kind, data) VALUES ($1, $2, $3, $4, $5)', [
          randomUUID(),
          them.id,
          me.id,
          'application',
          role,
        ])
        return { message: 'Application sent' }
      }
      if (body.op === 'dismiss' || body.op === 'quit') {
        const [owner, worker] = body.op === 'dismiss' ? [me, them] : [them, me]
        if (!(await tx.run('DELETE FROM jobs WHERE owner = $1 AND worker = $2', [owner.id, worker.id])))
          throw new Refusal('No job to end')
        const saved = await give(tx, owner.hotel_id, now, {
          kind: 'dismiss',
          account: worker.id,
        })
        return { ...(owner.id === me.id ? saved : {}), message: 'Job ended' }
      }
      if (body.op === 'tip') {
        if (!(await tx.query('SELECT 1 FROM jobs WHERE owner = $1 AND worker = $2', [them.id, me.id])).length)
          throw new Refusal('You do not work there')
        if (!(await claim(tx, `tip:${me.id}:${them.id}:${day}`, now)))
          throw new Refusal('The tip jar is empty')
        return {
          ...(await reward({
            kind: 'coins',
            amount: TIP_JAR,
            text: `Tip jar  +${TIP_JAR}`,
          })),
          message: `+${TIP_JAR} coins from your tip jar`,
        }
      }
      if (body.op === 'refer') {
        if (!placed(await mine(), 'booking').length) throw new Refusal('Build a Booking desk first')
        if (!(await claim(tx, `refer:${me.id}:${them.id}:${day}`, now)))
          throw new Refusal('One referral per friend each day')
        await give(tx, them.hotel_id, now, {
          kind: 'visitor',
          from: me.username,
        })
        return {
          ...(await reward({
            kind: 'coins',
            amount: REFERRAL,
            text: `Referral fee  +${REFERRAL}`,
          })),
          message: `Guest sent to ${them.username}. +${REFERRAL} coins`,
        }
      }
      throw new Refusal('Unknown action', 400)
    })
  })

  const entryId = (round: number, accountId: string) => digest(`${round}:${accountId}`).slice(0, 16)

  async function contest(me: Account, now: number) {
    const round = Math.floor(now / period)
    const mine = await read(db, me.hotel_id, now)
    const [entry] = await db.query<{ data: string }>(
      'SELECT data FROM entries WHERE round = $1 AND account_id = $2',
      [round, me.id],
    )
    const voting = await standings(db, round - 1)
    const votes = await db.query<{ entrant: string }>(
      'SELECT entrant FROM votes WHERE round = $1 AND voter = $2',
      [round - 1, me.id],
    )
    const results = await standings(db, round - 2)
    return {
      contest: {
        round,
        closes: (round + 1) * period - now,
        theme: themeOfRound(round),
        mine: entry ? (JSON.parse(entry.data) as Design) : null,
        voting: {
          theme: themeOfRound(round - 1),
          // Accounts made after voting opened cannot be used to stuff the count.
          canVote: Number(me.created) < round * period,
          votesLeft: VOTES_EACH - votes.length,
          // Names and counts stay hidden, and each player sees their own order.
          entries: voting
            .map((e) => ({
              id: entryId(round - 1, e.account_id),
              design: e.design,
              mine: e.account_id === me.id,
              voted: votes.some((v) => v.entrant === e.account_id),
            }))
            .sort((a, b) => digest(me.id + a.id).localeCompare(digest(me.id + b.id))),
        },
        results: {
          round: round - 2,
          theme: themeOfRound(round - 2),
          claimed: await claimed(db, `contest:${round - 2}:${me.id}`),
          ranked: results.slice(0, 10).map((e, i) => ({
            username: e.username,
            votes: e.votes,
            design: e.design,
            mine: e.account_id === me.id,
            prize: prizeFor(i, results.length, e.votes),
          })),
        },
      },
    }
  }

  async function overview(me: Account, now: number, day: number) {
    const bonds = await db.query<{
      id: string
      username: string
      status: string
      requester: string
      hotel_id: string
    }>(
      'SELECT a.id, a.username, a.hotel_id, f.status, f.requester FROM friendships f JOIN accounts a ON a.id = CASE WHEN f.a = $1 THEN f.b ELSE f.a END WHERE f.a = $1 OR f.b = $1 ORDER BY a.username',
      [me.id],
    )
    const friends = []
    for (const f of bonds.filter((f) => f.status === 'friends')) {
      const theirs = await read(db, f.hotel_id, now)
      const jobs = await db.query<{ owner: string; role: Role }>(
        'SELECT owner, role FROM jobs WHERE (owner = $1 AND worker = $2) OR (owner = $2 AND worker = $1)',
        [me.id, f.id],
      )
      friends.push({
        username: f.username,
        hotel: theirs.name,
        vacancies: (
          await db.query<{ role: Role }>('SELECT role FROM vacancies WHERE owner = $1', [f.id])
        ).map((v) => v.role),
        worksForMe: jobs.find((j) => j.owner === me.id)?.role,
        employsMe: jobs.find((j) => j.owner === f.id)?.role,
        bag: !(await claimed(db, `bag:${me.id}:${day}:${f.id}`)),
        gifted: await claimed(db, `gift:${me.id}:${f.id}:${day}`),
        referred: await claimed(db, `refer:${me.id}:${f.id}:${day}`),
      })
    }
    const inbox = await db.query<{
      id: string
      kind: string
      data: string
      username: string
    }>(
      'SELECT i.id, i.kind, i.data, a.username FROM inbox i JOIN accounts a ON a.id = i.sender WHERE i.recipient = $1',
      [me.id],
    )
    const mine = await read(db, me.hotel_id, now)
    return {
      me: me.username,
      friends,
      incoming: bonds.filter((f) => f.status === 'pending' && f.requester !== me.id).map((f) => f.username),
      outgoing: bonds.filter((f) => f.status === 'pending' && f.requester === me.id).map((f) => f.username),
      gifts: inbox
        .filter((i) => i.kind === 'gift')
        .map((i) => ({ id: i.id, from: i.username, item: Number(i.data) })),
      applications: inbox
        .filter((i) => i.kind === 'application')
        .map((i) => ({ id: i.id, from: i.username, role: i.data as Role })),
      vacancies: (await db.query<{ role: Role }>('SELECT role FROM vacancies WHERE owner = $1', [me.id])).map(
        (v) => v.role,
      ),
      openRoles: [...new Set(temps(mine).map((r) => kinds[r.kind].facility!.role as Role))].filter((r) =>
        friendRoles.includes(r),
      ),
      giftable: giftable(mine),
      booking: !!placed(mine, 'booking').length,
    }
  }
}
