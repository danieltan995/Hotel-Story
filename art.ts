import { COLS, heightOf, kinds, sleeps, uniforms, widthOf, type Kind, type Room } from './game'
import { ENTRANCE, LANDING, LIFT_X, PITCH } from './walk'
import { ball, defs, diorama, glow, lifted, paint, shadow, tone } from './clay'

const wood = '#865440',
  trim = '#b5714f',
  honey = '#efb470',
  milk = '#fff3dc',
  teal = '#2c6f78'
const repeat = (n: number, draw: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => draw(i)).join('')
// Every solid shape gets rounded corners, soft top light and a bevelled rim; wide backdrops stay square.
const bevel = (thin: number) =>
  thin >= 9 ? ` stroke="url(#rim)" stroke-width="${thin > 14 ? 1.8 : 1.1}"` : ''
const box = (x: number, y: number, w: number, h: number, color: string, r = 0) => {
  const wide = w >= 250,
    thin = Math.min(w, h),
    round = wide ? 0 : Math.max(r, Math.min(5, thin / 2.6))
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${round}" fill="${paint(color)}"${wide || color.length > 7 ? '' : bevel(thin)}/>`
}
const dot = (x: number, y: number, r: number, color: string, ry = r) =>
  `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${ry}" fill="${ball(color)}"/>`
const path = (d: string, color: string) =>
  `<path d="${d}" fill="${paint(color)}"${color.length > 7 ? '' : ' stroke="url(#rim)" stroke-width="1.2" stroke-linejoin="round"'}/>`
const at = (x: number, y: number, body: string, s = 1) =>
  `<g transform="translate(${x} ${y}) scale(${s})">${body}</g>`
const label = (x: number, y: number, text: string, size = 16, color = milk) =>
  `<text x="${x}" y="${y}" font-family="Georgia,serif" font-weight="bold" letter-spacing="2" fill="${color}" font-size="${size}" text-anchor="middle">${text}</text>`
const plant =
  box(-2, -55, 4, 50, '#52714c') +
  repeat(
    7,
    (i) =>
      `<g transform="translate(0 ${-18 - i * 5}) rotate(${i % 2 ? -49 : 49})">${dot(0, -11, 8, i % 2 ? '#397859' : '#72a354', 16)}</g>`,
  ) +
  path('M-14-20H14L10 0H-10Z', '#c66043') +
  box(-16, -22, 32, 6, '#f39462', 2)
const lamp =
  glow(0, -48, 34, 30) +
  box(-2.5, -49, 5, 46, '#c78a48') +
  dot(0, -4, 14, '#c78a48', 5) +
  path('M-12-66H12Q15-66 16-62L22-41Q22-38 18-38H-18Q-22-38-22-41L-16-62Q-15-66-12-66Z', '#ffe3a6') +
  box(-22, -43, 44, 5, '#f7c977', 2.5) +
  glow(0, -50, 18, 14)
const chair =
  box(-17, -20, 5, 20, wood) +
  box(12, -20, 5, 20, wood) +
  box(-21, -51, 42, 40, '#a54641', 13) +
  box(-18, -48, 36, 33, '#d86754', 12) +
  box(-24, -27, 48, 20, '#ac5145', 6) +
  box(-18, -29, 36, 11, '#fc9572', 6)
const shelf =
  box(-22, -74, 44, 74, wood, 3) +
  box(-18, -70, 36, 66, '#f4d9a6') +
  repeat(
    3,
    (row) =>
      box(-20, -50 + row * 22, 40, 4, wood) +
      repeat(5, (i) =>
        box(
          -17 + i * 7,
          -66 + row * 22 + ((i + row) % 3) * 2,
          5,
          16 - ((i + row) % 3) * 2,
          ['#c65249', '#357a76', '#e7a541', '#866192', '#5486a1'][(i + row * 2) % 5],
        ),
      ),
  )
const aquarium =
  box(-23, -22, 46, 22, wood, 3) +
  box(-24, -66, 48, 44, teal, 6) +
  box(-20, -62, 40, 37, '#8fd4de', 4) +
  dot(-6, -48, 8, '#ff9d4d', 5) +
  path('M1-48L9-54V-42Z', '#ff9d4d') +
  dot(8, -35, 6, '#ffd257', 4) +
  path('M13-35L19-39V-31Z', '#ffd257') +
  box(-14, -40, 3, 15, '#4f9a67', 2) +
  box(-9, -35, 3, 10, '#4f9a67', 2) +
  dot(12, -55, 2, '#ffffffaa')
const table =
  box(-22, -34, 44, 7, trim, 3) +
  box(-3, -28, 6, 28, wood) +
  box(-14, -3, 28, 4, wood, 2) +
  dot(-8, -40, 8, '#e9856e', 6) +
  box(-4, -45, 8, 3, '#a54641') +
  box(6, -44, 9, 10, milk, 3)
const records =
  box(-22, -30, 44, 30, '#2f6f68', 4) +
  box(-18, -24, 36, 3, honey) +
  dot(-4, -38, 15, '#2c2426', 8) +
  dot(-4, -38, 4, '#ff9d4d', 2.4) +
  box(10, -46, 3, 14, milk) +
  dot(17, -52, 3, '#ffd257') +
  box(19, -62, 2, 11, '#ffd257')
const terrarium =
  box(-18, -20, 36, 20, wood, 4) +
  box(-20, -62, 40, 42, '#cdeff0', 10) +
  dot(-6, -30, 10, '#649e58') +
  dot(8, -32, 9, '#498456') +
  dot(0, -40, 8, '#8cbf6f') +
  dot(6, -46, 3, '#f08f7c') +
  box(-14, -68, 28, 8, trim, 4)
const mirror =
  box(-6, -12, 12, 12, '#d9a441') +
  dot(0, -44, 22, '#e8b84e', 34) +
  dot(0, -44, 17, '#bfe4ee', 29) +
  path('M-8-62L4-68L-10-36Z', '#f2fbfd') +
  dot(0, -78, 6, '#f7cf6a')
const horse =
  path('M-24-6Q0 8 24-6L22-12Q0 0-22-12Z', wood) +
  box(-13, -24, 5, 18, '#e8c79a') +
  box(9, -24, 5, 18, '#e8c79a') +
  box(-18, -40, 34, 20, '#e8c79a', 10) +
  box(6, -58, 13, 26, '#e8c79a', 6) +
  box(8, -62, 20, 14, '#e8c79a', 7) +
  box(3, -60, 8, 22, '#c0673a', 4) +
  dot(20, -56, 2, '#3a2622') +
  box(-14, -44, 20, 8, '#d4574e', 4)
const stove =
  glow(0, -18, 30, 24) +
  box(-4, -76, 8, 32, '#4c4a52') +
  box(-20, -46, 40, 40, '#57545e', 9) +
  box(-12, -36, 24, 20, '#3a2a28', 6) +
  path('M-8-19Q-10-30 0-35Q-1-27 4-27Q10-24 7-19Z', '#ffad45') +
  box(-18, -7, 7, 8, '#4c4a52') +
  box(11, -7, 7, 8, '#4c4a52') +
  box(-23, -48, 46, 6, '#6e6a76', 3)
