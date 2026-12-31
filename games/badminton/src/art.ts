import { brushes } from '@shared/multiplayer/arena'
import { length, net } from '../shared/rules'
type Pen = CanvasRenderingContext2D
const ink = '#15284a',
  milk = '#fff6dc'
export const jerseys = ['#ff6448', '#56cfff']
export const floor = 432,
  unit = 60
function oval(c: Pen, x: number, y: number, w: number, h: number, col: string, stroke = 0) {
  c.beginPath()
  c.ellipse(x, y, w, h, 0, 0, Math.PI * 2)
  c.fillStyle = col
  c.fill()
  if (stroke) {
    c.lineWidth = stroke
    c.strokeStyle = ink
    c.stroke()
  }
}
function poly(c: Pen, col: string, ...a: number[]) {
  c.beginPath()
  c.moveTo(a[0], a[1])
  for (let i = 2; i < a.length; i += 2) c.lineTo(a[i], a[i + 1])
  c.closePath()
  c.fillStyle = col
  c.fill()
}
function wash(c: Pen, y: number, h: number, colors: string[]) {
  const g = c.createLinearGradient(0, y, 0, y + h)
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v))
  c.fillStyle = g
  c.fillRect(0, y, 960, h)
}
function palm(c: Pen, x: number, y: number, k: number) {
  const { line } = brushes(c)
  c.save()
  c.translate(x, y)
  c.scale(k, Math.abs(k))
  c.strokeStyle = '#472b50'
  c.lineWidth = 13
  c.beginPath()
  c.moveTo(0, 0)
  c.quadraticCurveTo(-15, -74, 24, -144)
  c.stroke()
  for (let i = 0; i < 9; i++)
    line(i * i * 0.26 - 7, -14 * i - 8, i * i * 0.26 + 1, -14 * i - 5, 3, '#8b4c51')
  c.translate(24, -144)
  for (const a of [-2.7, -2.15, -1.5, -0.65, -0.1, 0.52, 1.18, 2.49]) {
    c.save()
    c.rotate(a)
    c.fillStyle = a > 0 ? '#12465a' : '#176061'
    c.beginPath()
    c.moveTo(0, 0)
    c.quadraticCurveTo(46, -41, 93, 15)
    c.lineTo(62, 2)
    c.lineTo(55, -8)
    c.lineTo(55, 0)
    c.lineTo(34, -3)
    c.lineTo(26, -9)
    c.lineTo(25, -2)
    c.fill()
    c.restore()
  }
  c.restore()
}
function scenery(c: Pen) {
  const { line, dot, box } = brushes(c)
  c.lineJoin = 'round'
  c.lineCap = 'round'
  wash(c, 0, 153, ['#5763be', '#f28999', '#ffb077', '#ffe594'])
  const glow = c.createRadialGradient(565, 97, 23, 565, 97, 184)
  glow.addColorStop(0, '#fff99c')
  glow.addColorStop(1, '#ff9a5e00')
  c.fillStyle = glow
  c.fillRect(0, 0, 960, 144)
  dot(565, 90, 40, '#fff9c7')
  for (let i = 0; i < 17; i++) {
    const x = (i * 323 + 120) % 950,
      y = 18 + ((i * 43) % 83)
    box(x, y, 20 + i * 6, 3, '#ffe5b976', 2)
    if (i % 2 === 0) box(x + 7, y - 5, 18 + i * 3, 7, '#ffe5b967', 5)
  }
  for (const [x, y] of [
    [423, 57],
    [442, 42],
    [459, 59],
    [693, 35],
  ]) {
    line(x - 5, y - 2, x, y + 1, 1.6, '#844972')
    line(x, y + 1, x + 6, y - 3, 1.6, '#844972')
  }
  poly(
    c,
    '#bb6683',
    0,
    67,
    90,
    92,
    183,
    63,
    246,
    94,
    322,
    72,
    390,
    99,
    450,
    116,
    540,
    129,
    694,
    94,
    758,
    101,
    869,
    61,
    960,
    50,
    960,
    155,
    0,
    155,
  )
  poly(
    c,
    '#695586',
    0,
    54,
    106,
    96,
    168,
    74,
    238,
    107,
    294,
    100,
    400,
    126,
    585,
    135,
    730,
    107,
    810,
    68,
    881,
    75,
    960,
    42,
    960,
    142,
    0,
    142,
  )
  wash(c, 118, 152, ['#86e4ce', '#40abc2', '#196485'])
  for (let i = 0; i < 130; i++) {
    const x = (i * 283) % 960,
      y = 119 + ((i * 37) % 115)
    box(x, y, 9 + (i % 26), 2, '#f7ffd958', 1)
  }
  for (let i = 0; i < 9; i++) box(522 + ((i * 19) % 51), 118 + i * 3, 26 + i * 3, 2, '#fff9bb', 1)
  poly(c, '#363c6b', 0, 86, 70, 74, 118, 112, 205, 123, 245, 140, 0, 140)
  poly(c, '#3b426d', 745, 129, 811, 104, 882, 117, 960, 72, 960, 143, 877, 143)
  for (const y of [69, 86, 103])
    box(786, y, 16, 18, y === 69 ? '#f85856' : y === 86 ? '#fff7dc' : '#ff5c55')
  box(782, 63, 24, 6, ink)
  box(786, 51, 16, 12, '#fff69a')
  poly(c, ink, 780, 51, 794, 40, 808, 51)
  for (const [x, y] of [
    [145, 165],
    [852, 169],
    [201, 146],
  ]) {
    poly(c, milk, x, y, x + 15, y, x + 14, y - 23)
    poly(c, '#ff8567', x + 18, y, x + 18, y - 17, x + 30, y)
    poly(c, ink, x - 2, y + 2, x + 32, y + 2, x + 26, y + 7, x + 3, y + 7)
  }
}
export function stadium() {
  const sheet = document.createElement('canvas')
  sheet.width = 1920
  sheet.height = 1080
  const c = sheet.getContext('2d')!
  c.scale(2, 2)
  const { box, dot, line, text } = brushes(c)
  c.lineCap = 'round'
  wash(c, 0, 100, ['#253775', '#5763be'])
  c.save()
  c.translate(0, 99)
  c.scale(1, 1.15)
  scenery(c)
  c.restore()
  for (let i = 0; i < 36; i++) {
    const x = (i * 337 + 27) % 960,
      y = (i * 43 + 13) % 122
    dot(x, y, i % 3 === 0 ? 1.6 : 0.9, '#fff6cb88')
  }
  // 场边灯串与海面栈桥。
  for (let side = 0; side < 2; side++) {
    c.save()
    if (side) {
      c.translate(960, 0)
      c.scale(-1, 1)
    }
    const sag = (x: number) => 28 + x * 0.64 - x * x * 0.00198
    for (let j = 0; j < 17; j++) {
      const x = j * 22,
        y = sag(x)
      line(x, y, x + 22, sag(x + 22), 2, '#352952')
      line(x, y, x, y + 5, 3, ink)
      dot(x, y + 8, 9, '#ffe48c24')
      dot(x, y + 8, 4, j % 2 ? '#ffd47a' : '#fffbd2')
    }
    palm(c, -10, 370, 1.52)
    palm(c, 60, 367, 0.77)
    c.restore()
  }
  box(0, 340, 960, 38, '#26416b')
  for (let j = 0; j < 44; j++) {
    const x = j * 23,
      y = 342 + ((j * 19) % 12)
    const tee = ['#ffb664', '#7ebdf9', '#ff927e', '#55d5c4', '#fdede1'][j % 5]
    oval(c, x, y + 13, 13, 15, tee, 2)
    dot(x, y, 12, ink)
    dot(x, y, 10, j % 3 ? '#ffcf98' : '#eda985')
    box(x - 11, y - 9, 22, 6, tee, 3)
    for (const a of [-4, 4]) dot(x + a, y + 2, 1.55, ink)
  }
  wash(c, 310, 57, ['#172b5400', '#172b5477'])
  box(0, 361, 960, 34, ink)
  line(0, 362, 960, 362, 3, '#ffce72')
  for (let i = 0; i < 4; i++) {
    const x = 120 + i * 240
    text('F E A T H E R   O P E N', x, 378, 12, '#a1d4ea')
    for (const d of [-1, 1])
      for (let n = 0; n < 3; n++) {
        const u = x + d * (88 + n * 8)
        line(u, 373, u + d * 4, 381, 3, n === 1 ? '#ffc461' : '#2f9cba')
      }
  }
  wash(c, 394, 80, ['#146783', '#1a98a4', '#25c799', '#119283'])
  box(0, 398, 960, 3, '#8efee2')
  for (let i = 0; i < 12; i++) {
    box(78 + i * 67, 406, 67, 57, i % 2 ? '#ffffff0c' : '#008d8614')
  }
  box(0, 405, 960, 3, '#e5ffcf')
  for (const d of [-1, 1]) {
    for (const dist of [length, 1.98]) {
      const x = 480 + d * unit * dist
      line(x, 406, x, 463, 4, '#effddd')
    }
  }
  box(0, 461, 960, 4, '#e5ffcf')
  box(0, 474, 960, 4, '#79f7df')
  wash(c, 478, 62, ['#183d5d', '#0b1e3a'])
  box(0, 482, 960, 2, '#336280')
  for (let i = 0; i < 12; i++) {
    box(i * 81, 486, 2, 54, '#0e2440')
    dot(i * 81 + 8, 493, 2, '#63829f')
  }
  for (const x of [135, 825]) {
    text('✦    S U N S E T    C L U B    ✦', x, 510, 12, '#77b5c8')
  }
  return sheet
}
export function mesh(c: Pen) {
  const { line, box } = brushes(c)
  const y = floor - net * unit
  oval(c, 480, floor + 3, 27, 7, '#0b35567a')
  box(465, y, 30, 60, '#162748bd')
  for (let x = 465; x <= 495; x += 6) line(x, y, x, y + 60, 1, '#96d1ed')
  for (let j = 1; j <= 10; j++) line(465, y + j * 6, 495, y + j * 6, 1, '#96d1ed')
  box(473, y, 14, floor - y, ink, 3)
  box(476, y, 8, floor - y, '#ff9f39')
  box(476, y, 3, floor - y, '#ffe284')
  box(460, y - 4, 40, 9, ink, 4)
  box(461, y - 2, 38, 5, milk, 2)
  box(462, floor - 9, 36, 13, ink, 5)
  box(466, floor - 7, 28, 4, '#5390ad', 2)
}
function racket(c: Pen, angle: number) {
  const { line } = brushes(c)
  c.save()
  c.rotate(angle)
  line(0, 0, 0, -36, 5, ink)
  line(0, -9, 0, -36, 2, '#beedff')
  oval(c, 0, -44, 12, 16, '#c9ffffaa', 4)
  for (let i = -2; i <= 2; i++) {
    line(i * 4, -55, i * 4, -33, 1, '#367a96')
    line(-9, -44 + i * 5, 9, -44 + i * 5, 1, '#367a96')
  }
  c.beginPath()
  c.ellipse(0, -44, 11, 15, 0, 0, Math.PI * 2)
  c.strokeStyle = '#ffee75'
  c.lineWidth = 2.4
  c.stroke()
  c.restore()
}
// 小熊猫和白兔，肢体、头带、尾巴及拍面分别随步伐和挥拍角度运动。
export function mascot(
  c: Pen,
  i: number,
  lean: number,
  step: number,
  swing: number,
  gaze: number,
  jump: number,
  contact?: { x: number; y: number },
) {
  const { dot, box, line } = brushes(c)
  const fox = i === 0,
    fur = fox ? '#ef7934' : '#f9f1ff',
    team = jerseys[i]
  c.save()
  c.lineJoin = 'round'
  c.lineCap = 'round'

  const kick = step * 7 + jump * 7
  for (const j of [-1, 1]) {
    const x = j * (9 + kick),
      y = -6 - Math.max(0, j * step) * 7 - jump * (j === 1 ? 6 : 0)
    line(j * 7, -24, x, y, 12, ink)
    line(j * 7, -24, x, y, 6, fur)
    oval(c, x, y, 10, 6, milk, 3)
    line(x - 6, y - 1, x + 5, y - 1, 3, team)
  }
  c.translate(0, -Math.abs(step) * 2)

  c.rotate(lean)
  oval(c, 0, -28, 17, 17, team, 3)
  box(-16, -23, 32, 9, ink, 4)
  if (fox) {
    line(-6, -21, -27, -15, 14, ink)
    line(-27, -15, -32, -22, 14, ink)
    line(-6, -21, -27, -15, 9, fur)
    line(-27, -15, -32, -22, 9, milk)
    line(-18, -21, -16, -16, 4, '#9e4129')
  } else oval(c, -17, -20, 8, 7, milk, 2)
  const dir = contact && contact.x < -12 ? -1 : 1
  const a = 0.43 + Math.sin(swing * Math.PI) * 0.72
  let x = dir * (22 + 12 * Math.sin(swing * Math.PI)),
    y = -30 - 16 * Math.sin(swing * Math.PI)
  let angle = dir * (a + 0.1 + Math.sin(swing * 2 * Math.PI) * 0.82 - jump * 0.42)
  // 挥拍初段将手臂和拍面朝向实际触球点，再自然收拍。
  if (contact && swing < 0.45) {
    const t = (1 - swing / 0.45) ** 2
    const dy = contact.y + Math.abs(step) * 2
    const u = contact.x * Math.cos(lean) + dy * Math.sin(lean) - dir * 9
    const v = dy * Math.cos(lean) - contact.x * Math.sin(lean) + 34
    const reach = Math.hypot(u, v)
    const stretch = Math.max(0, Math.min(38, reach - 44)) / (reach || 1)
    x += (dir * 9 + u * stretch - x) * t
    y += (-34 + v * stretch - y) * t
    const diff = Math.atan2(u, -v) - angle
    angle += Math.atan2(Math.sin(diff), Math.cos(diff)) * t
  }
  for (const j of [-1, 1]) {
    const xx = j > 0 ? x : -dir * 20,
      yy = j > 0 ? y : -25 + step * 4
    line(j * dir * 9, -34, xx, yy, 12, ink)
    line(j * dir * 9, -34, xx, yy, 6, fur)
  }
  c.save()
  c.translate(x, y)
  racket(c, angle)
  c.restore()
  oval(c, x, y, 6, 6, milk, 2.5)
  c.translate(0, -51)
  c.rotate(gaze - lean * 0.45)
  for (const j of [-1, 1]) {
    if (fox) {
      oval(c, j * 16, -13, 9, 10, fur, 3)
      dot(j * 16, -13, 5, '#693045')
    } else {
      c.save()
      c.translate(j * 10, -13)
      c.rotate(j * 0.27 + step * 0.09)
      oval(c, 0, -9, 7, 19, fur, 3)
      oval(c, 0, -11, 3.3, 13, '#ffabb0')
      c.restore()
    }
  }
  oval(c, 0, 0, 23, 20, fur, 3)
  for (const j of [-1, 1]) {
    const x = 5 + j * 9
    if (fox) oval(c, x, 4, 9, 10, milk)
    dot(x + 1, 4, 4, ink)
    dot(x, 3, 1.25, 'white')
    oval(c, x + j * 5, 9, 3, 1.8, '#fa9080')
    line(5 + j * 6, -1, 5 + j * 13, -5, 2.4, ink)
  }
  oval(c, 6, 9, 8, 6, milk)
  oval(c, 6, 7, 3, 2, ink)
  line(4, 11, 6, 10, 1.5, ink)
  line(6, 10, 8, 11, 1.5, ink)
  box(-24, -13, 48, 10, ink, 4)
  box(-23, -12, 46, 7, team, 3)
  box(-19, -11, 36, 2, '#fff2bb', 1)
  poly(c, team, -16, -11, -41, -15 + step * 4, -34, -9, -43, -3, -17, -6)
  c.restore()
}
export function shuttle(c: Pen, x: number, y: number, angle: number, k: number) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.scale(k, k)
  poly(c, ink, -5, -2, -10, -19, 10, -19, 5, -2)
  poly(c, milk, -4, -3, -8, -18, 8, -18, 4, -3)
  const { line } = brushes(c)
  for (let j = -1; j <= 1; j++) line(2 * j, -4, 5 * j, -17, 1, '#a0bec5')
  line(-8, -18, 8, -18, 3.5, 'white')
  oval(c, 0, 0, 5, 5, '#ffdf57', 1.6)
  line(-4, -4, 4, -4, 2.5, '#f45d44')
  c.restore()
}
