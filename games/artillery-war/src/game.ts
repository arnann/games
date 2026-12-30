import { brushes, blast } from '@shared/multiplayer/arena'
import { unit, sea, launch, fly, ground, type State, type Aim } from '../shared/rules'
const ink = '#251f47'
export const colors = ['#53dcff', '#ff8155', '#c6ff75', '#ff91d4']
export function draw(
  c: CanvasRenderingContext2D,
  s: State,
  id: string,
  aim: Aim,
  can: boolean,
  origin?: { x: number; y: number },
) {
  const { text, box, line, dot } = brushes(c)
  const sky = c.createLinearGradient(0, 0, 0, 480)
  sky.addColorStop(0, '#46408b')
  sky.addColorStop(0.45, '#ba75ad')
  sky.addColorStop(0.84, '#ffc38a')
  c.fillStyle = sky
  c.fillRect(0, 0, 960, 540)
  for (let i = 1; i < 85; i++)
    dot((i * 71) % 963, (i * i * 7) % 216, (i % 3) * 0.6 + 0.6, '#fff5c78c')
  dot(735, 153, 61, '#fff4c1')
  for (let i = 0; i < 9; i++) {
    const x = ((i * 321 + i * 74) % 1040) - 32,
      y = 145 + ((i * 37) % 133)
    for (let j = 0; j < 4; j++) dot(x + j * 19, y - 6 * (j % 2), 20, '#ffe5c7')
    box(x - 36, y, 128, 17, '#ffe5c7', 10)
  }
  for (let j = 0; j < 3; j++) {
    c.beginPath()
    c.moveTo(0, 540)
    for (let i = 0; i <= 1000; i += 40)
      c.lineTo(i, 231 + j * 65 + 54 * Math.sin(i / 51 + j * 2) + Math.sin(i / 13) * 27)
    c.lineTo(1000, 540)
    c.fillStyle = ['#a55e91', '#754a85', '#543773'][j]
    c.fill()
  }
  const land = (y: number, color: string) => {
    c.beginPath()
    c.moveTo(0, 540)
    s.map.forEach((v, i) => c.lineTo(i * unit, v + y))
    c.lineTo(960, 540)
    c.fillStyle = color
    c.fill()
  }
  land(0, ink)
  land(3, '#ffdf6f')
  land(10, '#f38c3e')
  land(17, '#8a4348')
  land(24, '#62334c')
  for (let i = 0; i < 575; i++) {
    const x = (i * 137) % 967,
      y = (i * 97) % 541
    if (y > ground(s.map, x) + 28)
      box(x, y, 4 + (i % 14), 3 + (i % 6), i % 3 ? '#74394e' : '#482e4c', 3)
  }
  box(0, sea, 960, 50, '#3a92be')
  for (let i = 0; i < 56; i++) dot(i * 18, sea + 6, 10, '#64dcdf')
  for (let i = 0; i < 80; i++)
    box((i * 119) % 969, sea + 8 + ((i * 23) % 36), 7 + (i % 16), 2, '#96eae9')
  const p = s.pilots[s.active]
  if (can && aim.type !== 3) {
    const b = launch(p, aim)
    for (let i = 0; i < 70; i++) {
      fly(b, s.wind, 0.01)
      if (b.y >= ground(s.map, b.x) || (b.type === 2 && b.vy >= 0)) break
      if (i % 6 === 0) {
        dot(b.x, b.y, 4, ink)
        dot(b.x, b.y, 2.6, '#fffac3')
      }
    }
    if (origin) {
      const x = origin.x + Math.cos(aim.angle) * aim.power * 2.2,
        y = origin.y - Math.sin(aim.angle) * aim.power * 2.2
      line(origin.x, origin.y, x, y, 4, '#ffdc70')
      dot(origin.x, origin.y, 7, '#fff')
      dot(x, y, 6, '#ffdc70')
    }
  } else if (can) {
    c.setLineDash([8, 9])
    line(aim.target, 0, aim.target, sea, 3, '#ffec9c')
    c.setLineDash([])
  }
  for (const [i, t] of s.pilots.entries()) {
    if (!t.hp) continue
    const { x, y } = t
    if (t.chute) {
      line(x - 19, y - 28, x, y, 2, ink)
      line(x + 19, y - 28, x, y, 2, ink)
      c.beginPath()
      c.arc(x, y - 28, 23, Math.PI, 0)
      c.fillStyle = '#fff'
      c.fill()
    }
    const a = can && s.active === i ? aim.angle : x < 480 ? 0.64 : 2.5
    const u = x + Math.cos(a) * 28,
      v = y - 7 - Math.sin(a) * 28
    line(x, y - 7, u, v, 14, ink)
    line(x, y - 7, u, v, 8, colors[i])
    dot(x, y - 5, 18, ink)
    dot(x, y - 5, 15, colors[i])
    dot(x - 4, y - 10, 6, '#fff6')
    for (const k of [-10, 10]) {
      dot(x + k, y + 6, 10, ink)
      dot(x + k, y + 6, 6, '#ffa536')
      dot(x + k, y + 6, 3, ink)
    }
    const label = t.id === id ? '我' : i + 1 + ' 号'
    const left = Math.max(29, Math.min(931, x))
    box(left - 28, y - 76, 56, 24, ink, 8)
    text(label, left, y - 64, 14, colors[i])
    if (i === s.active) text('▼', left, y - 84, 14, '#ffe664')
    box(left - 25, y - 50, 50, 6, ink, 3)
    box(left - 24, y - 49, 0.48 * t.hp, 4, colors[i], 2)
  }
  for (const b of s.shells) {
    line(b.x, b.y, b.x - b.vx * 0.065, b.y - b.vy * 0.065, 5, '#fff2a1')
    dot(b.x, b.y, 8, ink)
    dot(b.x - 1, b.y - 1, 5, b.type === 2 ? '#ffdf26' : '#ff763a')
    if (b.y < 0) {
      box(b.x - 20, 56, 40, 23, ink, 6)
      text('▲', b.x, 68, 15, '#ffdc70')
    }
  }
  for (const f of s.fx) blast(c, f.x, f.y, f.r, 1 - f.life / 540)
  box(383, 13, 194, 40, '#281d4ad9', 20)
  text(
    s.wind === 0 ? '无风' : (s.wind < 0 ? '← 向左   ' : '向右 →   ') + Math.abs(s.wind),
    480,
    33,
    18,
    '#fff2c7',
  )
}