const harp =
  path('M-18 0L-14-68Q6-84 22-58L16-54Q4-70-6-60Q4-40 18-8L14 0Z', '#e8b84e') +
  repeat(5, (i) => box(-9 + i * 5, -54 + i * 6, 1.6, 52 - i * 6, '#fff6d2')) +
  box(-22, -6, 40, 6, '#b9853a', 3)
const chest =
  box(-24, -30, 48, 30, '#3b8780', 6) +
  box(-25, -38, 50, 12, '#4a9e95', 6) +
  box(-4, -30, 8, 10, '#ffd35c', 3) +
  path('M2-70L16-54L2-40L-12-54Z', '#d4574e') +
  path('M2-70L16-54H2Z', '#efb470') +
  box(1.2, -42, 1.6, 6, wood)
export const pieces = [
  plant,
  lamp,
  chair,
  shelf,
  aquarium,
  table,
  records,
  terrarium,
  mirror,
  horse,
  stove,
  harp,
  chest,
]
export const spotX = [26, 192, 232, 272]
export const spotY = 144

const windowPane =
  box(0, 0, 68, 85, wood, 30) +
  box(5, 5, 58, 75, '#a2dbdf', 26) +
  path('M5 54L29 32L47 52L63 41V68H5Z', '#6eaa9a') +
  box(5, 61, 58, 20, '#78a970') +
  box(32, 1, 4, 82, milk) +
  box(5, 34, 58, 4, milk) +
  box(-4, 80, 76, 7, trim, 2)
const clock = dot(0, 0, 19, wood) + dot(0, 0, 15, milk) + box(-1, -11, 2, 12, wood) + box(0, -1, 9, 2, wood)
const pendant =
  box(-1, 0, 2, 27, wood) +
  glow(0, 40, 46, 38) +
  dot(0, 32, 8, '#fff6cf') +
  path('M-17 32Q-16 14 0 13Q16 14 17 32Z', teal) +
  box(-18, 30, 36, 4, honey, 2)

const planks = (base: string, seam: string) =>
  box(0, 118, 300, 42, base) +
  repeat(
    4,
    (i) =>
      box(0, 121 + i * 11, 300, 2, seam) +
      repeat(3, (j) => box(27 + j * 105 + (i % 2) * 42, 122 + i * 11, 2, 10, seam)),
  )
export const floorArt = [
  planks('#d99059', '#bd784b'),
  planks('#8d5a43', '#6e4334'),
  box(0, 118, 300, 42, '#f3e3bf') +
    repeat(4, (row) =>
      repeat(20, (i) => ((i + row) % 2 ? box(i * 15, 118 + row * 11, 15, 11, '#b4644f') : '')),
    ),
  box(0, 118, 300, 42, '#6f9d62') +
    repeat(90, (i) => dot((i * 53) % 300, 124 + ((i * 17) % 34), 3, i % 2 ? '#86b473' : '#5b8a55', 1.5)),
]
export const wallColors = ['#ffe2b4', '#bcd6b4', '#a8d0ea', '#f4c4d2']
export function wallArt(style: number, base = wallColors[style]) {
  const pattern = [
    () => repeat(18, (i) => box(8 + i * 17, 0, 4, 115, '#ffffff25')),
    () => repeat(11, (i) => box(6 + i * 28, 0, 13, 115, '#7fa57c66')),
    () =>
      path('M0 100L45 55L80 88L130 40L195 100L235 66L300 112V118H0Z', '#7aaac455') +
      repeat(12, (i) => dot(14 + i * 25, 22 + (i % 3) * 14, 2, '#ffffffaa')),
    () =>
      repeat(24, (i) =>
        at(
          18 + (i % 8) * 38,
          24 + Math.floor(i / 8) * 34 + (i % 2) * 8,
          repeat(5, (p) => dot(Math.cos(p * 1.257) * 5, Math.sin(p * 1.257) * 5, 3.5, '#d9688877')) +
            dot(0, 0, 3, milk),
        ),
      ),
  ][style]
  return box(0, 0, 300, 120, base) + pattern()
}
const shell = (wall: string, floor = floorArt[0]) =>
  wall + floor + box(0, 112, 300, 9, trim) + box(0, 112, 300, 2.5, '#ffffff55')
/** Soft wide stripes, as on a painted paper diorama. */
const stripes = repeat(12, (i) => box(6 + i * 25, 0, 11, 112, '#ffffff2e'))
const plain = (color: string) => shell(box(0, 0, 300, 120, color) + stripes)
const palettes = [
  ['#a9d2ee', '#2b86a8', '#55b3cc'],
  ['#c8e2c8', '#3d8a72', '#80c6a6'],
  ['#f8d3c2', '#b4607c', '#e59aa8'],
]
const furnish = (r: Room) =>
  r.items
    .map((item, j) =>
      item === null ? '' : shadow(spotX[j], spotY, 26) + lifted(at(spotX[j], spotY, pieces[item])),
    )
    .join('')
const mess =
  box(0, 0, 300, 160, '#4a3b2a2e') +
  path('M60 106q14-14 30-2t34-4l18 14-30 9-28-5-20 4Z', '#e9e2d2') +
  dot(186, 147, 13, '#d8ccb4', 7) +
  dot(202, 150, 8, '#c9b999', 5) +
  path('M36 150l14-8 6 12Z', '#b77b4d') +
  box(214, 138, 8, 14, '#6f9fae', 2) +
  `<path d="M118 62q-8-10 0-18t0-18M140 66q-8-10 0-18t0-18" stroke="#8a7a52" stroke-width="3" fill="none" opacity=".6"/>`

