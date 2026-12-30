import { brushes } from '@shared/multiplayer/arena'
import {
  boss,
  colors,
  health,
  nearest,
  needed,
  truck,
  wet,
  vectors,
  type State,
  type Rect,
  type Item,
} from '../shared/rules'
const ink = '#243449',
  cream = '#fff3c8'
export function paint(c: CanvasRenderingContext2D, s: State, me: string) {
  const { box, line, dot, text } = brushes(c)
  const wave = Math.sin(s.elapsed / 200)
  const self = s.players.find((p) => p.id === me)!
  const held = s.items.find((o) => o.carriers.includes(me))
  const target = held ?? nearest(s, self)
  function block(r: Rect, col: string, edge = ink) {
    const x = r.x - r.w / 2,
      y = r.y - r.h / 2
    box(x, y + 4, r.w, r.h, '#3d304444', 4)
    box(x, y, r.w, r.h, edge, 4)
    box(x + 2, y + 2, r.w - 4, r.h - 7, col, 3)
    box(x + 4, y + 3, r.w - 8, 3, '#ffffff66')
  }
  function plant(x: number, y: number) {
    box(x - 14, y - 3, 28, 21, '#ad5050', 4)
    box(x - 15, y - 2, 30, 7, '#ff9e65', 2)
    for (let i = 0; i < 6; i++)
      dot(
        x + Math.cos(i * 1.9) * 10,
        y - 8 + 9 * Math.sin(i * 1.9),
        9,
        i % 2 ? '#358768' : '#76be67',
      )
    dot(x, y - 10, 6, '#cce968')
  }
  function desk(x: number, y: number) {
    box(x - 27, y - 16, 38, 23, ink, 3)
    box(x - 24, y - 13, 32, 15, '#85cacb')
    box(x - 19, y + 8, 23, 5, '#f4e5d1')
    box(x + 20, y - 12, 16, 21, cream)
    line(x + 24, y - 7, x + 32, y - 7, 2, '#b97960')
  }
  function label(t: string, x: number, y: number, bg: string, fg = '#fff') {
    const w = t.length * 13 + 14
    x = Math.max(w / 2 + 4, Math.min(760 - w / 2, x))
    box(x - w / 2, y - 11, w, 22, bg, 6)
    text(t, x, y, 13, fg)
  }
  box(0, 0, 960, 540, '#142c3c')
  box(6, 6, 752, 528, '#587786', 9)
  box(16, 16, 732, 508, '#d6a677')
  for (let j = 0; j < 15; j++)
    for (let i = 0; i < 21; i++) {
      const x = 16 + i * 36,
        y = 16 + j * 36
      box(
        x,
        y,
        Math.min(35, 748 - x),
        Math.min(35, 524 - y),
        i > 8 ? ((i + j) % 2 ? '#abc7bd' : '#b8cfc1') : (i + j) % 2 ? '#f4cb91' : '#f5d59f',
      )
    }
  for (let i = 0; i < 12; i++) {
    const x = 315 + i * 27
    line(x, 263, x + 7, 270, 4, '#ffffff87')
    line(x, 277, x + 7, 270, 4, '#ffffff87')
  }
  if (s.event === '地板打蜡') {
    box(wet.x - wet.w / 2, wet.y - wet.h / 2, wet.w, wet.h, '#50d4efaa', 22)
    for (let i = 0; i < 5; i++) line(443 + 30 * i, 284, 459 + 30 * i, 250, 4, '#ccfbff')
  }
  for (const w of s.walls) {
    block(w, w.kind === 'window' ? '#8feafd' : w.kind === 'desk' ? '#c78851' : '#638394')
    const { x, y } = w
    if (w.kind === 'window') {
      line(x - 7, y + 12, x + 7, y - 12, 3, '#fff')
      text('窗', x, y - 27, 13, ink)
    } else if (w.kind === 'desk') desk(x, y)
    else if (w.kind === 'plant') plant(x, y)
    else if (w.kind === 'cabinet') {
      for (let v = y - w.h / 2 + 9; v < y + w.h / 2 - 8; v += 19) {
        box(x - w.w / 2 + 6, v, w.w - 12, 15, '#96b2be', 2)
        box(x - 6, v + 3, 12, 4, ink)
      }
    }
  }
  block(truck, '#32977c', '#185556')
  box(655, 180, 85, 178, '#59be8e', 4)
  for (let i = 0; i < 8; i++) box(655, 182 + i * 22, 84, 3, '#49ad85')
  for (let i = 0; i < 10; i++) box(645, 178 + i * 19, 6, 11, cream)
  box(671, 220, 35, 22, cream, 3)
  box(705, 227, 15, 15, cream, 2)
  box(707, 229, 9, 6, '#32977c')
  for (const u of [681, 710]) {
    dot(u, 242, 6, ink)
    dot(u, 242, 2, cream)
  }
  text('装车区', 697, 270, 21, ink)
  text('▶ ▶', 697, 301 + wave * 2, 15, cream)
  function drawItem(o: Item) {
    const { x, y, w, h, label: name } = o
    const active = target === o
    if (active || o.flash > 0)
      box(x - w / 2 - 4, y - h / 2 - 4, w + 8, h + 8, o.flash > 0 ? '#fc6463' : '#ffff8c', 6)
    if (o.heavy && s.players.length === 1 && o.carriers.length) {
      box(x - w / 2 - 2, y + h / 2 - 7, w + 4, 9, '#485d76')
      for (const dx of [-1, 1]) dot(x + dx * w * 0.32, y + h / 2 + 2, 5, ink)
    }
    c.save()
    c.translate(x, y)
    if (o.vx || o.vy) c.translate(0, -7)
    if (name === '沙发' || name === '书柜') {
      if (w < h) c.rotate(Math.PI / 2)
      const l = Math.max(w, h)
      block({ x: 0, y: 0, w: l, h: 50 }, name === '沙发' ? '#c24b4c' : '#ac6142')
      if (name === '沙发') {
        for (const i of [-1, 0, 1]) block({ x: i * 31, y: 3, w: 31, h: 31 }, '#fb8272', '#ad4649')
        for (const i of [-1, 1]) block({ x: i * 51, y: 3, w: 13, h: 39 }, '#ffac80', '#9e3946')
      } else
        for (let i = 0; i < 11; i++)
          box(-48 + i * 9, -15, 7, 31, ['#efb552', '#b4c7cc', '#55889b'][i % 3])
    } else if (name === '纸箱') {
      block({ x: 0, y: 0, w, h }, '#da8841', '#814637')
      box(-5, -h / 2 + 2, 10, h - 8, '#ffcf79')
      box(-w / 2 + 5, 2, 13, 8, cream)
    } else if (name === '转椅') {
      block({ x: 0, y: 0, w, h }, '#7866a7')
      block({ x: 0, y: 5, w: 32, h: 25 }, '#b69bd5', '#56446e')
    } else if (name === '盆栽') plant(0, 0)
    else desk(5, 0)
    c.restore()
    const count = needed(s, o)
    const caption =
      o.label +
      (count === 2 ? ' ' + o.carriers.length + '/2' : '') +
      (o.damage ? ' ' + (100 - o.damage) + '%' : '')
    label(caption, x, Math.max(18, y - h / 2 - 16), active ? '#ffe465' : ink, active ? ink : '#fff')
  }
  for (const o of s.items)
    if (!o.done) {
      for (const id of o.carriers) {
        const p = s.players.find((p) => p.id === id)!
        line(p.x, p.y, o.x, o.y, 6, ink)
        line(p.x, p.y, o.x, o.y, 3, cream)
      }
      drawItem(o)
    }
  function worker(x: number, y: number, color: string, walk: number, manager = false) {
    box(x - 14, y + 7, 29, 9, '#1e324344', 6)
    for (const side of [-1, 1])
      box(x + side * 6 - 5, y + 4 + side * Math.sin(walk / 6) * 3, 10, 10, ink, 3)
    box(x - 13, y - 6, 26, 16, ink, 4)
    box(x - 11, y - 4, 22, 12, color, 3)
    box(x - 14, y - 22, 28, 23, ink, 6)
    box(x - 12, y - 19, 24, 18, '#ffc794', 4)
    for (const side of [-1, 1]) box(x + side * 6 - 2, y - 11, 4, 6, ink, 1)
    box(x - 15, y - 25, 30, 12, color, 4)
    box(x - 17, y - 17, 34, 4, manager ? ink : cream, 2)
    if (manager) box(x - 12, y - 11, 24, 5, ink)
  }
  if (s.event === '老板巡查') {
    const b = boss(s)
    worker(b.x, b.y, ink, 0, true)
    label('老板', b.x, b.y - 40, '#bd3f44')
  }
  s.players.forEach((p, i) => {
    worker(p.x, p.y, colors[i], p.walk)
    if (p.id === me) {
      const [dx, dy] = vectors[p.face]
      dot(p.x + 20 * dx, p.y + 20 * dy, 5, ink)
      dot(p.x + 20 * dx, p.y + 20 * dy, 3, cream)
    }
    label(
      p.id === me ? '我' : p.name.slice(0, 5),
      p.x,
      p.y < 58 ? p.y + 29 : p.y - 40,
      colors[i],
      ink,
    )
  })
  if (s.event === '突然停电') {
    const light = c.createRadialGradient(self.x, self.y, 50, self.x, self.y, 206)
    light.addColorStop(0, '#09182700')
    light.addColorStop(1, '#091827df')
    c.fillStyle = light
    c.fillRect(10, 10, 744, 520)
  }
  const secs = Math.ceil(s.time / 1000)
  box(768, 8, 184, 524, '#213e4e', 10)
  text(['设计部', '档案室', '总裁办'][s.level], 860, 33, 16, '#a9dbdc')
  text(
    Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0'),
    860,
    72,
    38,
    secs < 31 ? '#ff8f77' : '#ffdb73',
  )
  const done = s.items.filter((o) => o.done).length
  text('已装车  ' + done + ' / ' + s.items.length, 860, 119, 18)
  box(788, 140, 144, 8, ink, 4)
  if (done) box(788, 140, (144 * done) / s.items.length, 8, '#70e2b4', 4)
  s.items.forEach((o, i) => {
    const y = 174 + i * 28
    text((o.done ? '✓  ' : '') + o.label, 822, y, 15, o.done ? '#8eeabe' : cream)
    text(
      o.done
        ? '装车'
        : o.carriers.length
          ? '搬运中'
          : o.heavy
            ? s.players.length > 1
              ? '双人'
              : '推车'
            : '单人',
      900,
      y,
      14,
      o.heavy ? '#ffd06b' : '#a9dbdc',
    )
  })
  text('完好度  ' + health(s) + '%', 860, 381, 16, '#90ebd2')
  box(779, 404, 162, 114, '#142e40', 10)
  text(
    s.event ? s.event + ' ' + Math.ceil(s.eventTime / 1000) + 's' : '搬运提示',
    860,
    426,
    15,
    '#ffca68',
  )
  text(
    self.ttl > 0
      ? self.hint
      : held
        ? held.carriers.length < needed(s, held)
          ? '等待队友合抬'
          : '送到绿色车厢'
        : target
          ? '按空格搬起' + target.label
          : '靠近带标签的家具',
    860,
    459,
    14,
  )
  text(
    held ? (held.heavy ? 'E 旋转过门' : 'F 朝白点方向投掷') : '蓝窗可抛出小件',
    860,
    491,
    13,
    '#acd6df',
  )
}
