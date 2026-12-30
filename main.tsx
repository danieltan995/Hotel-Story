import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Armchair,
  BedDouble,
  Bell,
  Brush,
  ChartNoAxesCombined,
  Check,
  CircleHelp,
  Clock,
  Hammer,
  MountainSnow,
  Move,
  Package,
  Plus,
  Sparkles,
  Star,
  Target as Flag,
  Trash2,
  UserPlus,
  Users,
  X,
  Compass,
  ZoomIn,
  ZoomOut,
  Settings as Gear,
  UsersRound,
} from 'lucide-react'
import { World, roomState, type Bay, type Target } from './World'
import { Friends, type Visit } from './social-ui'
import { Hub, Preferences, RoomQualities, styleNote, type HubTab } from './hub'
import {
  bedStyle,
  floorStyle,
  furnitureStyle,
  locations,
  phaseAt,
  pictureStyle,
  wallStyle,
  weatherAt,
  type Weather,
} from './content'
import { themeOf } from './rooms'
import { eventById, PATCH_COST, REPAIR_COST } from './events'
import { typeOf } from './guests'
import { loadSettings, music, play, saveSettings, unlock, type Settings } from './sound'
import {
  bedIcon,
  itemIcon,
  kindName,
  pictureIcon,
  roomHeight,
  roomPreview,
  roomWidth,
  spotX,
  spotY,
  surfaceIcon,
  type View,
} from './art'
import {
  cols,
  TUTORIAL_REWARD,
  featured,
  heightOf,
  price as priceOf,
  tutorialSteps,
  week,
  EXTRA_WAGE,
  BLOCKS,
  NO_SUPPORT,
  PEST_COST,
  RESALE,
  ROOM_RESALE,
  SHIFTS,
  TREAT_COST,
  VIP_BONUS,
  appeal,
  asleep,
  beds,
  blocks,
  busy as isBusy,
  cellCost,
  coverage,
  decorable,
  demolishError,
  expandError,
  facilities,
  fill,
  floors,
  furniture,
  guestRooms,
  hireError,
  kinds,
  level,
  load,
  loungeBonus,
  maxFloor,
  meter,
  nextLevelXp,
  openError,
  pictures,
  placeError,
  placed,
  queue as waitingList,
  requests,
  roles,
  roomAt,
  roomCost,
  shiftCost,
  sleeps,
  stars,
  stayPay,
  teamLimit,
  temps,
  uniforms,
  walls,
  widthOf,
  type Action,
  type Hotel,
  type Kind,
  type Role,
  type Room,
  type Staff,
} from './game'
import '@fontsource/nunito/latin-700.css'
import '@fontsource/nunito/latin-900.css'
import '@fontsource/fraunces/latin-700.css'
import './style.css'

type Panel =
  | 'Design'
  | 'Rooms'
  | 'Team'
  | 'Goals'
  | 'Ledger'
  | 'Front desk'
  | 'How to play'
  | 'Friends'
  | 'Settings'
  | 'Hub'
type Mode =
  { type: 'build' } | { type: 'expand' } | { type: 'remove' } | { type: 'place'; kind: Kind; moving?: number }
type Draft =
  | { type: 'bed'; style: number }
  | { type: 'picture'; style: number }
  | { type: 'furnish'; spot: number; item: number }
  | { type: 'finish'; surface: 'wall' | 'floor'; style: number }

const lines = {
  towels: 'Could I have fresh towels?',
  snack: 'Could I have a snack tray?',
  map: 'Could I have a trail map?',
  basket: 'I was promised a golden welcome basket!',
}
const format = (n: number) => n.toLocaleString('en-US')
function Coins({ n }: { n: number }) {
  return (
    <strong className="money">
      <b aria-hidden="true">★</b>
      {format(n)}
    </strong>
  )
}

const done: Partial<Record<Action['type'], string>> = {
  expand: 'New bay built!',
  demolish: 'Bay removed (+75 coins)',
  build: 'New room open!',
  move: 'Room moved',
  store: 'Room packed into storage',
  furnish: 'Looking lovely!',
  unfurnish: 'Stored for later',
  finish: 'Fresh new look!',
  clean: 'Sparkling clean!',
  assign: 'On the way!',
  send: 'Delivery on the way!',
  hire: 'Welcome to the team!',
  welcome: 'Ding! Guests are on their way',
  treats: 'Warm pastries for everyone!',
  serve: 'A very happy guest!',
  sellRoom: 'Room sold',
  sell: 'Sold from storage',
  bed: 'A fresh new bed!',
  picture: 'Looking sharp!',
  pest: 'Pest control cleared the room',
  tuck: 'Sweet dreams! +5 coins',
  mascot: 'Sprig dropped some coins!',
  daily: 'Gift collected!',
  open: 'The hotel is open for business!',
  rename: 'Your new sign is up!',
  uniform: 'Smart new uniforms!',
  event: 'Noted!',
  fix: 'Fixed up!',
  complaint: 'Handled',
  train: 'Off to class',
  promote: 'Congratulations on the promotion!',
  rate: 'New rate set',
}
const duration = (seconds: number) =>
  seconds >= 3600
    ? `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`
    : `${Math.ceil(seconds / 60)}m`