/** Wall pieces hang over the bed, centred on 82, 52. */
const wallPieces = [
  box(56, 31, 53, 40, trim, 2) +
    box(60, 35, 45, 32, milk) +
    dot(92, 44, 6, honey) +
    path('M63 64L78 43L88 55L94 50L102 64Z', '#739a81'),
  path('M60 40L82 24L104 40V70H60Z', wood) +
    path('M54 42L82 20L110 42L104 45L82 29L60 45Z', trim) +
    dot(82, 52, 13, milk) +
    box(81, 43, 2, 10, wood) +
    box(82, 51, 8, 2, wood) +
    dot(82, 36, 3, '#ffd257') +
    box(72, 70, 2, 12, honey) +
    box(90, 70, 2, 16, honey) +
    dot(73, 84, 3, wood, 5) +
    dot(91, 88, 3, wood, 5),
  [68, 96]
    .map(
      (x, i) =>
        `<g transform="rotate(${i ? 16 : -16} ${x} 50)"><ellipse cx="${x}" cy="48" rx="11" ry="24" fill="#f3d9a6" stroke="${wood}" stroke-width="4"/>` +
        box(x - 10, 40, 20, 2, trim) +
        box(x - 10, 56, 20, 2, trim) +
        box(x - 1, 70, 3, 10, wood) +
        '</g>',
    )
    .join(''),
  box(52, 28, 62, 46, wood, 3) +
    box(56, 32, 54, 38, '#26385c', 2) +
    repeat(14, (i) => dot(60 + ((i * 29) % 46), 36 + ((i * 17) % 30), i % 4 ? 1.2 : 2.4, '#fff2a8')) +
    `<path d="M62 62L74 46L90 52L103 38" stroke="#fff2a866" stroke-width="1.5" fill="none"/>`,
  // Seasonal pieces: autumn wreath, frost lantern, blossom scroll, trail kite.
  repeat(14, (i) =>
    dot(
      82 + Math.cos(i * 0.45) * 20,
      52 + Math.sin(i * 0.45) * 20,
      8,
      ['#d96d53', '#e7a541', '#8d5a43'][i % 3],
      6,
    ),
  ) + path('M74 68L82 74L90 68L86 84L82 78L78 84Z', '#c65249'),
  box(80, 24, 4, 14, wood) +
    path('M64 40H100L94 72H70Z', '#cdeff0') +
    box(62, 36, 40, 7, '#47656a', 3) +
    box(68, 70, 28, 7, '#47656a', 3) +
    box(80, 42, 4, 28, '#47656a') +
    dot(82, 56, 7, '#fff2a8'),
  box(62, 26, 40, 6, wood, 3) +
    box(66, 32, 32, 50, milk) +
    box(62, 82, 40, 6, wood, 3) +
    `<path d="M72 78Q84 60 76 38M80 62L92 50" stroke="#76483c" stroke-width="3" fill="none"/>` +
    repeat(6, (i) => dot(74 + ((i * 13) % 20), 40 + i * 6, 4, '#ee8fa6')),
  path('M82 22L108 48L82 80L56 48Z', '#357a76') +
    path('M82 22L108 48H82ZM82 48V80L56 48Z', '#e7a541') +
    `<path d="M82 80q10 8 0 14t4 14" stroke="#76483c" stroke-width="2" fill="none"/>` +
    path('M78 90l10 6-10 6Z', '#c65249'),
]
function bedArt(style: number, dark: string, light: string) {
  const frame =
    box(45, 76, 18, 65, '#a8663f', 9) +
    box(50, 115, 110, 21, '#a8663f', 8) +
    box(147, 126, 10, 16, '#8d5436', 3) +
    box(53, 101, 107, 24, milk, 11) +
    box(58, 91, 41, 20, '#fffdf7', 10) +
    box(88, 99, 73, 30, dark, 11) +
    box(89, 99, 71, 21, light, 9) +
    box(94, 108, 63, 5, tone(light, 0.45), 2.5) +
    box(85, 97, 14, 31, milk, 6)
  const diamonds = repeat(3, (j) => at(110 + j * 18, 111, path('M0-6L4 0L0 6L-4 0Z', milk)))
  if (style === 1)
    return (
      frame +
      repeat(10, (i) =>
        box(
          100 + (i % 5) * 12,
          102 + Math.floor(i / 5) * 10,
          11,
          9,
          ['#e9856e', '#7bb6b1', '#ffd681', '#966385'][i % 4],
        ),
      )
    )
  if (style === 2)
    return (
      box(46, 38, 6, 90, honey) +
      box(154, 38, 6, 96, honey) +
      frame +
      diamonds +
      path('M40 38Q103 18 166 38L160 50Q103 36 46 50Z', dark) +
      path('M46 46Q62 74 50 100L44 100V46ZM160 46Q144 74 156 100L162 100V46Z', light)
    )
  if (style === 3)
    return (
      box(43, 34, 13, 107, '#8d5a43', 6) +
      box(153, 34, 13, 107, '#8d5a43', 6) +
      box(38, 32, 134, 13, '#6e4334', 6) +
      frame +
      box(96, 98, 62, 16, '#e8dcc4', 8) +
      repeat(8, (i) => dot(100 + i * 8, 113, 5, '#e8dcc4', 4)) +
      at(104, 38, path('M0 6L10 0L20 6L10 12Z', '#ffc95f'))
    )
  return frame + diamonds
}

function bedroom(r: Room) {
  const [base, dark, light] = palettes[(r.id - 1) % 3]
  return (
    shell(wallArt(r.wall, r.wall ? undefined : base), floorArt[r.floor]) +
    at(173, 18, windowPane) +
    path('M164 16H190Q186 46 178 64Q190 84 186 103H162ZM248 16H224Q228 46 236 64Q224 84 228 103H250Z', dark) +
    box(157, 12, 99, 7, '#a8663f', 3.5) +
    box(159, 60, 20, 7, honey, 3.5) +
    box(232, 60, 20, 7, honey, 3.5) +
    at(135, 0, pendant) +
    lifted(wallPieces[r.picture]) +
    dot(147, 140, 86, dark, 15) +
    dot(147, 140, 78, light, 12) +
    dot(147, 140, 64, dark, 9) +
    shadow(105, 137, 78, 9) +
    lifted(bedArt(r.bed, dark, light)) +
    furnish(r) +
    (r.dirty ? mess : '')
  )
}
const cafe =
  plain('#ffd69e') +
  at(27, 25, windowPane) +
  at(193, 25, windowPane) +
  box(102, 32, 82, 61, wood, 4) +
  box(107, 37, 72, 51, teal) +
  label(143, 70, 'CAFÉ', 17) +
  repeat(12, (i) => box(i * 25, 0, 25, 27, i % 2 ? milk : '#db6251', 7)) +
  at(27, 144, plant, 0.85) +
  repeat(2, (i) =>
    at(
      89 + i * 124,
      143,
      at(-36, 0, chair, 0.68) +
        at(36, 0, chair, 0.68) +
        box(-4, -32, 8, 32, wood) +
        box(-20, -5, 40, 5, wood, 2) +
        box(-32, -37, 64, 9, trim, 4) +
        box(-31, -37, 62, 4, milk) +
        dot(7, -45, 7, milk) +
        box(-7, -49, 15, 12, milk, 3) +
        dot(0, -49, 7, wood, 2),
    ),
  )
const lobby =
  plain('#f7cf92') +
  at(24, 22, windowPane) +
  at(208, 22, windowPane) +
  at(150, 34, clock) +
  at(99, 0, pendant) +
  at(201, 0, pendant) +
  at(32, 142, plant, 1.2) +
  at(268, 142, plant, 1.2) +
  box(74, 97, 152, 44, wood, 5) +
  box(80, 103, 140, 32, trim, 3) +
  box(68, 93, 164, 9, wood, 3) +
  box(68, 92, 164, 4, honey) +
  label(150, 125, 'LOBBY') +
  dot(192, 89, 9, '#ffc454', 6) +
  box(181, 90, 22, 3, wood) +
  box(108, 75, 25, 16, teal, 3) +
  box(118, 89, 5, 6, wood)
const laundry =
  plain('#b8dacf') +
  at(236, 142, plant) +
  at(206, 0, pendant) +
  box(28, 59, 126, 7, wood) +
  repeat(3, (i) => box(36, 48 - i * 10, 54, 10, i % 2 ? '#7bb6b1' : milk, 4)) +
  repeat(
    3,
    (i) => box(97 + i * 17, 39, 13, 20, [honey, teal, '#eb8765'][i], 3) + box(100 + i * 17, 34, 7, 6, wood),
  ) +
  repeat(2, (i) =>
    at(
      27 + i * 67,
      76,
      box(0, 0, 62, 61, '#fff0cc', 5) +
        box(5, 6, 25, 6, teal, 2) +
        dot(51, 8, 4, '#e28255') +
        dot(31, 36, 21, '#77a79f') +
        dot(31, 36, 16, '#345862') +
        dot(28, 40, 11, '#92c8be', 7),
    ),
  ) +
  box(21, 71, 144, 7, trim)
