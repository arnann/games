import { brushes, blast } from '@shared/multiplayer/arena'
import { arms, type State } from '../shared/rules'
const dark = '#0c2431'
export const colors = ['#37e4bf', '#ff8860', '#f4cb3c', '#b697ff', '#5abfff', '#ff84bd']
const ammo = ['#ffd34e', '#ffc435', '#ff475b', '#fa9035', '#9ce26a', '#77cfff', '#66f3ef']
type Track = { x: number; y: number; heading: number; clock: number }
export function draw(
  c: CanvasRenderingContext2D,
  s: State,
  id: string,
  aim: number,
  tracks: Track[][],
) {
  const { box, line, dot, text } = brushes(c)
  box(0, 0, 960, 540, '#c2a379')
  for (let i = 0; i < 144; i++) {
    const x = (i % 16) * 60,
      y = Math.floor(i / 16) * 60
    box(x + 1, y + 1, 59, 59, i % 7 === 0 ? '#d6b989' : '#dbbd8e')
    for (let j = 0; j < 5; j++) {
      const a = x + 6 + ((i * 13 + j * 31) % 44),
        b = y + 7 + ((i * 19 + j * 23) % 43)
      box(a, b, 3 + (j % 4), 2, j % 2 ? '#c9a976' : '#e9cf9f')
    }
  }
  // Cosmetic tracks are local to the renderer and fade on the simulation clock.
  s.tanks.forEach(({ x, y, heading }, i) => {
    const trail = tracks[i]
    if (s.wait) trail.length = 0
    while (trail.length && trail[0].clock - s.clock > 3100) trail.shift()
    const last = trail.at(-1)
    if (!s.wait && (!last || Math.hypot(last.x - x, last.y - y) > 7))
      trail.push({ x, y, heading, clock: s.clock })
    for (const point of trail) {
      c.save()
      c.translate(point.x, point.y)
      c.rotate(point.heading)
      c.globalAlpha = 0.28 * (1 - (point.clock - s.clock) / 3100)
      for (const v of [-16, 10]) box(-3, v, 5, 6, '#70402a', 1)
      c.restore()
    }
  })
  for (const w of s.walls) {
    const x = w.x - 29,
      y = w.y - 29
    box(x, y + 4, 58, 58, '#60453479', 5)
    if (w.brick) {
      box(x, y, 58, 58, '#793c29', 4)
      for (let i = 0; i < 3; i++) {
        const v = y + 2 + i * 18
        for (const [u, width] of i === 1
          ? [
              [2, 12],
              [16, 26],
              [44, 12],
            ]
          : [
              [2, 26],
              [30, 26],
            ]) {
          box(x + u, v, width, 16, '#c36139', 2)
          box(x + u, v, width, 4, '#ec9251', 2)
        }
      }
    } else {
      box(x, y, 58, 58, '#253c4b', 5)
      box(x + 2, y + 2, 54, 48, '#557182', 5)
      box(x + 3, y + 2, 52, 6, '#a5bfca', 3)
      box(x + 10, y + 11, 38, 32, '#405c6d', 4)
      box(x + 12, y + 13, 34, 28, '#668392', 3)
      for (const u of [6, 52]) for (const v of [9, 44]) dot(x + u, y + v, 2, '#1f3740')
    }
  }
  for (const p of s.loot) {
    box(p.x - 26, p.y - 15, 52, 32, dark, 7)
    box(p.x - 24, p.y - 13, 48, 26, ammo[p.kind], 5)
    text(arms[p.kind], p.x, p.y, 14, dark)
  }
  for (const [i, t] of s.tanks.entries()) {
    if (!t.hp) continue
    const { x, y } = t,
      own = t.id === id,
      a = own ? aim : t.angle
    const col = colors[i]
    c.save()
    c.translate(x, y)
    if (own) {
      c.save()
      c.rotate(a)
      for (let i = 33; i < 115; i += 13) dot(i, 0, 2, '#fffade')
      c.restore()
    }
    if (t.shield) {
      dot(0, 0, 26, '#65edff92')
      dot(0, 0, 23, '#f8ffff91')
    }
    c.save()
    c.rotate(t.heading)
    box(-20, -17, 40, 36, dark, 6)
    for (const v of [-16, 10]) for (let k = -17; k < 18; k += 6) box(k, v, 4, 6, '#567180', 1)
    box(-18, -11, 35, 22, col, 3)
    for (let j = -15; j < -6; j += 3) box(j, -7, 2, 14, dark)
    c.restore()
    c.rotate(a)
    box(0, -5, 28, 10, dark, 2)
    box(0, -3, 26, 6, '#a2b4bc')
    box(21, -6, 8, 12, dark, 2)
    if (t.cd > 407 && t.cd <= 480) dot(31, 0, 6, '#ffef8b')
    dot(0, 0, 13, dark)
    dot(0, 0, 10, col)
    dot(-2, -2, 5, '#ffffff77')
    c.restore()
    const v = y > 54 ? y - 39 : y + 40,
      u = Math.min(912, Math.max(48, x))
    box(u - 25, v - 10, 50, 18, dark, 6)
    for (let k = 0; k < 3; k++) box(u - 20 + k * 14, v - 5, 12, 8, k < t.hp ? col : '#53606a', 2)
    if (own || t.stun || s.tanks.length > 2) {
      const label = u + (u > 895 ? -43 : 43)
      box(label - 18, v - 10, 36, 18, dark, 5)
      text(t.stun ? '麻痹' : own ? '我' : String(i + 1), label, v, 13, t.stun ? '#ffda53' : '#fff')
    }
  }
  for (const b of s.shots) {
    if (b.type === 4) {
      dot(b.x, b.y, 10, dark)
      dot(b.x, b.y, 5, b.life > 11300 ? '#edffa5' : '#fa5146')
    } else {
      line(b.x, b.y, b.x - b.vx * 0.066, b.y - b.vy * 0.066, 5, '#fff4a8aa')
      dot(b.x, b.y, 6, dark)
      dot(b.x, b.y, 4, ammo[b.type])
    }
  }
  for (const f of s.fx) {
    if (f.end) {
      line(f.x, f.y, f.end.x, f.end.y, 8, '#ef214c')
      line(f.x, f.y, f.end.x, f.end.y, 3, 'white')
    } else blast(c, f.x, f.y, 31, 1 - f.life / 350)
  }
  if (s.wait && !s.winner) {
    box(245, 232, 470, 76, '#0d1e32ed', 16)
    text(s.result || '第 ' + s.round + ' 局  ·  ' + Math.ceil(s.wait / 1000), 480, 270, 24)
  }
}
