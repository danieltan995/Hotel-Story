// Life outside the walls (priority 11): passers-by, cars and lamplight that follow the weather and hour.
import { Container, Graphics, Sprite, type Texture } from 'pixi.js'
import { legColours } from './art'
import { createGait, drawLegs, stepGait, sway } from './gait'

export type Sky = { weather: string; phase: string }
type Scene = { w: number; ground: number; lamps: [number, number][] }

const CARS = ['#d4574e', '#2b7894', '#e8a53f', '#6c8f5a']

function car(color: string) {
  return new Graphics()
    .roundRect(-30, -20, 60, 17, 7)
    .fill(color)
    .roundRect(-16, -33, 34, 17, 8)
    .fill(color)
    .roundRect(-11, -29, 11, 10, 3)
    .roundRect(3, -29, 11, 10, 3)
    .fill('#dff3f6')
    .circle(-17, -3, 7)
    .circle(17, -3, 7)
    .fill('#3a2a28')
    .circle(-17, -3, 2.5)
    .circle(17, -3, 2.5)
    .fill('#f4ece0')
    .circle(29, -12, 3)
    .fill('#ffe58a')
}

export function createStreet(people: Texture[]) {
  const layer = new Container()
  layer.eventMode = 'none'
  const lights = new Graphics()
  lights.blendMode = 'add'
  const walkers = [0, 1, 2, 3].map((i) => {
    const body = new Sprite(people[(i * 2 + 1) % 6])
    body.anchor.set(0.5, 1)
    const legs = new Graphics()
    const umbrella = new Graphics()
      .moveTo(-24, -58)
      .quadraticCurveTo(0, -84, 24, -58)
      .closePath()
      .fill(CARS[i % CARS.length])
      .moveTo(0, -60)
      .lineTo(0, -34)
      .stroke({ width: 2.5, color: '#8a5a44' })
    layer.addChild(legs, body, umbrella)
    const speed = (i % 2 ? -1 : 1) * (14 + i * 4)
    return { legs, body, umbrella, gait: createGait(0, 0), at: i * 0.27, speed }
  })
  const cars = [0, 1].map((i) => {
    const g = car(CARS[(i * 2) % CARS.length])
    layer.addChild(g)
    return { g, at: i * 0.6, speed: i ? -90 : 70 }
  })
  layer.addChild(lights)
  let clock = 0

  function update(dt: number, scene: Scene, sky: Sky, calm: boolean) {
    clock += dt
    const wet = sky.weather === 'rain' || sky.weather === 'snow'
    const span = scene.w + 160
    const where = (at: number, speed: number) => ((((at * span + clock * speed) % span) + span) % span) - 80
    walkers.forEach((p, i) => {
      // Fewer people are out in bad weather or late at night.
      const out = !calm && i < (sky.phase === 'night' ? 1 : wet ? 2 : 4)
      p.body.visible = p.legs.visible = out
      p.umbrella.visible = out && wet
      const x = where(p.at, p.speed)
      const y = scene.ground + 36
      stepGait(p.gait, x, 0, dt, 0.7)
      const lean = sway(p.gait)
      p.body.position.set(x + lean * 0.6, y - 3.5)
      p.body.rotation = lean * 0.025
      p.body.scale.set(p.speed < 0 ? -0.34 : 0.34, 0.34)
      drawLegs(
        p.legs,
        p.gait,
        { x: 0, y },
        { x: x + lean * 0.6, y: y - 10 },
        legColours(1),
        Math.sign(p.speed),
        0.7,
      )
      p.umbrella.position.set(x, y)
      p.umbrella.scale.set(0.7)
    })
    for (const c of cars) {
      c.g.visible = !calm
      c.g.position.set(where(c.at, c.speed), scene.ground + (c.speed > 0 ? 80 : 68))
      c.g.scale.set(c.speed < 0 ? -1 : 1, 1)
    }
    lights.clear()
    const dark =
      sky.phase === 'night'
        ? 1
        : sky.phase === 'dusk' || sky.phase === 'dawn'
          ? 0.5
          : sky.weather === 'fog'
            ? 0.3
            : 0
    if (dark)
      for (const [x, y] of scene.lamps)
        for (const [radius, alpha] of [
          [46, 0.07],
          [28, 0.12],
          [13, 0.25],
        ])
          lights.circle(x, y, radius).fill({ color: '#ffbe5c', alpha: alpha * dark })
  }
  return { layer, update }
}