const lounge = (r: Room) =>
  shell(wallArt(r.wall, r.wall ? undefined : '#e3b58c'), floorArt[r.floor]) +
  box(108, 36, 86, 84, '#9b6656', 4) +
  box(100, 30, 102, 12, wood, 3) +
  box(124, 68, 54, 52, '#3b2b2a', 22) +
  path('M136 120q-4-22 14-36q0 14 9 16q4-6 3-11q14 16 7 31Z', '#ff9a3d') +
  path('M145 120q-2-12 8-19q9 9 7 19Z', '#ffe07a') +
  at(150, 30, box(-9, -16, 18, 16, teal, 3) + dot(0, -20, 6, '#8fbf7a')) +
  box(52, 98, 44, 36, '#2f6f68', 12) +
  box(204, 98, 44, 36, '#2f6f68', 12) +
  box(46, 116, 56, 22, '#3f8a80', 8) +
  box(198, 116, 56, 22, '#3f8a80', 8) +
  at(66, 0, pendant) +
  at(234, 0, pendant) +
  wallPieces[r.picture] +
  furnish(r)

/** Width of a room in scene units, including the landings it has swallowed. */
export const roomWidth = (kind: Kind) => widthOf(kind) * PITCH - LANDING
/** Repeats a 300 wide backdrop across a room spanning two bays. */
const spread = (backdrop: string) => backdrop + at(370, 0, backdrop) + at(300, 0, backdrop)

function suite(r: Room) {
  const [base, dark, light] = palettes[(r.id - 1) % 3]
  const back = shell(wallArt(r.wall, r.wall ? undefined : base), floorArt[r.floor])
  return (
    at(370, 0, back) +
    at(300, 0, back) +
    bedroom({ ...r, dirty: false }) +
    box(276, 10, 60, 103, '#ffffff22') +
    at(360, 18, windowPane) +
    at(440, 18, windowPane) +
    at(520, 18, windowPane) +
    box(350, 12, 250, 6, wood, 3) +
    path('M352 18H372L362 66L368 108H350ZM598 18H578L588 66L582 108H600Z', dark) +
    dot(470, 141, 120, dark, 15) +
    dot(470, 141, 108, light, 11) +
    box(392, 100, 156, 34, dark, 14) +
    box(400, 112, 140, 26, light, 10) +
    box(410, 100, 34, 24, milk, 8) +
    box(496, 100, 34, 24, '#ffd681', 8) +
    box(446, 134, 50, 6, wood, 3) +
    box(452, 140, 5, 14, wood) +
    box(485, 140, 5, 14, wood) +
    at(622, 144, lamp) +
    at(310, 0, pendant) +
    at(645, 144, plant, 1.1) +
    (r.dirty ? mess + at(320, 0, mess) : '')
  )
}
const gym =
  plain('#cfe3d4') +
  box(14, 14, 96, 100, '#8aa39a', 4) +
  repeat(14, (i) =>
    dot(
      26 + ((i * 37) % 72),
      24 + ((i * 23) % 84),
      5,
      ['#e9856e', '#ffd257', '#5486a1', '#866192'][i % 4],
      4,
    ),
  ) +
  at(124, 20, windowPane) +
  box(206, 66, 84, 6, wood) +
  box(206, 92, 84, 6, wood) +
  repeat(4, (i) => box(212 + i * 20, 54, 7, 22, '#3d5a5c', 3) + box(218 + i * 20, 80, 8, 20, '#31465f', 3)) +
  path('M110 138H196L204 148H104Z', '#31465f') +
  box(180, 96, 6, 44, '#47656a') +
  box(170, 92, 24, 8, teal, 3) +
  box(20, 138, 70, 8, '#c65249', 4) +
  box(236, 132, 8, 18, '#47656a') +
  dot(226, 140, 10, '#31465f') +
  dot(256, 140, 10, '#31465f') +
  label(250, 36, 'FITNESS', 13, teal)
const cabinet = (x: number, color: string) =>
  box(x, 56, 46, 88, color, 7) +
  box(x + 6, 63, 34, 30, '#1f2a44', 4) +
  dot(x + 16, 76, 4, '#ffd257') +
  dot(x + 30, 84, 3, '#7bd0c4') +
  box(x + 4, 97, 38, 12, milk, 3) +
  dot(x + 14, 103, 3, '#c65249') +
  dot(x + 30, 103, 3, teal)
const arcade =
  plain('#b9a7d6') +
  cabinet(20, '#c65249') +
  cabinet(74, '#ce7840') +
  cabinet(128, '#357a76') +
  dot(226, 48, 28, wood) +
  dot(226, 48, 22, milk) +
  dot(226, 48, 14, '#c65249') +
  dot(226, 48, 6, '#ffd257') +
  box(190, 108, 92, 10, '#3f8a62', 4) +
  box(198, 118, 8, 28, wood) +
  box(266, 118, 8, 28, wood) +
  dot(220, 106, 4, milk) +
  dot(248, 106, 4, '#c65249') +
  label(150, 34, 'GAMES', 17)
const diningTable = (x: number) =>
  at(
    x,
    143,
    at(-48, 0, chair, 0.68) +
      at(48, 0, chair, 0.68) +
      box(-4, -32, 8, 32, wood) +
      box(-36, -39, 72, 9, '#c65249', 4) +
      box(-34, -39, 68, 4, milk) +
      box(-2, -54, 4, 14, honey) +
      dot(0, -58, 4, '#ffb347', 6),
  )
const bistro =
  spread(plain('#e8b78f')) +
  box(22, 24, 112, 66, wood, 4) +
  box(28, 30, 100, 54, '#2f4a42') +
  label(78, 54, 'BISTRO', 17) +
  label(78, 74, 'soup · pie · tea', 9) +
  at(170, 20, windowPane) +
  at(300, 20, windowPane) +
  at(268, 0, pendant) +
  at(406, 0, pendant) +
  diningTable(205) +
  diningTable(360) +
  box(470, 92, 186, 50, '#8d5a43', 5) +
  box(466, 86, 194, 10, honey, 3) +
  box(512, 34, 96, 26, '#47656a', 4) +
  path('M524 60H596L586 76H534Z', '#31465f') +
  repeat(3, (i) => box(490 + i * 52, 70, 30, 16, '#6d7a7c', 3) + dot(505 + i * 52, 68, 16, milk, 4)) +
  at(30, 144, plant, 0.8)
const cinema =
  spread(plain('#4b3f63')) +
  box(150, 12, 370, 92, '#231c33', 6) +
  box(160, 20, 350, 76, '#bfe0ec') +
  path('M160 96L248 42L298 74L370 30L450 80L478 62L510 96Z', '#5d8f87') +
  path('M230 53L248 42L266 53L248 58ZM348 43L370 30L392 44L368 49Z', milk) +
  dot(456, 40, 12, '#ffe58a') +
  path('M128 8H156Q140 60 150 114H128ZM542 8H514Q530 60 520 114H542Z', '#a54641') +
  repeat(
    9,
    (i) => box(64 + i * 62, 116, 44, 34, '#8c2f36', 11) + box(68 + i * 62, 134, 36, 18, '#c65249', 7),
  ) +
  box(590, 26, 52, 30, '#31465f', 4) +
  dot(590, 40, 8, '#ffe58a') +
  label(68, 44, 'CINEMA', 16)
