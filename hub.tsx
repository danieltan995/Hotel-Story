// The Hub: travelers, bookings and staff growth, plus later management views.
import type { ReactNode } from 'react'
import {
  ATTRIBUTES,
  GRADES,
  LOYALTY,
  MAX_SKILL,
  SKILLS,
  challenges,
  events,
  stories,
  traits,
  travelerById,
  travelers,
  types,
  type Style,
} from './content'
import {
  furniture,
  guestRooms,
  kinds,
  level,
  placed,
  roles,
  type Action,
  type Hotel,
  type Room,
} from './game'
import { progress } from './challenges'
import { kindName } from './art'
import { demand, totals } from './books'
import { Play } from './games'
import { Empire } from './empire-ui'
import { Collection, Contest, type Send } from './book'
import { RATES } from './guests'
import { checkNeeds, eventById, plan } from './events'
import { satisfaction, travelerOf } from './guests'
import { attributes, fit, identity, TARGETS } from './rooms'
import { promoteError, trainError, trainingCost, trainingTime, candidate } from './staff'

export type HubTab =
  'Guests' | 'Events' | 'Staff' | 'Design' | 'Money' | 'Play' | 'Book' | 'Contest' | 'Empire'
export const HUB_TABS: HubTab[] = [
  'Guests',
  'Events',
  'Staff',
  'Design',
  'Money',
  'Play',
  'Book',
  'Contest',
  'Empire',
]
type Props = { h: Hotel; busy: boolean; sync: (a: Action) => Promise<boolean> }

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
const Check = ({ met, children }: { met: boolean; children: ReactNode }) => (
  <li className={met ? 'met' : ''}>
    <span aria-hidden="true">{met ? '✓' : '○'}</span> {children}
    <span className="sr">{met ? ' (met)' : ' (missing)'}</span>
  </li>
)

export function RoomQualities({ h, r }: { h: Hotel; r: Room }) {
  const values = attributes(h, r)
  return (
    <div className="qualities" aria-label="Room qualities">
      {Object.entries(values).map(([name, value]) => (
        <span key={name} className={value >= TARGETS[name as keyof typeof TARGETS] ? 'met' : ''}>
          {name} <b>{value}</b>
        </span>
      ))}
    </div>
  )
}

export function Preferences({ h, r }: { h: Hotel; r: Room }) {
  const who = r.guest && travelerOf(r.guest)
  if (!who) return null
  const type = types[who.type]
  const { score, parts } = satisfaction(h, r, r.guest!)
  return (
    <div className="preferences">
      <strong>
        {type.label} · satisfaction {score}
      </strong>
      <small>
        {who.bio} {type.habit}
      </small>
      <ul>
        {fit(h, r, who.type).reasons.map((o) => (
          <Check key={o.text} met={o.met}>
            {o.text}
          </Check>
        ))}
      </ul>
      <small>{parts.map(([name, v]) => `${name} ${v > 0 ? '+' : ''}${v}`).join(' · ')}</small>
    </div>
  )
}

function Guests({ h }: Props) {
  const staying = guestRooms(h).filter((r) => r.guest)
  const known = travelers.filter((t) => h.guestbook[t.id])
  return (
    <>
      <section className="role" aria-label="Staying now">
        <h3>Staying now</h3>
        {!staying.length && <small>Nobody is in just now.</small>}
        {staying.map((r) => (
          <div key={r.id} className="friend">
            <b>
              {r.guest!.name} · room {r.no}
            </b>
            <Preferences h={h} r={r} />
          </div>
        ))}
      </section>
      <section className="role" aria-label="Recent reviews">
        <h3>Recent reviews</h3>
        {!h.reviews.length && <small>Reviews appear when guests check out.</small>}
        {h.reviews.map((v, i) => (
          <div key={i} className="row">
            {v.name}
            <span>
              {v.score}/100{v.bonus ? ` · +${v.bonus}` : ''}
            </span>
          </div>
        ))}
      </section>
      <section className="role" aria-label="Guestbook">
        <h3>
          Guestbook <span>{known.length} travelers met</span>
        </h3>
        {known.map((t) => {
          const m = h.guestbook[t.id]
          const story = stories.find((s) => s.who === t.id)
          const next = LOYALTY[m.stage + 1]
          return (
            <div key={t.id} className="friend" aria-label={t.name}>
              <b>
                {t.name} · {types[t.type].label} · {'💛'.repeat(m.stage) || 'new'} {LOYALTY[m.stage].name}
              </b>
              <small>
                {m.visits} visit{m.visits > 1 ? 's' : ''}, average {Math.round(m.score / m.visits)}, last{' '}
                {m.last}.
                {next ? ` ${next.name} at ${next.visits} visits with a good stay.` : ' Brings friends.'}
                {m.theme || m.room
                  ? ` Remembers ${m.theme ? `the ${m.theme} theme` : 'a good room'}${
                      h.rooms.some((r) => r.id === m.room)
                        ? ` in room ${h.rooms.find((r) => r.id === m.room)!.no}`
                        : ''
                    }.`
                  : ''}
              </small>
              {story && (
                <small>
                  📖 {story.title} {m.step}/{story.steps.length}
                  {story.steps[m.step] ? ` — ${story.steps[m.step].text}` : ' — complete'}
                </small>
              )}
            </div>
          )
        })}
      </section>
    </>
  )
}

