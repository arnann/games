import { brushes } from '@shared/multiplayer/arena'
import { length, width, net } from '../shared/rules'
type Pen = CanvasRenderingContext2D
const ink = '#15284a',
  milk = '#fff6dc'
export const jerseys = ['#ff6448', '#56cfff']
export function project(x: number, z: number, h = 0) {
  const k = 1 / (1 - z * 0.038)
  return { x: 480 + x * 86 * k, y: 276 + (24.6 * z - 36 * h) * k, k }
}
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
export function scenery(c: Pen) {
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
  palm(c, 2, 182, 1.15)
  palm(c, 956, 202, -1.2)
  palm(c, 64, 159, 0.69)
}
export function stadium() {
  const sheet = document.createElement('canvas')
  sheet.width = 1920
  sheet.height = 1080
  const c = sheet.getContext('2d')!
  c.scale(2, 2)
  scenery(c)
  const { box, dot, line, text } = brushes(c)
  // 海边木栈道与两侧观众席。
  poly(c, '#293e69', 0, 255, 244, 119, 716, 119, 960, 255, 960, 540, 0, 540)
  for (let i = 0; i < 22; i++) {
    const y = 125 + 415 * (i / 22) ** 1.52,
      w = Math.min(960, 494 + 3.6 * (y - 125))
    const h = 125 + 415 * ((i + 1) / 22) ** 1.52 - y
    box(480 - w / 2, y, w, h - 1, i % 2 ? '#a36265' : '#b7746c')
  }
  for (const flip of [false, true]) {
    c.save()
    if (flip) {
      c.translate(960, 0)
      c.scale(-1, 1)
    }
    poly(c, '#36355a', 0, 235, 213, 136, 212, 251, 0, 456)
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 13; i++) {
        const x = 12 + i * 16,
          y = 231 - i * 7 + row * (43 - i * 1.45)
        const col = ['#fb9965', '#fef1cb', '#7bcceb', '#ee6473', '#4886bb'][(i * 3 + row * 7) % 5]
        oval(c, x, y + 13, 12, 16, col, 2)
        dot(x, y, 10, ink)
        dot(x, y, 8, i % 3 === 0 ? '#fdaf7d' : '#ffd8a2')
        box(x - 10, y - 7, 20, 6, col, 4)
        dot(x + 2, y + 2, 1.2, ink)
        dot(x + 7, y + 2, 1.2, ink)
      }
    }
    poly(c, ink, 0, 347, 205, 212, 205, 275, 0, 485)
    line(0, 345, 206, 210, 5, '#ffbd6a')
    for (let i = 0; i < 11; i++)
      line(i * 19, 370 - i * 14, i * 19 + 6, 365 - i * 14, 6, i % 3 ? '#3c6980' : '#ffe884')
    for (const x of [39, 152]) {
      const y = x === 39 ? 161 : 62
      line(x, y, x, 195 - x * 0.25, 5, ink)
      box(x - 24, y - 10, 48, 25, ink, 4)
      for (let k = 0; k < 10; k++)
        dot(x - 18 + (k % 5) * 9, y - 2 + Math.floor(k / 5) * 9, 3.4, '#fffac7')
    }
    c.restore()
  }
  const patch = (x: number, z: number, u: number, v: number, color: string) => {
    const a = project(x, z),
      b = project(u, z),
      e = project(u, v),
      f = project(x, v)
    poly(c, color, a.x, a.y, b.x, b.y, e.x, e.y, f.x, f.y)
  }
  patch(-3.58, -8.4, 3.58, 8.5, '#0d3252')
  patch(-3.48, -8.25, 3.48, 8.35, '#166182')
  patch(-3.32, -8.12, 3.32, 8.19, '#18879a')
  patch(-width, -length, width, length, '#13867b')
  for (let i = 0; i < 14; i++)
    patch(
      -width,
      ((i - 7) * length) / 7,
      width,
      ((i - 6) * length) / 7,
      i % 2 ? '#27ba92' : '#27b18e',
    )
  c.save()
  c.beginPath()
  for (const [x, z] of [
    [-3.32, -8],
    [3.32, -8],
    [3.32, 8],
    [-3.32, 8],
  ]) {
    const a = project(x, z)
    c.lineTo(a.x, a.y)
  }
  c.clip()
  const light = c.createRadialGradient(550, 150, 20, 520, 150, 490)
  light.addColorStop(0, '#fff39140')
  light.addColorStop(0.56, '#12ccb800')
  light.addColorStop(1, '#061c4788')
  c.fillStyle = light
  c.fillRect(0, 0, 960, 540)
  poly(c, '#15376419', 220, 281, 740, 281, 747, 307, 202, 307)
  c.restore()
  const stripe = (x: number, z: number, u: number, v: number) => {
    const a = project(x, z),
      b = project(u, v)
    line(a.x, a.y, b.x, b.y, 2.2, '#faffde')
  }
  for (const d of [-1, 1]) {
    stripe(d * width, -length, d * width, length)
    stripe(-width, d * length, width, d * length)
    stripe(0, d * 1.98, 0, d * length)
    stripe(-width, d * 1.98, width, d * 1.98)
  }
  // 只有内侧白线是单打有效场区。
  for (const i of [-1, 1]) {
    c.save()
    c.translate(480 + i * 273, 327)
    c.rotate(i * 1.18)
    text('FEATHER    OPEN', 0, 0, 11, '#cdfff58a')
    c.restore()
  }
  for (let i = 0; i < 2; i++) {
    c.save()
    if (i) {
      c.translate(960, 0)
      c.scale(-1, 1)
    }
    poly(c, '#15284a', 0, 490, 86, 435, 62, 540, 0, 540)
    for (let j = 0; j < 7; j++) {
      c.save()
      c.translate(-14, 550)
      c.rotate(-0.22 * j)
      const w = 95 + ((j * 37) % 75)
      c.fillStyle = j % 2 ? '#17636a' : '#103e53'
      c.beginPath()
      c.moveTo(0, 0)
      c.quadraticCurveTo(w / 2, -50, w, -14)
      c.quadraticCurveTo(w / 2, -4, 0, 0)
      c.fill()
      c.restore()
    }
    c.restore()
  }
  return sheet
}
export function mesh(c: Pen) {
  const { line, box } = brushes(c)
  const y = project(0, 0, net).y
  box(219, y, 522, 31, '#12375642')
  for (let x = 219; x < 742; x += 7) line(x, y, x, y + 31, 0.65, '#071d3c80')
  for (let i = 0; i < 5; i++) line(219, y + 6 * i + 5, 741, y + 6 * i + 5, 0.8, '#071d3c80')
  line(219, y, 741, y, 4, '#fff9dc')
  for (const x of [218, 742]) {
    oval(c, x, 276, 15, 5, '#092a4d80')
    box(x - 5, y - 7, 10, 63, ink, 4)
    box(x - 4, y - 7, 7, 58, '#ffb847', 3)
    box(x - 5, y - 6, 10, 8, milk, 3)
    box(x - 9, 267, 18, 10, ink, 3)
  }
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
  near: boolean,
  step: number,
  swing: number,
  hand: number,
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
  c.translate(0, -jump * 18)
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
  const lean = near ? -0.07 : 0.06
  c.rotate(lean)
  oval(c, 0, -28, 17, 17, team, 3)
  box(-16, -23, 32, 9, ink, 4)
  if (near) {
    if (fox) {
      line(-6, -21, -27, -15, 14, ink)
      line(-27, -15, -32, -22, 14, ink)
      line(-6, -21, -27, -15, 9, fur)
      line(-27, -15, -32, -22, 9, milk)
      line(-18, -21, -16, -16, 4, '#9e4129')
    } else oval(c, -5, -20, 8, 7, milk, 2)
  }
  const dir = (near ? 1 : -1) * hand
  const a = 0.43 + Math.sin(swing * Math.PI) * 0.72
  let x = dir * (22 + 12 * Math.sin(swing * Math.PI)),
    y = -30 - 16 * Math.sin(swing * Math.PI)
  let angle = dir * (a - 0.15 + Math.sin(swing * 2 * Math.PI) * 0.83)
  // 挥拍初段将手臂和拍面朝向实际触球点，再自然收拍。
  if (contact && swing < 0.45) {
    const t = (1 - swing / 0.45) ** 2
    const dy = contact.y + jump * 18 + Math.abs(step) * 2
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
  if (!near) {
    for (const j of [-1, 1]) {
      if (fox) oval(c, j * 11, 4, 10, 10, milk)
      dot(j * 10, 4, 4, ink)
      dot(j * 9, 3, 1.25, 'white')
      oval(c, j * 16, 9, 3.5, 1.8, '#fa9080')
      line(j * 6, -2, j * 13, -5, 2.4, ink)
    }
    oval(c, 0, 9, 8, 6, milk)
    oval(c, 0, 7, 3, 2, ink)
    line(-2, 11, 0, 10, 1.5, ink)
    line(0, 10, 2, 11, 1.5, ink)
  } else if (fox) {
    oval(c, 0, 8, 18, 8, '#da582b')
  }
  box(-24, -13, 48, 10, ink, 4)
  box(-23, -12, 46, 7, team, 3)
  box(-19, -11, 36, 2, '#fff2bb', 1)
  if (near) poly(c, team, -16, -11, -41, -15 + step * 4, -34, -9, -43, -3, -17, -6)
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
