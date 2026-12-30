// The collection book and the design contest.
import { useEffect, useState } from 'react'
import { roomPreview } from './art'
import { achievements, chapters } from './collection'
import { themeOfRound, type Design } from './contest'
import { furniture, guestRooms, type Action, type Hotel, type Room } from './game'
import { themeOf } from './rooms'

type Props = { h: Hotel; busy: boolean; sync: (a: Action) => Promise<boolean> }

export function Collection({ h, busy, sync }: Props) {
  const pages = chapters(h)
  const found = pages.reduce((n, p) => n + p.entries.filter((e) => e.found).length, 0)
  const total = pages.reduce((n, p) => n + p.entries.length, 0)
  return (
    <>
      <p>
        {found} of {total} discoveries.
      </p>
      <section className="role" aria-label="Achievements">
        <h3>
          Achievements{' '}
          <span>
            {h.achieved.length}/{achievements.length}
          </span>
        </h3>
        {achievements.map((g) => {
          const [have, need] = g.progress(h)
          const claimed = h.achieved.includes(g.id)
          return (
            <div key={g.id} className="friend" aria-label={g.name}>
              <b>
                {claimed ? '✓ ' : ''}
                {g.name} · {g.reward} coins{g.item !== undefined ? ` + ${furniture[g.item].name}` : ''}
              </b>
              <small>
                {g.text} ({Math.min(have, need)}/{need})
              </small>
              {!claimed && have >= need && (
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() => sync({ type: 'achievement', key: g.id })}
                >
                  Claim {g.name}
                </button>
              )}
            </div>
          )
        })}
      </section>
      {pages.map((page) => (
        <details key={page.title} className="role">
          <summary>
            {page.title} {page.entries.filter((e) => e.found).length}/{page.entries.length}
          </summary>
          <div className="qualities">
            {page.entries.map((e) => (
              <span key={e.name} className={e.found ? 'met' : ''} title={e.found ? e.name : e.hint}>
                {e.found ? e.name : `??? (${e.hint})`}
              </span>
            ))}
          </div>
        </details>
      ))}
    </>
  )
}

type Ranked = { username: string; votes: number; design: Design; mine: boolean; prize: number }
type View = {
  round: number
  closes: number
  theme: string
  mine: Design | null
  voting: {
    theme: string
    canVote: boolean
    votesLeft: number
    entries: { id: string; design: Design; mine: boolean; voted: boolean }[]
  }
  results: { round: number; theme: string; claimed: boolean; ranked: Ranked[] }
}
export type Send = (body: object) => Promise<unknown>

const picture = (design: Design) =>
  roomPreview({
    ...design,
    id: 1,
    no: 0,
    x: 0,
    y: 0,
    guest: null,
    dirty: false,
    neglect: 0,
    infested: false,
    wait: 0,
    shine: 5,
    mess: 0,
    fault: 0,
    patched: false,
  } as Room)
const left = (ms: number) =>
  ms > 172_800_000
    ? `${Math.floor(ms / 86_400_000)} days`
    : `${Math.max(1, Math.round(ms / 3_600_000))} hours`

export function Contest({ h, me, send }: { h: Hotel; me: string | null; send: Send }) {
  const [view, setView] = useState<View>()
  const [note, say] = useState('')
  const [waiting, setWaiting] = useState(false)
  const refresh = async () => {
    const data = (await send({ op: 'contest' })) as { contest?: View } | undefined
    if (data?.contest) setView(data.contest)
  }
  useEffect(() => {
    if (me) void refresh()
  }, [me])
  async function run(body: object) {
    setWaiting(true)
    const result = (await send(body)) as { message?: string } | undefined
    say(result?.message ?? '')
    await refresh()
    setWaiting(false)
  }
  if (!me) return <p>Sign in under Friends to enter. Contests are between real accounts on this server.</p>
  if (!view) return <p>Loading…</p>
  const theme = themeOfRound(view.round)
  const ready = guestRooms(h).filter((r) => themeOf(r).theme === theme)
  return (
    <>
      {note && <p role="status">{note}</p>}
      <section className="role" aria-label="Open for entries">
        <h3>
          This round: {view.theme} rooms <span>closes in {left(view.closes)}</span>
        </h3>
        {view.mine ? <img className="entry" src={picture(view.mine)} alt="Your entry" /> : null}
        <div className="actions">
          {ready.map((r) => (
            <button key={r.id} disabled={waiting} onClick={() => run({ op: 'enter', room: r.id })}>
              {view.mine ? 'Replace with' : 'Enter'} room {r.no}
            </button>
          ))}
        </div>
        {!ready.length && <small>Give a guest room three {view.theme} pieces to enter it.</small>}
      </section>
      <section className="role" aria-label="Voting">
        <h3>
          Vote: {view.voting.theme} rooms <span>{view.voting.votesLeft} votes left</span>
        </h3>
        {!view.voting.entries.length && <small>Nothing to judge this round.</small>}
        {!view.voting.canVote && !!view.voting.entries.length && (
          <small>Your account is newer than this vote. You can judge from the next round.</small>
        )}
        {view.voting.entries.map((e, i) => (
          <div key={e.id} className="friend">
            <img className="entry" src={picture(e.design)} alt={`Entry ${i + 1}`} />
            {e.mine ? (
              <small>Your own entry.</small>
            ) : (
              <button
                disabled={waiting || e.voted || !view.voting.canVote || !view.voting.votesLeft}
                onClick={() => run({ op: 'vote', entry: e.id })}
              >
                {e.voted ? 'Voted' : `Vote for entry ${i + 1}`}
              </button>
            )}
          </div>
        ))}
      </section>
      <section className="role" aria-label="Results">
        <h3>Results: {view.results.theme} rooms</h3>
        {!view.results.ranked.length && <small>No finished round yet.</small>}
        {view.results.ranked.map((e, i) => (
          <div key={e.username} className="friend">
            <b>
              {i + 1}. {e.username} · {e.votes} vote{e.votes === 1 ? '' : 's'}
              {e.prize ? ` · ${e.prize} coins` : ''}
            </b>
            <img className="entry" src={picture(e.design)} alt={`${e.username}’s room`} />
            {e.mine && !!e.prize && (
              <button
                className="primary"
                disabled={waiting || view.results.claimed}
                onClick={() => run({ op: 'prize' })}
              >
                {view.results.claimed ? 'Prize collected' : 'Collect prize'}
              </button>
            )}
          </div>
        ))}
      </section>
      <small>
        Votes are secret until the round ends, one account has three, and nobody can vote for themselves.
        Prizes need at least three entries and one vote.
      </small>
    </>
  )
}