function Events({ h, busy, sync }: Props) {
  const act = (label: string, a: Action, disabled = false, go = false) => (
    <button className={go ? 'go' : ''} disabled={busy || disabled} onClick={() => sync(a)}>
      {label}
    </button>
  )
  const offer = h.offer && eventById(h.offer.id)
  const booking = h.booking && plan(eventById(h.booking.id), h.booking.light)
  const needs = booking && checkNeeds(h, booking.needs, h.booking!.hired)
  return (
    <>
      {h.eventResult && (
        <section className="role" aria-label="Booking result">
          <h3>{h.eventResult.name}</h3>
          <p>
            {h.eventResult.text} ({h.eventResult.met}/{h.eventResult.of} ready)
          </p>
          {act('Dismiss', { type: 'event', choice: 'dismiss' })}
        </section>
      )}
      {offer && (
        <section className="role" aria-label="Booking offer">
          <h3>
            {offer.name} <span>offer closes in {clock(h.offer!.left)}</span>
          </h3>
          <p>{offer.blurb}</p>
          {[
            ['Full booking', offer, offer.reward] as const,
            [offer.lighter.name, offer.lighter, offer.lighter.reward] as const,
          ].map(([title, option, reward]) => (
            <div key={title}>
              <b>
                {title} · {reward} coins
              </b>
              <ul>
                {checkNeeds(h, option.needs).map((n) => (
                  <Check key={n.text} met={n.met}>
                    {n.text}
                  </Check>
                ))}
              </ul>
            </div>
          ))}
          <small>You get five minutes of play to prepare. Declining costs nothing.</small>
          <div className="actions">
            {act('Accept full booking', { type: 'event', choice: 'accept' }, false, true)}
            {act(`Offer ${offer.lighter.name.toLowerCase()}`, { type: 'event', choice: 'light' })}
            {act('Decline politely', { type: 'event', choice: 'decline' })}
          </div>
        </section>
      )}
      {booking && needs && (
        <section className="role" aria-label="Booking preparation">
          <h3>
            {h.booking!.light ? eventById(h.booking!.id).lighter.name : booking.name}{' '}
            <span>{clock(h.booking!.left)} to prepare</span>
          </h3>
          <ul>
            {needs.map((n) => (
              <Check key={n.text} met={n.met}>
                {n.text}
                {n.hire !== undefined &&
                  act(
                    `Hire in · ${n.hire}`,
                    { type: 'event', choice: 'hire', need: n.kind },
                    h.cash < n.hire,
                  )}
              </Check>
            ))}
          </ul>
          <small>
            Everything ready pays {booking.reward}. At least half ready when time runs out pays a part; less
            costs reputation.
          </small>
          <div className="actions">
            {act('Begin now', { type: 'event', choice: 'begin' }, !needs.every((n) => n.met), true)}
            {act('Call it off (−1 reputation)', { type: 'event', choice: 'cancel' })}
          </div>
        </section>
      )}
      {!offer && !booking && (
        <p>
          Booking requests arrive now and then while your hotel is open and you are playing. Ignoring one is
          fine.
        </p>
      )}
      <section className="role" aria-label="Souvenirs">
        <h3>
          Souvenirs <span>{h.eventsDone} bookings hosted</span>
        </h3>
        {events.map((e) => (
          <div key={e.id} className="row">
            {h.souvenirs[e.souvenir] ? e.souvenir : '???'}
            <span>
              {h.souvenirs[e.souvenir] ? `×${h.souvenirs[e.souvenir]}` : `${e.name}, level ${e.level}`}
            </span>
          </div>
        ))}
      </section>
    </>
  )
}

