import { brushes } from '@shared/multiplayer/arena'
import { themes } from './themes'
import { type Track } from '../shared/track'

export const origin = { x: 2190, y: 1890 }
export function scenery(track: Track, seats: number) {
  const { theme, halfRoad } = track
  const palette = themes[theme]
  const dusk = theme === 'sunset'
  const water = palette.trees === 'palm' || theme === 'lake'
  const { base, shore, sand, land, kerb, road: asphalt } = palette
  const layer = document.createElement('canvas')
  layer.width = origin.x * 2
  layer.height = origin.y * 2
  const c = layer.getContext('2d')!
  const { box, dot, line, text } = brushes(c)
  let seed = 413
  function rand() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  box(0, 0, layer.width, layer.height, base)
  c.translate(origin.x, origin.y)
  const road = new Path2D()
  track.path.forEach((p, i) => (i ? road.lineTo(p.x, p.y) : road.moveTo(p.x, p.y)))
  road.closePath()
  function rim(half: number, color: string) {
    c.strokeStyle = color
    c.lineWidth = half * 2
    c.stroke(road)
  }
  c.lineJoin = 'round'
  for (const [radius, alpha] of [
    [525, 0.24],
    [410, 0.43],
    [348, 1],
  ]) {
    c.globalAlpha = alpha
    rim(radius, shore)
  }
  if (theme === 'neon') {
    for (let i = -2200; i < 2200; i += 45) {
      line(i, -1900, i, 1900, 2, '#f2bcff21')
      line(-2200, i, 2200, i, 2, '#f2bcff21')
    }
  } else {
    for (let i = 0; i < 16000; i++) {
      const x = rand() * 4300 - 2150,
        y = rand() * 3700 - 1850
      if (water) line(x, y, x + rand() * 30, y - 2, rand() * 4, '#efffff42')
      else dot(x, y, rand() * 5, theme === 'lava' ? '#ffbc474d' : '#ffffff38')
    }
  }
  rim(323, water ? '#eeffdd' : sand)
  rim(314, sand)
  rim(282, land)
  rim(262, '#13162a29')
  function local(dist: number, offset: number, draw: () => void, angle = 0) {
    const p = track.at(dist, offset)
    c.save()
    c.translate(p.x, p.y)
    c.rotate(p.angle + angle)
    draw()
    c.restore()
  }
  function palm(size: number) {
    c.scale(size, size)
    dot(6, 10, 17, '#10233565')
    line(2, 2, 15, 12, 11, '#815231')
    for (let j = 0; j < 8; j++) {
      c.rotate(Math.PI / 4)
      const len = 38 + rand() * 28
      for (const half of [1, -1]) {
        c.beginPath()
        c.moveTo(0, 0)
        c.quadraticCurveTo(len * 0.45, half * 20, len, 6)
        c.quadraticCurveTo(len * 0.45, 3, 0, 0)
        c.fillStyle = dusk
          ? half === 1
            ? '#514256'
            : '#357369'
          : half === 1
            ? '#127051'
            : '#24ac5b'
        c.fill()
      }
      line(4, 0, len * 0.78, 3, 2, dusk ? '#efaf68' : '#9cd942')
    }
    dot(0, 0, 5, '#ffe458')
  }
  function landmark() {
    if (palette.trees === 'palm') return palm(0.63 + rand() * 0.56)
    if (palette.trees === 'tower') {
      const w = 40 + rand() * 26
      box(-w / 2 + 6, -25, w, 68, '#0c092f99')
      box(-w / 2, -30, w, 65, '#100d31')
      box(-w / 2 + 3, -27, w - 6, 59, rand() > 0.5 ? kerb : '#2deaff')
      box(-w / 2 + 6, -24, w - 12, 53, '#2b2a59')
      for (let i = 0; i < 5; i++) box(-w / 2 + 11, i * 9 - 19, w - 22, 4, '#080d2c')
      return
    }
    dot(7, 9, 36, '#18214152')
    if (palette.trees === 'pine') {
      for (let j = 0; j < 3; j++) {
        const size = 49 - j * 13
        c.beginPath()
        for (let i = 0; i < 16; i++) {
          const radius = i % 2 ? size : size * 0.53
          c.lineTo(Math.cos((i * Math.PI) / 8) * radius, Math.sin((i * Math.PI) / 8) * radius)
        }
        c.closePath()
        c.fillStyle = (
          theme === 'snow' ? ['#31516b', '#6198a4', '#f4fcff'] : ['#194832', '#206448', '#6dc260']
        )[j]
        c.fill()
        c.rotate(0.3)
      }
    } else {
      const n = 6
      const rock =
        theme === 'lava' ? ['#231c28', '#57343b', '#88392e'] : ['#81342b', '#bd5534', '#e39050']
      for (let j = 0; j < n; j++) {
        c.beginPath()
        c.moveTo(-8, -8)
        for (const a of [j, j + 1])
          c.lineTo(Math.cos((a * Math.PI) / 3) * 40, Math.sin((a * Math.PI) / 3) * 34)
        c.fillStyle = rock[Math.floor(j / 2)]
        c.fill()
      }
    }
  }
  // 弯道内侧的等距采样会挤在一起，按世界坐标给路边物件留空。
  const objects: { x: number; y: number }[] = []
  function decorate(d: number, offset: number) {
    const p = track.at(d, offset)
    if (objects.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 91)) return
    objects.push(p)
    local(d, offset, landmark, rand())
  }
  for (const side of [-1, 1]) {
    for (let d = 0; d < track.length; d += 20 + rand() * 34) {
      local(d, side * (230 + rand() * 42), () => {
        dot(2, 6, 19, '#12233a42')
        dot(0, 0, 17, land)
        dot(0, -4, 14, palette.trees === 'palm' ? (dusk ? '#ee7660' : '#57bd49') : sand)
        dot(3, -9, 7, '#ffffff68')
      })
    }
    for (let d = 120; d < track.length; d += 93 + rand() * 120)
      decorate(d, side * (245 + rand() * 32))
    if (!water) {
      for (let d = 30; d < track.length; d += 70 + rand() * 58)
        decorate(d, side * (360 + rand() * 140))
      continue
    }
    for (let d = 550; d < track.length; d += 530 + rand() * 800) {
      local(
        d,
        side * (430 + rand() * 100),
        () => {
          c.beginPath()
          c.moveTo(-140, -38)
          c.lineTo(34, 0)
          c.lineTo(-140, 38)
          c.lineTo(-19, 0)
          c.fillStyle = '#ffffff59'
          c.fill()
          box(-32, -15, 65, 32, '#09365388', 13)
          box(-32, -20, 68, 34, '#fff8eb', 15)
          box(-26, -16, 47, 26, '#263b58', 9)
          box(-15, -13, 26, 20, '#ff6956', 5)
        },
        rand() * 1.4 - 0.7,
      )
    }
  }
  rim(halfRoad + 19, '#202c4188')
  rim(halfRoad + 14, '#283044')
  rim(halfRoad + 10, '#d7dce6')
  rim(halfRoad + 5, '#31354b')
  rim(halfRoad, asphalt)
  rim(halfRoad - 25, '#08091b14')
  for (let i = 0; i < 54000; i++) {
    const p = track.at(rand() * track.length, (rand() * 2 - 1) * halfRoad)
    box(p.x, p.y, rand() * 3, rand() * 3, rand() > 0.5 ? '#fff2' : '#06132929')
  }
  function stripe(offset: number, width: number, color: string, pattern: number[] = []) {
    c.beginPath()
    for (let i = 0; i < track.path.length; i++) {
      const p = track.at((track.length * i) / track.path.length, offset)
      if (i) c.lineTo(p.x, p.y)
      else c.moveTo(p.x, p.y)
    }
    c.closePath()
    c.lineWidth = width
    c.strokeStyle = color
    c.setLineDash(pattern)
    c.stroke()
    c.setLineDash([])
  }
  for (const side of [-1, 1]) {
    stripe(side * (halfRoad - 8), 16, '#f6f0dc')
    stripe(side * (halfRoad - 8), 16, kerb, [32, 32])
    stripe(side * (halfRoad - 20), 3, '#fff6e4')
    stripe(side * halfRoad * 0.295, 3, '#f8fcff78', [32, 34])
    for (let d = 0; d < track.length; d += 340) {
      if (Math.abs(track.at(d).curve) < 0.001) continue
      local(d, side * (halfRoad + 23), () => {
        box(-51, -10, 102, 20, '#1c2533', 3)
        for (let i = -40; i <= 40; i += 20) {
          line(i - 3, -7, i + 4, 0, 5, '#ffc332')
          line(i + 4, 0, i - 3, 7, 5, '#ffc332')
        }
      })
    }
    const stands: { x: number; y: number }[] = []
    for (const i of [0, -1, 1, -2, 2]) {
      const p = track.at(i * 114, side * 258)
      if (stands.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 111)) continue
      stands.push(p)
      local(i * 114, side * 258, () => {
        box(-51, -38, 108, 84, '#1222326b', 5)
        box(-51, -44, 102, 88, '#edf1eb', 3)
        for (let j = -3; j <= 3; j++) box(-48, j * 12 - 5, 96, 10, '#35496a')
        for (let j = 0; j < 140; j++)
          dot(
            rand() * 92 - 46,
            rand() * 76 - 38,
            3,
            ['#ff6555', '#ffe957', '#fff', '#43cbd5'][j % 4],
          )
        box(-50, side * 32 - 9, 100, 18, i % 2 ? '#ff5944' : '#fff')
      })
    }
  }
  for (const p of track.pads)
    local(p.dist, p.offset, () => {
      box(-39, -40, 78, 80, '#192b44', 10)
      box(-36, -38, 72, 76, '#087786', 9)
      for (const x of [-24, -4, 16]) {
        line(x, -28, x + 13, 0, 9, '#66ffe5')
        line(x, 28, x + 13, 0, 9, '#66ffe5')
      }
      for (const y of [-35, 35]) line(-30, y, 30, y, 3, '#d9ffff')
    })
  local(0, 0, () => {
    const tile = (halfRoad - 22) / 10
    for (let i = -1; i < 1; i++)
      for (let j = -10; j < 10; j++)
        box(i * 15, j * tile, 15, tile + 0.2, (i + j) % 2 ? '#fff' : '#161d2a')
    c.rotate(Math.PI / 2)
    text('A P E X    /    R U S H', 0, 150, 21, '#fff7')
    for (let i = 0; i < seats; i++) {
      const x = (i - (seats - 1) / 2) * 74
      line(x - 26, 93, x + 26, 93, 3, '#fff7')
      line(x - 26, 93, x - 26, 75, 3, '#fff7')
      line(x + 26, 93, x + 26, 75, 3, '#fff7')
    }
  })
  return layer
}