function Game() {
  const [h, setHotel] = useState<Hotel>()
  const [stamp, setStamp] = useState(0)
  const [panel, setPanel] = useState<Panel>()
  const [mode, setMode] = useState<Mode>()
  const [candidate, setCandidate] = useState<{ x: number; y: number }>()
  const [selected, setSelected] = useState<Target>()
  const [designId, setDesignId] = useState(1)
  const [tab, setTab] = useState<HubTab>('Guests')
  const [leaving, setLeaving] = useState(false)
  const [zoom, setZoom] = useState(1)
  const [notice, say] = useState('')
  const [error, fail] = useState('')
  const [busy, setBusy] = useState(false)
  const queue = useRef<Promise<unknown>>(Promise.resolve())
  const waiting = useRef(0)
  const revision = useRef(0)
  const dialog = useRef<HTMLDialogElement>(null)
  const [me, setMe] = useState<string | null>(null)
  const [visit, setVisit] = useState<Visit & { stamp: number }>()
  const [settings, setSettings] = useState(loadSettings)
  const sounds = useRef(settings)
  sounds.current = settings
  const arriving = h ? guestRooms(h).filter((r) => r.guest && r.guest.walk < r.guest.total).length : 0
  const arrivals = useRef(arriving)

  function change(next: Partial<Settings>) {
    unlock()
    const merged = { ...settings, ...next }
    saveSettings(merged)
    setSettings(merged)
  }
  useEffect(() => {
    window.addEventListener('pointerdown', unlock)
    window.addEventListener('keydown', unlock)
    return () => {
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
    }
  }, [])
  useEffect(() => music(settings), [settings.music, settings.volume])
  useEffect(() => {
    if (arriving > arrivals.current) play('bell', sounds.current)
    arrivals.current = arriving
  }, [arriving])

  async function post(url: string, body: object) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Haven': '1' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    })
    return { res, data: await res.json() }
  }
  function apply(data: { state: Hotel; revision: number }) {
    setHotel(data.state)
    setStamp(performance.now())
    revision.current = data.revision
  }
  // Requests are serialised so a tap during a background refresh is queued, not lost.
  function sync(action?: Action) {
    if (!action && waiting.current) return Promise.resolve(false)
    waiting.current++
    if (action) setBusy(true)
    const next = queue.current.then(async () => {
      try {
        const { res, data } = await post('/api/hotel', {
          revision: revision.current,
          action,
        })
        if (!data.state) throw Error(data.error || 'Could not load hotel')
        apply(data)
        setMe(data.account)
        fail('')
        if (action)
          play(
            !res.ok
              ? 'no'
              : ['serve', 'mascot', 'daily', 'tuck', 'sell', 'sellRoom'].includes(action.type)
                ? 'coin'
                : 'done',
            sounds.current,
          )
        if (!res.ok) say(data.error)
        else if (action)
          say(
            action.type === 'pickup'
              ? `Carrying ${requests[action.want].item.toLowerCase()}. Now tap the guest.`
              : (done[action.type] ?? ''),
          )
        else if (data.away?.seconds >= 60) say(`Welcome back! +${format(data.away.earned)} coins while away`)
        return res.ok
      } catch (e) {
        fail(e instanceof Error ? `${e.message} · Retrying…` : 'Connection lost · Retrying…')
        return false
      } finally {
        waiting.current--
        if (action) setBusy(false)
      }
    })
    queue.current = next
    return next
  }

  // Social calls share the queue so their hotel changes arrive in order.
  function send(body: object) {
    waiting.current++
    const next = queue.current.then(async () => {
      try {
        const { res, data } = await post('/api/social', body)
        if (!res.ok) {
          say(data.error)
          return { message: data.error as string }
        }
        if (data.state) apply(data)
        return data
      } catch {
        say('Connection lost. Try again.')
      } finally {
        waiting.current--
      }
    })
    queue.current = next
    return next
  }
  async function goVisit(username: string) {
    const data = await send({ op: 'visit', username })
    if (!data?.visit) return
    setVisit({ ...data.visit, stamp: performance.now() })
    setPanel(undefined)
    setMode(undefined)
    setSelected(undefined)
    if (data.visit.welcomed) say('First visit: you received a welcome reward!')
  }
  /** Reloads whichever hotel the new sign-in state points at. */
  function signedInOrOut() {
    revision.current = 0
    setVisit(undefined)
    setPanel(undefined)
    setMe(null)
    say('')
    void sync()
  }

  useEffect(() => {
    const refresh = () => {
      if (!document.hidden) void sync()
    }
    refresh()
    const id = setInterval(refresh, 2000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])
  useEffect(() => {
    if (!notice) return
    const id = setTimeout(() => say(''), 4500)
    return () => clearTimeout(id)
  }, [notice])
  useEffect(() => {
    if (panel) dialog.current?.showModal()
    else dialog.current?.close()
  }, [panel])
  useEffect(() => {
    const escape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || dialog.current?.open) return
      setCandidate(undefined)
      setSelected(undefined)
      if (!candidate) setMode((m) => (m && m.type !== 'build' ? { type: 'build' } : undefined))
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [candidate])

  if (!h)
    return (
      <main>
        <div className="loading">{error || 'Opening the lodge…'}</div>
      </main>
    )

  const message = error || notice
  if (visit) {
    const spots = visit.hotel.cells.map((c) => c.split(',').map(Number))
    const xs = spots.map(([x]) => x)
    const act = async (body: object) => {
      const result = await send({ ...body, username: visit.username })
      await goVisit(visit.username)
      if (result?.message) say(result.message)
    }
    return (
      <main className={settings.calm ? 'calm' : ''}>
        <header>
          <div className="brand">
            <UsersRound size={28} />
            <span>
              {visit.hotel.name}
              <small>Visiting {visit.username}</small>
            </span>
          </div>
          <button onClick={() => setVisit(undefined)}>Back home</button>
        </header>
        <section className="valley">
          <World
            key={visit.username}
            h={visit.hotel}
            stamp={visit.stamp}
            view={{
              minX: Math.min(...xs),
              maxX: Math.max(...xs),
              rows: Math.max(2, 1 + Math.max(...spots.map(([, y]) => y))),
            }}
            zoom={1}
            bays={[]}
            calm={settings.calm}
            onBay={() => {}}
            onSelect={() => {}}
            onMascot={() => {}}
          />
        </section>
        <footer>
          <div role="status" className="tip">
            {message || 'Have a look around. You cannot change a friend’s hotel.'}
          </div>
          <nav className="visit" aria-label="Visit actions">
            <button disabled={!visit.bag} onClick={() => act({ op: 'bag' })}>
              💰 {visit.bag ? 'Take the money bag' : 'Money bag taken'}
            </button>
            {visit.nap.map((id) => {
              const r = visit.hotel.rooms.find((r) => r.id === id)!
              return (
                <button key={id} onClick={() => act({ op: 'nap', room: id })}>
                  💤 Wake {r.guest!.name}
                </button>
              )
            })}
            {visit.tip && <button onClick={() => act({ op: 'tip' })}>🫙 Empty my tip jar</button>}
          </nav>
        </footer>
      </main>
    )
  }
  const next = tutorialSteps(h).find((s) => !s.done)
  const learned = tutorialSteps(h).filter((s) => s.done).length
  const moving = mode?.type === 'place' ? h.rooms.find((r) => r.id === mode.moving) : undefined
  // The server's clock decides the weather; a local override exists only to preview other skies.
  const forced = localStorage.getItem('haven-sky')?.split(',')
  const sky = {
    weather: (forced?.[0] ?? weatherAt(h.last)) as Weather,
    phase: forced?.[1] ?? phaseAt(h.last),
  }

  function enter(next?: Mode) {
    setMode(next)
    setCandidate(undefined)
    setSelected(undefined)
    setLeaving(false)
    say('')
  }
  function open(next?: Panel) {
    setPanel(next)
  }
  function design(id?: number) {
    const room = placed(h!).find((r) => r.id === id && decorable(r)) ?? placed(h!).find((r) => decorable(r))
    if (!room) return say('Place a guest room first')
    enter()
    setDesignId(room.id)
    open('Design')
  }
  function select(t?: Target) {
    setLeaving(false)
    setSelected(t)
  }
  function problem(x: number, y: number) {
    if (mode?.type === 'expand') return expandError(h!, x, y)
    if (mode?.type === 'remove') return demolishError(h!, x, y)
    if (mode?.type === 'place') return placeError(h!, mode.kind, x, y, moving)
  }
  function onBay(x: number, y: number) {
    if (!mode || mode.type === 'build') {
      const room = roomAt(h!, x, y)
      if (mode) return say('Choose what to build from the toolbar first')
      if (room) select({ type: 'room', id: room.id })
      else {
        enter({ type: 'build' })
        say('An empty bay! Choose a room to put here.')
      }
      return
    }
    const why = problem(x, y)
    if (why) {
      setCandidate(undefined)
      say(why)
    } else {
      setCandidate({ x, y })
      say('')
    }
  }
  async function confirm() {
    if (!mode || !candidate) return
    const { x, y } = candidate
    const action: Action =
      mode.type === 'expand'
        ? { type: 'expand', x, y }
        : mode.type === 'remove'
          ? { type: 'demolish', x, y }
          : mode.type === 'place' && mode.moving
            ? { type: 'move', id: mode.moving, x, y }
            : { type: 'build', kind: (mode as { kind: Kind }).kind, x, y }
    if (!(await sync(action))) return
    // The player may already have picked the next bay while this one was saving.
    setCandidate((next) => (next?.x === x && next.y === y ? undefined : next))
    if (mode.type === 'place') setMode(mode.moving ? undefined : { type: 'build' })
  }

  // The camera follows the building, with room to grow while editing.
  const xs = h.cells.map((c) => +c.split(',')[0])
  const top = Math.max(...h.cells.map((c) => +c.split(',')[1]))
  const margin = mode ? 1 : 0
  const view: View = {
    minX: Math.max(0, Math.min(...xs) - margin),
    maxX: Math.min(cols(h) - 1, Math.max(...xs) + margin),
    rows: Math.max(2, Math.min(maxFloor(h), top + (mode?.type === 'expand' ? 1 : 0)) + 1),
  }
  const bays: Bay[] = []
  if (mode && mode.type !== 'build')
    for (let x = view.minX; x <= view.maxX; x++)
      for (let y = 0; y < view.rows; y++) {
        const why = problem(x, y)
        const chosen = candidate?.x === x && candidate.y === y
        const built = h.cells.includes(`${x},${y}`)
        if (mode.type === 'expand') {
          if (built || (why && !why.startsWith('Needs '))) continue
          if (why === NO_SUPPORT) continue
          bays.push({
            x,
            y,
            state: chosen ? 'chosen' : why ? 'invalid' : 'buy',
            text: `+ ${cellCost(h, y)}`,
          })
        } else {
          if (!built) continue
          bays.push({
            x,
            y,
            state: chosen ? 'chosen' : why ? 'invalid' : 'valid',
            text: why ?? (mode.type === 'remove' ? 'Remove' : roomAt(h, x, y) ? 'Swap' : 'Place here'),
          })
        }
      }
  const preview: Room | undefined =
    mode?.type === 'place'
      ? (moving ?? {
          id: h.nextId,
          no: 0,
          kind: mode.kind,
          x: 0,
          y: 0,
          wall: 0,
          floor: 0,
          bed: 0,
          picture: 0,
          items: [null, null, null, null],
          guest: null,
          dirty: false,
          neglect: 0,
          infested: false,
          wait: 0,
          shine: 5,
          mess: 0,
          fault: 0,
          patched: false,
        })
      : undefined

  const selectedKey = !selected
    ? undefined
    : selected.type !== 'room'
      ? `${selected.type}-${selected.id}`
      : `room-${selected.id}`

  const dirty = guestRooms(h).filter((r) => r.dirty && !r.infested)
  const wanting = guestRooms(h).filter((r) => r.guest?.request)

  const act = (label: ReactNode, action: Action, disabled = false, primary = false) => (
    <button className={primary ? 'go' : ''} disabled={busy || disabled} onClick={() => sync(action)}>
      {label}
    </button>
  )
  const staffButtons = (r: Room, kind: 'clean' | 'send') => {
    const role = kind === 'clean' ? 'housekeeper' : r.guest?.request && requests[r.guest.request.kind].role
    return h.staff
      .filter((s) => s.role === role)
      .map((s) => (
        <span key={s.id}>
          {act(
            `Send ${s.name}${isBusy(s) ? ' (redirect)' : ''}`,
            {
              type: kind === 'clean' ? 'assign' : 'send',
              staff: s.id,
              id: r.id,
            },
            s.task?.room === r.id && s.task.kind === (kind === 'clean' ? 'clean' : 'deliver'),
          )}
        </span>
      ))
  }
  const manageTeam = (
    <button onClick={() => open('Team')}>
      <Users size={18} /> Team
    </button>
  )

  function inspector(t: Target): ReactNode {
    let title = ''
    let text: ReactNode
    let actions: ReactNode
    if (t.type === 'staff') {
      const s = h!.staff.find((s) => s.id === t.id)
      if (!s) return null
      const clean = s.role === 'housekeeper' ? dirty.filter((r) => roomState(h!, r) === 'Dirty') : []
      const serve = wanting.filter((r) => requests[r.guest!.request!.kind].role === s.role)
      title = `${s.name} · ${roles[s.role].title}`
      text = (
        <>
          {jobOf(h!, s)}
          <small>{roles[s.role].duties}.</small>
        </>
      )
      actions = (
        <>
          {clean.map((r) => (
            <span key={r.id}>{act(`Clean ${r.no}`, { type: 'assign', staff: s.id, id: r.id })}</span>
          ))}
          {serve.map((r) => (
            <span key={r.id}>
              {act(`Deliver to ${r.guest!.name}`, {
                type: 'send',
                staff: s.id,
                id: r.id,
              })}
            </span>
          ))}
          {manageTeam}
        </>
      )
    } else if (t.type === 'guest') {
      const r = h!.rooms.find((r) => r.id === t.id)
      const g = r?.guest
      if (!r || !g) return null
      const want = g.request && requests[g.request.kind]
      const coming = h!.staff.some((s) => s.task?.room === r.id && s.task.kind === 'deliver')
      title = `${g.vip ? '⭐ VIP ' : ''}${g.name} · ${kindName(r)}`
      const stay = kinds[r.kind].sleeps!.stay
      const visiting = g.visit && h!.rooms.find((o) => o.id === g.visit!.room)
      text = (
        <>
          {g.walk < g.total
            ? `Coming in from the street (${g.total - g.walk}s).`
            : want
              ? `“${lines[g.request!.kind]}” ${want.icon} waits ${g.request!.left}s${g.request!.kind === 'basket' ? ` · bonus ${VIP_BONUS} coins` : ''}`
              : visiting
                ? `Enjoying the ${kinds[visiting.kind].name.toLowerCase()} for ${g.visit!.left}s.`
                : asleep(r)
                  ? 'Dozing… tuck them in for a little thank-you.'
                  : `${g.mood > 0 ? 'Delighted' : g.mood < 0 ? 'A bit grumpy' : 'Relaxing'}. Checks out in ${stay - g.t}s, paying ${stayPay(h!, r)}.`}
          {g.request && <small>{coverage(h!, r)}.</small>}
          {g.wish && !g.wished && (
            <small>
              Wishes for a {kinds[g.wish].name.toLowerCase()}
              {placed(h!, g.wish).length ? ' and hopes to get a turn.' : ' — you don’t have one yet.'}
            </small>
          )}
          {g.wished && <small>Loved finding a {kinds[g.wish!].name.toLowerCase()} here.</small>}
          {g.complaint && (
            <small className="warn">
              “{g.complaint.text}” — {g.complaint.left}s to answer
            </small>
          )}
          {typeOf(g) && g.walk >= g.total && <Preferences h={h!} r={r} />}
        </>
      )
      actions = (
        <>
          {g.complaint && (
            <>
              {act('Apologise', { type: 'complaint', id: r.id, how: 'apologise' }, false, true)}
              {act('Comp the night', { type: 'complaint', id: r.id, how: 'comp' })}
              {act('Move rooms', { type: 'complaint', id: r.id, how: 'move' })}
            </>
          )}
          {asleep(r) && !g.tucked && act('Tuck in', { type: 'tuck', id: r.id }, false, true)}
          {g.request &&
            (h!.carry === g.request.kind
              ? act(
                  `Hand over ${want!.item.toLowerCase()} (+${15 + (g.request.kind === 'basket' ? VIP_BONUS : 0)})`,
                  { type: 'serve', id: r.id },
                  false,
                  true,
                )
              : act(
                  `1. Fetch from ${kinds[want!.from].name.toLowerCase()}`,
                  { type: 'pickup', want: g.request.kind },
                  !placed(h!, want!.from).length,
                  true,
                ))}
          {g.request && !coming && staffButtons(r, 'send')}
          <button onClick={() => select({ type: 'room', id: r.id })}>
            <BedDouble size={18} /> Room
          </button>
        </>
      )
    } else {
      const r = h!.rooms.find((r) => r.id === t.id)
      if (!r || r.y < 0) return null
      title = kindName(r)
      const facility = kinds[r.kind].facility
      text = sleeps(r) ? (
        <>
          {roomState(h!, r)} · appeal {appeal(r)}/{meter(r)} · pays {stayPay(h!, r)} for a{' '}
          {kinds[r.kind].sleeps!.stay}s stay
          {r.infested && <small>Guests can’t use it until pest control visits.</small>}
          {!!r.fault && <small className="warn">The radiator is broken: comfort and luxury suffer.</small>}
          <RoomQualities h={h!} r={r} />
        </>
      ) : facility ? (
        <>
          {facility.blurb}. {load(h!, r.id)}/{facility.capacity} in use · {facility.price} coins a visit.
          <small>
            {temps(h!).includes(r)
              ? 'A temporary covers it, which raises shift costs.'
              : `Run by your ${roles[facility.role as Role].title.toLowerCase()}.`}
          </small>
        </>
      ) : r.kind === 'lobby' ? (
        'New guests walk from here, so nearby rooms fill sooner.'
      ) : r.kind === 'housekeeping' ? (
        'Staff start here. Closer rooms are cleaned sooner.'
      ) : r.kind === 'office' ? (
        'Choose your team’s uniform at the Front desk.'
      ) : (
        `Appeal ${appeal(r)}. Lounges give every guest +${loungeBonus(h!)} mood.`
      )
      actions = (
        <>
          {!!r.fault && (
            <>
              {act(
                `Quick patch · ${PATCH_COST}`,
                { type: 'fix', id: r.id, how: 'patch' },
                h!.cash < PATCH_COST,
              )}
              {act(
                `Proper repair · ${REPAIR_COST}`,
                { type: 'fix', id: r.id, how: 'repair' },
                h!.cash < REPAIR_COST,
                true,
              )}
            </>
          )}
          {r.infested &&
            act(
              `Call pest control · ${Math.min(PEST_COST, h!.cash)}`,
              { type: 'pest', id: r.id },
              false,
              true,
            )}
          {r.dirty && !r.infested && (
            <>
              {act(
                <>
                  <Sparkles size={18} /> Clean it myself
                </>,
                { type: 'clean', id: r.id },
                false,
                true,
              )}
              {staffButtons(r, 'clean')}
            </>
          )}
          {r.guest && (
            <button onClick={() => select({ type: 'guest', id: r.id })}>Meet {r.guest.name}</button>
          )}
          {r.kind === 'lobby' && (
            <>
              {act(
                <>
                  <Bell size={18} /> Ring welcome bell
                  {h!.welcomeWait ? ` (${h!.welcomeWait}s)` : ''}
                </>,
                { type: 'welcome' },
                h!.welcomeWait > 0,
                true,
              )}
              {wanting.some((o) => o.guest!.request!.kind === 'basket') &&
                act(
                  'Take the VIP welcome basket',
                  { type: 'pickup', want: 'basket' },
                  h!.carry === 'basket',
                  true,
                )}
              {act('Take a trail map', { type: 'pickup', want: 'map' }, h!.carry === 'map')}
            </>
          )}
          {(r.kind === 'cafe' || !!r.fault) && (
            <button
              onClick={() => {
                setTab('Play')
                open('Hub')
              }}
            >
              {r.fault ? '🔧 Fix it by hand' : '☕ Make a coffee order'}
            </button>
          )}
          {r.kind === 'cafe' && (
            <>
              {act('Take a snack tray', { type: 'pickup', want: 'snack' }, h!.carry === 'snack', true)}
              {act(
                `Treat all guests · ${TREAT_COST}${h!.treatWait ? ` (${h!.treatWait}s)` : ''}`,
                { type: 'treats' },
                h!.treatWait > 0 || h!.cash < TREAT_COST,
              )}
            </>
          )}
          {r.kind === 'housekeeping' &&
            act('Take fresh towels', { type: 'pickup', want: 'towels' }, h!.carry === 'towels', true)}
          {r.kind === 'office' && <button onClick={() => open('Front desk')}>Choose uniforms</button>}
          {(['lobby', 'cafe', 'housekeeping'].includes(r.kind) || facility) && manageTeam}
          {decorable(r) && (
            <button onClick={() => design(r.id)}>
              <Brush size={18} /> Design
            </button>
          )}
          <button onClick={() => enter({ type: 'place', kind: r.kind, moving: r.id })}>
            <Move size={18} /> Move
          </button>
          {r.kind !== 'lobby' &&
            (leaving ? (
              act(`Yes, pack it (${r.guest!.name} leaves unpaid)`, {
                type: 'store',
                id: r.id,
              })
            ) : (
              <button
                disabled={busy}
                onClick={() => (r.guest ? setLeaving(true) : sync({ type: 'store', id: r.id }))}
              >
                <Package size={18} /> Store
              </button>
            ))}
        </>
      )
    }
    return (
      <aside className="card" aria-label="Details">
        <div className="title">
          <h3>{title}</h3>
          <button aria-label="Close details" onClick={() => select()}>
            <X size={18} />
          </button>
        </div>
        <p>{text}</p>
        <div className="actions">{actions}</div>
      </aside>
    )
  }

  const card = selected && !mode ? inspector(selected) : null
  const chosenName =
    mode?.type === 'expand'
      ? 'Build a bay'
      : mode?.type === 'remove'
        ? 'Remove this bay'
        : mode?.type === 'place'
          ? moving
            ? `Move ${kindName(moving)}`
            : `Build ${kinds[mode.kind].name}`
          : ''
  const price =
    candidate && mode?.type === 'expand'
      ? cellCost(h, candidate.y)
      : mode?.type === 'place' && !moving
        ? roomCost(h, mode.kind)
        : 0

  return (
    <main className={`at-${h.location} ${settings.calm ? 'calm' : ''}`}>
      <header>
        <button className="brand" aria-label="Front desk" onClick={() => open('Front desk')}>
          <MountainSnow size={34} />
          <span>
            {h.name}
            <small>{locations[h.location].name}</small>
          </span>
        </button>
        <div className="stats">
          <button
            className={h.shift ? '' : 'closed'}
            aria-label={h.shift ? `Open for ${duration(h.shift)}` : 'Closed, pay for a shift'}
            onClick={() => open('Front desk')}
          >
            <Clock size={18} />
            {h.shift ? duration(h.shift) : 'Closed'}
          </button>
          <button aria-label={`${format(h.cash)} coins, open ledger`} onClick={() => open('Ledger')}>
            <Coins n={h.cash} />
          </button>
          <button
            aria-label={`${stars(h)} star reputation, level ${level(h)}, open goals`}
            onClick={() => open('Goals')}
          >
            <Star size={19} className="gold" />
            {stars(h)}
            <small>
              Lv {level(h)}
              <i className="xp">
                <u
                  style={{
                    width: `${nextLevelXp(h) ? (h.xp * 100) / nextLevelXp(h)! : 100}%`,
                  }}
                />
              </i>
            </small>
          </button>
          <button aria-label="Hub" onClick={() => open('Hub')}>
            <Compass />
          </button>
          <button aria-label="Friends" onClick={() => open('Friends')}>
            <UsersRound />
          </button>
          <button aria-label="Settings" onClick={() => open('Settings')}>
            <Gear />
          </button>
          <button aria-label="How to play" onClick={() => open('How to play')}>
            <CircleHelp />
          </button>
        </div>
      </header>
      <section
        className={`valley ${sky.phase} ${sky.weather}`}
        data-weather={sky.weather}
        data-phase={sky.phase}
      >
        <div className="weather" aria-hidden="true" />
        <div className="forecast" role="note" aria-label="Weather">
          {{ clear: '☀️', cloudy: '☁️', rain: '🌧️', snow: '❄️', fog: '🌫️' }[sky.weather]} {sky.weather} ·{' '}
          {sky.phase}
        </div>
        <World
          sky={sky}
          key={`${me ?? ''}-${h.location}`}
          calm={settings.calm}
          h={h}
          stamp={stamp}
          view={view}
          zoom={zoom}
          bays={bays}
          ghost={
            preview && candidate
              ? { ...candidate, room: preview }
              : preview && { x: -1, y: -1, room: preview }
          }
          selected={selectedKey}
          onBay={onBay}
          onSelect={select}
          onMascot={() => sync({ type: 'mascot' })}
        />
        <div className="zoom">
          <button aria-label="Zoom in" disabled={zoom >= 2.5} onClick={() => setZoom(zoom + 0.5)}>
            <ZoomIn size={20} />
          </button>
          <button aria-label="Zoom out" disabled={zoom <= 1} onClick={() => setZoom(zoom - 0.5)}>
            <ZoomOut size={20} />
          </button>
        </div>
      </section>
      <footer>
        {card}
        {h.tutorial === 0 && !mode && !card && (
          <aside className="coach" aria-label="Getting started">
            <span>
              <b>
                Getting started {learned}/{tutorialSteps(h).length}
              </b>
              {next?.text ?? 'All done! Your welcome bonus is ready.'}
            </span>
            {!next && (
              <button
                className="go"
                disabled={busy}
                onClick={() => sync({ type: 'tutorial', choice: 'claim' })}
              >
                {h.tutorialPaid ? 'Finish' : `Claim ${TUTORIAL_REWARD}`}
              </button>
            )}
            <button disabled={busy} onClick={() => sync({ type: 'tutorial', choice: 'skip' })}>
              Skip
            </button>
          </aside>
        )}
        {!mode && !card && (
          <div className="alerts">
            {(h.offer || h.booking || h.eventResult) && (
              <button
                onClick={() => {
                  setTab('Events')
                  open('Hub')
                }}
              >
                {h.offer
                  ? `🎟️ Booking request: ${eventById(h.offer.id).name}`
                  : h.booking
                    ? `🎟️ Preparing ${eventById(h.booking.id).name}`
                    : `🎟️ ${h.eventResult!.name}: result`}
              </button>
            )}
            {guestRooms(h)
              .filter((r) => r.fault)
              .map((r) => (
                <button key={`fault-${r.id}`} onClick={() => select({ type: 'room', id: r.id })}>
                  🔧 Room {r.no} needs a repair
                </button>
              ))}
            {guestRooms(h)
              .filter((r) => r.guest?.complaint)
              .map((r) => (
                <button key={`complaint-${r.id}`} onClick={() => select({ type: 'guest', id: r.id })}>
                  💢 {r.guest!.name} has a complaint
                </button>
              ))}
          </div>
        )}
        <div role="status" className="tip">
          {message ||
            (h.carry
              ? `${requests[h.carry].icon} Carrying ${requests[h.carry].item.toLowerCase()}`
              : mode
                ? mode.type === 'build'
                  ? 'Shape your lodge: add bays, then fill them'
                  : mode.type === 'expand'
                    ? 'Tap a + bay to grow up or sideways'
                    : mode.type === 'remove'
                      ? 'Tap an empty bay to remove it'
                      : 'Tap a highlighted bay to preview'
                : !h.shift
                  ? 'Closed: pay for a shift at the Front desk to welcome guests'
                  : guestRooms(h).some((r) => r.infested)
                    ? '🪳 Pests! Tap the room to call pest control'
                    : guestRooms(h).some((r) => r.guest?.vip && r.guest.walk < r.guest.total)
                      ? '⭐ A VIP is arriving from the street!'
                      : wanting.some((r) => r.guest!.vip)
                        ? '⭐ Your VIP has a special request'
                        : wanting.length
                          ? waitingList(h).length
                            ? `${waitingList(h).length} request${waitingList(h).length > 1 ? 's' : ''} waiting for help`
                            : 'Your team is on it'
                          : h.mascot
                            ? '🐿️ Sprig is climbing! The higher the catch, the bigger the reward'
                            : 'Tap a room or a person')}
        </div>
        {candidate && mode ? (
          <div className="confirm">
            <span>
              {chosenName}
              {price ? ` · ${price} coins` : ''}
            </span>
            <button onClick={() => setCandidate(undefined)}>Cancel</button>
            <button className="go" disabled={busy} onClick={confirm}>
              <Check size={18} /> Confirm
            </button>
          </div>
        ) : null}
        {mode ? (
          <nav className="tools" aria-label="Build tools">
            <button className={mode.type === 'expand' ? 'on' : ''} onClick={() => enter({ type: 'expand' })}>
              <Plus size={22} />
              Add bay
            </button>
            <button className={mode.type === 'remove' ? 'on' : ''} onClick={() => enter({ type: 'remove' })}>
              <Trash2 size={22} />
              Remove
            </button>
            {(Object.keys(kinds) as Kind[])
              .filter((kind) => kind !== 'lobby')
              .map((kind) => (
                <button
                  key={kind}
                  className={mode.type === 'place' && mode.kind === kind && !mode.moving ? 'on' : ''}
                  disabled={level(h) < kinds[kind].level}
                  onClick={() => enter({ type: 'place', kind })}
                >
                  {kinds[kind].name}
                  <small>
                    {level(h) < kinds[kind].level
                      ? `Level ${kinds[kind].level}`
                      : `${roomCost(h, kind)} coins${
                          widthOf(kind) * heightOf(kind) > 1
                            ? ` · ${widthOf(kind) * heightOf(kind)} bays`
                            : ''
                        }${heightOf(kind) > 1 ? ', 2 floors' : ''}`}
                  </small>
                </button>
              ))}
            <button className="done" onClick={() => enter()}>
              <X size={22} />
              Done
            </button>
          </nav>
        ) : (
          <nav>
            <button onClick={() => enter({ type: 'build' })}>
              <Hammer size={26} />
              Build
            </button>
            <button onClick={() => design(selected?.type === 'staff' ? undefined : selected?.id)}>
              <Armchair size={26} />
              Design
            </button>
            <button onClick={() => open('Rooms')}>
              <BedDouble size={26} />
              Rooms
            </button>
            <button onClick={() => open('Team')}>
              <Users size={26} />
              Team
            </button>
            <button onClick={() => open('Goals')}>
              <Flag size={26} />
              Goals
            </button>
            <button onClick={() => open('Ledger')}>
              <ChartNoAxesCombined size={26} />
              Ledger
            </button>
          </nav>
        )}
      </footer>
      <dialog
        ref={dialog}
        onClose={() => {
          // A close event can arrive late, after the next panel has already opened.
          if (!dialog.current?.open) open()
        }}
        onClick={(e) => {
          if (e.target === dialog.current) open()
        }}
      >
        <article>
          <div className="title">
            <h2>{panel}</h2>
            <button aria-label="Close" onClick={() => open()}>
              <X />
            </button>
          </div>
          {panel === 'Design' && (
            <Designer h={h} id={designId} choose={setDesignId} busy={busy} sync={sync} />
          )}
          {panel === 'Rooms' && (
            <>
              <p>
                {h.cells.length} of {blocks(h)} building blocks used. Stored rooms keep their design.
              </p>
              {h.rooms
                .filter((r) => r.y < 0)
                .map((r) => (
                  <div key={r.id} className="row stored">
                    <Package /> {kindName(r)}
                    <button
                      aria-label={`Place stored ${kindName(r)}`}
                      onClick={() => {
                        open()
                        enter({ type: 'place', kind: r.kind, moving: r.id })
                      }}
                    >
                      Place
                    </button>
                    <SellButton
                      label={`Sell ${kindName(r)}`}
                      price={Math.floor(kinds[r.kind].cost * ROOM_RESALE)}
                      disabled={busy}
                      sell={() => sync({ type: 'sellRoom', id: r.id })}
                    />
                  </div>
                ))}
              <Inventory h={h} busy={busy} sync={sync} />
              {placed(h)
                .sort((a, b) => b.y - a.y || a.x - b.x)
                .map((r) => (
                  <button
                    key={r.id}
                    className="row"
                    onClick={() => {
                      open()
                      enter()
                      select({ type: 'room', id: r.id })
                    }}
                  >
                    <BedDouble />
                    {kindName(r)}
                    <span>
                      Floor {r.y + 1} · {roomState(h, r)}
                    </span>
                  </button>
                ))}
            </>
          )}
          {panel === 'Hub' && (
            <Hub h={h} busy={busy} sync={sync} tab={tab} choose={setTab} me={me} send={send} />
          )}
          {panel === 'Front desk' && <FrontDesk h={h} busy={busy} sync={sync} />}
          {panel === 'Friends' && (
            <Friends h={h} me={me} send={send} changed={signedInOrOut} visit={goVisit} />
          )}
          {panel === 'Settings' && (
            <>
              <section className="role" aria-label="Sound">
                <h3>Sound</h3>
                <label>
                  <input
                    type="checkbox"
                    checked={settings.sound}
                    onChange={(e) => change({ sound: e.target.checked })}
                  />{' '}
                  Sound effects
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={settings.music}
                    onChange={(e) => change({ music: e.target.checked })}
                  />{' '}
                  Lodge music
                </label>
                <label>
                  Volume
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.1}
                    value={settings.volume}
                    onChange={(e) => change({ volume: +e.target.value })}
                  />
                </label>
                <button onClick={() => (unlock(), play('bell', settings))}>Test sound</button>
              </section>
              <section className="role" aria-label="Graphics">
                <h3>Graphics</h3>
                <label>
                  <input
                    type="checkbox"
                    checked={settings.calm}
                    onChange={(e) => change({ calm: e.target.checked })}
                  />{' '}
                  Low detail: less motion and a lower frame rate
                </label>
              </section>
              <button
                disabled={busy}
                onClick={() => {
                  open()
                  void sync({ type: 'tutorial', choice: 'replay' })
                }}
              >
                Replay the introduction
              </button>
            </>
          )}
          {panel === 'Team' && <Team h={h} busy={busy} sync={sync} />}
          {panel === 'Goals' && <Goals h={h} />}
          {panel === 'Ledger' && (
            <>
              <p>Lifetime · {format(h.stays)} stays</p>
              {Object.entries({
                'Starting coins': 1250,
                Rooms: h.lodging,
                'Facilities & breakfasts': h.cafe,
                'Request tips': h.tips,
                'Gifts & surprises': h.gifts,
                'Sales from storage': h.sold,
                Wages: -h.wages,
                'Opening shifts': -h.shiftSpend,
                'Building, design & pests': -h.purchases,
                'Transfers between hotels': h.transfers,
                'From hotel managers': h.empire,
              }).map(([k, v]) => (
                <div className="row" key={k}>
                  {k}
                  <span>{format(v)}</span>
                </div>
              ))}
              <h3>
                Balance <Coins n={h.cash} />
              </h3>
            </>
          )}
          {panel === 'How to play' && (
            <>
              <p>
                <b>Build</b> to add bays up or sideways, then fill them with rooms. Your level limits how many
                bays you own. Suites and big facilities need two bays side by side; lofts and penthouses rise
                through two floors.
              </p>
              <p>
                <b>Design</b> rooms with beds, wall pieces, finishes and furniture. A full value meter earns
                the best rate and lifts your stars. Sell spare pieces from storage.
              </p>
              <p>
                <b>Guests</b> ask for towels, snacks or maps and wish for facilities. Your team helps, or get
                there first for a bigger tip. Tuck in dozing guests.
              </p>
              <p>
                <b>Shifts:</b> the hotel earns while open. Pay at the Front desk; longer shifts cost more per
                hour. Dirty rooms left too long get pests.
              </p>
              <p>
                <b>Sprig</b> the squirrel sometimes climbs your wall. Tap before he gets away; the higher he
                is, the more he drops.
              </p>
              <p>
                <b>The compass</b> opens your Hub: travelers and their tastes, group bookings, staff training,
                hotel identity and design challenges, rates and reports, small jobs, your collection, design
                contests and your other hotels. All of it is optional.
              </p>
              <p>
                Saves are tied to this browser’s cookie. Create an account under <b>Friends</b> to sign in
                elsewhere, visit, gift and work for each other.
              </p>
              <button className="primary" onClick={() => open()}>
                <Check /> Got it
              </button>
            </>
          )}
          {message && <p role="status">{message}</p>}
        </article>
      </dialog>
    </main>
  )
}

