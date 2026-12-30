import { brushes, blast } from '@shared/multiplayer/arena'
import { W, edge, colors, rays, type State } from '../shared/rules'
const x = (i: number) => 35.5 + (i % W) * 39
const y = (i: number) => 35.5 + Math.floor(i / W) * 39
const items: Record<string, [string, string]> = {
  bomb: ['弹', '#aeb3ff'],
  shoe: ['速', '#62edce'],
  fire: ['火', '#ff9552'],
  shield: ['盾', '#55caff'],
}
const ink = '#14152e',
  gold = '#ffe260'
export function paint(c: CanvasRenderingContext2D, s: State, me: string) {
  const { box, dot, text, line } = brushes(c)
  const wave = Math.sin(s.time / 115)
  box(0, 0, 960, 540, ink)
  box(12, 12, 671, 515, '#55589e', 10)
  const warn = s.time < 33000 && s.ring < 5 && s.time <= 33000 - s.ring * 5000
  s.tiles.forEach((tile, i) => {
    const u = x(i) - 19.5,
      v = y(i) - 19.5
    box(u, v, 39, 39, i % 2 ? '#303865' : '#353d6e')
    if (tile === 'wall') {
      const rim = edge(i) <= s.ring
      box(u + 1, v + 1, 37, 38, rim ? '#1a1a3b' : '#20244b', 5)
      box(u + 2, v + 1, 35, 32, rim ? '#484a83' : '#818fc5', 5)
      box(u + 4, v + 2, 31, 3, rim ? '#6866ac' : '#b6c9ee', 2)
      box(u + 6, v + 8, 27, 21, rim ? '#3c3e70' : '#6574ad', 4)
      if (!rim) {
        dot(u + 10, v + 12, 2, '#b3c5ec')
        dot(u + 29, v + 25, 2, '#b3c5ec')
      } else if (i % 3 === 1)
        for (let j = 0; j < 3; j++)
          line(u + 10 + j * 7, v + 22, u + 15 + j * 7, v + 14, 3, '#696aaa')
    } else if (tile === 'crate') {
      box(u + 1, v + 1, 37, 38, '#78394e', 4)
      box(u + 2, v + 1, 35, 33, '#ffae55', 4)
      box(u + 6, v + 5, 27, 25, '#d96f42', 2)
      for (let j = 0; j < 2; j++) line(u + 6, v + 6 + j * 22, u + 33, v + 28 - j * 22, 5, '#ffba5c')
      box(u + 4, v + 2, 31, 2, '#ffe497')
    } else if (items[tile]) {
      const [label, color] = items[tile]
      box(u + 4, v + 5 + 2 * wave, 31, 31, ink, 9)
      box(u + 6, v + 6 + 2 * wave, 27, 26, color, 7)
      text(label, u + 19.5, v + 20 + 2 * wave, 17, ink)
    }
    if (warn && edge(i) === s.ring + 1) {
      c.globalAlpha = 0.45 + 0.23 * wave
      box(u, v, 39, 39, '#ff3457')
      c.globalAlpha = 1
    }
  })
  for (const b of s.bombs) {
    if (b.fuse > 750) continue
    for (const at of rays(s.tiles, b)) {
      box(x(at) - 18, y(at) - 18, 36, 36, '#ff723f77', 5)
      dot(x(at), y(at), 4 + wave, gold)
    }
  }
  for (const b of s.bombs) {
    const u = x(b.at),
      v = y(b.at),
      red = b.fuse < 650
    line(u + 4, v - 9, u + 10, v - 15, 4, '#cc8147')
    dot(u + 11, v - 15, 4 + wave, gold)
    dot(u, v + 3, 16, ink)
    dot(u, v + 2, 14, red ? '#f14350' : '#202442')
    dot(u - 5, v - 4, 4, '#ffffff60')
    text((b.fuse / 1000).toFixed(1), u, v + 4, 13, gold)
  }
  for (const f of s.fire) blast(c, x(f.at), y(f.at), 31, 1 - f.ttl / 500)
  const players = s.players
    .map((p, i) => ({ ...p, i }))
    .sort((a, b) => Number(a.id === me) - Number(b.id === me))
  for (const p of players) {
    if (!p.alive) continue
    const k = Math.min(1, p.cool / p.delay),
      u = x(p.at) * (1 - k) + x(p.from) * k,
      v = y(p.at) * (1 - k) + y(p.from) * k - Math.sin(k * Math.PI) * 4
    const color = colors[p.i]
    if (p.immune > 0) c.globalAlpha = 0.65 + 0.32 * wave
    if (p.shield || p.immune > 0) {
      dot(u, v, 21, '#9efcff')
      dot(u, v, 19, '#418cbb')
    }
    box(u - 14, v + 11, 28, 7, '#12162e99', 5)
    for (const side of [-1, 1]) {
      box(u + side * 8 - 4, v - 18, 8, 12, ink, 3)
      box(u + side * 8 - 2, v - 16, 4, 9, color, 2)
      box(u + side * 7 - 5, v + 7, 10, 9, color, 3)
    }
    box(u - 16, v - 11, 32, 25, ink, 8)
    box(u - 14, v - 10, 28, 21, color, 7)
    box(u - 11, v - 6, 22, 13, ink, 5)
    for (const side of [-1, 1]) box(u + side * 5 - 2, v - 3, 4, 7, '#fff', 2)
    c.globalAlpha = 1
    if (p.id === me) {
      const h = v - 23 + wave * 2
      line(u - 8, h - 7, u, h, 5, gold)
      line(u + 8, h - 7, u, h, 5, gold)
    }
    const underfoot = s.bombs.find((b) => b.at === p.at)
    if (underfoot) {
      box(u - 16, v + 9, 32, 16, '#bd243e', 6)
      text((underfoot.fuse / 1000).toFixed(1), u, v + 17, 13)
    }
  }
  box(696, 16, 249, 508, '#242645', 13)
  const secs = Math.ceil(s.time / 1000)
  text(
    Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0'),
    820,
    52,
    39,
    s.time <= 30000 ? '#ff7f80' : gold,
  )
  text(
    warn
      ? '⚠  外圈即将封锁'
      : '剩余 ' + players.filter((p) => p.alive).length + ' / ' + players.length + ' 人',
    820,
    91,
    16,
    warn ? '#ff8a91' : '#bfc6f3',
  )
  s.players.forEach((p, i) => {
    const v = 115 + i * 36,
      color = colors[i]
    c.globalAlpha = p.alive ? 1 : 0.42
    box(709, v, 223, 31, p.id === me ? '#48466b' : '#303354', 6)
    box(715, v + 6, 6, 19, color, 3)
    text((p.id === me ? '我 · ' : '') + p.name.slice(0, 7), 792, v + 16, 14, color)
    text(p.alive ? '淘汰 ' + p.kills : '出局', 894, v + 16, 13)
    c.globalAlpha = 1
  })
  const self = s.players.find((p) => p.id === me)!
  box(709, 414, 223, 96, '#181c36', 9)
  text(self.alive ? '我的装备' : '已出局 · 观战中', 820, 435, 15, gold)
  const stats = [
    self.capacity - s.bombs.filter((b) => b.owner === me).length + '/' + self.capacity,
    Math.round((180 - self.delay) / 25) + 1,
    self.range,
    self.shield ? 1 : 0,
  ]
  Object.values(items).forEach(([label, color], i) => {
    const u = 742 + 52 * i
    box(u - 12, 451, 24, 24, color, 6)
    text(label, u, 463, 15, ink)
    text(String(stats[i]), u, 493, 15)
  })
}
