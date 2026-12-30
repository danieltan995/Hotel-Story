import Fastify from 'fastify'
import cookie from '@fastify/cookie'
import rateLimit from '@fastify/rate-limit'
import { randomBytes } from 'node:crypto'
import { pathToFileURL } from 'node:url'
import { database } from './db'
import { act, hotel, settle, upgrade, type Action, type Hotel } from './game'
import { Refusal, accounts, digest, sessionAccount } from './social'

type Row = { revision: number; state: string }

export async function server(
  path = 'haven.sqlite',
  url?: string,
  clock = Date.now,
  limits = { register: 5, login: 10, social: 120 },
) {
  const db = await database(path, url)
  const app = Fastify({ bodyLimit: 2048 })
  await app.register(cookie)
  await app.register(rateLimit, { global: false })
  app.addHook('onClose', () => db.close())
  app.addHook('onRequest', async (req, reply) => {
    if (req.url.startsWith('/api/')) reply.header('Cache-Control', 'private, no-store')
  })
  app.setErrorHandler((error: Error & { statusCode?: number }, _req, reply) => {
    const status = error instanceof Refusal ? error.status : (error.statusCode ?? 500)
    if (status === 500) console.error(error)
    const message =
      status === 429
        ? 'Too many attempts. Wait a minute.'
        : status === 500
          ? 'Something went wrong'
          : error.message
    return reply.code(status).send({ error: message })
  })
  app.get('/health', () => ({ ok: true }))
  accounts(app, db, clock, limits, Number(process.env.CONTEST_HOURS || 168) * 3_600_000)

  app.post<{ Body: { action?: Action; revision?: number } }>('/api/hotel', async (req, reply) => {
    if (req.headers['x-haven'] !== '1' || !req.body || typeof req.body !== 'object')
      return reply.code(400).send({ error: 'Invalid request' })
    const { action, revision } = req.body
    const account = await sessionAccount(db, req, clock())
    let id = account?.hotel_id
    if (!id) {
      const token = req.cookies.haven
      id = token && digest(token)
      // A hotel that belongs to an account is only reachable by signing in.
      if (id && (await db.query('SELECT 1 FROM accounts WHERE hotel_id = $1', [id])).length) {
        reply.clearCookie('haven', { path: '/' })
        return reply.code(401).send({ error: 'Sign in to open your hotel' })
      }
    }
    if (!id) {
      if (action !== undefined) return reply.code(401).send({ error: 'Reload to reconnect' })
      const secret = randomBytes(32).toString('hex')
      const state = hotel(clock())
      await db.run('INSERT INTO hotels (id, revision, state) VALUES ($1, 0, $2)', [
        digest(secret),
        JSON.stringify(state),
      ])
      reply.setCookie('haven', secret, {
        httpOnly: true,
        sameSite: 'strict',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: 31536000,
      })
      return { state, revision: 0, account: null }
    }
    const who = account?.username ?? null
    for (let attempt = 0; attempt < 4; attempt++) {
      const [row] = await db.query<Row>('SELECT revision, state FROM hotels WHERE id = $1', [id])
      if (!row)
        return reply.code(401).send({
          error: 'Save not found. Restore the database or clear this site’s cookie to start over.',
        })
      const current = Number(row.revision)
      const state: Hotel = upgrade(JSON.parse(row.state))
      const away = settle(state, clock())
      const error =
        action === undefined
          ? undefined
          : revision !== current
            ? 'Hotel changed. Try again.'
            : act(state, action)
      if (!away.seconds && (!action || error))
        return reply.code(error ? 409 : 200).send({ state, revision: current, away, error, account: who })
      const saved = await db.run(
        'UPDATE hotels SET revision = revision + 1, state = $1 WHERE id = $2 AND revision = $3',
        [JSON.stringify(state), id, current],
      )
      if (saved)
        return reply.code(error ? 409 : 200).send({ state, revision: current + 1, away, error, account: who })
    }
    return reply.code(409).send({ error: 'Hotel busy. Try again.' })
  })
  return app
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const production = process.env.NODE_ENV === 'production'
  if (production && !process.env.DATABASE_URL) throw Error('Production requires DATABASE_URL')
  const app = await server('haven.sqlite', process.env.DATABASE_URL)
  console.log(
    await app.listen({
      port: Number(process.env.PORT || 3100),
      host: production ? '0.0.0.0' : '127.0.0.1',
    }),
  )
}
