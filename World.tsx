import { Application, Container, Graphics, Sprite, Texture } from 'pixi.js'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import {
  CELL_H,
  MIN_PAD,
  bayOrigin,
  houseArt,
  kindName,
  legColours,
  person,
  roomPreview,
  sceneSize,
  type Layer,
  type View,
} from './art'
import {
  CLIMB,
  PATIENCE,
  appeal,
  asleep,
  climbReward,
  decorable,
  fill,
  guestRooms,
  heightOf,
  kinds,
  load,
  meter,
  placed,
  requests,
  roles,
  roomAt,
  sleeps,
  temps,
  uniforms,
  widthOf,
  type Hotel,
  type Role,
  type Room,
} from './game'
import { memoryOf } from './guests'
import { createGait, drawLegs, stepGait, sway, type Gait } from './gait'
import { createStreet, type Sky } from './street'
import { drawBlanket, drawProp, dutyAct, facilityAct, pose, type Act } from './props'
import {
  DOORWAY,
  DOOR_WAIT,
  ENTRANCE,
  LANDING,
  PASSABLE,
  PITCH,
  RECEPTION,
  advance,
  distance,
  doorsAhead,
  doorways,
  spot,
  street,
  swing,
  waypoints,
  type Door,
  type Spot,
} from './walk'

export type Target =
  { type: 'room'; id: number } | { type: 'guest'; id: number } | { type: 'staff'; id: number }
export type Bay = {
  x: number
  y: number
  state: 'buy' | 'valid' | 'invalid' | 'chosen'
  text: string
}

type Actor = {
  key: string
  /** Identifies the person on screen, so a new guest never inherits the last one's position. */
  person: string
  target: Target
  label: string
  sprite: number
  goal: Spot
  /** How far they potter about once they get there. */
  sway: number
  /** Seconds until the server expects them, with where they set off and how far along they are. */
  trip?: { eta: number; from: Spot; progress: number; via?: Spot }
  /** Where a guest goes when they leave. */
  exit?: Spot
  bubble?: string
  /** What they do once they stop walking, and what they carry on the way. */
  act?: Act
  carry?: Act
}

export function roomState(h: Hotel, r: Room) {
  const facility = kinds[r.kind].facility
  if (facility) return `${load(h, r.id)} of ${facility.capacity} in use`
  if (!sleeps(r)) return 'Open'
  if (r.infested) return 'Pests'
  if (r.guest) return r.guest.walk < r.guest.total ? 'Guest arriving' : 'Occupied'
  if (!r.dirty) return h.shift ? 'Ready for a guest' : 'Closed'
  return h.staff.some((s) => s.task?.kind === 'clean' && s.task.room === r.id) ? 'Cleaner coming' : 'Dirty'
}

const reception = (h: Hotel) => spot(placed(h, 'lobby')[0], RECEPTION)
const frontDoor = (h: Hotel) => placed(h, 'lobby')[0].x * PITCH + ENTRANCE

// Where each role waits between jobs, and how much they potter there.
const posts: Record<Role, { local: number; sway: number; sprite: number }> = {
  housekeeper: { local: 242, sway: 0, sprite: 6 },
  server: { local: 142, sway: 48, sprite: 8 },
  concierge: { local: 208, sway: 8, sprite: 7 },
  trainer: { local: 150, sway: 40, sprite: 6 },
  host: { local: 210, sway: 30, sprite: 8 },
  chef: { local: 545, sway: 40, sprite: 8 },
  usher: { local: 40, sway: 10, sprite: 7 },
  lifeguard: { local: 70, sway: 10, sprite: 6 },
  bartender: { local: 196, sway: 34, sprite: 7 },
}
/** Staff textures are redrawn once for each alternative uniform, after the eleven originals. */
const dressed = (sprite: number, uniform: number) =>
  uniform && sprite >= 6 && sprite <= 8 ? 11 + (uniform - 1) * 3 + (sprite - 6) : sprite

