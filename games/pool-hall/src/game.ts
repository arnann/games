import { brushes } from '@shared/multiplayer/arena'
import { targets, type State } from '../shared/rules'
import { L, R, T, B, r, pockets, trace, freeSpot, type Point, type Ball } from '../shared/table'

export const colors = [
  '#fff9e6',
  '#ffbc16',
  '#2368d5',
  '#e53b30',
  '#8740c9',
  '#ff7922',
  '#199761',
  '#9e2839',
  '#131929',
]
export const paintOf = (n: number) => colors[n > 8 ? n - 8 : n]

function table() {
  const layer = document.createElement('canvas')
  layer.width = 1920
  layer.height = 1080
  const c = layer.getContext('2d')!
  c.scale(2, 2)
  const { box, dot, line, text } = brushes(c)
  function panel(
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number,
    stops: string[],
  ) {
    const g = c.createLinearGradient(x, y, x, y + height)
    stops.forEach((stop, i) => g.addColorStop(i / (stops.length - 1), stop))
    c.fillStyle = g
    c.beginPath()
    c.roundRect(x, y, width, height, radius)
    c.fill()
  }
  function polygon(points: number[][], color: string) {
    c.beginPath()
    for (const [x, y] of points) c.lineTo(x, y)
    c.closePath()
    c.fillStyle = color
    c.fill()
  }
  box(0, 0, 960, 540, '#061716', 32)
  panel(2, 3, 956, 531, 31, ['#f6d790', '#996034', '#49281b', '#dfb066', '#693a22'])
  panel(6, 7, 948, 522, 28, ['#7b401e', '#492415', '#874220', '#3e1b13', '#8e4a27'])
  let seed = 231
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 170; i++) {
    const y = random() * 22 + 7
    for (const v of [y, 537 - y])
      line(
        27 + random() * 550,
        v,
        602 + random() * 330,
        v + random() * 1.8,
        0.7,
        i % 2 ? '#ffffaa15' : '#18080725',
      )
  }
  for (const x of [11, 949]) line(x, 31, x, 500, 1, '#ffd79a73')
  box(27, 31, 906, 476, '#150f0c', 18)
  box(31, 35, 898, 468, '#034a3c', 16)
  const felt = c.createRadialGradient(473, 226, 30, 480, 262, 480)
  felt.addColorStop(0, '#14866e')
  felt.addColorStop(0.7, '#08755e')
  felt.addColorStop(1, '#055649')
  c.fillStyle = felt
  c.fillRect(L, T, R - L, B - T)
  for (let i = 0; i < 51000; i++)
    box(L + random() * 864, T + random() * 432, 0.8, 0.7, i % 2 ? '#cafff816' : '#00232720')
  c.save()
  c.globalAlpha = 0.13
  text('P O O L    H A L L', 480, 265, 24)
  text('◆   台  球  会  馆   ◆', 480, 289, 12)
  c.restore()
  line(264, T, 264, B, 1, '#c9f9de33')
  for (const x of [264, 696]) dot(x, 270, 3, '#ddf4d877')
  for (const x of [156, 264, 372, 588, 696, 804])
    for (const y of [19, 519])
      polygon(
        [
          [x - 4, y],
          [x, y - 6],
          [x + 4, y],
          [x, y + 6],
        ],
        '#f9dc9d',
      )
  for (const x of [18, 942])
    for (const y of [162, 270, 378])
      polygon(
        [
          [x - 5, y],
          [x, y - 4],
          [x + 5, y],
          [x, y + 4],
        ],
        '#f9dc9d',
      )
  for (let i = 0; i < 4; i++) {
    c.save()
    if (i === 1) {
      c.translate(960, 540)
      c.rotate(Math.PI)
    }
    if (i === 2) {
      c.translate(0, 540)
      c.rotate(-Math.PI / 2)
    }
    if (i === 3) {
      c.translate(960, 0)
      c.rotate(Math.PI / 2)
    }
    const y = i < 2 ? T : L
    for (const [a, b] of i < 2
      ? [
          [79, 455],
          [505, 881],
        ]
      : [[85, 455]]) {
      c.shadowBlur = 12
      c.shadowOffsetY = 5
      c.shadowColor = '#001b18aa'
      polygon(
        [
          [a - 11, y - 20],
          [b + 11, y - 20],
          [b, y],
          [a, y],
        ],
        '#13846b',
      )
      c.shadowBlur = 0
      c.shadowOffsetY = 0
      line(a, y, b, y, 2, '#55c397')
      line(a - 10, y - 18, b + 10, y - 18, 3, '#07503f')
    }
    c.restore()
  }
  for (const p of pockets) {
    const { x, y } = p
    dot(x, y, 29, '#b88a44')
    dot(x, y, 27, '#181919')
    dot(x, y, 23, '#463528')
    dot(x, y, 21, '#070c0b')
    c.beginPath()
    c.arc(x, y, 19, 0.35, Math.PI - 0.35)
    c.strokeStyle = '#635246'
    c.lineWidth = 2
    c.stroke()
  }
  return layer
}
function sphere(c: CanvasRenderingContext2D, b: Ball) {
  const { dot, box, text } = brushes(c)
  c.save()
  c.translate(b.x, b.y)
  dot(1, 3, r + 1, '#021a1977')
  c.beginPath()
  c.arc(0, 0, r, 0, Math.PI * 2)
  c.clip()
  dot(0, 0, r, paintOf(b.n))
  if (b.n > 8) {
    c.save()
    c.rotate((b.x + b.y) * 0.028)
    box(-r, -r, 2 * r, 5, '#fff9df')
    box(-r, r - 5, 2 * r, 5, '#fff9df')
    c.restore()
  }
  if (b.n) {
    dot(0, 0, 6.7, '#fffbe8')
    text(String(b.n), 0, 0.8, b.n < 10 ? 10.8 : 9, '#101721')
  }
  const g = c.createRadialGradient(-4, -6, 1, -2, -3, 16)
  g.addColorStop(0, '#fff8')
  g.addColorStop(0.35, '#fff0')
  g.addColorStop(0.65, '#0000000b')
  g.addColorStop(0.89, '#00041783')
  g.addColorStop(1, '#96ffeb77')
  c.fillStyle = g
  c.fillRect(-r, -r, 24, 24)
  dot(-4, -7, 2.1, '#ffffffe0')
  c.restore()
}
export type Guide = {
  angle: number
  power: number
  dragging: boolean
  placing: boolean
  point?: Point
}
export function createRenderer() {
  const layer = table()
  return (c: CanvasRenderingContext2D, s: State, guide: Guide) => {
    const { dot, line } = brushes(c)
    const [cue] = s.balls
    c.drawImage(layer, 0, 0, 960, 540)
    if (s.phase === 'aim' && !s.winner && !guide.placing && s.placed) {
      const { angle, power } = guide
      const ghost = trace(s.balls, angle)
      const b = ghost.target,
        valid = !b || targets(s).includes(b)
      const col = valid ? '#fffbd7dc' : '#ff877c'
      c.save()
      c.setLineDash([6, 5])
      line(cue.x, cue.y, ghost.x, ghost.y, 1.5, col)
      c.setLineDash([])
      c.strokeStyle = col
      c.lineWidth = 1.8
      c.beginPath()
      c.arc(ghost.x, ghost.y, r, 0, Math.PI * 2)
      c.stroke()
      if (b) {
        const nx = (b.x - ghost.x) / (2 * r),
          ny = (b.y - ghost.y) / (2 * r)
        line(b.x, b.y, b.x + nx * 91, b.y + ny * 91, 2.6, col)
        const tangent = Math.cos(angle) * ny - Math.sin(angle) * nx
        line(
          ghost.x,
          ghost.y,
          ghost.x + ny * tangent * 69,
          ghost.y - nx * tangent * 69,
          1.5,
          '#aee7ffe0',
        )
      }
      c.translate(cue.x, cue.y)
      c.rotate(angle)
      const top = -r - 7 - (guide.dragging ? power * 0.72 : 0)
      c.shadowColor = '#07151399'
      c.shadowBlur = 6
      c.shadowOffsetY = 6
      line(top - 320, 0, top - 120, 0, 10, '#211616')
      line(top - 183, 0, top, 0, 6, '#f6c57c')
      c.shadowBlur = 0
      c.shadowOffsetY = 0
      line(top - 181, -2, top, -2, 1.5, '#fff1bc')
      line(top - 13, 0, top - 3, 0, 6, '#fffeea')
      line(top - 4, 0, top, 0, 6, '#69b3d9')
      for (const d of [188, 194, 223, 228]) line(top - d, 0, top - d + 3, 0, 10, '#eaba71')
      c.restore()
    }
    for (const b of s.balls) {
      if (b.down || (!b.n && guide.placing)) continue
      sphere(c, b)
    }
    if (guide.placing) {
      const p = guide.point ?? cue
      const ok = freeSpot(s.balls, p)
      const color = ok ? '#bfffa1' : '#ff695b'
      dot(p.x, p.y, r + 4, color)
      sphere(c, { ...cue, x: p.x, y: p.y })
      line(p.x - 24, p.y, p.x - 16, p.y, 2, color)
      line(p.x + 16, p.y, p.x + 24, p.y, 2, color)
    }
  }
}