function Staff({ h, busy, sync }: Props) {
  return (
    <>
      <p>
        Workers earn experience from real jobs. Courses raise a skill; promotion raises service and wages. The
        next hire will be <b>{traits[candidate(h)].label.toLowerCase()}</b> (
        {traits[candidate(h)].effect.toLowerCase()}).
      </p>
      {h.staff.map((s) => {
        const next = GRADES[s.grade + 1]
        return (
          <section key={s.id} className="role" aria-label={`${s.name} growth`}>
            <h3>
              {s.name} · {roles[s.role].title}
              <span>{GRADES[s.grade].name}</span>
            </h3>
            <p>
              {traits[s.trait].label}: {traits[s.trait].effect}. Experience {Math.floor(s.xp)}
              {next ? `/${next.xp}` : ''}.
            </p>
            <div className="qualities">
              {SKILLS.map((k) => (
                <span key={k}>
                  {k} <b>{'●'.repeat(s.skills[k]) + '○'.repeat(MAX_SKILL - s.skills[k])}</b>
                </span>
              ))}
            </div>
            {s.training ? (
              <small>
                On a {s.training.skill} course, {clock(s.training.left)} left.
              </small>
            ) : (
              <div className="actions">
                {SKILLS.map((k) => (
                  <button
                    key={k}
                    title={trainError(h, s, k)}
                    disabled={busy || !!trainError(h, s, k)}
                    onClick={() => sync({ type: 'train', staff: s.id, skill: k })}
                  >
                    Train {k} · {trainingCost(s, k)} · {trainingTime(s, k)}s
                  </button>
                ))}
                {next && (
                  <button
                    className="go"
                    title={promoteError(h, s)}
                    disabled={busy || !!promoteError(h, s)}
                    onClick={() => sync({ type: 'promote', staff: s.id })}
                  >
                    Promote to {next.name} · {next.cost}
                  </button>
                )}
              </div>
            )}
            {next && promoteError(h, s) && <small>{promoteError(h, s)}.</small>}
          </section>
        )
      })}
    </>
  )
}

/** What a piece adds to a room, in words. */
export const styleNote = ({ a, theme }: Style) =>
  [theme, ...ATTRIBUTES.map((name, i) => (a[i] ? `${name} ${a[i] > 0 ? '+' : ''}${a[i]}` : ''))]
    .filter(Boolean)
    .join(' · ')