function actors(h: Hotel, view: View): Actor[] {
  const list: Actor[] = []
  const lobby = placed(h, 'lobby')[0]
  // People sharing a facility stand side by side, and new arrivals queue at the desk.
  const places = new Map<number, number>()
  const place = (r: Room) => {
    const n = places.get(r.id) ?? 0
    places.set(r.id, n + 1)
    return (58 + (n % 6) * 46) * widthOf(r.kind)
  }
  let queued = 0
  // Just past each end of the pavement, so people come and go from off screen.
  const origin = bayOrigin(view, 0, 0).x
  const ends = [street(-origin - 30), street(sceneSize(view).w - origin + 30)]
  for (const r of guestRooms(h)) {
    const g = r.guest
    if (!g) continue
    const walking = g.walk < g.total
    const end = ends[(r.id + g.name.length) % 2]
    const facility = g.visit && h.rooms.find((o) => o.id === g.visit!.room)
    const dozing = asleep(r)
    const wide = widthOf(r.kind) > 1
    list.push({
      key: `guest-${r.id}`,
      person: `guest-${r.id}-${g.name}`,
      target: { type: 'guest', id: r.id },
      label: `${g.vip ? 'VIP guest' : 'Guest'} ${g.name}`,
      sprite: g.vip ? 9 : (r.id + g.name.length) % 6,
      goal: facility ? spot(facility, place(facility)) : spot(r, dozing ? 134 : wide ? 420 : 132),
      sway: walking || facility || dozing ? 0 : wide ? 110 : 34,
      act: facility ? facilityAct[facility.kind] : dozing && !walking ? 'sleep' : undefined,
      carry: walking ? 'luggage' : undefined,
      trip: walking
        ? {
            eta: g.total - g.walk,
            from: end,
            progress: g.walk / g.total,
            via: spot(lobby, RECEPTION + (queued++ % 4) * 34),
          }
        : undefined,
      exit: end,
      bubble: g.request
        ? requests[g.request.kind].icon
        : g.complaint
          ? '💢'
          : dozing
            ? '💤'
            : g.vip
              ? '⭐'
              : memoryOf(h, g.who ?? '').stage
                ? '💛'
                : undefined,
    })
  }
  for (const v of h.visitors) {
    const f = h.rooms.find((r) => r.id === v.room)
    if (!f) continue
    const end = ends[v.id % 2]
    const walking = v.walk < v.total
    list.push({
      key: `visitor-${v.id}`,
      person: `visitor-${v.id}`,
      target: { type: 'room', id: f.id },
      label: `Visitor ${v.name}`,
      sprite: v.id % 6,
      goal: spot(f, place(f)),
      sway: 0,
      act: walking ? undefined : facilityAct[f.kind],
      trip: walking ? { eta: v.total - v.walk, from: end, progress: v.walk / v.total } : undefined,
      exit: end,
    })
  }
  const colleagues = new Map<Role, number>()
  for (const s of h.staff) {
    const post = posts[s.role]
    const k = colleagues.get(s.role) ?? 0
    colleagues.set(s.role, k + 1)
    const delivers = ['housekeeper', 'server', 'concierge'].includes(s.role)
    const task = s.task
    const local = post.local - (delivers ? k * 44 : 0)
    // Facility workers each take their own room; the others share a post.
    const station = delivers ? s.at : (placed(h, roles[s.role].base)[k] ?? s.at)
    let goal = spot(station, local),
      sway = k && delivers ? 0 : post.sway,
      trip: Actor['trip'],
      act = s.training ? ('study' as const) : h.shift ? dutyAct[s.role] : undefined,
      carry: Act | undefined
    if (task) {
      const room = h.rooms.find((r) => r.id === task.room)!
      const facility = task.want && placed(h, requests[task.want].from)[0]
      // Deliveries go to collect the item first, then on to the guest.
      const collecting = facility && task.t < task.pickup!
      const end = collecting ? facility : room
      goal = spot(end, task.kind === 'return' ? local : 242 - k * 44)
      const [begin, length, origin] = !facility
        ? [0, task.travel, task.path[0]]
        : collecting
          ? [0, task.pickup!, task.path[0]]
          : [task.pickup!, task.travel - task.pickup!, facility]
      const moving = task.t - begin < length
      sway = moving || task.kind === 'return' ? 0 : 26
      act = task.kind === 'clean' ? 'scrub' : task.kind === 'repair' ? 'repair' : undefined
      if (task.kind === 'clean' || task.kind === 'repair') sway = moving ? 0 : 12
      carry = task.kind === 'deliver' && !collecting ? 'tray' : undefined
      if (moving)
        trip = {
          eta: length - (task.t - begin),
          from: spot(origin, local),
          progress: (task.t - begin) / length,
        }
    }
    list.push({
      key: `staff-${s.id}`,
      person: `staff-${s.id}`,
      target: { type: 'staff', id: s.id },
      label: `${roles[s.role].title} ${s.name}`,
      sprite: dressed(post.sprite, h.uniform),
      goal,
      sway,
      trip,
      act,
      carry,
      bubble:
        task?.kind === 'clean'
          ? '✨'
          : task?.kind === 'deliver'
            ? requests[task.want!].icon
            : task?.kind === 'repair'
              ? '🔧'
              : s.training
                ? '📘'
                : undefined,
    })
  }
  // Friends employed here cover facilities the player's own team doesn't.
  const posted = new Map<Role, number>()
  for (const s of h.staff) posted.set(s.role, (posted.get(s.role) ?? 0) + 1)
  h.helpers.forEach((o, i) => {
    const k = posted.get(o.role) ?? 0
    posted.set(o.role, k + 1)
    const r = placed(h, roles[o.role].base)[k]
    if (r && h.shift)
      list.push({
        key: `helper-${i}`,
        person: `helper-${o.name}`,
        target: { type: 'room', id: r.id },
        label: `Friend ${o.name}, ${roles[o.role].title}`,
        sprite: dressed(posts[o.role].sprite, h.uniform),
        goal: spot(r, posts[o.role].local),
        sway: posts[o.role].sway,
      })
  })
  if (h.shift)
    for (const r of temps(h))
      list.push({
        key: `temp-${r.id}`,
        person: `temp-${r.id}`,
        target: { type: 'room', id: r.id },
        label: `Temporary cover, ${kinds[r.kind].name}`,
        sprite: 10,
        goal: spot(r, posts[kinds[r.kind].facility!.role as Role].local),
        sway: 16,
      })
  return list
}