const pool =
  spread(plain('#a9d5d8')) +
  at(36, 18, windowPane) +
  at(566, 18, windowPane) +
  repeat(9, (i) => dot(150 + i * 46, 106, 34, i % 2 ? '#8b989a' : '#a2adae', 16)) +
  box(110, 104, 450, 46, '#4fb3c9', 20) +
  repeat(12, (i) => box(132 + i * 34, 116 + (i % 3) * 9, 20, 3, '#c9f1f6', 2)) +
  repeat(
    6,
    (i) =>
      `<path d="M${180 + i * 62} 96q-9-12 0-22t0-22" stroke="#ffffffaa" stroke-width="5" stroke-linecap="round" fill="none"/>`,
  ) +
  at(78, 144, plant, 1.1) +
  at(604, 144, plant, 1.1) +
  label(335, 34, 'HOT SPRING', 18, teal)
const office = (uniform: number) =>
  plain('#d9c2a0') +
  at(24, 20, windowPane) +
  box(108, 38, 80, 6, wood) +
  uniforms
    .map(
      (u, i) =>
        path(`M${112 + i * 19} 48l8-6 8 6 2 30h-20Z`, u.color) +
        (i === uniform ? dot(120 + i * 19, 86, 4, '#ffd257') : ''),
    )
    .join('') +
  box(206, 40, 70, 102, '#8d5a43', 4) +
  repeat(3, (i) => box(212, 46 + i * 32, 58, 28, trim, 3) + box(232, 56 + i * 32, 18, 5, honey, 2)) +
  box(76, 108, 106, 10, trim, 3) +
  box(84, 118, 10, 28, wood) +
  box(164, 118, 10, 28, wood) +
  box(96, 88, 36, 20, '#31465f', 3) +
  box(150, 94, 18, 14, milk, 2) +
  at(36, 144, plant)
const bugs = (w: number) =>
  box(0, 0, w, 160, '#4d5a1c4d') +
  repeat(Math.round(w / 26), (i) => {
    const x = 18 + ((i * 71) % (w - 36)),
      y = 40 + ((i * 47) % 108)
    return (
      `<path d="M${x - 9} ${y - 5}l18 10m-18 0l18-10m-9-9v18" stroke="#2c1c14" stroke-width="1.6"/>` +
      dot(x, y, 6, '#4a2c1c', 4) +
      dot(x + 6, y, 2.5, '#2c1c14')
    )
  }) +
  box(w / 2 - 62, 10, 124, 24, '#c65249', 6) +
  label(w / 2, 27, 'PESTS', 15)

export function roomArt(r: Room, uniform = 0): string {
  const w = roomWidth(r.kind),
    h = roomHeight(r.kind)
  return `${roomScene(r, uniform)}${diorama(w, h)}<rect width="${w}" height="${h}" fill="url(#grain)"/>`
}
function roomScene(r: Room, uniform: number): string {
  if (r.kind === 'guest') return bedroom(r) + (r.infested ? bugs(300) : '')
  if (r.kind === 'suite') return suite(r) + (r.infested ? bugs(670) : '')
  if (r.kind === 'loft')
    return tallBack(r, 300) + loftUpper + at(0, CELL_H, bedroom(r) + (r.infested ? bugs(300) : ''))
  if (r.kind === 'penthouse')
    return tallBack(r, 670) + penthouseUpper + at(0, CELL_H, suite(r) + (r.infested ? bugs(670) : ''))
  if (r.kind === 'lounge') return lounge(r)
  if (r.kind === 'office') return office(uniform)
  return {
    cafe,
    lobby,
    housekeeping: laundry,
    gym,
    arcade,
    bistro,
    cinema,
    pool,
    booking,
    bar,
  }[r.kind]
}
/** Height of a room's art; tall rooms rise through the floors above. */
export const roomHeight = (kind: Kind) => 160 + (heightOf(kind) - 1) * 166
const tallBack = (r: Room, w: number) => {
  const color = r.wall ? wallColors[r.wall] : palettes[(r.id - 1) % 3][0]
  return box(0, 0, w, 172, color) + repeat(Math.ceil(w / 34), (i) => box(i * 34 + 8, 0, 3, 172, '#76483c22'))
}
const roundWindow = (x: number, y: number) =>
  dot(x, y, 46, wood) +
  dot(x, y, 39, '#a2dbdf') +
  path(
    `M${x - 36} ${y + 14}L${x - 10} ${y - 8}L${x + 8} ${y + 8}L${x + 24} ${y - 4}L${x + 37} ${y + 15}Q${x} ${y + 52} ${x - 36} ${y + 14}Z`,
    '#5d8f87',
  ) +
  box(x - 2, y - 40, 4, 80, milk) +
  box(x - 40, y - 2, 80, 4, milk)
const loftUpper =
  box(236, 0, 26, 172, '#8d5a43') +
  repeat(6, (i) => box(236, 12 + i * 28, 26, 3, '#6e4334')) +
  path('M240 40Q190 20 150 34L156 46Q196 34 240 60Z', '#8d5a43') +
  repeat(12, (i) =>
    dot(150 + ((i * 41) % 130), 14 + ((i * 29) % 40), 15, i % 2 ? '#498456' : '#649e58', 11),
  ) +
  roundWindow(86, 76) +
  at(278, 70, path('M-10 0L0-10L10 0V12H-10Z', trim) + dot(0, 3, 3, wood))
const penthouseUpper =
  box(60, 14, 550, 132, wood, 60) +
  box(68, 22, 534, 120, '#26385c', 52) +
  path('M68 142L190 66L260 112L350 42L450 118L520 76L602 142Z', '#5d8f87') +
  path('M330 60L350 42L372 60L350 66ZM174 76L190 66L206 76L190 82Z', milk) +
  repeat(24, (i) => dot(90 + ((i * 97) % 490), 32 + ((i * 31) % 46), i % 4 ? 1.4 : 2.6, '#fff2a8')) +
  dot(540, 56, 14, '#ffe58a') +
  repeat(5, (i) => box(150 + i * 92, 22, 4, 120, wood)) +
  box(334, 0, 3, 30, honey) +
  path('M300 44Q335 18 370 44L360 50H310Z', honey) +
  repeat(4, (i) => dot(311 + i * 16, 55, 4, '#fff2a8', 6))
const booking =
  plain('#c9d6e8') +
  at(20, 20, windowPane) +
  box(108, 24, 96, 68, wood, 4) +
  box(113, 29, 86, 58, milk) +
  repeat(12, (i) =>
    box(120 + (i % 4) * 20, 36 + Math.floor(i / 4) * 17, 15, 12, i % 5 ? '#d9c8ac' : '#c65249', 2),
  ) +
  box(92, 106, 150, 36, '#3d5a80', 5) +
  box(86, 100, 162, 10, honey, 3) +
  box(114, 82, 34, 20, '#31465f', 3) +
  box(204, 86, 16, 14, '#c65249', 4) +
  box(198, 80, 28, 8, '#c65249', 4) +
  label(166, 130, 'BOOKINGS', 14) +
  at(268, 142, plant)
