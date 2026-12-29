import { SnakeMatch, colors, cols, rows, tickMs, type Board, type Snake } from '../shared/snake'
import type { Profile } from '@shared/multiplayer/protocol'

export function practice(profile: Profile, setting: number) {
  const players = [profile.name, '脆脆', '小布丁', '海盐卷'].map((name, i) => ({
    id: String(i),
    name,
    avatar: (profile.avatar + i) % colors.length,
    online: true,
    ready: true,
  }))
  return new SnakeMatch(players, setting, ['1', '2', '3'])
}

export function drawArena(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!
  const unit = 32,
    w = cols * unit,
    h = rows * unit
  canvas.width = w
  canvas.height = h
  const ink = '#112631'
  function circle(x: number, y: number, r: number, color: string) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  const xy = (cell: number) => [
    ((cell % cols) + 0.5) * unit,
    (Math.floor(cell / cols) + 0.5) * unit,
  ]
  function snack(cell: number, kind: number, time: number) {
    const [x, y] = xy(cell)
    ctx.save()
    ctx.translate(x, y + Math.sin(time / 270 + cell) * 1.4)
    circle(0, 3, 12, '#0c222c96')
    if (kind === 0) {
      circle(0, 0, 11, '#ffbb65')
      circle(0, -2, 10, '#ffdf93')
      for (const [a, b] of [
        [-4, 1],
        [3, -4],
        [3, 4],
        [-4, -6],
      ])
        circle(a, b, 2, '#94492d')
    } else if (kind === 1) {
      circle(-4, 0, 8, '#ff5269')
      circle(4, 0, 8, '#ff5269')
      circle(0, 4, 7, '#ff5269')
      circle(-5, -3, 2.6, 'white')
      ctx.fillStyle = '#98ee50'
      ctx.beginPath()
      ctx.ellipse(3, -10, 7, 3, -0.55, 0, Math.PI * 2)
      ctx.fill()
    } else if (kind === 2) {
      ctx.rotate(-0.5)
      ctx.fillStyle = '#8cefff'
      ctx.beginPath()
      ctx.moveTo(-13, -8)
      ctx.lineTo(13, 8)
      ctx.lineTo(13, -8)
      ctx.lineTo(-13, 8)
      ctx.fill()
      circle(0, 0, 9, '#ff82c0')
      ctx.fillStyle = 'white'
      ctx.fillRect(-2, -8, 4, 16)
    } else {
      const pulse = Math.sin(time / 120)
      ctx.shadowColor = '#ffd44b'
      ctx.shadowBlur = 14
      circle(0, 0, 14 + pulse, '#ffb224')
      circle(0, -2, 12 + pulse, '#fff579')
      circle(0, 0, 5, ink)
      ctx.shadowBlur = 0
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2)
        circle(9, 1, 2, '#ff7354')
        circle(13, 13, 2 + pulse, '#fff59e')
      }
    }
    ctx.restore()
  }

  type Motion = { cells: number[]; from: number[]; at: number; duration: number; score: number }
  const motion = new Map<string, Motion>()
  const labels: { x: number; y: number; at: number; text: string; color: string }[] = []
  function snake(s: Snake, mine: boolean, now: number) {
    let m = motion.get(s.id)
    const head = s.body[0]
    const tint = colors[s.color]
    if (m && m.cells.length && (!s.body.length || m.score < s.score)) {
      const [x, y] = xy(m.cells[0])
      labels.push({
        x,
        y,
        at: now,
        text: s.body.length ? '+' + (s.score - m.score) : '砰！',
        color: s.body.length ? '#ffe959' : tint,
      })
    }
    if (!m || m.cells[0] !== head) {
      m = {
        cells: s.body.slice(),
        from: m?.cells.length ? m.cells : s.body,
        at: now,
        duration: s.boost ? tickMs : tickMs * 2,
        score: s.score,
      }
      motion.set(s.id, m)
    }
    if (!s.body.length) return
    const t = Math.min(1, (now - m.at) / m.duration)
    const points = m.cells.map((cell, i) => {
      const [x, y] = xy(cell),
        [a, b] = xy(m!.from[i] ?? cell)
      return [a + (x - a) * t, b + (y - b) * t]
    })
    ctx.save()
    ctx.strokeStyle = tint
    ctx.lineWidth = 23
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    if (s.boost) {
      ctx.shadowColor = tint
      ctx.shadowBlur = 22
    }
    ctx.beginPath()
    for (const [x, y] of points) ctx.lineTo(x, y)
    ctx.stroke()
    ctx.shadowBlur = 0
    for (let i = points.length - 1; i >= 1; i--) {
      const [x, y] = points[i]
      circle(x, y, 13, tint)
      circle(x, y + 1, 7, '#10253324')
      circle(x - 3, y - 4, 3, '#ffffff80')
    }
    const [x, y] = points[0]
    if (mine) circle(x, y, 18, 'white')
    circle(x, y, 15, tint)
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate((s.dir * Math.PI) / 2)
    for (const sign of [-1, 1]) {
      circle(5, sign * 7, 6.4, 'white')
      circle(7, sign * 7, 3.7, ink)
    }
    ctx.restore()
    const label = mine ? '你' : Array.from(s.name).slice(0, 6).join('')
    ctx.font = 'bold 17px system-ui'
    const width = ctx.measureText(label).width + 16
    const cx = Math.min(w - width / 2, Math.max(width / 2, x)),
      cy = y < 46 || (s.dir === 3 && y < h - 46) ? y + 33 : y - 33
    ctx.fillStyle = mine ? 'white' : '#10252fe6'
    ctx.beginPath()
    ctx.roundRect(cx - width / 2, cy - 11, width, 22, 7)
    ctx.fill()
    ctx.fillStyle = mine ? ink : tint
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(label, cx, cy)
    ctx.restore()
  }

  return (board: Board, id: string, now: number) => {
    ctx.clearRect(0, 0, w, h)
    for (const item of board.snacks) snack(item.cell, item.kind, now)
    for (const s of board.snakes) if (s.id !== id) snake(s, false, now)
    const me = board.snakes.find((s) => s.id === id)
    if (me) snake(me, true, now)
    while (labels.length && now - labels[0].at > 700) labels.shift()
    ctx.save()
    ctx.textAlign = 'center'
    ctx.font = '900 25px system-ui'
    for (const fx of labels) {
      const t = (now - fx.at) / 700
      ctx.globalAlpha = 1 - t
      ctx.fillStyle = fx.color
      ctx.fillText(fx.text, fx.x, Math.max(26, fx.y - 18 - t * 34))
    }
    ctx.restore()
  }
}