function SellButton({
  label,
  price,
  disabled,
  sell,
}: {
  label: string
  price: number
  disabled: boolean
  sell: () => void
}) {
  const [sure, setSure] = useState(false)
  return (
    <button aria-label={label} disabled={disabled} onClick={() => (sure ? sell() : setSure(true))}>
      {sure ? 'Confirm sale' : 'Sell'} <Coins n={price} />
    </button>
  )
}

function Inventory({ h, busy, sync }: { h: Hotel; busy: boolean; sync: (a: Action) => Promise<boolean> }) {
  const lists = [
    { list: 'furniture', items: furniture, stock: h.stock, icon: itemIcon },
    { list: 'bed', items: beds, stock: h.bedStock, icon: bedIcon },
    {
      list: 'picture',
      items: pictures,
      stock: h.pictureStock,
      icon: pictureIcon,
    },
  ] as const
  const owned = lists.flatMap(({ list, items, stock, icon }) =>
    items.map((item, i) => ({ list, item, i, count: stock[i] ?? 0, icon })).filter((o) => o.count),
  )
  if (!owned.length) return null
  return (
    <section className="role" aria-label="Stored items">
      <h3>Stored items</h3>
      <small>Reuse them for free in Design, or sell them for {RESALE * 100}% of the price.</small>
      {owned.map(({ list, item, i, count, icon }) => (
        <div key={`${list}-${i}`} className="row">
          <img src={icon(i)} alt="" /> {item.name} ×{count}
          {item.cost > 0 && (
            <SellButton
              label={`Sell ${item.name}`}
              price={Math.floor(item.cost * RESALE)}
              disabled={busy}
              sell={() => sync({ type: 'sell', list, item: i })}
            />
          )}
        </div>
      ))}
    </section>
  )
}

