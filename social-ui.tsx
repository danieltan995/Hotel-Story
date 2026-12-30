import { useEffect, useState, type FormEvent } from 'react'
import { furniture, giftable, kinds, placed, roles, temps, type Hotel, type Role } from './game'

export type Friend = {
  username: string
  hotel: string
  vacancies: Role[]
  worksForMe?: Role
  employsMe?: Role
  bag: boolean
  gifted: boolean
  referred: boolean
}
export type Overview = {
  me: string
  friends: Friend[]
  incoming: string[]
  outgoing: string[]
  gifts: { id: string; from: string; item: number }[]
  applications: { id: string; from: string; role: Role }[]
  vacancies: Role[]
}
export type Visit = {
  username: string
  hotel: Hotel
  welcomed: boolean
  bag: boolean
  nap: number[]
  tip: boolean
}
export type Send = (body: object) => Promise<{ message?: string; visit?: Visit } | Overview | undefined>

async function account(url: string, body: object) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Haven': '1' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw Error(data.error || 'Could not reach the server')
}

function SignIn({ changed }: { changed: () => void }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, fail] = useState('')
  const [waiting, setWaiting] = useState(false)
  async function go(url: string) {
    setWaiting(true)
    fail('')
    try {
      await account(url, { username, password })
      changed()
    } catch (e) {
      fail((e as Error).message)
    }
    setWaiting(false)
  }
  return (
    <form
      className="role account"
      aria-label="Account"
      onSubmit={(e: FormEvent) => {
        e.preventDefault()
        void go('/api/account/login')
      }}
    >
      <h3>Keep your hotel and add friends</h3>
      <small>
        Registering moves the hotel you are playing into your account. There is no password recovery, so keep
        it safe.
      </small>
      <label>
        Username
        <input
          autoComplete="username"
          value={username}
          maxLength={16}
          onChange={(e) => setUsername(e.target.value)}
        />
      </label>
      <label>
        Password (10 characters or more)
        <input
          type="password"
          autoComplete="current-password"
          value={password}
          maxLength={128}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      <div className="actions">
        <button className="go" disabled={waiting}>
          Sign in
        </button>
        <button type="button" disabled={waiting} onClick={() => go('/api/account/register')}>
          Create account
        </button>
      </div>
    </form>
  )
}

