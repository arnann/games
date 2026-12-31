import type { Match } from '../../../shared/multiplayer/protocol'

export const settings = ['双涡码头 · 固定', '潮汐航道 · 巡游', '风暴之眼 · 旋转']
export const goal = 12,
  duration = 90000,
  castDelay = 1350,
  dashDelay = 4200,
  reach = 860
export const bounds = { left: 52, right: 908, top: 56, bottom: 484 }
export type Point = { x: number; y: number }
type Vortex = Point & { radius: number }
type Seat = { id: string; name: string }
export type Pirate = Seat &
  Point & {
    angle: number
    score: number
    hits: number
    sinks: number
    falls: number
    left: boolean
    respawn: number
    guard: number
    cast: number
    boost: number
    dash: number
    heading: number
  }
export type Hook = Point & {
  owner: number
  angle: number
  distance: number
  target: number
  phase: 'out' | 'reel' | 'back'
  delay: number
}
export type Event = Point & {
  id: number
  kind: 'hook' | 'sink' | 'escape' | 'dash' | 'cast'
  owner: number
  ttl: number
  penalty?: boolean
}
export type State = {
  players: Pirate[]
  hooks: Hook[]
  effects: Event[]
  clock: number
  map: number
  ready: number
  winner: string
  forfeit: boolean
}
type Control = { dx: number; dy: number; angle: number; fire: boolean; dash: boolean; ttl: number }
const starts = [
  [102, 270],
  [858, 270],
  [480, 88],
  [480, 452],
  [172, 105],
  [788, 435],
  [788, 105],
  [172, 435],
]
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const active = (p: Pirate) => !p.left && !p.respawn
export function canCast(s: State, i: number) {
  const p = s.players[i]
  return (
    active(p) &&
    !s.ready &&
    !p.cast &&
    !p.dash &&
    !s.hooks.some((h) => h.owner === i || h.target === i)
  )
}
const idle = (angle: number): Control => ({ dx: 0, dy: 0, angle, fire: false, dash: false, ttl: 0 })
export function hazards(map: number, clock: number): Vortex[] {
  const t = (duration - clock) / 1000
  if (map === 1)
    return [-1, 0, 1].map((i) => ({
      x: 480 + 202 * i,
      y: 270 + Math.sin(t * 1.05 + i * 2.2) * 112,
      radius: 42,
    }))
  if (map === 2)
    return [
      { x: 480, y: 270, radius: 57 },
      ...[-1, 1].map((i) => ({
        x: 480 + i * 227 * Math.cos(0.62 * t),
        y: 270 + i * 135 * Math.sin(0.62 * t),
        radius: 37,
      })),
    ]
  return [
    { x: 328, y: 270, radius: 55 },
    { x: 632, y: 270, radius: 55 },
  ]
}
export function clamp(p: Point) {
  p.x = Math.min(bounds.right, Math.max(bounds.left, p.x))
  p.y = Math.min(bounds.bottom, Math.max(bounds.top, p.y))
}
function travel(p: Point, angle: number, d: number) {
  p.x += Math.cos(angle) * d
  p.y += Math.sin(angle) * d
}
export class Brawl implements Match<State> {
  state: State
  private actions: Control[]
  private ai: number[]
  private readonly humanCount: number
  private serial = 0
  constructor(players: Seat[], map = 0, practiceSize = 4) {
    this.humanCount = players.length
    const group = [...players]
    if (players.length === 1) {
      const names = ['橘子水手', '船长阿蓝', '飞鱼', '龙虾大副', '小鲸', '渡鸦', '铁锚']
      for (const name of names.slice(0, practiceSize - 1))
        group.push({ id: 'bot' + group.length, name })
    }
    this.state = {
      players: group.map(({ id, name }, i) => {
        const [x, y] = starts[i]
        return {
          id,
          name,
          x,
          y,
          angle: Math.atan2(270 - y, 480 - x),
          score: 0,
          hits: 0,
          sinks: 0,
          falls: 0,
          left: false,
          respawn: 0,
          guard: 0,
          cast: 0,
          boost: 0,
          dash: 0,
          heading: 0,
        }
      }),
      hooks: [],
      effects: [],
      clock: duration,
      map,
      ready: 2000,
      winner: '',
      forfeit: false,
    }
    this.ai = group.map((_, i) => (i < players.length ? -1 : 650 + i * 215))
    this.actions = this.state.players.map((p) => idle(p.angle))
  }
  finished() {
    return !!this.state.winner
  }
  rename(id: string, name: string) {
    const p = this.state.players.find((p) => p.id === id)
    if (p) p.name = name
  }
  remove(id: string) {
    if (this.finished()) return
    const s = this.state,
      i = s.players.findIndex((p) => p.id === id)
    if (i < 0) return
    s.players[i].left = true
    this.detach(i)
    const standing = s.players.filter((p) => !p.left)
    if (standing.length <= 1) {
      s.winner = standing[0]?.id ?? 'draw'
      s.forfeit = true
    }
  }
  input(id: string, data: unknown) {
    if (this.finished() || this.state.ready || typeof data !== 'object' || !data) return
    const i = this.state.players.findIndex((p) => p.id === id)
    if (i < 0 || i >= this.humanCount || !active(this.state.players[i])) return
    const { dx, dy, angle, fire, dash } = data as Control
    if (
      ![dx, dy, angle].every(Number.isFinite) ||
      Math.abs(dx) > 1 ||
      Math.abs(dy) > 1 ||
      Math.abs(angle) > Math.PI ||
      typeof fire !== 'boolean' ||
      typeof dash !== 'boolean'
    )
      return
    this.actions[i] = {
      dx,
      dy,
      angle,
      fire: fire || this.actions[i].fire,
      dash: dash || this.actions[i].dash,
      ttl: 260,
    }
  }
  private emit(kind: Event['kind'], owner: number, p: Point, penalty?: boolean) {
    this.state.effects.push({
      id: ++this.serial,
      x: p.x,
      y: p.y,
      kind,
      owner,
      penalty,
      ttl: kind === 'sink' ? 880 : kind === 'cast' ? 170 : 550,
    })
  }
  private detach(i: number) {
    this.state.hooks = this.state.hooks.filter((h) => h.owner !== i && h.target !== i)
  }
  private revive(i: number, pits: Vortex[]) {
    const s = this.state,
      p = s.players[i]
    // 在离其他玩家和漩涡都较远的码头重新入场。
    let best = -Infinity
    for (const [x, y] of starts) {
      const pos = { x, y }
      const clearance = Math.min(
        ...pits.map((v) => distance(v, pos) - v.radius),
        ...s.players.filter(active).map((q) => distance(q, pos)),
      )
      if (clearance > best) {
        best = clearance
        p.x = x
        p.y = y
      }
    }
    p.respawn = 0
    p.guard = 1500
    p.cast = 0
    p.boost = 0
    this.actions[i] = idle(p.angle)
  }
  private bot(i: number, dt: number, pits: Vortex[], caught: boolean) {
    const s = this.state,
      p = s.players[i],
      a = this.actions[i]
    this.ai[i] -= dt
    a.fire = false
    a.dash = false
    if (a.ttl > 0) return
    const targets = s.players.filter((q) => q !== p && active(q) && !q.guard)
    // 优先找拉回路线穿过漩涡的目标，并避开自己脚下的危险区。
    const rank = (q: Pirate) => {
      const d = distance(p, q)
      const crosses = pits.some((v) => distance(p, v) + distance(v, q) < d + 6)
      return d - (crosses ? 330 : 0)
    }
    const q = targets.sort((a, b) => rank(a) - rank(b))[0]
    if (!q) {
      this.actions[i] = idle(p.angle)
      return
    }
    const angle = Math.atan2(q.y - p.y, q.x - p.x)
    a.angle = angle + (Math.random() - 0.5) * 0.135
    let move = angle + Math.sin(s.clock / 1250 + i * 2) * 1.65
    if (distance(p, q) < 200) move += Math.PI
    const nearest = pits.find((v) => distance(p, v) < v.radius + 83)
    if (nearest) move = Math.atan2(p.y - nearest.y, p.x - nearest.x)
    else if (p.x < 87 || p.x > 873 || p.y < 85 || p.y > 455) move = Math.atan2(270 - p.y, 480 - p.x)
    a.dx = Math.cos(move) * 0.63
    a.dy = Math.sin(move) * 0.63
    a.dash = caught && !p.boost && Math.random() < 0.13
    if (this.ai[i] <= 0 && canCast(s, i) && distance(p, q) < reach) {
      a.fire = true
      this.ai[i] = 1750 + Math.random() * 1350
    }
    a.ttl = 140 + Math.random() * 120
  }
  private move(i: number, dt: number, pits: Vortex[]) {
    const s = this.state,
      p = s.players[i]
    if (p.left) return
    if (p.respawn) {
      if (p.respawn <= dt) this.revive(i, pits)
      else p.respawn -= dt
      return
    }
    for (const key of ['cast', 'boost', 'dash', 'guard'] as const) p[key] = Math.max(0, p[key] - dt)
    const caught = s.hooks.some((h) => h.target === i)
    if (i >= this.humanCount) this.bot(i, dt, pits, caught)
    const a = this.actions[i]
    a.ttl -= dt
    if (a.ttl <= 0) {
      a.dx = a.dy = 0
      a.fire = a.dash = false
    }
    p.angle = a.angle
    const speed = Math.hypot(a.dx, a.dy)
    if (a.dash && !p.boost) {
      this.detach(i)
      p.dash = 185
      p.boost = dashDelay
      p.heading = speed ? Math.atan2(a.dy, a.dx) : p.angle
      this.emit(caught ? 'escape' : 'dash', i, p)
    }
    a.dash = false
    if (p.dash) travel(p, p.heading, dt * 0.815)
    else if (!caught) {
      const step = (dt * 0.187) / Math.max(speed, 1)
      p.x += a.dx * step
      p.y += a.dy * step
      if (a.fire && canCast(s, i)) {
        p.cast = castDelay
        p.guard = 0
        s.hooks.push({
          owner: i,
          x: p.x,
          y: p.y,
          angle: p.angle,
          distance: 0,
          target: -1,
          phase: 'out',
          delay: 0,
        })
        this.emit('cast', i, p)
      }
    }
    a.fire = false
    clamp(p)
  }
  private hook(h: Hook, dt: number) {
    const s = this.state,
      owner = s.players[h.owner]
    if (h.phase === 'out') {
      const step = dt * 0.89
      travel(h, h.angle, step)
      h.distance += step
      const target = s.players.findIndex(
        (q, i) =>
          i !== h.owner &&
          active(q) &&
          !q.dash &&
          !q.guard &&
          distance(q, h) < 27 &&
          !s.hooks.some((k) => k.target === i),
      )
      if (target >= 0) {
        const q = s.players[target]
        this.detach(target)
        h.target = target
        h.phase = 'reel'
        h.delay = 155
        owner.hits++
        owner.score++
        this.emit('hook', h.owner, q)
      } else if (h.distance >= reach || h.x < 25 || h.x > 935 || h.y < 25 || h.y > 515)
        h.phase = 'back'
      return
    }
    if (h.phase === 'back') {
      if (distance(h, owner) < dt * 1.2 + 12) this.release(h)
      else travel(h, Math.atan2(owner.y - h.y, owner.x - h.x), dt * 1.2)
      return
    }
    const q = s.players[h.target]
    h.delay -= dt
    if (h.delay > 0) return
    const d = distance(q, owner)
    if (d < 45) {
      this.release(h)
      return
    }
    travel(q, Math.atan2(owner.y - q.y, owner.x - q.x), Math.min(d - 38, dt * 0.575))
    h.x = q.x
    h.y = q.y
  }
  private release(h: Hook) {
    this.state.hooks = this.state.hooks.filter((k) => k !== h)
  }
  private sink(i: number) {
    const s = this.state,
      p = s.players[i],
      h = s.hooks.find((h) => h.target === i)
    const penalty = !h && p.score > 0
    if (h) {
      const attacker = s.players[h.owner]
      attacker.score += 2
      attacker.sinks++
    } else if (penalty) p.score--
    this.emit('sink', h?.owner ?? -1, p, penalty)
    p.respawn = 1650
    p.falls++
    this.detach(i)
  }
  step(ms: number) {
    const s = this.state
    while (ms > 0 && !this.finished()) {
      const dt = Math.min(10, ms)
      ms -= dt
      if (s.ready > 0) {
        s.ready = Math.max(0, s.ready - dt)
        continue
      }
      s.clock = Math.max(0, s.clock - dt)
      const pits = hazards(s.map, s.clock)
      s.effects = s.effects.filter((e) => (e.ttl -= dt) > 0)
      for (let i = 0; i < s.players.length; i++) this.move(i, dt, pits)
      for (const h of [...s.hooks]) if (s.hooks.includes(h)) this.hook(h, dt)
      s.players.forEach((p, i) => {
        if (active(p) && !p.dash && !p.guard && pits.some((v) => distance(v, p) < v.radius))
          this.sink(i)
      })
      const live = s.players.filter((p) => !p.left)
      const best = Math.max(...live.map((p) => p.score))
      if (!s.clock || best >= goal) {
        const top = live.filter((p) => p.score === best)
        s.winner = top.length === 1 ? top[0].id : 'draw'
      }
    }
  }
}