const bar =
  plain('#8c5a63') +
  box(24, 22, 252, 66, wood, 4) +
  repeat(
    2,
    (row) =>
      box(30, 50 + row * 30, 240, 5, honey) +
      repeat(11, (i) =>
        box(
          36 + i * 21,
          28 + row * 30,
          11,
          22,
          ['#8fd4de', '#ffd257', '#72a354', '#e9856e'][(i + row) % 4],
          4,
        ),
      ),
  ) +
  box(36, 98, 228, 46, '#6e4334', 6) +
  box(30, 92, 240, 10, trim, 3) +
  label(150, 126, 'COCOA', 15) +
  dot(92, 86, 7, milk) +
  box(84, 82, 16, 12, milk, 3) +
  repeat(3, (i) => box(64 + i * 84, 120, 6, 26, '#47656a') + dot(67 + i * 84, 118, 16, '#c65249', 6))
const bareBay =
  plain('#ac8269') +
  repeat(8, (j) => box(0, j * 15, 300, 2, '#906450')) +
  label(150, 70, 'EMPTY BAY', 14) +
  box(40, 100, 60, 40, '#b9854f', 3) +
  box(58, 100, 4, 40, wood) +
  box(225, 96, 8, 46, wood) +
  box(214, 92, 30, 7, honey)

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/'/g, '&#39;')

/** Each location roofs its building in its own colours. */
const ROOFS = {
  lodge: ['#286162', '#367575', '#30696c', '#407f79'],
  cove: ['#d86a55', '#e58368', '#c95d4c', '#ef9a76'],
  city: ['#4c5a7a', '#5b6b8d', '#44516e', '#6d7c9e'],
}
function roof(w: number, sign: string | undefined, tiles: string[]) {
  return (
    (w > 300
      ? box(w - 158, -117, 47, 80, trim) +
        box(w - 164, -123, 59, 15, wood, 3) +
        repeat(3, (i) => box(w - 157, -101 + i * 15, 45, 2, wood))
      : '') +
    path(`M-22 0L56 -97H${w - 56}L${w + 22} 0Z`, wood) +
    repeat(6, (i) => {
      const width = w - 106 + i * 22
      const n = Math.max(1, Math.round(width / 30))
      return at(
        53 - i * 11,
        -93 + i * 14,
        repeat(n, (j) => box((j * width) / n, 0, width / n - 1, 23, tiles[(i + j * 7) % 4], 6)),
      )
    }) +
    box(48, -100, w - 96, 10, teal, 4) +
    box(-25, -3, w + 50, 15, wood, 5) +
    box(-23, -4, w + 46, 5, honey, 2) +
    (w >= 900 ? [140, w - 202] : [])
      .map((x) =>
        at(
          x,
          -77,
          box(0, 23, 62, 51, trim) +
            path('M-12 28L31-6L74 28Z', wood) +
            path('M0 28L31 4L62 28Z', honey) +
            box(10, 28, 42, 39, '#ffda8b', 12) +
            box(29, 27, 4, 42, wood) +
            box(9, 46, 44, 4, wood),
        ),
      )
      .join('') +
    (sign
      ? at(
          w / 2,
          -142,
          box(-192, 57, 384, 81, wood, 17) +
            box(-187, 62, 374, 71, '#f3bb66', 14) +
            box(-183, 66, 366, 63, '#204f50', 11) +
            label(0, 109, escape(sign), Math.min(33, Math.floor(430 / sign.length))) +
            repeat(3, (i) =>
              at(
                -29 + i * 29,
                51,
                path('M0-13L4-4L14-4L6 3L9 13L0 7L-9 13L-6 3L-14-4L-4-4Z', '#ffc95f'),
                i === 1 ? 1.35 : 0.85,
              ),
            ),
          w < 400 ? 0.7 : 1,
        )
      : '')
  )
}

const landing =
  box(0, 0, 70, 160, '#d3ac8c') +
  box(0, 70, 70, 5, '#b78766') +
  repeat(4, (i) => box(8 + i * 17, 76, 3, 40, '#a8765a66')) +
  floorArt[1] +
  box(0, 112, 70, 8, trim) +
  `<rect width="70" height="26" fill="url(#ceil)"/>`
const sconce =
  glow(35, 38, 30, 34) + box(29, 42, 12, 6, wood, 3) + path('M26 42Q28 27 35 27Q42 27 44 42Z', '#ffe3a6')

/** A wall between two spaces. A doorway leaves an opening below; its door is animated by the scene. */
function wallPost(x: number, y: number, door: boolean) {
  if (!door) return box(x - 5, y - 6, 10, CELL_H + 2, trim)
  return (
    box(x - 12, y + 60, 24, 98, wood) +
    box(x - 10, y + 68, 20, 90, '#4b2f2b') +
    box(x - 5, y - 6, 10, 68, trim) +
    box(x - 14, y + 58, 28, 10, wood, 2) +
    box(x - 12, y + 59, 24, 4, honey) +
    box(x - 11, y + 155, 22, 4, honey)
  )
}
/** Glass lift running from a landing up through the ceiling into the landing above. */
function liftShaft(x: number, y: number, faint: boolean) {
  const shaft =
    box(x - 27, y - CELL_H + 42, 54, CELL_H + 114, '#cdeff033') +
    box(x - 28, y - CELL_H + 42, 4, CELL_H + 114, '#47656a') +
    box(x + 24, y - CELL_H + 42, 4, CELL_H + 114, '#47656a') +
    box(x - 30, y - CELL_H + 36, 60, 10, teal, 3) +
    box(x - 30, y + 152, 60, 7, teal, 2)
  // Inside a wide room the shaft is clear glass, so the room behind still reads as one space.
  return faint ? `<g opacity=".35">${shaft}</g>` : shaft
}
const liftSign = box(17, 16, 36, 17, teal, 4) + label(36, 29, 'LIFT', 10)

export type View = { minX: number; maxX: number; rows: number; pad?: number }
export const CELL_W = 300
export const CELL_H = 166
export const MIN_PAD = 120 // street left visible either side of the building
const TOP = 180
export const sceneSize = (v: View) => ({
  w: (v.maxX - v.minX + 1) * PITCH + 2 * (v.pad ?? MIN_PAD),
  h: TOP + v.rows * CELL_H + 80,
})
/** Top-left corner of a bay's room in scene units; its hallway landing is just to the left. */
export const bayOrigin = (v: View, x: number, y: number) => ({
  x: (v.pad ?? MIN_PAD) + LANDING + (x - v.minX) * PITCH,
  y: TOP + (v.rows - 1 - y) * CELL_H,
})

/** Pavement and road running the whole width of the scene, in front of the building. */
function streetArt(w: number, ground: number, lamps: boolean) {
  const lamp = (x: number) =>
    glow(x, ground - 95, 34) +
    box(x - 4, ground - 92, 8, 116, '#4a6f73') +
    box(x - 10, ground + 17, 20, 10, '#4a6f73', 4) +
    box(x - 14, ground - 106, 28, 18, '#4a6f73', 8) +
    box(x - 10, ground - 101, 20, 12, '#ffe6a0', 5)
  return (
    box(0, ground + 18, w, 34, '#e3d0b2') +
    repeat(Math.ceil(w / 62), (i) => box(i * 62 + 2, ground + 20, 58, 30, '#e9d9bd', 6)) +
    box(0, ground + 52, w, 6, '#8f877b') +
    box(0, ground + 58, w, 28, '#6d7a7c') +
    repeat(Math.ceil(w / 90), (i) => box(i * 90 + 20, ground + 71, 42, 3, '#f3e6b8', 1)) +
    (lamps ? lamp(46) + lamp(w - 46) : '')
  )
}
/** The front door frame; its glass leaves are animated by the scene. */
const entranceArt = (x: number, y: number, open: boolean) =>
  box(x - 28, y + 66, 56, 96, '#fff5d655') +
  box(x - 30, y + 64, 6, 99, wood) +
  box(x + 24, y + 64, 6, 99, wood) +
  box(x - 36, y + 46, 72, 20, open ? teal : '#a54641', 5) +
  label(x, y + 60, open ? 'ENTRY' : 'CLOSED', 11) +
  box(x - 34, y + 64, 68, 6, honey, 2)

