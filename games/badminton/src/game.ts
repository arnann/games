import { brushes } from '@shared/multiplayer/arena'
import { type State, type Ball, side, position, reachable, shots, width } from '../shared/rules'
import { project, mascot, mesh, jerseys, stadium, shuttle } from './art'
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
  const view = (b: Ball) => project(b.x * d, b.z * d, b.h)
  const ring = (x: number, y: number, w: number, h: number, color: string, size = 3) => {
    c.beginPath()
    c.ellipse(x, y, w, h, 0, 0, Math.PI * 2)
    c.lineWidth = size
    c.strokeStyle = color
    c.stroke()
  }
  const ball = view(s.ball)
  const incoming = f && s.phase === 'play' && f.hitter !== me
  const ready = reachable(s, me) && !p.swing
  // 提前给出短暂的高点提示，仍须玩家主动挥拍。
  const upcoming = incoming && !ready && !p.swing ? position(f, f.age + 0.21) : null
  const anticipate = upcoming && upcoming.h >= 1.95 && reachable(s, me, upcoming)
  function player(i: number) {
    const q = s.players[i],
      a = project(q.x * d, q.z * d),
      near = i === me
    const scale = a.k * (near ? 1 : 0.94)
    const swing = q.swing ? 1 - q.swing / 0.34 : 0
    c.save()
    c.translate(a.x, a.y)
    c.scale(scale, scale)
    c.fillStyle = '#0d3d5788'
    c.beginPath()
    c.ellipse(0, 1, 25, 8, 0, 0, Math.PI * 2)
    c.fill()
    if (q.dash) {
      for (let j = 0; j < 5; j++) line(-31 + j * 16, -32, -38 + j * 16, 8, 2, '#b6ffecad')
    }
    ring(0, 1, 29, 10, near ? (ready ? '#ecff57' : '#fffde7') : '#16355899', near ? 3 : 2)
    if (ready && near) ring(0, 1, 36, 14, '#deff7e90', 4)
    const contact = q.swing && f?.hitter === i ? view(f.start) : null
    mascot(
      c,
      i,
      near,
      Math.sin(q.steps * 4.7) * q.running,
      swing,
      q.hand,
      q.jump ? Math.sin(Math.PI * swing) : 0,
      contact ? { x: (contact.x - a.x) / scale, y: (contact.y - a.y) / scale } : undefined,
    )
    if (near && s.phase === 'serve') {
      const h = i === 0 ? -90 : -108
      box(-17, h - 8, 34, 17, dark, 8)
      text('我', 0, h, 11, yellow)
    }
    c.restore()
  }
  if (s.phase === 'serve') {
    const x = Math.sign(s.players[s.server].x * d)
    const z = s.server === me ? -1 : 1
    const a = project(0, 1.98 * z),
      b = project(-x * width, 1.98 * z),
      e = project(-x * width, 6.7 * z),
      g = project(0, 6.7 * z)
    c.fillStyle = '#eeff8461'
    c.beginPath()
    c.moveTo(a.x, a.y)
    c.lineTo(b.x, b.y)
    c.lineTo(e.x, e.y)
    c.lineTo(g.x, g.y)
    c.fill()
  }
  if (f && s.phase === 'play') {
    const a = project(f.end.x * d, f.end.z * d)
    const radius = (16 + 8 * (1 - f.age / f.duration)) * a.k
    const color = Math.abs(f.end.x) > width ? '#ff5055' : incoming ? yellow : '#cffef0aa'
    ring(a.x, a.y, radius, radius * 0.43, color, 3)
    dot(a.x, a.y, 3, color)
    if (incoming) {
      ring(a.x, a.y, radius + 6, radius * 0.43 + 3, '#13233560', 1)
    }
  }
  const shadow = project(s.ball.x * d, s.ball.z * d)
  ring(shadow.x, shadow.y, 6 * shadow.k, 2.3 * shadow.k, '#00294980', 4)
  player(1 - me)
  mesh(c)
  player(me)
  if (f && s.phase === 'play') {
    for (let n = 9; n >= 1; n--) {
      const a = view(position(f, f.age - n * 0.014)),
        b = view(position(f, f.age - (n - 1) * 0.014))
      c.globalAlpha = (10 - n) / 11
      line(a.x, a.y, b.x, b.y, 10 - n, f.shot === 2 ? '#ff712e' : '#fffca6')
    }
    c.globalAlpha = 1
    if (f.age < 0.2) {
      const a = view(f.start),
        u = f.age / 0.2
      c.globalAlpha = 1 - u
      for (let i = 0; i < 9; i++) {
        const x = Math.cos(i * 0.698),
          y = Math.sin(i * 0.698)
        line(
          a.x + x * (8 + u * 24),
          a.y + y * (8 + u * 24),
          a.x + x * (14 + u * 32),
          a.y + y * (14 + u * 32),
          3,
          yellow,
        )
      }
      c.globalAlpha = 1
    }
  }
  const tail = f ? view(position(f, f.age - 0.024)) : { x: ball.x, y: ball.y - 1 }
  const rotation = Math.atan2(tail.x - ball.x, ball.y - tail.y)
  shuttle(c, ball.x, ball.y, rotation, ball.k * 1.12)
  // 将信息放到场边，避免盖住迎面飞来的球。
  function plate(x: number, label: string, detail: string, col: string) {
    box(x - 70, 13, 140, 57, '#0d1f40ed', 14)
    box(x - 61, 24, 4, 35, col, 2)
    text(label, x + 3, 30, 13, col)
    text(detail, x + 3, 51, 17)
  }
  plate(
    92,
    s.phase === 'serve' ? '发球倒计时' : '本回合',
    s.phase === 'serve' ? Math.ceil(s.wait) + ' 秒' : s.hits + ' 拍',
    yellow,
  )
  const label = incoming ? '对方来球' : s.phase === 'serve' ? '发球方' : '上一拍'
  plate(
    868,
    label,
    f ? shots[f.shot] : s.server === me ? '我方' : '对方',
    jerseys[f?.hitter ?? s.server],
  )
  if (s.phase === 'point') {
    box(358, 191, 244, 81, '#101f40f2', 20)
    text(
      s.server === me ? '漂亮，拿下 1 分！' : '对手得分',
      480,
      218,
      22,
      s.server === me ? yellow : '#ffad98',
    )
    text(s.reason + '  ·  ' + s.hits + ' 拍', 480, 249, 15)
  } else {
    let hint = '回到中场准备接球'
    if (s.phase === 'serve') hint = s.server === me ? 'J 发高球   /   K 发短球' : '等待对方发球'
    else if (incoming) {
      if (Math.abs(f.end.x) > width) hint = '界外球，放掉！'
      else if (p.swing > 0) hint = '挥空了，重新找准时机'
      else if (ready) hint = s.ball.h >= 1.95 ? '高点！L 扣杀' : '挥拍！J 高远  K 吊球'
      else hint = anticipate ? '准备！即将到达扣杀高度' : '跑向黄色落点'
    }
    box(352, 499, 256, 32, ready ? '#fff07c' : dark, 16)
    text(hint, 480, 515, 15, ready ? dark : yellow)
  }
}
