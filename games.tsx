// The three optional jobs. The server holds the puzzle and judges the answer.
import { useEffect, useState } from 'react'
import { ingredients } from './content'
import { guestRooms, placed, type Action, type Hotel } from './game'
import { PRIZE, TAGS, VALVES, recipeOf, solution, startError, type GameKind } from './minigames'

type Props = { h: Hotel; busy: boolean; sync: (a: Action) => Promise<boolean> }

const names: Record<GameKind, string> = { coffee: 'Barista', repair: 'Handy fix', luggage: 'Bag match' }

export function Play({ h, busy, sync }: Props) {
  const [picked, pick] = useState<number[]>([])
  const [peek, setPeek] = useState(false)
  const p = h.puzzle
  const key = p ? `${p.game}-${p.seed}` : ''
  useEffect(() => {
    pick([])
    if (!p || p.game === 'coffee') return setPeek(false)
    // Show the order briefly, then hide it.
    setPeek(true)
    const id = setTimeout(() => setPeek(false), 3500)
    return () => clearTimeout(id)
  }, [key])

  if (p) {
    const want = solution(p)
    const options =
      p.game === 'coffee'
        ? ingredients
        : p.game === 'repair'
          ? Array.from({ length: VALVES }, (_, i) => `Valve ${i + 1}`)
          : TAGS.map((t) => `${t} bag`)
    const full = picked.length === want.length
    return (
      <section className="role" aria-label="Job in hand">
        <h3>{names[p.game]}</h3>
        {p.game === 'coffee' ? (
          <p>
            An order of <b>{recipeOf(p).name}</b>: add {recipeOf(p).steps.join(', then ')}.
          </p>
        ) : (
          <p aria-live="polite">
            {peek ? (
              <>
                Remember this order: <b data-testid="peek">{want.map((i) => options[i]).join(' → ')}</b>
              </>
            ) : (
              'Now repeat the order.'
            )}
          </p>
        )}
        <div className="actions">
          {options.map((o, i) => (
            <button key={o} disabled={full || peek} onClick={() => pick([...picked, i])}>
              {o}
            </button>
          ))}
        </div>
        <p>So far: {picked.map((i) => options[i]).join(' → ') || 'nothing yet'}</p>
        <div className="actions">
          <button onClick={() => pick([])} disabled={!picked.length}>
            Start again
          </button>
          <button
            className="go"
            disabled={busy || !full}
            onClick={() => sync({ type: 'solve', answer: picked })}
          >
            Done
          </button>
        </div>
        <small>One try. Getting it wrong costs nothing.</small>
      </section>
    )
  }

  const broken = guestRooms(h).find((r) => r.fault)
  const jobs: { game: GameKind; text: string; room?: number }[] = [
    { game: 'coffee', text: `Make a café order for ${PRIZE.coffee} coins and learn its recipe.` },
    {
      game: 'repair',
      text: broken
        ? `Fix room ${broken.no} yourself for free and earn ${PRIZE.repair} coins.`
        : 'Appears when something breaks.',
      room: broken?.id,
    },
    { game: 'luggage', text: `Return the bags for ${PRIZE.luggage} coins.` },
  ]
  return (
    <>
      <p>Optional little jobs. Your team carries on without them.</p>
      {jobs.map((j) => (
        <section key={j.game} className="role" aria-label={names[j.game]}>
          <h3>{names[j.game]}</h3>
          <p>{j.text}</p>
          <button
            className="primary"
            disabled={busy || !!startError(h, j.game, j.room)}
            onClick={() => sync({ type: 'play', game: j.game, room: j.room })}
          >
            {startError(h, j.game, j.room) ?? `Start ${names[j.game].toLowerCase()}`}
          </button>
        </section>
      ))}
      <small>{placed(h, 'cafe').length ? `${Object.keys(h.recipes).length} recipes learned.` : ''}</small>
    </>
  )
}