function FrontDesk({ h, busy, sync }: { h: Hotel; busy: boolean; sync: (a: Action) => Promise<boolean> }) {
  const [name, setName] = useState(h.name)
  const today = Math.floor(h.last / 86_400_000)
  const streak = h.daily.day === today ? h.daily.streak : h.daily.day === today - 1 ? h.daily.streak + 1 : 1
  return (
    <>
      <section className="role" aria-label="Opening hours">
        <h3>Opening hours</h3>
        <p>
          {h.shift
            ? `Open for another ${duration(h.shift)}.`
            : 'Closed. No new guests arrive and your team is off duty.'}
        </p>
        <div className="actions">
          {SHIFTS.map((s) => (
            <button
              key={s.hours}
              disabled={busy || !!openError(h, s.hours)}
              title={openError(h, s.hours)}
              onClick={() => sync({ type: 'open', hours: s.hours })}
            >
              Open {s.hours}h <Coins n={shiftCost(h, s.hours)} />
            </button>
          ))}
          {!openError(h, 0) && (
            <button className="go" disabled={busy} onClick={() => sync({ type: 'open', hours: 0 })}>
              Free 15 minute shift
            </button>
          )}
        </div>
        <small>
          Longer shifts cost more per hour. Hired facility workers lower the price. Up to 48 hours ahead.
        </small>
      </section>
      <section className="role" aria-label="Daily gift">
        <h3>Daily gift</h3>
        <p>
          Day {streak} · {100 + 50 * Math.min(streak - 1, 6)} coins. Come back each day to grow it, up to a
          week.
        </p>
        <button
          className="primary"
          disabled={busy || h.daily.day >= today}
          onClick={() => sync({ type: 'daily' })}
        >
          {h.daily.day >= today ? 'Collected today' : 'Collect gift'}
        </button>
      </section>
      <section className="role" aria-label="Hotel sign">
        <h3>Hotel name</h3>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void sync({ type: 'rename', name })
          }}
        >
          <input
            aria-label="Hotel name"
            maxLength={18}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button disabled={busy || name.trim() === h.name}>Rename</button>
        </form>
      </section>
      <section className="role" aria-label="Staff uniforms">
        <h3>Staff uniforms</h3>
        {placed(h, 'office').length ? (
          <div className="actions">
            {uniforms.map((u, i) => (
              <button
                key={u.name}
                className={h.uniform === i ? 'go' : ''}
                disabled={busy}
                onClick={() => sync({ type: 'uniform', style: i })}
              >
                <i style={{ background: u.color }} /> {u.name}
              </button>
            ))}
          </div>
        ) : (
          <small>Build a Manager’s office (level 2) to choose uniforms.</small>
        )}
      </section>
      <div className="balance">
        Available <Coins n={h.cash} />
      </div>
    </>
  )
}