type Walker = {
  at: Spot
  sprite: Sprite
  legs: Graphics
  gait: Gait
  /** Which character drawing they are. */
  look: number
  car: Graphics
  prop: Graphics
  /** Set when a sleeper's blanket has been drawn, so it is painted once. */
  covered: boolean
  alpha: number
  left: boolean
  clock: number
  leaving: boolean
  /** A stop to make first: arriving guests check in at reception. */
  via?: Spot
  waited: number
  exit?: Spot
}

function liftCar() {
  return new Graphics()
    .roundRect(-23, -78, 46, 84, 12)
    .fill({ color: '#f7c987', alpha: 0.6 })
    .stroke({ width: 5, color: '#8a5a44' })
    .roundRect(-19, -73, 38, 8, 4)
    .fill({ color: '#fff3dc', alpha: 0.8 })
    .roundRect(-26, 2, 52, 9, 4)
    .fill('#8a5a44')
    .roundRect(-24, 2, 48, 3, 1.5)
    .fill('#efb470')
}

/** A door leaf hinged on the left of its frame; it narrows and tilts as it swings back. */
function drawDoor(g: Graphics, open: number) {
  const width = 20 * (1 - 0.8 * open),
    tilt = 7 * open,
    edge = -10 + width,
    leaf = [-10, -82, edge, -82 + tilt, edge, 8 - tilt, -10, 8]
  const panel = (top: number, bottom: number) =>
    [
      -10 + width * 0.2,
      top,
      -10 + width * 0.78,
      top + tilt * 0.6,
      -10 + width * 0.78,
      bottom,
      -10 + width * 0.2,
      bottom,
    ] as number[]
  g.clear()
    .poly(leaf)
    .fill('#b06c45')
    .stroke({ width: 3, color: '#7a4a34', join: 'round' })
    // A lit left edge and two pressed panels give the leaf some clay depth.
    .poly([-9, -80, -10 + width * 0.16, -80 + tilt * 0.3, -10 + width * 0.16, 6, -9, 6])
    .fill({ color: '#fff0d8', alpha: 0.3 })
    .poly(panel(-72, -46))
    .fill('#ffe3a6')
    .stroke({ width: 1.6, color: '#8a5a44', join: 'round' })
    .poly(panel(-38, -8))
    .fill({ color: '#8a5a44', alpha: 0.35 })
    .circle(edge - width * 0.16, -30, 3)
    .fill('#ffd35c')
    .circle(edge - width * 0.16 - 0.8, -31, 1)
    .fill('#fff6d2')
}

/** Two glass leaves that slide apart. */
function drawFrontDoor(g: Graphics, open: number) {
  const width = 24 - 20 * open
  g.clear()
  for (const x of [-24, 24 - width])
    g.roundRect(x, -78, width, 89, Math.min(5, width / 3))
      .fill({ color: '#c6ecef', alpha: 0.66 })
      .stroke({ width: 3.5, color: '#8a5a44' })
  g.roundRect(-24 + width - 6, -38, 3.5, 17, 1.7)
    .roundRect(24 - width + 2.5, -38, 3.5, 17, 1.7)
    .fill('#ffd35c')
}

async function bake(url: string) {
  const image = new Image()
  image.src = url
  await image.decode()
  // Bake the vector art into a bitmap once: repainting its gradients and shadows every frame is slow.
  const canvas = document.createElement('canvas')
  canvas.width = image.naturalWidth
  canvas.height = image.naturalHeight
  canvas.getContext('2d')!.drawImage(image, 0, 0)
  return canvas
}
const texture = async (url: string) => Texture.from(await bake(url))

