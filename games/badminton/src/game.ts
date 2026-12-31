import { brushes } from '@shared/multiplayer/arena'
import {
  type State,
  type Ball,
  side,
  position,
  reachable,
  shots,
  length,
  powerHeight,
  clamp,
} from '../shared/rules'
import { floor, unit, mascot, mesh, jerseys, stadium, shuttle } from './art'
type Pen = CanvasRenderingContext2D
const dark = '#0e2141',
  yellow = '#fff38c'
let court: HTMLCanvasElement | undefined
export function draw(c: Pen, s: State, me: number) {
  court ??= stadium()
  c.drawImage(court, 0, 0, 960, 540)
  c.lineCap = 'round'
  const { line, box, dot, text } = brushes(c)
  const d = side(me),
    p = s.players[me],
    f = s.flight
  const screen = (x: number) => 480 + x * d * unit
  const view = (b: Ball) => ({ x: screen(b.x), y: floor - unit * b.h })
  const ball = view(s.ball)
  const incoming = f && s.phase === 'play' && f.hitter !== me
  const ready = reachable(s, me)
  const out = f && Math.abs(f.end) > length
  const power = ready && p.h > 0 && s.ball.h >= powerHeight
  const jumpCue =
    incoming &&
    !out &&
    !p.h &&
    !p.dash &&
    s.ball.h > 3.3 &&
    f.duration - f.age < 0.86 &&
    Math.abs(f.end - p.x) < 1.45
  function oval(x: number, y: number, w: number, h: number, color: string) {
    c.fillStyle = color
    c.beginPath()
    c.ellipse(x, y, w, h, 0, 0, Math.PI * 2)
    c.fill()
  }
  function player(i: number) {
    const q = s.players[i],
      a = view(q),
      mine = i === me,
      face = mine ? 1 : -1
    const k = 1.57
    const swing = q.swing ? 1 - q.swing / 0.3 : 0
    const contact = q.swing && f?.hitter === i ? view(f.start) : null
    oval(a.x, floor + 4, 40 - q.h * 7, 8, '#10375070')
    if (q.dash) {
      for (let n = 0; n < 6; n++) {
        const x = a.x - face * q.stride * (28 + n * 4)
        line(x, floor - n * 12, x - face * q.stride * (30 + n * 6), floor - n * 12, 4, '#baffedbf')
      }
    }
    if (mine && ready) {
      oval(a.x, floor + 4, 46, 9, power ? '#ffaf42' : yellow)
      oval(a.x, floor + 4, 41, 6, '#126b70')
    }
    c.save()
    c.translate(a.x, a.y)
    c.scale(k * face, k)
    const step = q.h ? 0 : Math.sin(q.steps * 5) * q.running
    const gaze = clamp(
      Math.atan2(ball.y - a.y + 80, Math.abs(ball.x - a.x) + 60) * 0.35,
      -0.32,
      0.16,
    )
    mascot(
      c,
      i,
      0.035 + q.stride * (q.dash ? 0.34 : q.running * 0.11),
      step,
      swing,
      gaze,
      q.h / 1.45,
      contact ? { x: ((contact.x - a.x) * face) / k, y: (contact.y - a.y) / k } : undefined,
    )
    c.restore()
    if (s.phase === 'serve') {
      const y = a.y - (i === 0 ? 151 : 174)
      box(a.x - 37, y - 13, 74, 26, dark, 13)
      dot(a.x - 23, y, 4, jerseys[i])
      text(mine ? '我方' : '对手', a.x + 6, y, 14, mine ? yellow : '#fff')
    }
  }
  if (f && s.phase === 'play') {
    const x = screen(f.end),
      size = 12 + (f.age / f.duration) * 9
    const color = out ? '#ff5240' : incoming ? yellow : '#afffe9'
    for (const dir of [-1, 1]) {
      line(x + dir * size, floor + 20, x + dir * 5, floor + 20, 5, dark)
      line(x + dir * size, floor + 20, x + dir * 5, floor + 20, 3, color)
    }
    dot(x, floor + 20, 5, dark)
    dot(x, floor + 20, 3.5, color)
  }
  oval(ball.x, floor, 9, 3, '#06254478')
  player(1 - me)
  player(me)
  mesh(c)
  if (f && s.phase === 'play') {
    const color = f.power ? '#ff5824' : f.shot === 2 ? '#ffad35' : '#fff7ab'
    // 沿真实曲线收细拖尾，重杀时再叠一层亮色内芯。
    const path = Array.from({ length: 15 }, (_, i) =>
      view(position(f, f.age - Math.min(0.16, f.age) * (1 - i / 14))),
    )
    function trail(radius: number, tint: string) {
      const start = path[0]
      const paint = c.createLinearGradient(start.x, start.y, ball.x, ball.y)
      paint.addColorStop(0, tint + '00')
      paint.addColorStop(1, tint)
      c.beginPath()
      c.moveTo(start.x, start.y)
      for (const dir of [1, -1]) {
        for (let j = 0; j < 14; j++) {
          const i = dir === 1 ? j + 1 : 14 - j
          const a = path[i - 1],
            b = path[i]
          const delta = Math.atan2(b.y - a.y, b.x - a.x)
          const w = (radius * dir * i) / 14
          c.lineTo(b.x - w * Math.sin(delta), b.y + w * Math.cos(delta))
        }
      }
      c.fillStyle = paint
      c.fill()
    }
    trail(f.power ? 11 : 6, color)
    if (f.power) trail(5, '#fffca1')
    if (f.age < 0.25) {
      const a = view(f.start),
        u = f.age / 0.25
      c.globalAlpha = 1 - u
      for (let j = 0; j < 12; j++) {
        const x = Math.cos((j * Math.PI) / 6),
          y = Math.sin((j * Math.PI) / 6)
        const r = 10 + u * (f.power ? 54 : 34),
          l = r + (j % 2 ? 7 : 17)
        line(a.x + x * r, a.y + y * r, a.x + x * l, a.y + y * l, 4, color)
      }
      c.globalAlpha = 1
    }
  }
  const tail = f ? view(position(f, f.age - 0.02)) : { x: ball.x, y: ball.y - 1 }
  const angle = Math.atan2(tail.x - ball.x, ball.y - tail.y)
  if (ready) {
    c.shadowColor = power ? '#ff5d0e' : yellow
    c.shadowBlur = 22
    dot(ball.x, ball.y, 14, '#fffcaa88')
    c.shadowBlur = 0
  }
  shuttle(c, ball.x, ball.y, angle, 1.36)
  if (s.phase === 'point') {
    box(370, 108, 220, 82, '#0e2141ed', 19)
    text(
      s.server === me ? '拿下 1 分！' : '对手得分',
      480,
      135,
      23,
      s.server === me ? yellow : '#ffad98',
    )
    text(s.reason + '   ·   ' + s.hits + ' 拍', 480, 166, 15)
  } else if (s.phase === 'serve') {
    box(391, 20, 178, 37, dark, 18)
    text(
      (s.server === me ? '我方' : '对方') + '发球  ·  ' + Math.ceil(s.wait) + ' 秒',
      480,
      39,
      16,
      yellow,
    )
  } else if (f) {
    box(24, 19, 114, 36, dark, 18)
    text('回合   ' + s.hits + ' 拍', 81, 37, 15)
    box(822, 19, 114, 36, dark, 18)
    text(
      f.power ? '强力跳杀' : (incoming ? '对方' : '我方') + shots[f.shot],
      879,
      37,
      15,
      f.power ? '#ffad65' : jerseys[f.hitter],
    )
  }
  let hint = '回到中场，准备接球'
  if (s.phase === 'serve') hint = s.server === me ? 'J  发高球      K  发短球' : '等待对方发球'
  else if (s.phase === 'point') hint = '下一球  ·  ' + (s.server === me ? '我方' : '对方') + '发球'
  else if (incoming) {
    if (out) hint = '要出界了，放掉！'
    else if (p.swing) hint = '挥空了！'
    else if (power) hint = 'L   强力跳杀！'
    else if (ready) hint = s.ball.h >= 2.05 ? 'L   扣杀！' : 'J   高远      K   轻吊'
    else if (jumpCue) hint = 'W    起跳抢高点'
    else if (Math.abs(f.end - p.x) < 0.9) hint = '准备挥拍'
    else hint = f.end * d < p.x * d ? '←   后撤接球' : '上网接球   →'
  }
  const lit = ready || jumpCue
  box(334, 492, 292, 36, power ? '#ffad50' : lit ? yellow : dark, 18)
  text(hint, 480, 510, 16, lit ? dark : yellow)
}