export type Look = { name: string; uniform: number; open: boolean; place?: keyof typeof ROOFS }
/** A piece of the hotel picture and where it goes, in scene units. */
export type Layer = { url: string; x: number; y: number }
/** Drawn separately so that a change to one room only repaints that room. */
export function houseArt(cells: string[], rooms: Room[], v: View, look: Look): Layer[] {
  const built = (x: number, y: number) => cells.includes(`${x},${y}`)
  const covered = (x: number, y: number) =>
    cells.some((c) => {
      const [cx, cy] = c.split(',').map(Number)
      return cx === x && cy > y
    })
  // A pitched roof caps each stretch of bays with nothing but sky overhead.
  const runs: { x: number; y: number; n: number }[] = []
  for (let y = 0; y < v.rows; y++)
    for (let x = 0; x < COLS; x++) {
      if (!built(x, y) || covered(x, y)) continue
      const last = runs[runs.length - 1]
      if (last && last.y === y && last.x + last.n === x) last.n++
      else runs.push({ x, y, n: 1 })
    }
  const signRun = runs.reduce((a, b) => (b.n > a.n || (b.n === a.n && b.y > a.y) ? b : a))
  const ground = bayOrigin(v, 0, 0).y + 162
  const bays = cells.map((c) => c.split(',').map(Number))
  const xs = bays.filter(([, y]) => !y).map(([x]) => x)
  const left = bayOrigin(v, Math.min(...xs), 0).x - LANDING,
    right = bayOrigin(v, Math.max(...xs), 0).x + CELL_W
  const door = bayOrigin(v, rooms.find((r) => r.kind === 'lobby')!.x, 0).x + ENTRANCE
  const eachBay = (draw: (o: { x: number; y: number }, x: number, y: number) => string) =>
    bays.map(([x, y]) => draw(bayOrigin(v, x, y), x, y)).join('')
  // Bays swallowed by a wider room have no landing or doors of their own.
  const covering = (x: number, y: number) =>
    rooms.find(
      (r) => r.y >= 0 && x >= r.x && x < r.x + widthOf(r.kind) && y >= r.y && y < r.y + heightOf(r.kind),
    )
  const joined = (x: number, y: number) => x > (covering(x, y)?.x ?? x)
  // Upper bays of a tall room are a gallery open to the room below.
  const gallery = (x: number, y: number) => y > (covering(x, y)?.y ?? y)
  const inside: Layer[] = []
  const back =
    streetArt(sceneSize(v).w, ground, (v.pad ?? MIN_PAD) >= MIN_PAD) +
    dot((left + right) / 2, ground + 12, (right - left) / 2 + 40, '#23493a44', 14) +
    runs
      .map((run) => {
        const o = bayOrigin(v, run.x, run.y)
        return at(
          o.x - LANDING,
          o.y - 8,
          roof(run.n * PITCH, run === signRun ? look.name : undefined, ROOFS[look.place ?? 'lodge']),
        )
      })
      .join('') +
    // Timber braces show what holds up an overhang or bridge.
    eachBay((o, x, y) =>
      y && !built(x, y - 1)
        ? [-1, 1]
            .filter((side) => built(x + side, y - 1))
            .map((side) =>
              path(`M${o.x + (side < 0 ? -LANDING : 300)} ${o.y + 166}h${-side * 92}l${side * 92} 62Z`, trim),
            )
            .join('')
        : '',
    ) +
    eachBay((o) => box(o.x - LANDING - 9, o.y - 9, PITCH + 18, CELL_H + 10, '#8a5a44', 9)) +
    eachBay((o, x, y) => {
      if (joined(x, y)) return ''
      const r = covering(x, y)
      const lift = built(x, y - 1) || built(x, y + 1)
      const hallway = `<svg x="${o.x - LANDING}" y="${o.y}" width="70" height="160" viewBox="0 0 70 160">${landing}${lift ? liftSign : sconce}</svg>`
      if (r && r.y !== y) return hallway
      const width = r ? roomWidth(r.kind) : 300,
        tall = r ? roomHeight(r.kind) : 160
      inside.push({
        url: svg(width, tall, r ? roomArt(r, look.uniform) : bareBay, 1.6),
        x: o.x,
        y: o.y - tall + 160,
      })
      return hallway
    })
  const front =
    eachBay(
      (o, x, y) =>
        (joined(x, y) ? '' : wallPost(o.x - LANDING, o.y, built(x - 1, y)) + wallPost(o.x, o.y, true)) +
        (built(x + 1, y) ? '' : wallPost(o.x + CELL_W, o.y, false)),
    ) +
    eachBay(
      (o, x, y) =>
        (gallery(x, y)
          ? (joined(x, y) ? '' : box(o.x - LANDING - 12, o.y + 158, LANDING + 12, 12, wood, 3)) +
            box(o.x, o.y + 151, PITCH - LANDING + (joined(x + 1, y) ? LANDING : 0), 9, trim, 2) +
            box(o.x, o.y + 116, PITCH - LANDING + (joined(x + 1, y) ? LANDING : 0), 5, honey, 2) +
            repeat(joined(x + 1, y) ? 13 : 11, (i) => box(o.x + 4 + i * 29, o.y + 118, 4, 34, wood))
          : box(o.x - LANDING - 12, o.y + 157, PITCH + 24, 14, '#8a5a44', 6) +
            box(o.x - LANDING - 10, o.y + 157, PITCH + 20, 5, honey, 2.5)) +
        // A terrace under a bridge: open sky above, with a low railing.
        (covered(x, y) && !built(x, y + 1)
          ? repeat(13, (i) => box(o.x - LANDING + 8 + i * 29, o.y - 38, 6, 32, wood)) +
            box(o.x - LANDING, o.y - 42, PITCH, 8, honey, 3)
          : ''),
    ) +
    eachBay((o, x, y) =>
      built(x, y + 1) ? liftShaft(o.x + LIFT_X, o.y, joined(x, y) || joined(x, y + 1)) : '',
    ) +
    // The front entrance and its steps down to the pavement belong to the lobby.
    entranceArt(door, bayOrigin(v, 0, 0).y, look.open) +
    repeat(
      3,
      (i) =>
        box(door - 32 - i * 8, ground + i * 9, 64 + i * 16, 10, wood, 3) +
        box(door - 32 - i * 8, ground + i * 9, 64 + i * 16, 5, '#df9c63', 3),
    ) +
    repeat(Math.round((right - left) / PITCH) + 1, (i) =>
      at(
        left + i * PITCH,
        ground + 13,
        repeat(10, (j) => dot(j * 8 - 36, -8 - (j % 3) * 4, 13, j % 2 ? '#498456' : '#649e58')) +
          repeat(9, (j) => dot(j * 8 - 33, -15 + (j % 3) * 5, 4, j % 2 ? '#ffad76' : milk)),
      ),
    )
  const { w, h } = sceneSize(v)
  return [{ url: svg(w, h, back, 1.6), x: 0, y: 0 }, ...inside, { url: svg(w, h, front, 1.6), x: 0, y: 0 }]
}