function Designer({
  h,
  id,
  choose,
  busy,
  sync,
}: {
  h: Hotel
  id: number
  choose: (id: number) => void
  busy: boolean
  sync: (a: Action) => Promise<boolean>
}) {
  const [tab, setTab] = useState<'Furniture' | 'Beds' | 'Wall decor' | 'Walls' | 'Floors'>('Furniture')
  const [item, pick] = useState<number>()
  const [from, setFrom] = useState<number>()
  const [draft, setDraft] = useState<Draft>()
  const r = placed(h).find((r) => r.id === id)
  if (!r) return <p>This room is in storage.</p>
  const clear = () => {
    pick(undefined)
    setFrom(undefined)
    setDraft(undefined)
  }
  const preview: Room = !draft
    ? r
    : draft.type === 'finish'
      ? { ...r, [draft.surface]: draft.style }
      : draft.type === 'furnish'
        ? {
            ...r,
            items: r.items.map((v, i) => (i === draft.spot ? draft.item : v)),
          }
        : { ...r, [draft.type]: draft.style }
  const cost = !draft
    ? 0
    : draft.type === 'furnish'
      ? h.stock[draft.item]
        ? 0
        : priceOf(h, draft.item)
      : draft.type === 'bed'
        ? !draft.style || h.bedStock[draft.style]
          ? 0
          : beds[draft.style].cost
        : draft.type === 'picture'
          ? !draft.style || h.pictureStock[draft.style]
            ? 0
            : pictures[draft.style].cost
          : h.owned[draft.surface].includes(draft.style)
            ? 0
            : (draft.surface === 'wall' ? walls : floors)[draft.style].cost
  const width = roomWidth(r.kind),
    height = roomHeight(r.kind)

  async function tapSpot(spot: number) {
    const current = r!.items[spot]
    if (from !== undefined) {
      if (from !== spot) await sync({ type: 'shift', id, from, to: spot })
      setFrom(undefined)
    } else if (current !== null) {
      clear()
      setFrom(spot)
    } else if (item !== undefined) setDraft({ type: 'furnish', spot, item })
  }

  const pieceList = (part: 'bed' | 'picture') => {
    const catalogue = part === 'bed' ? beds : pictures
    const stock = part === 'bed' ? h.bedStock : h.pictureStock
    const icon = part === 'bed' ? bedIcon : pictureIcon
    return catalogue.map((c, i) => {
      const free = !i || stock[i] > 0
      const season = part === 'picture' ? pictures[i].season : undefined
      const away = !free && r![part] !== i && season !== undefined && season !== week(h) % 4
      const locked = away || (!free && r![part] !== i && level(h) < c.level)
      return (
        <button
          key={c.name}
          className={(draft?.type === part ? draft.style : r![part]) === i ? 'active' : ''}
          disabled={locked}
          onClick={() => {
            clear()
            if (r![part] !== i) setDraft({ type: part, style: i })
          }}
        >
          <img src={icon(i)} alt="" />
          {c.name}
          <small>
            +{c.appeal} appeal ·{' '}
            {r![part] === i
              ? 'In use'
              : away
                ? 'Limited: another week'
                : locked
                  ? `Level ${c.level}`
                  : stock[i]
                    ? `Stored ×${stock[i]}`
                    : i
                      ? `${c.cost} coins${season === undefined ? '' : ' · this week only'}`
                      : 'Free'}
          </small>
          <small>{styleNote((part === 'bed' ? bedStyle : pictureStyle)[i])}</small>
        </button>
      )
    })
  }

  return (
    <>
      <div className="tabs">
        {placed(h)
          .filter(decorable)
          .map((o) => (
            <button
              key={o.id}
              className={o.id === id ? 'active' : ''}
              onClick={() => {
                clear()
                choose(o.id)
              }}
            >
              {kindName(o)}
            </button>
          ))}
      </div>
      <div
        className="preview"
        style={height > 160 ? { maxWidth: `${(40 * width) / height}vh`, marginInline: 'auto' } : undefined}
      >
        <img
          src={roomPreview({ ...preview, dirty: false, infested: false })}
          alt={`Preview of ${kindName(r)}`}
        />
        {r.items.map((v, spot) => {
          const drafted = draft?.type === 'furnish' && draft.spot === spot
          return (
            <button
              key={spot}
              aria-label={`Spot ${spot + 1}, ${v === null ? 'empty' : furniture[v].name}`}
              className={`${v === null && !drafted ? 'free' : ''} ${from === spot || drafted ? 'active' : ''}`}
              style={{
                left: `${(spotX[spot] * 100) / width}%`,
                top: `${((spotY - 76 + height - 160) * 100) / height}%`,
                width: `${3900 / width}%`,
                height: `${7600 / height}%`,
              }}
              onClick={() => tapSpot(spot)}
            >
              {v === null ? (drafted ? '' : '+') : from === spot ? '✥' : ''}
            </button>
          )
        })}
      </div>
      <div className="slot">
        {from !== undefined && r.items[from] !== null ? (
          <div className="confirm">
            <span>Tap a new spot, or</span>
            <button onClick={() => setFrom(undefined)}>Cancel</button>
            <button
              className="go"
              disabled={busy}
              onClick={async () => {
                await sync({ type: 'unfurnish', id, spot: from })
                setFrom(undefined)
              }}
            >
              <Package size={18} /> Store item
            </button>
          </div>
        ) : draft ? (
          <div className="confirm">
            <span>
              Appeal {appeal(preview)} · {cost ? `${cost} coins` : 'Already owned'}
            </span>
            <button onClick={() => setDraft(undefined)}>Cancel</button>
            <button
              className="go"
              disabled={busy || cost > h.cash}
              onClick={async () => {
                const applied = draft
                if (!(await sync({ ...applied, id }))) return
                // Keep any preview picked while this one was saving.
                setDraft((next) => (next === applied ? undefined : next))
              }}
            >
              <Check size={18} /> {draft.type === 'furnish' ? 'Place' : 'Apply'}
            </button>
          </div>
        ) : (
          <p className="hint">
            Value meter {appeal(r)}/{meter(r)}
            <i className="meter">
              <u style={{ width: `${fill(r) * 100}%` }} />
            </i>
            {item !== undefined
              ? 'Tap a + spot to preview it.'
              : 'Pick a style, or tap furniture to move it.'}
          </p>
        )}
      </div>
      <RoomQualities h={h} r={preview} />
      <small>
        {themeOf(preview).theme
          ? `${themeOf(preview).theme} theme (${themeOf(preview).pieces} pieces)`
          : 'No theme yet: three pieces of one theme make one'}
      </small>
      <div className="tabs">
        {(['Furniture', 'Beds', 'Wall decor', 'Walls', 'Floors'] as const)
          .filter((t) => t !== 'Beds' || sleeps(r))
          .map((t) => (
            <button
              key={t}
              className={tab === t ? 'active' : ''}
              onClick={() => {
                clear()
                setTab(t)
              }}
            >
              {t}
            </button>
          ))}
      </div>
      <div className="catalog">
        {tab === 'Beds' && sleeps(r)
          ? pieceList('bed')
          : tab === 'Wall decor'
            ? pieceList('picture')
            : tab === 'Furniture' || tab === 'Beds'
              ? furniture.map((f, i) => {
                  // Earned pieces only appear once you own one.
                  if ('reward' in f && !h.stock[i]) return null
                  const locked = !h.stock[i] && level(h) < f.level
                  return (
                    <button
                      key={f.name}
                      className={item === i ? 'active' : ''}
                      disabled={locked}
                      onClick={() => {
                        clear()
                        pick(i)
                      }}
                    >
                      <img src={itemIcon(i)} alt="" />
                      {f.name}
                      <small>
                        +{f.appeal} appeal ·{' '}
                        {locked
                          ? `Level ${f.level}`
                          : h.stock[i]
                            ? `Stored ×${h.stock[i]}`
                            : `${priceOf(h, i)} coins${i === featured(h) ? ' · featured this week' : ''}`}
                      </small>
                      <small>{styleNote(furnitureStyle[i])}</small>
                    </button>
                  )
                })
              : (tab === 'Walls' ? walls : floors).map((s, i) => {
                  const surface = tab === 'Walls' ? 'wall' : 'floor'
                  const owned = h.owned[surface].includes(i)
                  const locked = !owned && level(h) < s.level
                  return (
                    <button
                      key={s.name}
                      className={(draft?.type === 'finish' ? draft.style : r[surface]) === i ? 'active' : ''}
                      disabled={locked}
                      onClick={() => {
                        clear()
                        if (r[surface] !== i) setDraft({ type: 'finish', surface, style: i })
                      }}
                    >
                      <img src={surfaceIcon(surface, i)} alt="" />
                      {s.name}
                      <small>
                        +{s.appeal} appeal ·{' '}
                        {locked ? `Level ${s.level}` : owned ? 'Owned' : `${s.cost} coins`}
                      </small>
                      <small>{styleNote((tab === 'Walls' ? wallStyle : floorStyle)[i])}</small>
                    </button>
                  )
                })}
      </div>
      <div className="balance">
        Available <Coins n={h.cash} />
      </div>
    </>
  )
}