/** Specialisation and design briefs (priorities 5 and 6). */
function Design({ h, busy, sync }: Props) {
  const known = identity(h)
  return (
    <>
      <section className="role" aria-label="Hotel identity">
        <h3>
          {known.name} <span>identity</span>
        </h3>
        <small>
          {known.type
            ? `${types[known.type].label}s hear about you and choose you more often. Others still come when rooms suit them.`
            : 'Furnish rooms toward one kind of traveler to earn a reputation. Each wants different things.'}
        </small>
        {known.scores.map(([type, score]) => (
          <div key={type} className="row">
            {types[type].label}
            <small>
              wants {types[type].wants.join(' and ')}, {types[type].theme}
            </small>
            <span>
              {score > 0 ? '+' : ''}
              {score}
            </span>
          </div>
        ))}
      </section>
      <section className="role" aria-label="Design challenges">
        <h3>
          Design challenges{' '}
          <span>
            {h.completed.length}/{challenges.length}
          </span>
        </h3>
        {challenges.map((c) => {
          const active = h.design?.id === c.id
          const done = h.completed.includes(c.id)
          const rooms = placed(h, c.room)
          const r = active ? rooms.find((r) => r.id === h.design!.room) : undefined
          const steps = r && progress(h, c, r)
          return (
            <div key={c.id} className="friend" aria-label={c.name}>
              <b>
                {done ? '✓ ' : ''}
                {c.name} · {c.reward} coins{c.item !== undefined ? ` + ${furniture[c.item].name}` : ''}
              </b>
              <small>
                {c.brief} {kinds[c.room].name}, {c.pieces} {c.theme} pieces,{' '}
                {Object.entries(c.min)
                  .map(([k, v]) => `${k} ${v}+`)
                  .join(', ')}
                , decor worth {c.budget} at most.
              </small>
              {steps && (
                <ul>
                  {steps.map((s) => (
                    <Check key={s.text} met={s.done}>
                      {s.text}
                    </Check>
                  ))}
                </ul>
              )}
              {!done && (
                <div className="actions">
                  {active ? (
                    <>
                      <button
                        className="go"
                        disabled={busy || !steps?.every((s) => s.done)}
                        onClick={() => sync({ type: 'challenge', choice: 'claim' })}
                      >
                        Claim reward
                      </button>
                      <button disabled={busy} onClick={() => sync({ type: 'challenge', choice: 'abandon' })}>
                        Set aside
                      </button>
                      {r && <small>Working in {kindName(r)}. Open Design to change it.</small>}
                    </>
                  ) : level(h) < c.level ? (
                    <small>Unlocks at level {c.level}.</small>
                  ) : !rooms.length ? (
                    <small>Build a {kinds[c.room].name} to take this on.</small>
                  ) : (
                    rooms.map((o) => (
                      <button
                        key={o.id}
                        disabled={busy}
                        onClick={() => sync({ type: 'challenge', choice: 'start', key: c.id, room: o.id })}
                      >
                        Try it in {kindName(o)}
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          )
        })}
      </section>
    </>
  )
}

/** Rates, demand and the books (priority 9). */
function Money({ h, busy, sync }: Props) {
  const sum = totals(h)
  return (
    <>
      <section className="role" aria-label="Nightly rates">
        <h3>Nightly rates</h3>
        <small>
          A higher rate earns more per stay, but fewer travelers will pay it and rooms wait longer. Better
          decor and loyalty let you charge more.
        </small>
        {demand(h).map((d) => (
          <div key={d.kind} className="friend" aria-label={`${d.name} rate`}>
            <b>
              {d.name} ×{d.rooms} · {d.rate}%
            </b>
            <small>
              {d.willing} of {d.of} travelers would pay this · next arrival about {d.wait}s after cleaning ·{' '}
              {d.weather}
              {!d.willing ? '. Nobody will come at this price.' : ''}
            </small>
            <div className="actions">
              <button
                disabled={busy || d.rate <= RATES[0]}
                onClick={() => sync({ type: 'rate', kind: d.kind, value: RATES[RATES.indexOf(d.rate) - 1] })}
              >
                Lower {d.name} rate
              </button>
              <button
                disabled={busy || d.rate >= RATES[RATES.length - 1]}
                onClick={() => sync({ type: 'rate', kind: d.kind, value: RATES[RATES.indexOf(d.rate) + 1] })}
              >
                Raise {d.name} rate
              </button>
            </div>
          </div>
        ))}
      </section>
      <section className="role" aria-label="Business report">
        <h3>
          Business report <span>last {h.books.length} game days</span>
        </h3>
        {Object.entries({
          Occupancy: `${sum.occupancy}%`,
          'Average room takings per stay': sum.averageRate,
          Revenue: sum.revenue,
          'of which rooms': sum.lodging,
          'of which facilities and breakfasts': sum.facility,
          'of which tips and bonuses': sum.tips,
          Expenses: sum.expenses,
          'of which wages': sum.wages,
          'of which opening shifts': sum.shift,
          Satisfaction: sum.stays ? `${sum.mood}/100` : 'no stays yet',
          Profit: sum.profit,
        }).map(([k, v]) => (
          <div className="row" key={k}>
            {k}
            <span>{v}</span>
          </div>
        ))}
        <small>
          A game day is 24 minutes. Building and decorating are investments and are in the Ledger.
        </small>
      </section>
    </>
  )
}

export function Hub({
  tab,
  choose,
  me,
  send,
  ...props
}: Props & { tab: HubTab; choose: (t: HubTab) => void; me: string | null; send: Send }) {
  return (
    <>
      <div className="tabs" role="tablist">
        {HUB_TABS.map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            className={tab === t ? 'active' : ''}
            onClick={() => choose(t)}
          >
            {t}
            {t === 'Events' && (props.h.offer || props.h.eventResult) ? ' •' : ''}
          </button>
        ))}
      </div>
      {tab === 'Guests' && <Guests {...props} />}
      {tab === 'Events' && <Events {...props} />}
      {tab === 'Staff' && <Staff {...props} />}
      {tab === 'Design' && <Design {...props} />}
      {tab === 'Money' && <Money {...props} />}
      {tab === 'Play' && <Play {...props} />}
      {tab === 'Book' && <Collection {...props} />}
      {tab === 'Empire' && <Empire {...props} />}
      {tab === 'Contest' && <Contest h={props.h} me={me} send={send} />}
    </>
  )
}