function svg(w: number, h: number, body: string, k = 2) {
  return (
    'data:image/svg+xml;charset=utf-8,' +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${w * k}" height="${h * k}" viewBox="0 0 ${w} ${h}">${defs(body)}${body}</svg>`,
    )
  )
}
export const roomPreview = (r: Room, uniform = 0) =>
  svg(roomWidth(r.kind), roomHeight(r.kind), roomArt(r, uniform))
export const itemIcon = (i: number) => svg(60, 80, lifted(at(30, 74, pieces[i])))
export const bedIcon = (i: number) => svg(140, 120, lifted(at(-36, -24, bedArt(i, '#2b86a8', '#55b3cc'))))
export const pictureIcon = (i: number) => svg(70, 74, lifted(at(-47, -16, wallPieces[i])))
export const surfaceIcon = (surface: 'wall' | 'floor', i: number) =>
  svg(
    60,
    40,
    surface === 'wall'
      ? `<svg width="60" height="40" viewBox="0 0 90 60">${wallArt(i)}</svg>`
      : `<svg width="60" height="40" viewBox="0 118 63 42">${floorArt[i]}</svg>`,
  )
export const kindName = (r: Room) =>
  r.kind === 'guest'
    ? `Room ${r.no}`
    : r.kind === 'suite'
      ? `Suite ${r.no}`
      : kinds[r.kind].name + (sleeps(r) || r.no > 1 ? ` ${r.no}` : '')

/** 0-5 guests in different outfits, 6 housekeeper, 7 concierge, 8 server, 9 VIP, 10 temporary cover. */
/** Trouser and shoe colours for a character, including the redressed staff that follow the first eleven. */
export function legColours(i: number) {
  const base = i >= 11 ? 6 + ((i - 11) % 3) : i
  const staff = base === 6 || base === 10
  return { trousers: staff || base === 7 ? '#46505e' : '#3f648f', shoes: staff ? '#5a3c30' : '#f4ece0' }
}

/** `bodyOnly` leaves out the shadow, legs and shoes, which the scene draws so that they can walk. */
export function person(i: number, uniform?: string, bodyOnly = false) {
  const staff = i === 6 || i === 10,
    vip = i === 9,
    skin = ['#ffcba0', '#c9875f', '#f7b98a'][i % 3],
    hair = vip ? '#e9e4d6' : ['#7a4a36', '#3f333c', '#c0673a', '#e8b455'][i % 4]
  const shirt =
    uniform ??
    [
      '#4f8fb5',
      '#d4574e',
      '#6c8f5a',
      '#8c6aa0',
      '#e08645',
      '#2c6f78',
      '#3b8780',
      '#34507a',
      '#c4654a',
      '#7d3a9c',
      '#8f969c',
    ][i]
  const { trousers, shoes } = legColours(i)
  // Four hair shapes keep travelers apart: tuft, bun, bob and crop.
  const style = vip ? 1 : i % 4
  const locks =
    style === 1
      ? dot(33, 8, 10, hair)
      : style === 2
        ? box(9, 24, 13, 30, hair, 7) + box(44, 24, 13, 30, hair, 7)
        : style === 0
          ? dot(43, 10, 8, hair, 7) + dot(34, 8, 9, hair, 7)
          : ''
  const arm = (x: number, lean: number) =>
    `<g transform="rotate(${lean} ${x + 4} 49)">${box(x, 46, 9, 19, shirt, 4.5)}${dot(x + 4.5, 65, 4.6, skin)}</g>`
  return svg(
    66,
    82,
    (bodyOnly
      ? ''
      : shadow(33, 78, 24, 5) +
        box(21, 62, 11, 15, trousers, 5) +
        box(34, 62, 11, 15, trousers, 5) +
        box(18, 73, 15, 7, shoes, 3.5) +
        box(33, 73, 15, 7, shoes, 3.5)) +
      arm(11, 12) +
      arm(46, -12) +
      box(17, 43, 32, 26, shirt, 12) +
      (style === 2 ? locks : '') +
      dot(33, 27, 23, hair, 22) +
      dot(33, 30, 20.5, skin, 19) +
      dot(12.5, 32, 4, skin, 5) +
      dot(53.5, 32, 4, skin, 5) +
      `<path d="M12 31Q8 7 33 6Q58 7 54 30Q49 20 39 17Q34 26 21 24Q15 26 12 31Z" fill="${paint(hair)}"/>` +
      (style === 2 ? '' : locks) +
      `<g fill="#3a2622"><ellipse cx="26" cy="32" rx="2.7" ry="3.4"/><ellipse cx="41" cy="32" rx="2.7" ry="3.4"/></g>` +
      `<g fill="#fff"><circle cx="27" cy="30.8" r=".9"/><circle cx="42" cy="30.8" r=".9"/></g>` +
      dot(20, 39, 4, '#f08f7c', 2.6) +
      dot(47, 39, 4, '#f08f7c', 2.6) +
      `<path d="M29.5 40.5q3.8 3.4 7.6 0" stroke="#8d3a31" fill="none" stroke-width="1.6" stroke-linecap="round"/>` +
      (vip
        ? // Gold crown, scarf and buttons, plus a sparkle, so a VIP stands out anywhere.
          path('M17 12L19 -1L27 7L33 -3L39 7L47 -1L49 12Q33 16 17 12Z', '#ffcb45') +
          dot(33, 9, 2.4, '#e06a6a') +
          box(20, 45, 26, 7, '#ffcb45', 3.5) +
          box(36, 50, 8, 18, '#ffcb45', 3.5) +
          dot(27, 57, 2.4, '#ffe58a') +
          dot(27, 64, 2.4, '#ffe58a') +
          path('M57 15l3 7 7 3-7 3-3 7-3-7-7-3 7-3Z', '#fff2a8')
        : staff
          ? box(15, 7, 36, 11, milk, 5.5) +
            box(24, 52, 18, 16, milk, 5) +
            box(54, 36, 3.5, 40, wood, 1.5) +
            box(46, 71, 19, 8, milk, 4)
          : i === 7
            ? path('M14 16Q15 3 33 3Q51 3 52 16Q33 11 14 16Z', '#34507a') +
              box(28, 8, 10, 6, '#ffc95f', 3) +
              box(29, 45, 8, 6, '#ffc95f', 3) +
              dot(33, 58, 2.2, '#ffc95f')
            : i === 8
              ? dot(33, 8, 15, '#fffaf0', 9) + box(22, 11, 22, 7, '#fffaf0', 3) + box(21, 51, 24, 18, milk, 6)
              : i === 1 || i === 5
                ? box(12, 14, 42, 8, honey, 4) + dot(33, 12, 16, '#e89042', 10)
                : i === 3
                  ? dot(46, 16, 6, '#f08f7c', 5)
                  : box(19, 46, 28, 6, '#ffd681', 3)),
  )
}
