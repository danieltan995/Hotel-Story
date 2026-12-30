// The clay-miniature look: soft top light, rounded edges, matte shading and warm lamps, all as SVG paint.

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
/** Mixes toward white (positive) or a warm brown shadow (negative). */
export function tone(hex: string, amount: number) {
  const to = amount > 0 ? [255, 250, 238] : [70, 36, 30]
  const k = Math.abs(amount)
  return (
    '#' +
    channels(hex)
      .map((c, i) =>
        Math.round(c + (to[i] - c) * k)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  )
}

const solid = /^#[0-9a-f]{6}$/i
/** Paint for flat-fronted pieces; translucent colours are left as they are. */
export const paint = (color: string) => (solid.test(color) ? `url(#f${color.slice(1)})` : color)
/** Paint for round things, lit from the upper left like a clay bead. */
export const ball = (color: string) => (solid.test(color) ? `url(#b${color.slice(1)})` : color)

const stop = (at: number, color: string, opacity = 1) =>
  `<stop offset="${at}" stop-color="${color}" stop-opacity="${opacity}"/>`
const linear = (id: string, stops: string, x2 = 0, y2 = 1) =>
  `<linearGradient id="${id}" x2="${x2}" y2="${y2}">${stops}</linearGradient>`

const shared: Record<string, string> = {
  rim: linear(
    'rim',
    stop(0, '#fffaf0', 0.65) +
      stop(0.35, '#ffffff', 0.05) +
      stop(0.7, '#3a1c14', 0.05) +
      stop(1, '#3a1c14', 0.35),
  ),
  glow: `<radialGradient id="glow">${stop(0, '#fff0b8', 0.85) + stop(0.45, '#ffd27a', 0.35) + stop(1, '#ffc46a', 0)}</radialGradient>`,
  shade: `<radialGradient id="shade">${stop(0, '#3a1c14', 0.4) + stop(0.65, '#3a1c14', 0.22) + stop(1, '#3a1c14', 0)}</radialGradient>`,
  sidel: linear('sidel', stop(0, '#3a1c14', 0.42) + stop(1, '#3a1c14', 0.1), 1, 0),
  sider: linear('sider', stop(0, '#3a1c14', 0.1) + stop(1, '#3a1c14', 0.42), 1, 0),
  ceil: linear('ceil', stop(0, '#3a1c14', 0.36) + stop(1, '#3a1c14', 0)),
  lit: linear('lit', stop(0, '#fff3d0', 0.16) + stop(1, '#fff3d0', 0)),
  grain:
    '<pattern id="grain" width="37" height="31" patternUnits="userSpaceOnUse">' +
    [
      [5, 4, '#ffffff'],
      [21, 11, '#3a1c14'],
      [31, 3, '#ffffff'],
      [11, 22, '#3a1c14'],
      [27, 26, '#ffffff'],
      [16, 16, '#3a1c14'],
    ]
      .map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="1.1" fill="${c}" opacity=".09"/>`)
      .join('') +
    '</pattern>',
  soft: '<filter id="soft" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="2" dy="3" stdDeviation="2.2" flood-color="#3a1c14" flood-opacity=".38"/></filter>',
}

/** The definitions a drawing actually refers to. */
export function defs(body: string) {
  const used = new Set([...body.matchAll(/url\(#([a-z0-9]+)\)/gi)].map((m) => m[1]))
  return `<defs>${[...used]
    .map((id) => {
      if (shared[id]) return shared[id]
      const color = '#' + id.slice(1)
      return id[0] === 'f'
        ? linear(id, stop(0, tone(color, 0.2)) + stop(0.4, color) + stop(1, tone(color, -0.17)))
        : `<radialGradient id="${id}" cx=".36" cy=".3" r=".75">${stop(0, tone(color, 0.36)) + stop(0.55, color) + stop(1, tone(color, -0.26))}</radialGradient>`
    })
    .join('')}</defs>`
}

export const glow = (x: number, y: number, rx: number, ry = rx) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#glow)"/>`
export const shadow = (x: number, y: number, rx: number, ry = rx / 5) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#shade)"/>`
/** Wraps pieces so they cast a gentle shadow on what is behind them. */
export const lifted = (body: string) => `<g filter="url(#soft)">${body}</g>`

/** Turns a flat backdrop into a shallow box: side walls, ceiling shadow and a warm overhead light. */
export function diorama(w: number, h: number) {
  const floor = h - 42
  return (
    `<rect width="${w}" height="70" y="${h - 160}" fill="url(#lit)"/>` +
    `<rect width="${w}" height="20" fill="url(#ceil)"/>` +
    `<rect y="${floor}" width="${w}" height="12" fill="url(#ceil)"/>` +
    `<path d="M0 0L17 11V${floor}L0 ${h}Z" fill="url(#sidel)"/>` +
    `<path d="M${w} 0L${w - 17} 11V${floor}L${w} ${h}Z" fill="url(#sider)"/>`
  )
}