function jobOf(h: Hotel, s: Staff) {
  const task = s.task
  if (!task)
    return !h.shift
      ? 'Off duty until the hotel opens.'
      : ['housekeeper', 'server', 'concierge'].includes(s.role)
        ? 'Ready at their post.'
        : `Looking after the ${kinds[roles[s.role].base].name.toLowerCase()}.`
  const room = h.rooms.find((r) => r.id === task.room)!
  if (task.kind === 'return') return 'Heading back to their post.'
  if (task.kind === 'clean')
    return task.t < task.travel ? `Walking to clean room ${room.no}.` : `Scrubbing room ${room.no}.`
  const item = requests[task.want!].item.toLowerCase()
  if (task.t < task.pickup!) return `Collecting ${item} for ${task.guest}.`
  return task.t < task.travel
    ? `Taking ${item} to ${task.guest} in room ${room.no}.`
    : `Handing ${item} to ${task.guest}.`
}

function Team({ h, busy: saving, sync }: { h: Hotel; busy: boolean; sync: (a: Action) => Promise<boolean> }) {
  const waiting = waitingList(h)
  const shown = (Object.keys(roles) as Role[]).filter(
    (role) =>
      ['housekeeper', 'server', 'concierge'].includes(role) ||
      placed(h, roles[role].base).length ||
      h.staff.some((s) => s.role === role),
  )
  return (
    <>
      <p>Free workers take requests that match their job, VIPs first, then the most urgent.</p>
      {h.helpers.length > 0 && (
        <p>
          Friends on staff:{' '}
          {h.helpers.map((o) => `${o.name} (${roles[o.role].title.toLowerCase()})`).join(', ')}.
        </p>
      )}
      {waiting.length > 0 && (
        <div className="needs">
          <b>Waiting</b>
          {waiting.map((r) => (
            <div key={r.id}>
              {requests[r.guest!.request!.kind].icon} Room {r.no} · {requests[r.guest!.request!.kind].item} ·{' '}
              {r.guest!.request!.left}s<small>{coverage(h, r)}</small>
            </div>
          ))}
        </div>
      )}
      {shown.map((role) => {
        const { title, duties, cost } = roles[role]
        const team = h.staff.filter((s) => s.role === role)
        const why = hireError(h, role)
        return (
          <section key={role} className="role" aria-label={`${title}s`}>
            <h3>
              {title}s
              <span>
                {team.length}/{teamLimit(h, role)} hired · {team.filter(isBusy).length} busy
              </span>
            </h3>
            <small>{duties}</small>
            {team.map((s) => (
              <p key={s.id}>
                <b>{s.name}</b> {jobOf(h, s)}
              </p>
            ))}
            <button
              className="primary"
              disabled={saving || !!why}
              onClick={() => sync({ type: 'hire', role })}
            >
              <UserPlus size={18} /> Hire {title.toLowerCase()} <Coins n={cost} />
            </button>
            {why && <small>{why}</small>}
          </section>
        )
      })}
      <p>
        Facilities without a hired worker get temporary cover, which costs more per shift. Each hire after
        your first three adds {EXTRA_WAGE} coins of wages per stay.
      </p>
      <div className="balance">
        Available <Coins n={h.cash} />
      </div>
    </>
  )
}

