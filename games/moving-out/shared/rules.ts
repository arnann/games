export const settings = ['01　设计部 · 3 分钟', '02　档案室 · 3 分钟', '03　总裁办 · 3 分半']
export const colors = ['#ffd448', '#75e0ff', '#ff8697', '#aef88c']
export const vectors = [
  [0, 0],
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
]
type Seat = { id: string; name: string }
export type Point = { x: number; y: number }
export type Rect = Point & { w: number; h: number }
type Wall = Rect & { kind: string }
export type Mover = Seat &
  Point & { face: number; hint: string; ttl: number; walk: number; loads: number }
export type Item = Rect & {
  label: string
  heavy: boolean
  carriers: string[]
  done: boolean
  vx: number
  vy: number
  damage: number
  flash: number
}
export type State = {
  players: Mover[]
  items: Item[]
  walls: Wall[]
  level: number
  time: number
  elapsed: number
  event: string
  eventTime: number
  winner: string
  forfeit: boolean
  stars: number
}
export const truck = { x: 696, y: 270, w: 102, h: 196 }
export const wet = { x: 505, y: 267, w: 160, h: 100 }
function furniture(label: string, x: number, y: number, w: number, h: number, heavy = false): Item {
  return { label, x, y, w, h, heavy, carriers: [], done: false, vx: 0, vy: 0, damage: 0, flash: 0 }
}
function wall(x: number, y: number, w: number, h: number, kind = 'wall'): Wall {
  return { x, y, w, h, kind }
}
function layout(level: number) {
  const gap = [148, 108, 84][level],
    top = 270 - gap / 2
  const walls = [
    wall(337, 40, 24, 48),
    wall(337, 110, 24, 92, 'window'),
    wall(337, (top + 156) / 2, 24, top - 156),
    wall(337, 524 - (top - 16) / 2, 24, top - 16),
    wall(694, 140, 112, 66, 'cabinet'),
    wall(694, 400, 112, 66, 'cabinet'),
    wall(512, 85, 144, 46, 'desk'),
    wall(465, 463, 128, 50, 'desk'),
  ]
  if (level > 0) walls.push(wall(495, 184, 48, 118, 'cabinet'), wall(550, 351, 116, 44, 'desk'))
  if (level === 2) walls.push(wall(231, 363, 120, 48, 'desk'), wall(601, 190, 32, 60, 'plant'))
  const items = [
    furniture('纸箱', 222, 270, 40, 40),
    furniture('沙发', 137, 108, 116, 50, true),
    furniture('盆栽', 245, 445, 42, 42),
    furniture('电脑', 428, 163, 52, 38),
    furniture('转椅', 582, 441, 44, 48),
  ]
  if (level > 0) items.push(furniture('书柜', 85, 403, 50, 110, true))
  if (level === 2) items.push(furniture('纸箱', 255, 110, 42, 42))
  return { walls, items }
}
export function overlaps(a: Rect, b: Rect) {
  return Math.abs(a.x - b.x) * 2 < a.w + b.w && Math.abs(a.y - b.y) * 2 < a.h + b.h
}
export function distance(p: Point, item: Rect) {
  return Math.hypot(
    Math.max(0, Math.abs(p.x - item.x) - item.w / 2),
    Math.max(0, Math.abs(p.y - item.y) - item.h / 2),
  )
}
export function nearest(s: State, p: Mover) {
  return s.items
    .filter((o) => !o.done && o.carriers.length < (o.heavy ? 2 : 1) && distance(p, o) < 41)
    .sort((a, b) => distance(p, a) - distance(p, b))[0]
}
export function needed(s: State, o: Item) {
  return o.heavy && s.players.length > 1 ? 2 : 1
}
export function health(s: State) {
  return Math.round(100 - s.items.reduce((sum, o) => sum + o.damage, 0) / s.items.length)
}
function hint(p: Mover, msg: string) {
  p.hint = msg
  p.ttl = 1300
}
function body(p: Point) {
  return { ...p, w: 26, h: 26 }
}
function speed(o: Item) {
  return Math.hypot(o.vx, o.vy)
}
export function boss(s: State) {
  return { x: 420 + Math.sin(s.eventTime / 900) * 46, y: 60 + Math.abs(s.eventTime - 4500) * 0.095 }
}
export class Game {
  state: State
  private controls = new Map<string, { dir: number; ttl: number; cool: number }>()
  constructor(seats: Seat[], level: number) {
    this.state = {
      ...layout(level),
      level,
      players: seats.map(({ id, name }, i) => ({
        id,
        name,
        x: 141 - (i % 2) * 48,
        y: 270 + Math.floor(i / 2) * 50,
        face: 2,
        hint: '',
        ttl: 0,
        walk: 0,
        loads: 0,
      })),
      time: level === 2 ? 210000 : 180000,
      elapsed: 0,
      event: '',
      eventTime: 0,
      winner: '',
      forfeit: false,
      stars: 0,
    }
  }
  finished() {
    return !!this.state.winner
  }
  rename(id: string, name: string) {
    const p = this.state.players.find((p) => p.id === id)
    if (p) p.name = name
  }
  remove(id: string) {
    const s = this.state
    s.players = s.players.filter((p) => p.id !== id)
    for (const o of s.items) o.carriers = o.carriers.filter((v) => v !== id)
    this.controls.delete(id)
    if (!s.players.length) s.winner = 'timeout'
  }
  private blocked(r: Rect, except?: Item, flight = false) {
    const s = this.state
    return (
      r.x - r.w / 2 < 16 ||
      r.y - r.h / 2 < 16 ||
      r.x + r.w / 2 > 748 ||
      r.y + r.h / 2 > 524 ||
      s.walls.some((w) => !(flight && w.kind === 'window') && overlaps(r, w)) ||
      s.items.some((o) => o !== except && !o.done && overlaps(r, o))
    )
  }
  input(id: string, data: unknown) {
    if (this.finished() || !data || typeof data !== 'object') return
    const { dir, action } = data as Record<string, unknown>
    const s = this.state,
      p = s.players.find((p) => p.id === id)
    if (!p || typeof dir !== 'number' || !Number.isInteger(dir) || dir < 0 || dir > 4) return
    const ctrl = { dir, ttl: 360, cool: this.controls.get(id)?.cool ?? 0 }
    this.controls.set(id, ctrl)
    if (dir) p.face = dir
    if (!action || ctrl.cool > 0) return
    ctrl.cool = 160
    const held = s.items.find((o) => o.carriers.includes(id))
    if (action === 'grab') {
      if (held) {
        held.carriers = held.carriers.filter((v) => v !== id)
        hint(p, '已放下')
      } else {
        const o = nearest(s, p)
        if (!o) {
          hint(p, '靠近家具再搬')
          return
        }
        if (s.walls.some((w) => overlaps(w, o))) {
          hint(p, '等它飞过窗')
          return
        }
        o.vx = o.vy = 0
        o.carriers.push(id)
        hint(p, o.carriers.length < needed(s, o) ? '等队友一起抬' : o.label + ' · 搬起')
      }
      return
    }
    if (!held) return
    if (held.carriers.length < needed(s, held)) {
      hint(p, '还需要一位队友')
      return
    }
    if (action === 'turn') {
      const turned = { ...held, w: held.h, h: held.w }
      if (this.blocked(turned, held)) {
        hint(p, '空间不足，移开再转')
        return
      }
      // 把搬运者一起转到新握点，转角被墙挡住时整组留在原处。
      const team = s.players.filter((q) => held.carriers.includes(q.id))
      const rotated = team.map((q) => ({ x: held.x - (q.y - held.y), y: held.y + (q.x - held.x) }))
      if (rotated.some((r) => this.blocked(body(r), held))) {
        hint(p, '转身需要更多空间')
        return
      }
      Object.assign(held, turned)
      team.forEach((q, i) => Object.assign(q, rotated[i]))
    } else if (action === 'throw') {
      if (held.heavy) {
        hint(p, '大件只能抬着走')
        return
      }
      const [dx, dy] = vectors[p.face]
      held.vx = dx * 620
      held.vy = dy * 620
      held.carriers = []
      hint(p, '抛出！')
    }
  }
  private direction(p: Mover) {
    const ctrl = this.controls.get(p.id)
    return ctrl && ctrl.ttl > 0 ? vectors[ctrl.dir] : vectors[0]
  }
  private move(team: Mover[], dt: number, o?: Item) {
    const s = this.state
    if (o && team.length < needed(s, o)) return
    let dx = 0,
      dy = 0
    for (const p of team) {
      const [x, y] = this.direction(p)
      dx += x
      dy += y
    }
    const mag = Math.hypot(dx, dy)
    if (!mag) return
    const center = o ?? team[0]
    if (s.event === '老板巡查' && team.some((p) => distance(boss(s), body(p)) < 28)) {
      for (const p of team) hint(p, '老板拦路！')
      return
    }
    const slip = s.event === '地板打蜡' && !distance(center, wet)
    const travel = (dt * (o ? (o.heavy ? 112 : 154) : 208) * (slip ? 1.85 : 1)) / 1000 / mag
    for (const axis of ['x', 'y'] as const) {
      const delta = (axis === 'x' ? dx : dy) * travel
      if (!delta) continue
      const shifted = (r: Rect) => ({ ...r, [axis]: r[axis] + delta })
      if (
        (o && this.blocked(shifted(o), o)) ||
        team.some((p) => this.blocked(shifted(body(p)), o))
      ) {
        if (o && o.flash <= 0) {
          o.flash = 650
          team.forEach((p) => hint(p, '卡住了 · 换个方向'))
          if (slip) o.damage = Math.min(100, o.damage + 10)
        }
        continue
      }
      if (o) o[axis] += delta
      for (const p of team) {
        p[axis] += delta
        p.walk += Math.abs(delta)
      }
    }
  }
  private fly(o: Item, dt: number) {
    const next = { ...o, x: o.x + (o.vx * dt) / 1000, y: o.y + (o.vy * dt) / 1000 }
    // 只在落点无障碍时穿窗，家具不会停在墙内。
    const window = this.state.walls.find((w) => w.kind === 'window' && overlaps(w, next))
    if (window && o.vx && !this.blocked(next, o, true)) {
      next.x = window.x + (Math.sign(o.vx) * (window.w + o.w)) / 2
    }
    if (this.blocked(next, o)) {
      o.damage = Math.min(100, o.damage + 20)
      o.flash = 600
      o.vx = o.vy = 0
      return
    }
    o.x = next.x
    o.y = next.y
    const v = speed(o),
      f = Math.max(0, v - dt * 0.83) / v
    o.vx *= f
    o.vy *= f
  }
  private deliver(o: Item) {
    const s = this.state
    if (o.x < truck.x - truck.w / 2 || Math.abs(o.y - truck.y) + o.h / 2 > truck.h / 2) return
    for (const p of s.players)
      if (o.carriers.includes(p.id)) {
        p.loads++
        hint(p, '装车成功！')
      }
    o.done = true
    o.carriers = []
    if (s.items.every((t) => t.done)) {
      s.winner = 'clear'
      s.stars = 1 + Number(s.time >= 30000) + Number(health(s) >= 90)
    }
  }
  step(ms: number) {
    const s = this.state
    while (ms > 0 && !this.finished()) {
      const dt = Math.min(ms, 16)
      ms -= dt
      s.time = Math.max(0, s.time - dt)
      s.elapsed += dt
      s.eventTime -= dt
      if (s.eventTime <= 0) {
        if (s.event) s.event = ''
        else if (s.elapsed > 15000) {
          s.event = ['地板打蜡', '突然停电', '老板巡查'][Math.floor(Math.random() * 3)]
          s.eventTime = s.event === '突然停电' ? 5500 : 9000
        }
        if (!s.event && s.elapsed > 15000) s.eventTime = 16000
      }
      for (const p of s.players) {
        p.ttl -= dt
        const ctrl = this.controls.get(p.id)
        if (ctrl) {
          ctrl.ttl -= dt
          ctrl.cool -= dt
        }
        if (!s.items.some((o) => o.carriers.includes(p.id))) this.move([p], dt)
      }
      for (const o of s.items) {
        if (o.done) continue
        o.flash -= dt
        if (speed(o)) this.fly(o, dt)
        else if (o.carriers.length)
          this.move(
            s.players.filter((p) => o.carriers.includes(p.id)),
            dt,
            o,
          )
        this.deliver(o)
      }
      if (!s.time && !s.winner) s.winner = 'timeout'
    }
  }
}
