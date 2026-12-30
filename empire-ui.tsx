// The portfolio: hotels, managers, transfers and milestones.
import { useState } from 'react'
import { locations, type LocationId } from './content'
import { MANAGED_CAP, acquireError, due, managedRate, milestones, owned, viewOf } from './empire'
import { guestRooms, roles, stars, type Action, type Hotel } from './game'

type Props = { h: Hotel; busy: boolean; sync: (a: Action) => Promise<boolean> }

export function Empire({ h, busy, sync }: Props) {
  const [amount, setAmount] = useState(500)
  const mine = owned(h)
  const managers = h.staff.filter((s) => s.grade === 3 && !s.training)
  const go = (label: string, a: Action, disabled = false, primary = false) => (
    <button className={primary ? 'go' : ''} disabled={busy || disabled} onClick={() => sync(a)}>
      {label}
    </button>
  )
  const title = mine.length >= 3 ? 'Magnate' : mine.length === 2 ? 'Hotelier' : 'Innkeeper'
  return (
    <>
      <p>
        {title} · {mine.length} of {Object.keys(locations).length} hotels. Each keeps its own building, staff,
        coins and reputation. Your level, guestbook and collection travel with you.
      </p>
      {(Object.keys(locations) as LocationId[]).map((id) => {
        const place = locations[id]
        const have = mine.includes(id)
        const here = id === h.location
        const hotel = have ? viewOf(h, id) : undefined
        const manager = h.managers[id]
        return (
          <section key={id} className="role" aria-label={place.name}>
            <h3>
              {place.name} <span>{here ? 'you are here' : have ? 'yours' : `level ${place.level}`}</span>
            </h3>
            <p>
              {place.blurb} {place.mechanic}
            </p>
            {hotel ? (
              <>
                <small>
                  {hotel.name} · {hotel.cash.toLocaleString('en-US')} coins · {guestRooms(hotel).length} guest
                  rooms · {stars(hotel)} stars · {hotel.stays} stays
                </small>
                {manager ? (
                  <small>
                    Managed by {manager.name}: about {managedRate(h, id)} an hour while you are elsewhere,
                    kept for up to {MANAGED_CAP / 3600} hours.
                  </small>
                ) : !here ? (
                  <small>Closed while you are away, exactly as you left it.</small>
                ) : null}
                {!here && (
                  <div className="actions">
                    {go(
                      `Travel to ${place.name}`,
                      { type: 'empire', choice: 'travel', location: id },
                      false,
                      true,
                    )}
                    {manager
                      ? go(
                          `Collect ${due(h, id)}`,
                          { type: 'empire', choice: 'collect', location: id },
                          !due(h, id),
                        )
                      : managers.map((s) => (
                          <span key={s.id}>
                            {go(`Put ${s.name} in charge`, {
                              type: 'empire',
                              choice: 'manage',
                              location: id,
                              staff: s.id,
                            })}
                          </span>
                        ))}
                    {manager &&
                      go(`Recall ${manager.name}`, { type: 'empire', choice: 'recall', location: id })}
                    {go(
                      `Send ${amount}`,
                      { type: 'empire', choice: 'transfer', location: id, amount },
                      h.cash < amount,
                    )}
                    {go(
                      `Bring ${amount}`,
                      { type: 'empire', choice: 'transfer', location: id, amount: -amount },
                      hotel.cash < amount,
                    )}
                  </div>
                )}
                {!here && !manager && !managers.length && (
                  <small>
                    Promote a {roles.concierge.title.toLowerCase()} or other worker to property manager (Staff
                    tab) to keep it trading.
                  </small>
                )}
              </>
            ) : (
              <button
                className="primary"
                disabled={busy || !!acquireError(h, id)}
                onClick={() => sync({ type: 'empire', choice: 'acquire', location: id })}
              >
                {acquireError(h, id) ?? `Buy for ${place.cost} (includes ${place.funds} to start)`}
              </button>
            )}
          </section>
        )
      })}
      {mine.length > 1 && (
        <label>
          Transfer amount
          <input
            type="number"
            min={100}
            step={100}
            value={amount}
            onChange={(e) => setAmount(Math.max(0, Math.round(+e.target.value)))}
          />
        </label>
      )}
      <section className="role" aria-label="Empire milestones">
        <h3>Empire milestones</h3>
        {milestones.map((m) => {
          const done = h.milestones.includes(m.id)
          return (
            <div key={m.id} className="row">
              {done ? '✓ ' : ''}
              {m.name}
              <span>
                {Math.min(m.have(h), m.need)}/{m.need}
              </span>
              {!done && m.have(h) >= m.need && (
                <button
                  disabled={busy}
                  onClick={() => sync({ type: 'empire', choice: 'milestone', key: m.id })}
                >
                  Claim {m.reward}
                </button>
              )}
            </div>
          )
        })}
      </section>
    </>
  )
}