/** Paints the layers onto one bitmap, repainting only the ones not seen last time. */
async function compose(
  layers: Layer[],
  size: { w: number; h: number },
  cache: Map<string, HTMLCanvasElement>,
) {
  const sheet = document.createElement('canvas')
  sheet.width = Math.round(size.w * 1.6)
  sheet.height = Math.round(size.h * 1.6)
  const brush = sheet.getContext('2d')!
  for (const { url, x, y } of layers) {
    let part = cache.get(url)
    if (!part) {
      part = await bake(url)
      cache.set(url, part)
      // Give taps and animation a turn between repaints.
      await new Promise((done) => setTimeout(done))
    }
    brush.drawImage(part, Math.round(x * 1.6), Math.round(y * 1.6))
  }
  const used = new Set(layers.map((l) => l.url))
  for (const url of cache.keys()) if (cache.size > used.size + 12 && !used.has(url)) cache.delete(url)
  return Texture.from(sheet)
}

type Props = {
  h: Hotel
  stamp: number
  view: View
  zoom: number
  bays: Bay[]
  ghost?: { x: number; y: number; room: Room }
  selected?: string
  onBay: (x: number, y: number) => void
  onSelect: (t: Target) => void
  onMascot: () => void
  /** Low detail: no idle pottering or bobbing, and fewer frames. */
  calm?: boolean
  sky?: Sky
}

