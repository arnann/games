import type { Match } from '../../../shared/multiplayer/protocol'

export const settings = ['抢 7 分', '抢 11 分', '21 分制']
export const levels = ['入门', '进阶', '高手']
export const shots = ['高远', '吊球', '扣杀']
export const width = 2.59,
  length = 6.7,
  net = 1.524,
  recovery = 2.3
export type Shot = 0 | 1 | 2
type Seat = { id: string; name: string }
export type Point = { x: number; z: number }
export type Ball = Point & { h: number }
type Rally = { start: Ball; end: Point; duration: number; age: number; shot: Shot; hitter: number }
export type Player = Seat &
  Point & {
    score: number
    smashes: number
    winners: number
    faults: number
    steps: number
    running: number
    dash: number
    cool: number
    swing: number
    jump: boolean
    hand: number
  }
export type State = {
  players: Player[]
  goal: number
  server: number
  seq: number
  wait: number
  phase: 'serve' | 'play' | 'point'
  flight: Rally | null
  ball: Ball
  reason: string
  hits: number
  record: number
  winner: string
  forfeit: boolean
}
type Control = {
  dx: number
  dz: number
  shot: Shot | null
  aim: number
  buffer: number
  ttl: number
  lunge: boolean
  vx: number
  vz: number
}
const idle = (): Control => ({
  dx: 0,
  dz: 0,
  shot: null,
  aim: 0,
  buffer: 0,
  ttl: 0,
  lunge: false,
  vx: 0,
  vz: 0,
})
export const side = (i: number) => (i === 0 ? 1 : -1)
export const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v))
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export const hasWon = (score: number, other: number, goal: number) =>
  goal === 21 ? (score >= 21 && score - other >= 2) || score >= 30 : score >= goal
// 线性阻力下的抛体轨迹。由落点与飞行时间反求初速，单位为米和秒。
const drag = 1.05,
  gravity = 11
