import { brushes } from '@shared/multiplayer/arena'
import {
  hazards,
  goal,
  duration,
  reach,
  distance,
  castDelay,
  canCast,
  type Point,
  type State,
} from '../shared/rules'
export const colors = [
  '#57f9db',
  '#ff7670',
  '#ffda51',
  '#ba9bff',
  '#71beff',
  '#ffa753',
  '#b6ef69',
  '#ff87ce',
]
const navy = '#10243c',
  cream = '#fff4c5',
  gold = '#ffce47'
type Pen = CanvasRenderingContext2D
function ring(
  c: Pen,
  x: number,
  y: number,
  r: number,
  w: number,
  color: string,
  a = 0,
  b = Math.PI * 2,
) {
  c.beginPath()
  c.arc(x, y, r, a, b)
  c.strokeStyle = color
  c.lineWidth = w
  c.stroke()
}
function polygon(c: Pen, color: string, ...points: number[]) {
  c.beginPath()
  c.moveTo(points[0], points[1])
  for (let j = 2; j < points.length; j += 2) c.lineTo(points[j], points[j + 1])
  c.closePath()
  c.fillStyle = color
  c.fill()
}
// 木板、铆钉和缆绳固定不动，按地图预绘制一次。
let deck: HTMLCanvasElement | undefined
let mapIndex = -1
function pier(map: number) {
  if (deck && mapIndex === map) return deck
  deck = document.createElement('canvas')
  deck.width = 1920
  deck.height = 1080
  const c = deck.getContext('2d')!
  c.scale(2, 2)
  const { box, dot, line } = brushes(c)
  const wood = [
    ['#cf9058', '#dda066', '#d8995e', '#d4985d'],
    ['#b97951', '#cc8862', '#bf8054', '#bf875f'],
    ['#938899', '#887d91', '#857991', '#98899c'],
  ][map]
  const g = c.createLinearGradient(0, 0, 0, 540)
  g.addColorStop(0, ['#1cbac0', '#207fbb', '#503a85'][map])
  g.addColorStop(1, ['#096595', '#064c85', '#142e64'][map])
  c.fillStyle = g
  c.fillRect(0, 0, 960, 540)
  for (let i = 1; i < 220; i++) {
    const x = (i * 137) % 960,
      y = (i * 67) % 540
    box(x, y, 8 + (i % 17), 3, '#ceffff38', 2)
  }
  box(23, 34, 914, 491, '#072e4d88', 28)
  box(29, 28, 902, 490, navy, 20)
  box(34, 32, 892, 480, '#6b4239', 17)
  box(37, 36, 886, 467, '#744939', 10)
  c.save()
  c.beginPath()
  c.roundRect(38, 37, 884, 464, 10)
  c.clip()
  let seed = 45
  const rand = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  for (let j = 0; j < 12; j++) {
    const v = 37 + j * 39
    for (let u = 38 - (j % 3) * 88; u < 925; u += 270) {
      box(u, v, 268, 37, wood[Math.floor(rand() * 4)], 4)
      box(u + 3, v, 262, 2, '#ffe4a777')
      box(u + 4, v + 34, 260, 3, '#5a26231c')
      for (let n = 0; n < 13; n++) {
        const x = u + 12 + rand() * 155,
          y = v + 4 + rand() * 29
        line(x, y, x + rand() * 83, y + rand() * 2, 1 + rand(), n % 2 ? '#52272916' : '#ffe9ac27')
      }
      for (const x of [u + 8, u + 260]) {
        dot(x, v + 18, 2.4, '#623c34aa')
        dot(x, v + 17, 1, '#ffe5b3')
      }
    }
  }
  ring(c, 480, 270, 148, 4, '#ffeec038')
  ring(c, 480, 270, 136, 1, '#ffeec059')
  for (let i = 0; i < 8; i++) {
    c.save()
    c.translate(480, 270)
    c.rotate((i * Math.PI) / 4)
    polygon(c, '#fff3ba34', -14, -39, 0, i % 2 ? -96 : -130, 14, -39, 0, -24)
    c.restore()
  }
  c.restore()
  for (const y of [37, 502]) {
    line(44, y, 916, y, 10, navy)
    line(44, y, 916, y, 6, '#ffcc80')
    for (let i = 47; i < 915; i += 10) line(i, y - 3, i + 4, y + 3, 2, '#ac6f46')
  }
  for (const x of [38, 922]) {
    line(x, 40, x, 500, 9, navy)
    line(x, 40, x, 500, 5, '#ffcc80')
  }
  for (const [x, y] of [
    [41, 38],
    [919, 38],
    [41, 502],
    [919, 502],
    [268, 37],
    [692, 37],
    [268, 502],
    [692, 502],
    [38, 270],
    [922, 270],
  ]) {
    dot(x, y + 5, 16, navy)
    dot(x, y, 15, '#8d573e')
    dot(x, y - 2, 13, '#eeb677')
    ring(c, x, y - 2, 8, 2, '#ab6a40')
  }
  mapIndex = map
  return deck
}
function vortex(c: Pen, p: Point, r: number, t: number) {
  const { dot } = brushes(c)
  c.save()
  c.translate(p.x, p.y)
  dot(0, 4, r + 8, '#45213982')
  dot(0, 0, r + 6, navy)
  ring(c, 0, 0, r + 3, 4, '#ffa643')
  for (let i = 0; i < 16; i++)
    ring(c, 0, 0, r + 3, 4, '#572d29', (i * Math.PI) / 8, (i * Math.PI) / 8 + 0.18)
  const water = c.createRadialGradient(0, 0, 1, 0, 0, r)
  water.addColorStop(0, '#070e26')
  water.addColorStop(0.33, '#0d2d62')
  water.addColorStop(0.74, '#068bc5')
  water.addColorStop(1, '#76f4f6')
  c.fillStyle = water
  c.beginPath()
  c.arc(0, 0, r, 0, Math.PI * 2)
  c.fill()
  c.rotate(t * 0.002)
  for (let i = 0; i < 5; i++) {
    c.rotate(Math.PI * 0.4)
    c.beginPath()
    c.moveTo(r * 0.98, 0)
    c.bezierCurveTo(r * 0.85, -r * 0.69, -r * 0.14, -r * 0.9, -r * 0.36, -r * 0.03)
    c.bezierCurveTo(-r * 0.02, -r * 0.8, r * 0.77, -r * 0.44, r * 0.98, 0)
    c.fillStyle = i % 2 ? '#9bfcff' : '#dcffff'
    c.fill()
    dot(r * 0.58, r * 0.27, 2.5, cream)
  }
  c.restore()
}
// 选图直接复用战场画布，避免预览与地图布局不一致。
export function preview(map: number) {
  const thumb = document.createElement('canvas')
  thumb.width = 240
  thumb.height = 135
  const c = thumb.getContext('2d')!
  c.scale(0.25, 0.25)
  c.drawImage(pier(map), 0, 0, 960, 540)
  for (const v of hazards(map, duration - 900)) vortex(c, v, v.radius * 1.75, 900)
  return thumb.toDataURL()
}
function anchor(c: Pen, x: number, y: number, a: number, size = 1) {
  const { line, dot } = brushes(c)
  c.save()
  c.translate(x, y)
  c.rotate(a)
  c.scale(size, size)
  for (const [w, col] of [
    [9, navy],
    [4, gold],
  ] as const) {
    line(-13, 0, 10, 0, w, col)
    line(-4, -6, -4, 6, w, col)
    ring(c, 0, 0, 12, w, col, -1.48, 1.48)
  }
  polygon(c, gold, -8, -11, 5, -16, 2, -7)
  polygon(c, gold, -8, 11, 5, 16, 2, 7)
  dot(-13, 0, 5, gold)
  dot(-13, 0, 2, navy)
  c.restore()
}
function pirate(c: Pen, s: State, i: number, me: boolean, a: number, t: number) {
  const p = s.players[i],
    caught = s.hooks.some((h) => h.target === i)
  const { dot, box, line, text } = brushes(c),
    col = colors[i]
  c.save()
  c.translate(p.x, p.y)
  if (p.dash) {
    for (let k = 1; k < 5; k++)
      dot(-k * 13 * Math.cos(p.heading), -k * 13 * Math.sin(p.heading), 19 - k * 3, col + '90')
  }
  box(-20, 10, 40, 15, '#31142961', 8)
  if (p.guard) dot(0, 0, 29, '#b7faff7a')
  if (p.guard || me || caught) ring(c, 0, 0, 27, 2.5, caught ? '#ff4248' : p.guard ? '#fff' : cream)
  if (canCast(s, i)) {
    line(0, 0, Math.cos(a) * 30, Math.sin(a) * 30, 6, navy)
    anchor(c, Math.cos(a) * 33, Math.sin(a) * 33, a, 0.7)
  }
  if (p.cast)
    ring(c, 0, 0, 24, 3, col, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - p.cast / castDelay))
  const dir = Math.cos(a) >= 0 ? 1 : -1
  c.scale(dir, 1)
  for (const j of [-1, 1]) {
    box(j * 9 - 7, 12, 14, 8, '#f68932', 4)
    dot(j * 16, 5, 7, navy)
  }
  dot(0, 0, 21, navy)
  box(-16, -6, 33, 21, '#fff4d7', 10)
  dot(7, -21, 5, col)
  polygon(c, col, -12, -11, -29, -22, -26, -11, -33, -7, -12, -7)
  box(-21, -15, 42, 12, col, 6)
  box(-15, -13, 30, 3, '#ffffff55', 2)
  dot(4, -9, 3, navy)
  dot(9, 2, 3.1, navy)
  line(-14, -5, -3, 0, 3, navy)
  dot(-5, 2, 6, navy)
  polygon(c, '#f89128', -1, 7, 10, 7, 5, 12)
  c.restore()
  const label = me ? '我' : p.name.slice(0, 6)
  const width = label.length * 12 + 24
  const lx = Math.max(width / 2 + 3, Math.min(957 - width / 2, p.x))
  const ly = p.y < 89 ? p.y + 38 : p.y - 39
  box(lx - width / 2, ly - 10, width, 20, navy, 6)
  text(label, lx, ly, 12, me ? gold : col)
  if (me) {
    const y = ly - 14 + Math.sin(t * 0.008) * 2
    polygon(c, gold, lx - 6, y - 7, lx + 6, y - 7, lx, y)
  }
}
export function draw(c: Pen, s: State, me: number, angle: number, cursor?: Point) {
  const { box, dot, line, text } = brushes(c)
  const p = s.players[me],
    t = duration - s.clock - s.ready
  c.drawImage(pier(s.map), 0, 0, 960, 540)
  c.lineCap = 'round'
  for (const v of hazards(s.map, s.clock)) vortex(c, v, v.radius, t)
  const caught = s.hooks.some((h) => h.target === me)
  if (!p.respawn && !s.ready && !caught && cursor) {
    const d = Math.min(distance(p, cursor), reach)
    c.setLineDash([6, 7])
    line(p.x, p.y, p.x + Math.cos(angle) * d, p.y + Math.sin(angle) * d, 2.5, '#fffce9b8')
    c.setLineDash([])
  }
  for (const h of s.hooks) {
    const from = s.players[h.owner],
      to = h.target >= 0 ? s.players[h.target] : h
    line(from.x, from.y, to.x, to.y, 7, navy)
    line(from.x, from.y, to.x, to.y, 4, h.phase === 'reel' ? gold : colors[h.owner])
    c.setLineDash([2, 8])
    line(from.x, from.y, to.x, to.y, 4, '#422e36aa')
    c.setLineDash([])
    if (h.target < 0) anchor(c, to.x, to.y, h.angle)
    else ring(c, to.x, to.y, 30, 3, '#ff6036')
  }
  const order = s.players.map((_, i) => i).filter((i) => i !== me)
  for (const i of [...order, me]) {
    const q = s.players[i]
    if (!q.left && !q.respawn) pirate(c, s, i, i === me, i === me ? angle : q.angle, t)
  }
  for (const e of s.effects) {
    const sink = e.kind === 'sink'
    const k = 1 - e.ttl / (sink ? 880 : e.kind === 'cast' ? 170 : 550)
    c.save()
    c.globalAlpha = Math.min(1, (1 - k) * 2.3)
    if (sink || e.kind === 'hook' || e.kind === 'escape') {
      const col = sink ? '#b5faff' : gold
      for (let n = 0; n < 12; n++) {
        const d = (sink ? 70 : 40) * k + 16
        dot(
          e.x + Math.cos(n * 2.4) * d,
          e.y + Math.sin(n * 2.4) * d - 28 * k * (1 - k),
          5 - 4 * k,
          col,
        )
      }
      const msg = sink
        ? e.owner < 0
          ? e.penalty
            ? '落水 −1'
            : '落水'
          : '拖落 +2'
        : e.kind === 'hook'
          ? '命中 +1'
          : '断绳！'
      const x = Math.min(911, Math.max(49, e.x)),
        y = Math.max(18, e.y - 26 - k * 39)
      box(x - 44, y - 14, 88, 28, navy, 9)
      text(msg, x, y, 16, e.owner < 0 ? '#ff8b78' : colors[e.owner])
    }
    c.restore()
  }
  const sec = Math.ceil(s.clock / 1000)
  const timeColor = sec <= 15 ? '#ff887e' : gold
  polygon(c, navy, 303, 0, 657, 0, 636, 32, 324, 32)
  polygon(c, timeColor, 427, 0, 533, 0, 522, 40, 438, 40)
  text('先得 ' + goal + ' 分', 375, 16, 15, cream)
  text(Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'), 481, 19, 24, navy)
  text(['双涡码头', '潮汐航道', '风暴之眼'][s.map], 585, 16, 15, cream)
  const note = p.respawn
    ? '落水 · ' + (p.respawn / 1000).toFixed(1) + ' 秒后复活'
    : caught
      ? p.boost
        ? '被钩住了！'
        : '被钩住了！空格挣脱'
      : p.guard
        ? '复活保护 · 出钩解除'
        : s.hooks.some((h) => h.owner === me && h.target >= 0)
          ? '收绳中 · 走位拖进漩涡'
          : t < 6000
            ? '命中 +1　拖入漩涡再 +2'
            : ''
  if (note && !s.ready) {
    box(343, 503, 274, 32, navy, 10)
    text(note, 480, 520, 15, caught ? '#ff887e' : cream)
  }
  if (cursor && !p.respawn && !s.ready) {
    ring(c, cursor.x, cursor.y, 11, 2, navy)
    ring(c, cursor.x, cursor.y, 9, 2, canCast(s, me) ? '#fff' : '#ffa771')
    dot(cursor.x, cursor.y, 2, navy)
  }
  if (s.ready) {
    box(0, 0, 960, 540, '#03183145')
    dot(480, 241, 47, navy)
    ring(
      c,
      480,
      241,
      43,
      4,
      gold,
      -Math.PI / 2,
      -Math.PI / 2 + (2 * Math.PI * (s.ready % 1000)) / 1000,
    )
    text(String(Math.ceil(s.ready / 1000)), 480, 240, 48, gold)
    box(355, 300, 250, 38, navy, 19)
    text('让漩涡挡在你和对手之间', 480, 319, 17, cream)
  }
}