export function World({
  h,
  stamp,
  view: camera,
  zoom,
  bays,
  ghost,
  selected,
  onBay,
  onSelect,
  onMascot,
  calm,
  sky = { weather: 'clear', phase: 'day' },
}: Props) {
  const host = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const buttons = useRef(new Map<string, HTMLButtonElement>())
  const [failure, setFailure] = useState('')
  const [pixi, setPixi] = useState<{ app: Application; people: Texture[]; bodies: Texture[] }>()
  const [hover, setHover] = useState<string>()
  const [shape, setShape] = useState(1.6)
  useEffect(() => {
    const el = stage.current!
    const observer = new ResizeObserver(() => el.clientHeight && setShape(el.clientWidth / el.clientHeight))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  // Widen the street until the scene fills the stage, so arrivals walk in from the screen's edge.
  const cols = camera.maxX - camera.minX + 1
  const spare = (sceneSize(camera).h * shape - cols * PITCH) / 2
  // Portrait screens keep the margin slim so rooms stay big enough to tap.
  const edge = shape < 1 ? 40 : MIN_PAD
  const view: View = {
    ...camera,
    pad: Math.max(edge, Math.min(720, Math.round(spare / 20) * 20)),
  }
  const list = actors(h, view)
  const seen = useRef(h.noteN)
  const merged = new Set(
    placed(h).flatMap((r) =>
      Array.from({ length: (widthOf(r.kind) - 1) * heightOf(r.kind) }, (_, i) => {
        const wide = widthOf(r.kind) - 1
        const edge = (r.x + (i % wide) + 1) * PITCH
        const floor = r.y + Math.floor(i / wide)
        return [`${edge},${floor}`, `${edge - LANDING},${floor}`]
      }).flat(),
    ),
  )
  const scene = {
    list,
    cells: h.cells,
    merged,
    home: reception(h),
    entry: frontDoor(h),
    view,
    stamp,
    hover,
  }
  const live = useRef({ ...scene, still: selected, calm, sky })
  live.current = { ...scene, still: selected, calm, sky }
  const { w, h: height } = sceneSize(view)
  const design = JSON.stringify([
    view,
    h.cells,
    h.name,
    h.uniform,
    !!h.shift,
    h.location,
    h.rooms.map((r) => [r.kind, r.x, r.y, r.items, r.wall, r.floor, r.bed, r.picture, r.dirty, r.infested]),
  ])

  useEffect(() => {
    let stopped = false
    const app = new Application()
    let ready = false
    async function start() {
      await app.init({
        width: 100,
        height: 100,
        resolution: 1.6,
        backgroundAlpha: 0,
        preference: 'canvas',
      })
      ready = true
      const drawings = (bodyOnly: boolean) =>
        Promise.all(
          [
            ...Array.from({ length: 11 }, (_, i) => person(i, undefined, bodyOnly)),
            ...uniforms.slice(1).flatMap((u) => [6, 7, 8].map((i) => person(i, u.color, bodyOnly))),
          ].map(texture),
        )
      const [people, bodies] = await Promise.all([drawings(false), drawings(true)])
      if (stopped) return app.destroy(true, { children: true })
      app.ticker.maxFPS = 30
      host.current!.replaceChildren(app.canvas)
      setPixi({ app, people, bodies })
    }
    start().catch((e) => setFailure(`Could not draw hotel: ${e.message}`))
    return () => {
      stopped = true
      if (ready) app.destroy(true, { children: true })
    }
  }, [])

  const house = useRef<Sprite>(null)
  const painted = useRef(new Map<string, HTMLCanvasElement>())
  useEffect(() => {
    if (!pixi) return
    let stale = false
    compose(
      houseArt(h.cells, h.rooms, view, {
        name: h.name,
        uniform: h.uniform,
        open: !!h.shift,
        place: h.location,
      }),
      sceneSize(view),
      painted.current,
    )
      .then((t) => {
        if (stale) return t.destroy(true)
        const size = sceneSize(view)
        pixi.app.renderer.resize(size.w, size.h)
        const next = new Sprite(t)
        next.width = size.w
        next.height = size.h
        house.current?.destroy({ texture: true, textureSource: true })
        house.current = next
        pixi.app.stage.addChildAt(next, 0)
      })
      .catch((e) => setFailure(`Could not draw hotel: ${e.message}`))
    return () => {
      stale = true
    }
  }, [pixi, design])

  useEffect(() => {
    if (!pixi) return
    const walkers = new Map<string, Walker>()
    const doors = new Map<string, Door & { leaf: Graphics; drawn?: number }>()
    const doorLayer = new Container()
    // Above the house, which is always inserted at the bottom, and below everyone added after this.
    pixi.app.stage.addChild(doorLayer)
    const outside = createStreet(pixi.bodies)
    pixi.app.stage.addChild(outside.layer)
    let wanted = new Set<string>()
    const doorAt = (key: string, open = 0) => {
      let door = doors.get(key)
      if (!door) {
        door = { open, idle: 0, leaf: new Graphics() }
        doorLayer.addChild(door.leaf)
        doors.set(key, door)
      }
      return door
    }
    const remove = (id: string, w: Walker) => {
      w.sprite.destroy()
      w.legs.destroy()
      w.car.destroy()
      w.prop.destroy()
      walkers.delete(id)
    }
    const add = (id: string, at: Spot, alpha: number) => {
      const w = {
        at,
        sprite: new Sprite(),
        legs: new Graphics(),
        gait: createGait(at.x, at.drop ?? 0),
        look: 0,
        car: liftCar(),
        prop: new Graphics(),
        covered: false,
        alpha,
        left: false,
        clock: 0,
        leaving: false,
        waited: 0,
      } as Walker
      w.sprite.anchor.set(0.5, 1)
      pixi.app.stage.addChild(w.car, w.legs, w.sprite, w.prop)
      walkers.set(id, w)
      return w
    }
    const animate = () => {
      const { list, cells, merged, home, entry, view, stamp, still, hover, calm } = live.current
      pixi.app.ticker.maxFPS = calm ? 15 : 30
      const size = sceneSize(view)
      const since = Math.min(2.5, (performance.now() - stamp) / 1000)
      const dt = Math.min(0.1, pixi.app.ticker.deltaMS / 1000)
      const ground = bayOrigin(view, 0, 0).y
      const keyOf = (d: { x: number; floor: number; front?: boolean }) =>
        d.front ? 'front' : `${d.x},${d.floor}`
      // Wide rooms have no doors inside them.
      const frames = [
        ...doorways(cells).filter((d) => !merged.has(keyOf(d))),
        { x: entry, floor: 0, front: true },
      ]
      const present = new Set(frames.map(keyOf))

      /** Walks towards the goal and reports whether they are there. */
      const walk = (w: Walker, goal: Spot, eta?: number) => {
        const path = waypoints(cells, w.at, goal, entry)
        if (!path) {
          // Their bay was removed from under them: slip out and come back in at reception.
          w.alpha -= dt * 3
          if (w.alpha <= 0) w.at = home
          return false
        }
        const remaining = distance(path)
        const speed = eta === undefined ? 190 : Math.max(150, Math.min(600, remaining / Math.max(0.25, eta)))
        let step = speed * dt
        for (const door of doorsAhead(path)) {
          if (!present.has(keyOf(door))) continue
          wanted.add(keyOf(door))
          if (doorAt(keyOf(door)).open < PASSABLE) step = Math.min(step, Math.max(0, door.ahead - DOOR_WAIT))
        }
        const next = advance(path, step)
        if (next.floor === w.at.floor && Math.abs(next.x - w.at.x) > 0.2) w.left = next.x < w.at.x
        w.at = next
        w.alpha = Math.min(1, w.alpha + dt * 3)
        return remaining <= step
      }
      const draw = (w: Walker, id: string, sprite: number | undefined, act?: Act) => {
        const origin = bayOrigin(view, 0, w.at.floor)
        const x = origin.x + w.at.x,
          y = origin.y + 150 + (w.at.drop ?? 0)
        const riding = !Number.isInteger(w.at.floor)
        if (sprite !== undefined) w.look = sprite
        const calm = live.current.calm
        const time = calm ? 0 : w.clock
        const body = pose(act, time)
        // Lying down and swimming use the whole drawing; otherwise the legs are drawn here and walk.
        const whole = act === 'sleep' || act === 'swim'
        const gx = w.at.x,
          gy = w.at.drop ?? 0
        if (riding || whole) w.gait = createGait(gx, gy)
        else stepGait(w.gait, gx, gy, dt)
        const lean = calm || whole ? 0 : sway(w.gait)
        const raise = whole ? 0 : 5
        w.sprite.texture = (whole ? pixi.people : pixi.bodies)[w.look]
        w.sprite.position.set(x + body.x + lean * 0.9, y + body.y - raise)
        w.sprite.rotation = body.turn + lean * 0.025
        w.sprite.scale.set(w.left && act !== 'sleep' ? -0.48 : 0.48, 0.48 * body.squash)
        if (whole) w.legs.clear()
        else
          drawLegs(
            w.legs,
            w.gait,
            { x: origin.x, y: origin.y + 150 },
            { x: x + body.x + lean * 0.9, y: y + body.y - 14 },
            legColours(w.look),
            w.left ? -1 : 1,
          )
        w.sprite.alpha = w.legs.alpha = w.car.alpha = w.prop.alpha = Math.max(0, w.alpha)
        w.prop.position.set(x + body.x, y)
        if (act !== 'sleep') {
          drawProp(w.prop, act, time, w.left ? -1 : 1)
          w.covered = false
        } else if (!w.covered) {
          w.prop.clear()
          drawBlanket(w.prop)
          w.covered = true
        }
        w.car.position.set(x, y)
        w.car.visible = riding
        const button = buttons.current.get(id)
        if (button) {
          button.style.left = `${(x * 100) / size.w}%`
          button.style.top = `${(y * 100) / size.h}%`
          button.dataset.x = w.at.x.toFixed(1)
          button.dataset.floor = w.at.floor.toFixed(3)
          button.dataset.drop = (w.at.drop ?? 0).toFixed(1)
          button.dataset.act = act ?? ''
          button.dataset.gait = w.gait.feet.map((f) => [f.x, f.y, f.lift].map((n) => n.toFixed(2))).join(';')
          button.dataset.stand = (w.sprite.y - y).toFixed(2)
        }
      }

      list.forEach((actor, i) => {
        let w = walkers.get(actor.person)
        if (!w) {
          const { trip, goal } = actor
          let start = goal,
            via: Spot | undefined
          if (trip) {
            const first = waypoints(cells, trip.from, trip.via ?? goal, entry) ?? [goal]
            const rest = trip.via ? (waypoints(cells, trip.via, goal, entry) ?? []) : []
            const path = [...first, ...rest]
            const walked = distance(path) * trip.progress
            start = advance(path, walked)
            if (walked < distance(first)) via = trip.via
          }
          w = add(actor.person, start, 1)
          w.via = via
        }
        w.exit = actor.exit
        // Characters hold still while selected or hovered so they are easy to tap.
        const paused = actor.key === still || actor.key === hover
        if (!paused) {
          w.clock += dt
          let eta = actor.trip && actor.trip.eta - since
          if (w.via) {
            const to = waypoints(cells, w.at, w.via, entry),
              after = waypoints(cells, w.via, actor.goal, entry)
            // Share the time left between the walk to reception and the walk on to the room.
            if (eta !== undefined && to && after)
              eta *= distance(to) / Math.max(1, distance(to) + distance(after))
            if (walk(w, w.via, eta) && (w.waited += dt) > 0.6) w.via = undefined
          } else {
            const sway = calm ? 0 : Math.sin(w.clock * 0.6 + i * 2) * actor.sway
            walk(w, { x: actor.goal.x + sway, floor: actor.goal.floor }, eta)
          }
        }
        // Actions start once they have arrived; until then they just walk with whatever they carry.
        const travelling = !!w.via || !!actor.trip || Math.abs(w.at.x - actor.goal.x) > actor.sway + 20
        const busy = travelling || w.at.floor !== actor.goal.floor
        draw(w, actor.key, actor.sprite, busy || actor.carry === 'tray' ? actor.carry : actor.act)
      })

      for (const [id, w] of walkers) {
        if (list.some((a) => a.person === id)) continue
        // Departing guests and visitors leave by the front door and walk off along the pavement.
        w.leaving ||= id.startsWith('guest-') || id.startsWith('visitor-')
        w.clock += dt
        const gone = !w.leaving || !w.exit || walk(w, w.exit)
        if (gone) w.alpha -= dt * 3
        if (w.alpha <= 0) remove(id, w)
        else draw(w, '', undefined, w.leaving && id.startsWith('guest-') ? 'luggage' : undefined)
      }

      // Anyone standing in a doorway holds it open, including someone paused there.
      for (const frame of frames) {
        const front = 'front' in frame
        const occupied = [...walkers.values()].some((w) => {
          if (w.at.floor !== frame.floor) return false
          const drop = w.at.drop ?? 0
          return front
            ? Math.abs(w.at.x - frame.x) < 14 && drop > 1 && drop < 34
            : !drop && Math.abs(w.at.x - frame.x) < DOORWAY
        })
        const key = keyOf(frame)
        // A door first seen with someone already in it starts open.
        const door = doorAt(key, occupied ? 1 : 0)
        swing(door, occupied || wanted.has(key), dt)
        door.leaf.position.set(bayOrigin(view, 0, 0).x + frame.x, ground - frame.floor * CELL_H + 150)
        if (door.drawn !== door.open) (front ? drawFrontDoor : drawDoor)(door.leaf, (door.drawn = door.open))
      }
      for (const [key, door] of doors)
        if (!present.has(key)) {
          door.leaf.destroy()
          doors.delete(key)
        }
      wanted = new Set()
      const scene = live.current
      outside.update(
        dt,
        {
          w: size.w,
          // The kerb line: a little below the ground floor's feet.
          ground: ground + 162,
          lamps: [
            ...(view.pad! >= MIN_PAD
              ? ([
                  [46, ground + 67],
                  [size.w - 46, ground + 67],
                ] as [number, number][])
              : []),
            ...cells.map((c): [number, number] => {
              const [x, y] = c.split(',').map(Number)
              const o = bayOrigin(view, x, y)
              return [o.x + 135, o.y + 40]
            }),
          ],
        },
        scene.sky,
        !!scene.calm,
      )
      if (host.current)
        host.current.dataset.doors = [...doors]
          .filter(([, d]) => d.open > 0)
          .map(([key, d]) => `${key},${d.open.toFixed(2)}`)
          .join(';')
    }
    pixi.app.ticker.add(animate)
    return () => {
      if (pixi.app.ticker) pixi.app.ticker.remove(animate)
      for (const [id, w] of walkers) remove(id, w)
      outside.layer.destroy({ children: true })
      doorLayer.destroy({ children: true })
    }
  }, [pixi])

  useEffect(() => {
    const el = stage.current
    if (el) el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2
  }, [cols, zoom])

  const rect = (x: number, y: number, span = 1, rows = 1): CSSProperties => {
    const o = bayOrigin(view, x, y + rows - 1)
    return {
      left: `${(o.x * 100) / w}%`,
      top: `${(o.y * 100) / height}%`,
      width: `${((span * PITCH - LANDING) * 100) / w}%`,
      height: `${((160 + (rows - 1) * CELL_H) * 100) / height}%`,
    }
  }
  const inView = (x: number, y: number) => x >= view.minX && x <= view.maxX && y >= 0 && y < view.rows
  // Sprig climbs the left wall, from the pavement to the top floor.
  const cells = h.cells.map((c) => c.split(',').map(Number))
  const wall = bayOrigin(view, Math.min(...cells.map(([x]) => x)), 0)
  const storeys = 1 + Math.max(...cells.map(([, y]) => y))
  const climbed = ((CLIMB - h.mascot) / CLIMB) * storeys
  const ghostSpan = ghost ? widthOf(ghost.room.kind) : 1
  const ghostRows = ghost ? heightOf(ghost.room.kind) : 1
  const ghostImage = ghost && roomPreview(ghost.room, h.uniform)

  return (
    <div className="stage" ref={stage}>
      <div
        className={`world ${bays.length ? 'editing' : ''}`}
        style={
          {
            aspectRatio: `${w}/${height}`,
            width: `calc(max(min(100cqw, ${(100 * w) / height}cqh), ${cols * 126}px) * ${zoom})`,
          } as CSSProperties
        }
      >
        <div ref={host} className="scene">
          {failure}
        </div>
        {h.cells.map((key) => {
          const [x, y] = key.split(',').map(Number)
          const r = roomAt(h, x, y)
          if (!r)
            return (
              <button
                key={key}
                className="room"
                aria-label={`Empty bay, column ${x + 1}, floor ${y + 1}`}
                style={rect(x, y)}
                onClick={() => onBay(x, y)}
              />
            )
          if (r.x !== x || r.y !== y) return null
          const facility = kinds[r.kind].facility
          return (
            <button
              key={key}
              className={`room ${selected === `room-${r.id}` ? 'selected' : ''}`}
              aria-label={`${kindName(r)}, ${roomState(h, r)}`}
              style={rect(x, y, widthOf(r.kind), heightOf(r.kind))}
              onClick={() => onBay(x, y)}
            >
              {sleeps(r) && (
                <span className={r.dirty ? 'dirty' : ''}>
                  <i className={r.dirty ? 'clean' : r.guest ? '' : 'free'} />
                  {r.no}
                  {r.guest?.vip && ' ⭐'}
                  {r.infested ? ' 🪳' : r.dirty && ' 🧹'}
                  {!!r.fault && ' 🔧'}
                </span>
              )}
              {facility && (
                <span className="use">
                  {load(h, r.id)}/{facility.capacity}
                </span>
              )}
              {decorable(r) && appeal(r) > 0 && (
                <em title={`Appeal ${appeal(r)} of ${meter(r)}`}>
                  <u style={{ width: `${Math.max(5, fill(r) * 100)}%` }} />
                </em>
              )}
            </button>
          )
        })}
        {bays
          .filter((b) => inView(b.x, b.y))
          .map((b) => (
            <button
              key={`bay-${b.x},${b.y}`}
              className={`bay ${b.state}`}
              aria-label={`${b.state === 'invalid' ? 'Unavailable' : 'Choose'} column ${b.x + 1}, floor ${b.y + 1}`}
              title={b.text}
              style={rect(b.x, b.y)}
              onClick={() => onBay(b.x, b.y)}
              onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(`bay-${b.x},${b.y}`)}
              onPointerLeave={() => setHover(undefined)}
            >
              {b.text !== 'Bay is occupied' && <span>{b.text}</span>}
              {ghost && hover === `bay-${b.x},${b.y}` && b.state === 'valid' && (
                <img src={ghostImage} style={{ width: `${(ghostSpan * PITCH - LANDING) / 3}%` }} alt="" />
              )}
            </button>
          ))}
        {ghost && inView(ghost.x, ghost.y) && (
          <img
            className="ghost"
            src={ghostImage}
            style={rect(ghost.x, ghost.y, ghostSpan, ghostRows)}
            alt=""
          />
        )}
        {!!h.mascot && !bays.length && (
          <button
            className="mascot"
            aria-label="Sprig the squirrel is climbing"
            title={`Catch for ${climbReward(h)} coins`}
            style={{
              left: `${((wall.x - LANDING - 34) * 100) / w}%`,
              top: `${((wall.y + 110 - climbed * CELL_H) * 100) / height}%`,
            }}
            onClick={onMascot}
          >
            🐿️
          </button>
        )}
        {!bays.length &&
          list.map((actor) => {
            const guest =
              actor.target.type === 'guest' ? h.rooms.find((r) => r.id === actor.target.id)?.guest : undefined
            return (
              <button
                key={actor.key}
                ref={(el) => {
                  if (el) buttons.current.set(actor.key, el)
                  else buttons.current.delete(actor.key)
                }}
                className={`npc ${selected === actor.key ? 'selected' : ''}`}
                aria-label={
                  actor.label + (guest?.request ? `, wants ${requests[guest.request.kind].item}` : '')
                }
                style={{ width: `${5200 / w}%`, height: `${7000 / height}%` }}
                onClick={() => onSelect(actor.target)}
                onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(actor.key)}
                onPointerLeave={() => setHover(undefined)}
              >
                {actor.bubble && (
                  <b
                    className={guest?.request ? 'want' : ''}
                    style={
                      guest?.request
                        ? ({
                            '--left': `${Math.min(100, (guest.request.left * 100) / PATIENCE)}%`,
                          } as CSSProperties)
                        : undefined
                    }
                  >
                    {actor.bubble}
                  </b>
                )}
              </button>
            )
          })}
        {h.notes.map((n) => {
          if (n.n <= seen.current) return null
          const r = h.rooms.find((r) => r.id === n.room)
          if (!r || r.y < 0 || !inView(r.x, r.y)) return null
          return (
            <div key={n.n} className="floater" style={rect(r.x, r.y, widthOf(r.kind))}>
              <span>{n.text}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