export function Friends({
  h,
  me,
  send,
  changed,
  visit,
}: {
  h: Hotel
  me: string | null
  send: Send
  changed: () => void
  visit: (username: string) => void
}) {
  const [data, setData] = useState<Overview>()
  const [name, setName] = useState('')
  const [note, say] = useState('')
  const [waiting, setWaiting] = useState(false)
  const [password, setPassword] = useState('')

  const refresh = async () => {
    const next = await send({ op: 'overview' })
    if (next) setData(next as Overview)
  }
  useEffect(() => {
    setData(undefined)
    if (me) void refresh()
  }, [me])

  async function run(body: object) {
    setWaiting(true)
    const result = (await send(body)) as { message?: string } | undefined
    say(result?.message ?? '')
    await refresh()
    setWaiting(false)
  }
  const button = (label: string, body: object, disabled = false) => (
    <button disabled={waiting || disabled} onClick={() => run(body)}>
      {label}
    </button>
  )

  if (!me) return <SignIn changed={changed} />
  const gift = giftable(h)
  const openRoles = [...new Set(temps(h).map((r) => kinds[r.kind].facility!.role as Role))]
  return (
    <>
      <p>
        Signed in as <b>{me}</b>. Friends can see your building and guests, never your coins.
      </p>
      {note && <p role="status">{note}</p>}
      <section className="role" aria-label="Add a friend">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void run({ op: 'request', username: name })
            setName('')
          }}
        >
          <input
            aria-label="Friend’s username"
            placeholder="Friend’s username"
            value={name}
            maxLength={16}
            onChange={(e) => setName(e.target.value)}
          />
          <button disabled={waiting || !name}>Send request</button>
        </form>
        {data?.outgoing.map((u) => (
          <small key={u}>Waiting for {u}</small>
        ))}
        {data?.incoming.map((u) => (
          <div key={u} className="row">
            {u} wants to be friends
            {button('Accept', { op: 'respond', username: u, accept: true })}
            {button('Decline', { op: 'respond', username: u, accept: false })}
          </div>
        ))}
      </section>
      {!!data?.gifts.length && (
        <section className="role" aria-label="Gifts">
          <h3>Gifts</h3>
          {data.gifts.map((g) => (
            <div key={g.id} className="row">
              {g.from} sent a {furniture[g.item]?.name}
              {button('Accept gift', { op: 'accept', id: g.id })}
            </div>
          ))}
        </section>
      )}
      <section className="role" aria-label="Friends list">
        <h3>Friends</h3>
        {!data ? (
          <small>Loading…</small>
        ) : !data.friends.length ? (
          <small>No friends yet. Send a request by username.</small>
        ) : (
          data.friends.map((f) => (
            <div key={f.username} className="friend" aria-label={f.username}>
              <h4>
                {f.username} · {f.hotel}
              </h4>
              {f.bag && <small>💰 A money bag is waiting in their lobby.</small>}
              {f.worksForMe && <small>Works for you as {roles[f.worksForMe].title.toLowerCase()}.</small>}
              {f.employsMe && <small>Employs you as {roles[f.employsMe].title.toLowerCase()}.</small>}
              <div className="actions">
                <button disabled={waiting} onClick={() => visit(f.username)}>
                  Visit
                </button>
                {gift.map((i) => (
                  <span key={i}>
                    {button(
                      `Gift ${furniture[i].name}`,
                      { op: 'gift', username: f.username, item: i },
                      f.gifted,
                    )}
                  </span>
                ))}
                {!f.employsMe &&
                  f.vacancies.map((role) => (
                    <span key={role}>
                      {button(`Apply as ${roles[role].title.toLowerCase()}`, {
                        op: 'apply',
                        username: f.username,
                        role,
                      })}
                    </span>
                  ))}
                {!!placed(h, 'booking').length &&
                  button('Refer a guest', { op: 'refer', username: f.username }, f.referred)}
                {f.worksForMe && button('Dismiss', { op: 'dismiss', username: f.username })}
                {f.employsMe && button('Quit job', { op: 'quit', username: f.username })}
                {button('Remove friend', {
                  op: 'remove',
                  username: f.username,
                })}
              </div>
            </div>
          ))
        )}
      </section>
      <section className="role" aria-label="Jobs for friends">
        <h3>Jobs for friends</h3>
        {data?.applications.map((a) => (
          <div key={a.id} className="row">
            {a.from} applied as {roles[a.role].title.toLowerCase()}
            {button('Hire friend', { op: 'decide', id: a.id, accept: true })}
            {button('Decline', { op: 'decide', id: a.id, accept: false })}
          </div>
        ))}
        {openRoles.length || data?.vacancies.length ? (
          <div className="actions">
            {[...new Set([...openRoles, ...(data?.vacancies ?? [])])].map((role) => (
              <span key={role}>
                {data?.vacancies.includes(role)
                  ? button(`Close ${roles[role].title.toLowerCase()} vacancy`, { op: 'withdraw', role })
                  : button(`Advertise ${roles[role].title.toLowerCase()} job`, { op: 'advertise', role })}
              </span>
            ))}
          </div>
        ) : (
          <small>A friend can cover any facility that has no worker of your own.</small>
        )}
      </section>
      <section className="role" aria-label="Account">
        <div className="actions">
          <button
            disabled={waiting}
            onClick={async () => {
              await account('/api/account/logout', {}).catch((e) => say(e.message))
              changed()
            }}
          >
            Sign out
          </button>
        </div>
        <details>
          <summary>Delete account</summary>
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              try {
                await account('/api/account/delete', { password })
                changed()
              } catch (e) {
                say((e as Error).message)
              }
            }}
          >
            <input
              type="password"
              aria-label="Confirm password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button disabled={!password}>Delete hotel and account forever</button>
          </form>
        </details>
      </section>
    </>
  )
}
