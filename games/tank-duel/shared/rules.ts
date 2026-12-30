import type { Player } from '../../../shared/multiplayer/protocol'

export const W = 960,
  H = 540,
  cell = 60
export const settings = ['先胜 5 局', '先胜 3 局', '一局定胜负']
export const arms = ['普通炮', '散弹', '激光', '追踪弹', '地雷', '电磁炮', '护盾']
type Point = { x: number; y: number }
type Drive = { dx: number; dy: number; angle: number; fire: boolean }
type Shot = Point & {
  vx: number
  vy: number
  owner: number
  type: number
  life: number
  bounces: number
}
type Wall = Point & { brick: boolean }
type Pilot = Pick<Player, 'id' | 'name'>
// Keep seat indices stable throughout a match, even after someone leaves.
const corners = [
  [90, 90],
  [870, 450],
  [870, 90],
  [90, 450],
]
const positions: Record<number, number[][]> = {
  2: [
    [90, 270],
    [870, 270],
  ],
  3: [
    [90, 90],
    [870, 270],
    [90, 450],
  ],
  4: corners,
  5: [...corners, [450, 90]],
  6: [...corners, [450, 90], [510, 450]],
}
function spawn(p: Pilot, i: number, players: Pilot[]) {
  const [x, y] = positions[players.length][i]
  const angle = Math.atan2(270 - y, 480 - x)
  return {
    id: p.id,
    name: p.name,
    x,
    y,
    hp: 3,
    score: 0,
    left: false,
    angle,
    heading: angle,
    arm: 0,
    ammo: 0,
    cd: 0,
    shield: 0,
    stun: 0,
  }
}
type Tank = ReturnType<typeof spawn>
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
function blocks(w: Wall, x: number, y: number, r: number) {
  return Math.abs(x - w.x) < 29 + r && Math.abs(y - w.y) < 29 + r
}
const tile = (p: Point) => Math.floor(p.y / cell) * 16 + Math.floor(p.x / cell)
const center = (n: number) => ({ x: ((n % 16) + 0.5) * cell, y: (Math.floor(n / 16) + 0.5) * cell })
// Flood fill also supplies the first move of the practice opponent.
function paths(from: number, walls: Wall[]) {
  const blocked = new Set(walls.map(tile))
  const next = new Map([[from, from]]),
    queue = [from]
  for (const k of queue) {
    for (const j of [k - 16, k + 16, k - 1, k + 1]) {
      if (j < 0 || j >= 144 || Math.abs((j % 16) - (k % 16)) > 1 || blocked.has(j) || next.has(j))
        continue
      next.set(j, k === from ? j : next.get(k)!)
      queue.push(j)
    }
  }
  return next
}
function layout(count: number) {
  const reserved = new Set(positions[count].map(([x, y]) => tile({ x, y })))
  const walls: Wall[] = []
  const options = Array.from({ length: 54 }, (_, i) => Math.floor(i / 6) * 16 + (i % 6) + 2)
  while (options.length && walls.length < 36) {
    const n = options.splice(Math.floor(Math.random() * options.length), 1)[0]
    if (reserved.has(n) || reserved.has(143 - n)) continue
    const brick = Math.random() < 0.46
    walls.push({ ...center(n), brick }, { ...center(143 - n), brick })
    if (paths(0, walls).size !== 144 - walls.length) walls.splice(-2)
  }
  return walls
}
function arena(players: Pilot[], target: number) {
  return {
    tanks: players.map(spawn),
    target,
    walls: layout(players.length),
    shots: [] as Shot[],
    loot: [] as (Point & { kind: number })[],
    fx: [] as (Point & { end?: Point; life: number; kind: number })[],
    round: 1,
    clock: 60000,
    wait: 1800,
    result: '',
    winner: '',
    forfeit: false,
    pickup: 1600,
  }
}
export type State = ReturnType<typeof arena>
const idle = (angle: number) => ({ dx: 0, dy: 0, angle, fire: false })
export class Battle {
  state: State
  private drives: Drive[]
  private expires: number[]
  private botWait = 0
  private botDrive = idle(Math.PI)
  private botGoal = center(78)
  private solo: boolean
  constructor(players: Pilot[], setting = 0, solo = false) {
    this.solo = solo
    this.state = arena(players, [5, 3, 1][setting])
    this.expires = players.map(() => 0)
    this.drives = this.state.tanks.map((t) => idle(t.angle))
  }
  finished() {
    return !!this.state.winner
  }
  rename(id: string, name: string) {
    const player = this.state.tanks.find((p) => p.id === id)
    if (player) {
      player.name = name
    }
  }
  remove(id: string) {
    const s = this.state
    const i = s.tanks.findIndex((t) => t.id === id)
    if (i < 0 || this.finished()) return
    const t = s.tanks[i]
    t.left = true
    t.hp = 0
    s.shots = s.shots.filter((b) => b.owner !== i)
    const remaining = s.tanks.filter((t) => !t.left)
    if (remaining.length === 1) {
      s.forfeit = true
      s.winner = remaining[0].id
    } else if (!s.result) this.checkRound()
  }
  input(id: string, d: unknown) {
    const i = this.state.tanks.findIndex((t) => t.id === id)
    if (i < 0 || !this.state.tanks[i].hp || this.finished() || !d || typeof d !== 'object') return
    const { dx, dy, angle, fire } = d as Drive
    if (
      ![dx, dy, angle].every(Number.isFinite) ||
      Math.abs(dx) > 1 ||
      Math.abs(dy) > 1 ||
      typeof fire !== 'boolean'
    )
      return
    this.drives[i] = { dx, dy, angle, fire }
    this.expires[i] = 280
  }
  private bot(ms: number) {
    const {
      tanks: [p, t],
      walls,
      shots,
    } = this.state
    this.botWait -= ms
    if (this.botWait <= 0) {
      this.botWait = 200
      const range = dist(p, t)
      const clear = !walls.some((w) => {
        const f = Math.max(
          0,
          Math.min(1, ((w.x - t.x) * (p.x - t.x) + (w.y - t.y) * (p.y - t.y)) / (range * range)),
        )
        return blocks(w, t.x + (p.x - t.x) * f, t.y + (p.y - t.y) * f, 4)
      })
      const route = paths(tile(t), walls)
      this.botGoal = center(route.get(tile(p)) ?? tile(t))
      this.botDrive = {
        ...idle(Math.atan2(p.y - t.y, p.x - t.x) + (Math.random() - 0.5) * 0.26),
        fire: clear && Math.random() < 0.58,
      }
      if (clear && range < 330) this.botGoal = { x: t.x, y: t.y }
    }
    const shot = shots.find((b) => b.owner === 0 && dist(t, b) < 110)
    const dx = this.botGoal.x - t.x,
      dy = this.botGoal.y - t.y
    const move = (a: number) => (Math.abs(a) > 4 ? Math.sign(a) : 0)
    this.drives[1] = {
      ...this.botDrive,
      dx: shot ? Math.sign(-shot.vy) : move(dx),
      dy: shot ? Math.sign(shot.vx) : move(dy),
    }
    this.expires[1] = 280
  }
  private hit(t: Tank, type: number) {
    if (t.shield > 0) return
    t.hp = Math.max(0, t.hp - 1)
    t.shield = 650
    if (type === 5) t.stun = 1050
    this.state.fx.push({ x: t.x, y: t.y, life: 350, kind: type })
  }
  private fire(t: Tank, i: number) {
    const s = this.state,
      type = t.arm
    t.cd = type === 0 ? 480 : 720
    if (t.ammo > 0) {
      t.ammo--
      if (!t.ammo) t.arm = 0
    }
    if (type === 2) {
      const dx = Math.cos(t.angle),
        dy = Math.sin(t.angle)
      const length = Math.min(
        dx === 0 ? Infinity : dx > 0 ? (W - t.x) / dx : -t.x / dx,
        dy === 0 ? Infinity : dy > 0 ? (H - t.y) / dy : -t.y / dy,
      )
      s.fx.push({
        x: t.x,
        y: t.y,
        life: 240,
        kind: 2,
        end: { x: t.x + length * dx, y: t.y + length * dy },
      })
      for (const a of s.tanks)
        if (
          a !== t &&
          a.hp &&
          (a.x - t.x) * dx + (a.y - t.y) * dy > 0 &&
          Math.abs((a.x - t.x) * dy - (a.y - t.y) * dx) < 23
        )
          this.hit(a, 2)
      return
    }
    for (const offset of type === 1 ? [-0.32, -0.16, 0, 0.16, 0.32] : [0]) {
      const speed = type === 4 ? 0 : type === 3 ? 225 : 365
      s.shots.push({
        x: t.x,
        y: t.y,
        vx: Math.cos(t.angle + offset) * speed,
        vy: Math.sin(t.angle + offset) * speed,
        owner: i,
        type,
        life: type === 4 ? 12000 : 4000,
        bounces: 0,
      })
    }
  }
  private advance(b: Shot, ms: number) {
    const s = this.state
    b.life -= ms
    if (b.life <= 0) return false
    if (b.type === 3) {
      const t = s.tanks
        .filter((t, i) => t.hp && i !== b.owner)
        .sort((a, c) => dist(a, b) - dist(c, b))[0]
      if (!t) return false
      const a = Math.atan2(t.y - b.y, t.x - b.x),
        f = ms / 510
      b.vx += (Math.cos(a) * 265 - b.vx) * f
      b.vy += (Math.sin(a) * 265 - b.vy) * f
    }
    const x = b.x + (b.vx * ms) / 1000,
      y = b.y + (b.vy * ms) / 1000
    const w = s.walls.find((w) => blocks(w, x, y, 4))
    if (w?.brick) {
      s.walls.splice(s.walls.indexOf(w), 1)
      s.fx.push({ x, y, life: 350, kind: 0 })
      return false
    }
    if (w || x < 4 || x > W - 4 || y < 4 || y > H - 4) {
      if (++b.bounces > 3) return false
      if (w ? Math.abs(b.x - w.x) > Math.abs(b.y - w.y) : x < 4 || x > W - 4) b.vx *= -1
      else b.vy *= -1
    } else {
      b.x = x
      b.y = y
    }
    for (const [i, t] of s.tanks.entries()) {
      if (!t.hp) continue
      if (b.type === 4 ? b.life > 11300 : i === b.owner && !b.bounces) continue
      if (dist(t, b) < (b.type === 4 ? 30 : 21)) {
        this.hit(t, b.type)
        return false
      }
    }
    return true
  }
  private tick(ms: number) {
    const s = this.state
    if (s.wait > 0) {
      s.wait = Math.max(0, s.wait - ms)
      if (!s.wait && s.result) {
        const scores = s.tanks.map((t) => t.score)
        this.stateReset(scores)
      }
      return
    }
    s.clock = Math.max(0, s.clock - ms)
    if (this.solo) this.bot(ms)
    s.fx = s.fx.filter((f) => (f.life -= ms) > 0)
    if ((s.pickup -= ms) <= 0) {
      s.pickup = 4600
      const spots = Array.from({ length: 144 }, (_, i) => center(i)).filter(
        (p) =>
          !s.walls.some((w) => tile(w) === tile(p)) &&
          [...s.tanks.filter((t) => t.hp), ...s.loot].every((t) => dist(t, p) > 95),
      )
      if (spots.length && s.loot.length < 4)
        s.loot.push({
          ...spots[Math.floor(Math.random() * spots.length)],
          kind: 1 + Math.floor(Math.random() * 6),
        })
    }
    s.tanks.forEach((t, i) => {
      if (!t.hp) return
      for (const k of ['cd', 'shield', 'stun'] as const) t[k] = Math.max(0, t[k] - ms)
      const d = this.drives[i]
      if ((this.expires[i] -= ms) <= 0 || t.stun) return
      t.angle = d.angle
      if (d.dx || d.dy) t.heading = Math.atan2(d.dy, d.dx)
      const scale = (ms * 0.162) / Math.max(1, Math.hypot(d.dx, d.dy))
      const open = (x: number, y: number) =>
        x >= 18 &&
        y >= 18 &&
        x <= W - 18 &&
        y <= H - 18 &&
        !s.walls.some((w) => blocks(w, x, y, 18)) &&
        s.tanks.every((other) => other === t || !other.hp || dist({ x, y }, other) >= 37)
      if (open(t.x + d.dx * scale, t.y)) t.x += d.dx * scale
      if (open(t.x, t.y + d.dy * scale)) t.y += d.dy * scale
      const item = s.loot.find((p) => dist(t, p) < 34)
      if (item) {
        if (item.kind === 6) t.shield = 4200
        else {
          t.arm = item.kind
          t.ammo = [0, 3, 2, 3, 3, 3][item.kind]
        }
        s.loot.splice(s.loot.indexOf(item), 1)
      }
      if (d.fire && !t.cd) this.fire(t, i)
    })
    s.shots = s.shots.filter((b) => this.advance(b, ms))
    this.checkRound()
  }
  private checkRound() {
    const s = this.state
    const alive = s.tanks.filter((t) => t.hp > 0).sort((a, b) => b.hp - a.hp)
    if (alive.length < 2 || !s.clock) {
      const victor = alive[0]
      if (!victor || victor.hp === alive[1]?.hp) s.result = '本局平局'
      else {
        if (++victor.score >= s.target) s.winner = victor.id
        s.result = victor.name + ' 拿下一局'
      }
      s.wait = 1650
    }
  }
  private stateReset(scores: number[]) {
    const s = this.state
    const next = arena(
      s.tanks.map(({ id, name }) => ({ id, name })),
      s.target,
    )
    next.tanks.forEach((t, i) => {
      if (s.tanks[i].left) {
        t.left = true
        t.hp = 0
      }
    })
    Object.assign(s, next, { round: s.round + 1 })
    this.expires.fill(0)
    s.tanks.forEach((t, i) => (t.score = scores[i]))
    this.drives = s.tanks.map((t) => idle(t.angle))
    this.botWait = 0
  }
  step(ms: number) {
    while (ms > 0 && !this.finished()) {
      this.tick(Math.min(ms, 10))
      ms -= 10
    }
  }
}
