import type { Match } from '../../../shared/multiplayer/protocol'

export const settings = ['抢 7 分', '抢 11 分', '21 分制']
export const levels = ['入门', '进阶', '高手']
export const shots = ['高远', '吊球', '扣杀']
export const length = 6.7,
  net = 1.524,
  recovery = 1.8
export type Shot = 0 | 1 | 2
type Seat = { id: string; name: string }
export type Ball = { x: number; h: number }
type Rally = {
  start: Ball
  end: number
  duration: number
  age: number
  shot: Shot
  hitter: number
  power: boolean
}
export type Player = Seat &
  Ball & {
    score: number
    smashes: number
    winners: number
    faults: number
    steps: number
    running: number
    dash: number
    cool: number
    swing: number
    vy: number
    stride: number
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
  jump: boolean
  shot: Shot | null
  aim: number
  buffer: number
  ttl: number
  lunge: boolean
  vx: number
}
const idle = (): Control => ({
  dx: 0,
  jump: false,
  shot: null,
  aim: 0,
  buffer: 0,
  ttl: 0,
  lunge: false,
  vx: 0,
})
export const side = (i: number) => (i === 0 ? 1 : -1)
export const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v))
export const hasWon = (score: number, other: number, goal: number) =>
  goal === 21 ? (score >= 21 && score - other >= 2) || score >= 30 : score >= goal
// 线性阻力下的抛体轨迹。由落点与飞行时间反求初速，单位为米和秒。
const drag = 0.85,
  gravity = 12.5