function Goals({ h }: { h: Hotel }) {
  const next = nextLevelXp(h)
  const rooms = guestRooms(h)
  const comfort = rooms.length ? Math.round((rooms.reduce((n, r) => n + fill(r), 0) / rooms.length) * 100) : 0
  const firsts: [string, boolean][] = [
    ['Help a guest with a request', h.served > 0],
    ['Furnish a room', rooms.some((r) => r.items.some((i) => i !== null) || r.bed || r.picture)],
    ['Add a new bay', h.cells.length > 6],
    ['Pay for an opening shift', h.shiftSpend > 0],
  ]
  const goals: [string, boolean][] = [
    ['Delight 10 guests with their requests', h.served >= 10],
    ['Open 5 guest rooms', rooms.length >= 5],
    ['Fill a room’s value meter', rooms.some((r) => fill(r) >= 1)],
    ['Open a facility beyond the café', facilities(h).some((f) => f.kind !== 'cafe')],
    ['Hire an extra worker', h.staff.length > 3],
    ['Open a mountain suite', placed(h, 'suite').length > 0],
    ['Own 20 building blocks', h.cells.length >= 20],
    ['Earn a 4 star reputation', stars(h) >= 4],
  ]
  const list = (items: [string, boolean][]) =>
    items.map(([text, met]) => (
      <div key={text} className={`row ${met ? 'active' : ''}`}>
        {met ? <Check size={18} /> : <Flag size={18} />}
        {text}
      </div>
    ))
  return (
    <>
      <h3>
        <Star className="gold" /> {stars(h)} of 5 stars · reputation {Math.round(h.rep)}
      </h3>
      <p>
        Each checkout moves reputation towards that guest’s mood. Rooms are {comfort}% comfortable, requests
        met {h.served} and missed {h.missed}, and lounges add {loungeBonus(h)}. Stars add coins to each stay
        and bring guests sooner.
      </p>
      <h3>
        Level {level(h)}
        {next ? ` · ${h.xp} / ${next} XP` : ' · Top level'}
      </h3>
      <p>
        {blocks(h)} building blocks now
        {level(h) < BLOCKS.length ? `, ${BLOCKS[level(h)]} next level` : ''}.
        {level(h) < BLOCKS.length &&
          ` Level ${level(h) + 1} unlocks: ${
            (Object.keys(kinds) as Kind[])
              .filter((k) => kinds[k].level === level(h) + 1)
              .map((k) => kinds[k].name.toLowerCase())
              .join(', ') || 'new decorations and space'
          }.`}
      </p>
      {firsts.some(([, met]) => !met) && (
        <>
          <h3>Getting started</h3>
          {list(firsts)}
        </>
      )}
      <h3>Goals</h3>
      {list(goals)}
    </>
  )
}

createRoot(document.getElementById('root')!).render(<Game />)