export function position(f: Rally, t = f.age): Ball {
  const a = clamp(t, 0, f.duration)
  const r = Math.expm1(-drag * a) / Math.expm1(-drag * f.duration)
  return {
    x: f.start.x + (f.end.x - f.start.x) * r,
    z: f.start.z + (f.end.z - f.start.z) * r,
    h: f.start.h * (1 - r) + (gravity / drag) * (r * f.duration - a),
  }
}
export function crossing(f: Rally) {
  const ratio = f.start.z / (f.start.z - f.end.z)
  return -Math.log1p(ratio * Math.expm1(-drag * f.duration)) / drag
}
export function reachable(s: State, i: number, b: Ball = s.ball) {
  const f = s.flight,
    p = s.players[i]
  return (
    !!f &&
    s.phase === 'play' &&
    f.hitter !== i &&
    b.z * side(i) > 0 &&
    b.h >= 0.12 &&
    b.h <= 2.76 &&
    distance(p, b) <= (p.dash ? 1.64 : 1.25)
  )
}
export function serveBall(s: State) {
  const p = s.players[s.server],
    d = side(s.server)
  return { x: p.x - 0.54 * d, z: p.z - 0.44 * d, h: 1.08 }
}
export class Singles implements Match<State> {
  state: State
  private controls = [idle(), idle()]
  private readonly cpu: boolean
  private readonly level: number
  private plan: Shot = 0
  private aim = 0
  private delay = 0
  private miss = 0
  constructor(players: Seat[], setting = 0, level = 0) {
    this.level = level
    this.cpu = players.length === 1
    const seats = this.cpu
      ? [players[0], { id: 'cpu', name: ['小橘', '阿岚', '隼教练'][level] }]
      : players
    this.state = {
      players: seats.map(({ id, name }) => ({
        id,
        name,
        x: 0,
        z: 0,
        score: 0,
        smashes: 0,
        winners: 0,
        faults: 0,
        steps: 0,
        running: 0,
        dash: 0,
        cool: 0,
        swing: 0,
        jump: false,
        hand: 1,
      })),
      goal: [7, 11, 21][setting],
      server: this.cpu ? 0 : Math.floor(Math.random() * 2),
      seq: 0,
      wait: 0,
      phase: 'serve',
      flight: null,
      ball: { x: 0, z: 0, h: 0 },
      reason: '',
      hits: 0,
      record: 0,
      winner: '',
      forfeit: false,
    }
    this.setup()
  }
  private setup() {
    const s = this.state
    s.phase = 'serve'
    s.wait = 5
    s.flight = null
    s.hits = 0
    s.reason = ''
    s.seq++
    this.controls = [idle(), idle()]
    const half = s.players[s.server].score % 2 ? -1 : 1
    s.players.forEach((p, i) => {
      p.x = half * side(i) * 1.18
      p.z = side(i) * (i === s.server ? 3.05 : 3.8)
      p.running = p.swing = p.cool = p.dash = 0
      p.jump = false
      p.hand = 1
    })
    s.ball = serveBall(s)
  }
  finished() {
    return !!this.state.winner
  }
  rename(id: string, name: string) {
    const p = this.state.players.find((p) => p.id === id)
    if (p) p.name = name
  }
  remove(id: string) {
    const s = this.state,
      i = s.players.findIndex((p) => p.id === id)
    if (i < 0 || this.finished()) return
    s.winner = s.players[1 - i].id
    s.forfeit = true
  }
  input(id: string, data: unknown) {
    const s = this.state
    if (this.finished() || !data || typeof data !== 'object' || s.phase === 'point') return
    const i = s.players.findIndex((p) => p.id === id)
    if (i < 0 || (this.cpu && i === 1)) return
    const { dx, dz, shot, lunge, seq } = data as Control & { seq: number }
    if (
      ![-1, 0, 1].includes(dx) ||
      ![-1, 0, 1].includes(dz) ||
      typeof lunge !== 'boolean' ||
      (shot !== null && shot !== 0 && shot !== 1 && shot !== 2) ||
      seq !== s.seq
    )
      return
    const c = this.controls[i]
    c.dx = dx * side(i)
    c.dz = dz * side(i)
    c.ttl = 0.25
    if (s.phase === 'play' && lunge) c.lunge = true
    if (
      shot !== null &&
      c.shot === null &&
      !s.players[i].swing &&
      (s.phase === 'serve' ? s.server === i && shot !== 2 : s.flight?.hitter !== i)
    ) {
      c.shot = shot
      c.aim = c.dx
      c.buffer = 0.28
    }
  }
  private strike(i: number, shot: Shot, aim: number) {
    const s = this.state,
      p = s.players[i],
      d = side(i),
      serve = s.phase === 'serve',
      b = { ...s.ball }
    const deep = shot === 0,
      smash = shot === 2
    const depth = serve ? (deep ? 5.95 : 2.65) : deep ? 6.04 : smash ? 4.85 : 1.45
    const wide = !serve && aim !== 0 && b.h < 0.58
    const x = serve ? -Math.sign(p.x) * 1.45 : aim * (wide ? 2.78 : 2.02)
    const f: Rally = {
      start: b,
      end: { x, z: -d * depth },
      age: 0,
      hitter: i,
      shot,
      duration: deep ? (serve ? 1.87 : 1.73) : smash ? 0.72 : serve ? 1.12 : 1.06,
    }
    // 高远球和吊球自动抬高过网弧线。低位强杀可能挂网。
    if (!smash) {
      while (f.duration < 2.05 && position(f, crossing(f)).h < net + 0.16) f.duration += 0.04
    }
    s.flight = f
    s.phase = 'play'
    s.seq++
    s.hits++
    s.record = Math.max(s.record, s.hits)
    p.swing = 0.34
    p.jump = smash && b.h > 1.85
    p.hand = (b.x - p.x) * d < 0 ? -1 : 1
    if (smash) p.smashes++
    for (const c of this.controls) {
      c.shot = null
      c.buffer = 0
    }
    if (this.cpu && i === 0) {
      const level = this.level
      this.delay = [0.42, 0.27, 0.14][level] + Math.random() * 0.12
      this.miss = (Math.random() - 0.5) * [1.7, 0.9, 0.35][level]
      this.aim = level === 0 ? Math.floor(Math.random() * 3) - 1 : s.players[0].x > 0 ? -1 : 1
      const dice = Math.random()
      const attack = deep ? [0.12, 0.37, 0.52][level] : 0
      this.plan = dice < attack ? 2 : dice < attack + (1 - attack) * 0.47 ? 1 : 0
    }
  }
  private point(i: number, reason: string) {
    const s = this.state,
      p = s.players[i]
    p.score++
    if (reason === '落地') p.winners++
    else s.players[1 - i].faults++
    s.reason = reason
    s.phase = 'point'
    s.server = i
    s.wait = 1.5
    s.seq++
    if (hasWon(p.score, s.players[1 - i].score, s.goal)) s.winner = p.id
  }
  private bot(dt: number) {
    const s = this.state,
      c = this.controls[1],
      p = s.players[1],
      f = s.flight
    c.ttl = 1
    c.dx = c.dz = 0
    if (!f) {
      if (s.server === 1 && s.wait < 3.7) c.shot = Math.random() < 0.65 ? 0 : 1
      return
    }
    this.delay -= dt
    if (this.delay > 0) return
    const target =
      f.hitter === 1 ? { x: 0, z: -3.55 } : { x: f.end.x + this.miss, z: f.end.z + 0.2 }
    const dist = distance(target, p)
    if (dist > 0.12) {
      c.dx = (target.x - p.x) / dist
      c.dz = (target.z - p.z) / dist
    }
    if (f.hitter === 1) return
    if (this.level === 2 && dist > 2 && !p.cool && f.duration - f.age < 0.46) c.lunge = true
    if (
      !p.swing &&
      reachable(s, 1) &&
      f.age > f.duration * [0.78, 0.68, 0.52][this.level] &&
      s.ball.h > 0.16
    ) {
      c.shot = this.plan === 2 && s.ball.h < 2.05 ? 0 : this.plan
      c.aim = this.aim
    }
  }
  private move(i: number, dt: number) {
    const s = this.state,
      p = s.players[i],
      c = this.controls[i],
      d = side(i)
    p.cool = Math.max(0, p.cool - dt)
    p.dash = Math.max(0, p.dash - dt)
    c.ttl -= dt
    if (c.ttl <= 0) c.dx = c.dz = 0
    const mag = Math.hypot(c.dx, c.dz)
    if (c.lunge && !p.cool) {
      p.dash = 0.17
      p.cool = recovery
      c.vx = mag ? c.dx / mag : 0
      c.vz = mag ? c.dz / mag : -d
    }
    c.lunge = false
    const speed = this.cpu && i === 1 ? [3.45, 4.55, 5.65][this.level] : 5.95
    const stride = ((speed * dt) / Math.max(1, mag)) * (p.swing > 0.18 ? 0.45 : 1)
    const x = clamp(p.x + (p.dash ? c.vx * dt * 11.6 : c.dx * stride), -2.95, 2.95)
    const z = d * clamp(d * (p.z + (p.dash ? c.vz * dt * 11.6 : c.dz * stride)), 0.34, 6.98)
    const delta = Math.hypot(x - p.x, z - p.z)
    p.steps += delta
    p.running = clamp(p.running + (delta > 0 ? 1 : -1) * dt * 11, 0, 1)
    p.x = x
    p.z = z
  }
  step(ms: number) {
    const s = this.state
    while (ms > 0 && !this.finished()) {
      const slice = Math.min(ms, 10)
      const dt = slice / 1000
      ms -= slice
      for (const p of s.players) p.swing = Math.max(0, p.swing - dt)
      if (s.phase === 'point') {
        for (const p of s.players) {
          p.dash = 0
          p.running = 0
        }
        s.wait -= dt
        if (s.wait <= 0) this.setup()
        continue
      }
      if (this.cpu) this.bot(dt)
      const f = s.flight
      if (!f) {
        s.wait -= dt
        const shot = this.controls[s.server].shot
        if (shot !== null || s.wait <= 0) this.strike(s.server, shot ?? 0, 0)
        continue
      }
      this.move(0, dt)
      this.move(1, dt)
      const i = 1 - f.hitter,
        c = this.controls[i],
        p = s.players[i]
      const over = crossing(f)
      if (f.age < over && f.age + dt >= over && position(f, over).h < net) {
        s.ball = position(f, over)
        this.point(i, '挂网')
        continue
      }
      f.age = Math.min(f.duration, f.age + dt)
      s.ball = position(f)
      if (f.age >= f.duration) {
        const out = Math.abs(f.end.x) > width || Math.abs(f.end.z) > length
        this.point(out ? i : f.hitter, out ? '出界' : '落地')
      } else if (c.shot !== null) {
        c.buffer -= dt
        if (!p.swing && reachable(s, i)) this.strike(i, c.shot, c.aim)
        else if (c.buffer <= 0) {
          p.swing = 0.18
          p.jump = false
          c.shot = null
        }
      }
    }
  }
}