export function position(f: Rally, t = f.age): Ball {
  const a = clamp(t, 0, f.duration)
  const r = Math.expm1(-drag * a) / Math.expm1(-drag * f.duration)
  return {
    x: f.start.x + (f.end - f.start.x) * r,
    h: f.start.h * (1 - r) + (gravity / drag) * (r * f.duration - a),
  }
}
export function crossing(f: Rally) {
  const ratio = f.start.x / (f.start.x - f.end)
  return -Math.log1p(ratio * Math.expm1(-drag * f.duration)) / drag
}
// x 为沿地板的横向位置，h 为离地高度。每位玩家都从自己的左半场看球。
export function reachable(s: State, i: number) {
  const p = s.players[i],
    b = s.ball
  if (!s.flight || s.phase !== 'play' || s.flight.hitter === i || b.x * side(i) >= 0 || p.swing)
    return false
  const front = (b.x - p.x) * side(i)
  const high = b.h - p.h
  // 肩部为挥拍圆心，身后只能反手，跨步能多救半米。
  return (
    high >= 0.08 &&
    front >= -0.72 &&
    Math.hypot(front - 0.19, high - 0.92) <= (p.dash ? 1.91 : 1.48)
  )
}
export const powerHeight = 2.55
export const serveBall = (s: State) => ({
  x: s.players[s.server].x + 0.96 * side(s.server),
  h: 1.04,
})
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
        h: 0,
        score: 0,
        smashes: 0,
        winners: 0,
        faults: 0,
        steps: 0,
        running: 0,
        dash: 0,
        cool: 0,
        swing: 0,
        vy: 0,
        stride: 0,
      })),
      goal: [7, 11, 21][setting],
      server: this.cpu ? 0 : Math.floor(Math.random() * 2),
      seq: 0,
      wait: 0,
      phase: 'serve',
      flight: null,
      ball: { x: 0, h: 0 },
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
    s.players.forEach((p, i) => {
      p.x = -side(i) * (i === s.server ? 3.9 : 3.65)
      p.running = p.swing = p.cool = p.dash = 0
      p.h = p.vy = p.stride = 0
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
    const { dx, jump, shot, lunge, seq } = data as Control & { seq: number }
    if (
      ![-1, 0, 1].includes(dx) ||
      typeof jump !== 'boolean' ||
      typeof lunge !== 'boolean' ||
      (shot !== null && shot !== 0 && shot !== 1 && shot !== 2) ||
      seq !== s.seq
    )
      return
    const c = this.controls[i]
    c.dx = dx * side(i)
    if (jump && s.phase === 'play') c.jump = true
    c.ttl = 0.25
    if (s.phase === 'play' && lunge) c.lunge = true
    if (
      shot !== null &&
      c.shot === null &&
      !s.players[i].swing &&
      (s.phase === 'serve' ? s.server === i && shot !== 2 : s.flight?.hitter !== i)
    ) {
      c.shot = shot
      c.aim = dx
      c.buffer = 0.23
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
    const power = smash && p.h > 0 && b.h >= powerHeight
    let depth: number
    if (serve) depth = deep ? 6.12 : 2.35
    else if (deep) depth = b.h < 0.52 && aim > 0 ? 6.95 : 5.85 + aim * 0.68
    else if (smash) depth = (power ? 4.65 : 5.35) + aim * 0.9
    else depth = 1.5 + aim * 0.52
    const f: Rally = {
      start: b,
      end: d * depth,
      age: 0,
      hitter: i,
      shot,
      power,
      duration: deep ? 1.69 - b.h * 0.055 : smash ? (power ? 0.55 : 0.72) : serve ? 1.02 : 0.9,
    }
    // 挑球和轻吊要留出过网高度；贴网低球和过低的扣杀有挂网风险。
    if (!smash) {
      while (f.duration < 1.8 && position(f, crossing(f)).h < net + 0.14) f.duration += 0.035
    }
    s.flight = f
    s.phase = 'play'
    s.seq++
    s.hits++
    s.record = Math.max(s.record, s.hits)
    p.swing = 0.3
    if (smash) p.smashes++
    for (const c of this.controls) {
      c.shot = null
      c.buffer = 0
    }
    if (this.cpu && i === 0) {
      const level = this.level
      this.delay = [0.38, 0.23, 0.11][level] + Math.random() * 0.09 + (power ? 0.07 : 0)
      this.miss = (Math.random() - 0.5) * [1.35, 0.8, 0.28][level]
      const dice = Math.random()
      const attack = deep ? [0.11, 0.29, 0.46][level] : 0
      const drop = level === 0 ? 0.42 : s.players[0].x < -4 ? 0.8 : 0.28
      this.plan = dice < attack ? 2 : dice < attack + (1 - attack) * drop ? 1 : 0
      this.aim = level === 0 ? 0 : this.plan === 1 ? -1 : 1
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
    c.dx = 0
    if (!f) {
      if (s.server === 1 && s.wait < 3.8) c.shot = Math.random() < 0.65 ? 0 : 1
      return
    }
    this.delay -= dt
    if (this.delay > 0) return
    const remaining = f.duration - f.age
    const returning = f.hitter === 0
    if (returning && f.end > length) return
    const target = returning ? f.end + this.miss + 0.24 : 3.65
    const dx = target - p.x
    if (Math.abs(dx) > 0.09) c.dx = Math.sign(dx)
    if (!returning) return
    if (this.level === 2 && Math.abs(dx) > 2.5 && !p.cool && remaining < 0.48) c.lunge = true
    if (this.plan === 2 && remaining < 0.72 && remaining > 0.64 && Math.abs(dx) < 1.6) c.jump = true
    if (remaining < [0.28, 0.36, 0.45][this.level] && reachable(s, 1)) {
      c.shot = this.plan === 2 && s.ball.h < 2.16 ? 0 : this.plan
      c.aim = this.aim
    }
  }
  private fall(p: Player, dt: number) {
    if (p.h || p.vy) {
      p.h = Math.max(0, p.h + p.vy * dt - 10 * dt * dt)
      p.vy = p.h ? p.vy - 20 * dt : 0
    }
  }
  private move(i: number, dt: number) {
    const p = this.state.players[i],
      c = this.controls[i],
      d = side(i)
    p.cool = Math.max(0, p.cool - dt)
    p.dash = Math.max(0, p.dash - dt)
    c.ttl -= dt
    if (c.ttl <= 0) c.dx = 0
    if (!p.h && !p.dash) {
      if (c.jump) p.vy = 7.6
      else if (c.lunge && !p.cool) {
        p.dash = 0.16
        p.cool = recovery
        c.vx = c.dx || d
      }
    }
    c.lunge = c.jump = false
    this.fall(p, dt)
    const speed = this.cpu && i === 1 ? [3.15, 4.24, 5.15][this.level] : 6.15
    const vx = p.dash ? c.vx * 12.2 : c.dx * speed * (p.h ? 0.78 : 1)
    const x = -d * clamp(-d * (p.x + vx * dt), 0.72, 6.93)
    const delta = x - p.x
    p.steps += Math.abs(delta)
    if (delta) p.stride = Math.sign(delta) * d
    p.running = clamp(p.running + (delta ? 1 : -1) * dt * 12, 0, 1)
    p.x = x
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
          this.fall(p, dt)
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
        const out = Math.abs(f.end) > length
        this.point(out ? i : f.hitter, out ? '出界' : '落地')
      } else if (c.shot !== null) {
        c.buffer -= dt
        if (reachable(s, i)) this.strike(i, c.shot, c.aim)
        else if (c.buffer <= 0) {
          p.swing = 0.18
          c.shot = null
        }
      }
    }
  }
}
