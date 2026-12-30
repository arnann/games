export const W = 17,
  H = 13
export const dirs = [0, -W, 1, W, -1]
export const settings = ['经典场 · 100 秒', '闪电场 · 60 秒', '火力场 · 80 秒']
export const colors = [
  '#43f6dd',
  '#ff739a',
  '#ffce4d',
  '#96a3ff',
  '#b6ef64',
  '#ff9659',
  '#6cd4ff',
  '#e688ff',
]
export type Seat = { id: string; name: string }
export type Runner = Seat & {
  at: number
  from: number
  cool: number
  delay: number
  alive: boolean
  capacity: number
  range: number
  shield: boolean
  immune: number
  kills: number
}
export type Bomb = { at: number; owner: string; range: number; fuse: number }
type Flame = { at: number; owner: string; ttl: number }
export type State = {
  tiles: string[]
  players: Runner[]
  bombs: Bomb[]
  fire: Flame[]
  time: number
  mode: number
  winner: string
  forfeit: boolean
  ring: number
}
const spawn = [18, 202, 32, 188, 25, 195, 103, 117]
const powers = ['bomb', 'fire', 'shoe', 'shield']
const distance = (a: number, b: number) =>
  Math.abs((a % W) - (b % W)) + Math.abs(Math.floor(a / W) - Math.floor(b / W))
export function edge(at: number) {
  const x = at % W,
    y = Math.floor(at / W)
  return Math.min(x, y, W - 1 - x, H - 1 - y)
}
function board(n: number, mode: number) {
  const starts = spawn.slice(0, n)
  return Array.from({ length: W * H }, (_, i) => {
    if (!edge(i) || (!((i % W) % 2) && !(Math.floor(i / W) % 2))) return 'wall'
    if (starts.some((s) => distance(i, s) <= 3)) return ''
    return Math.random() < (mode === 1 ? 0.38 : 0.58) ? 'crate' : ''
  })
}
export function rays(tiles: string[], bomb: Bomb) {
  const cells = [bomb.at]
  for (const step of dirs.slice(1)) {
    for (let k = 1; k <= bomb.range; k++) {
      const at = bomb.at + k * step
      if (tiles[at] === 'wall') break
      cells.push(at)
      if (tiles[at] === 'crate') break
    }
  }
  return cells
}
export class Game {
  state: State
  private controls = new Map<string, { dir: number; ttl: number; tap: number }>()
  constructor(
    seats: Seat[],
    mode: number,
    private solo = false,
  ) {
    this.state = {
      players: seats.map(({ id, name }, i) => ({
        id,
        name,
        at: spawn[i],
        from: spawn[i],
        delay: mode === 1 ? 145 : 180,
        cool: 0,
        alive: true,
        capacity: mode === 2 ? 3 : 1,
        range: mode === 2 ? 4 : 2,
        shield: false,
        immune: 0,
        kills: 0,
      })),
      tiles: board(seats.length, mode),
      time: [100000, 60000, 80000][mode],
      bombs: [],
      fire: [],
      mode,
      ring: 0,
      winner: '',
      forfeit: false,
    }
  }
  rename(id: string, name: string) {
    const p = this.state.players.find((p) => p.id === id)
    if (p) p.name = name
  }
  remove(id: string) {
    const p = this.state.players.find((p) => p.id === id)
    if (!p) return
    p.alive = false
    this.finish()
    this.state.forfeit = !!this.state.winner && this.state.winner !== 'draw'
  }
  finished() {
    return !!this.state.winner
  }
  input(id: string, data: unknown) {
    if (this.finished() || !data || typeof data !== 'object') return
    const { dir, action } = data as Record<string, unknown>
    const p = this.state.players.find((p) => p.id === id && p.alive)
    if (!p || typeof dir !== 'number' || !Number.isInteger(dir) || dir < 0 || dir > 4) return
    const prev = this.controls.get(id)
    const tap = dir && dir !== prev?.dir ? dir : (prev?.tap ?? 0)
    this.controls.set(id, { dir, ttl: 360, tap })
    if (action === 'drop') this.drop(p)
  }
  private drop(p: Runner) {
    const s = this.state
    if (
      s.bombs.some((b) => b.at === p.at) ||
      s.bombs.filter((b) => b.owner === p.id).length >= p.capacity
    )
      return
    s.bombs.push({ at: p.at, range: p.range, owner: p.id, fuse: s.mode === 1 ? 1500 : 2200 })
  }
  private open(at: number) {
    const s = this.state
    return s.tiles[at] !== 'wall' && s.tiles[at] !== 'crate' && !s.bombs.some((b) => b.at === at)
  }
  // 广度优先找避难格，确认有退路再放炸弹。
  private bot(p: Runner) {
    const s = this.state
    const danger = new Set([
      ...s.fire.map((f) => f.at),
      ...s.bombs.flatMap((b) => rays(s.tiles, b)),
    ])
    if (s.time < 35000 && s.time % 5000 < 2200)
      for (let i = 0; i < W * H; i++) if (edge(i) <= s.ring + 1) danger.add(i)
    const enemies = s.players.filter((o) => o !== p && o.alive)
    const steps = dirs.slice(1)
    function nearCrate(i: number) {
      return steps.some((d) => s.tiles[i + d] === 'crate')
    }
    const canBlast = (i: number) => nearCrate(i) || enemies.some((o) => distance(i, o.at) <= 1)
    const search = (escape: boolean) => {
      const seen = new Set([p.at])
      const queue = [{ i: p.at, first: 0, depth: 0 }]
      let best = -Infinity,
        choice = 0
      for (const { i, first, depth } of queue) {
        if (depth && !danger.has(i)) {
          if (escape) return first
          const dist = Math.min(...enemies.map((o) => distance(i, o.at)))
          const score =
            (s.tiles[i] ? 12 : 0) +
            (canBlast(i) ? 7 : 0) -
            dist -
            depth * 0.55 +
            Math.random() * 1.8
          if (score > best) {
            best = score
            choice = first
          }
        }
        if (escape && depth >= 5) continue
        for (const d of steps) {
          const next = i + d
          if (
            seen.has(next) ||
            !this.open(next) ||
            s.fire.some((f) => f.at === next) ||
            (!escape && danger.has(next))
          )
            continue
          seen.add(next)
          queue.push({ i: next, first: first || d, depth: depth + 1 })
        }
      }
      return choice
    }
    if (danger.has(p.at)) return search(true)
    if (
      canBlast(p.at) &&
      Math.random() < 0.8 &&
      s.bombs.filter((b) => b.owner === p.id).length < p.capacity
    ) {
      for (const i of rays(s.tiles, { at: p.at, owner: p.id, range: p.range, fuse: 0 }))
        danger.add(i)
      const exit = search(true)
      if (exit) {
        this.drop(p)
        return exit
      }
    }
    return search(false)
  }
  private move(p: Runner, dt: number) {
    const ctrl = this.controls.get(p.id)
    if (ctrl) ctrl.ttl -= dt
    p.cool = Math.max(0, p.cool - dt)
    p.immune = Math.max(0, p.immune - dt)
    if (p.cool) return
    const cpu = this.solo && p.id !== 'local'
    const step = cpu ? this.bot(p) : ctrl && ctrl.ttl > 0 ? dirs[ctrl.tap || ctrl.dir] : 0
    if (ctrl) ctrl.tap = 0
    if (!step || !this.open(p.at + step)) return
    p.from = p.at
    p.at += step
    p.cool = p.delay + (cpu ? 45 : 0)
    const tile = this.state.tiles[p.at]
    if (tile === 'fire') p.range = Math.min(7, p.range + 1)
    if (tile === 'bomb') p.capacity = Math.min(5, p.capacity + 1)
    if (tile === 'shoe') p.delay = Math.max(100, p.delay - 25)
    if (tile === 'shield') p.shield = true
    this.state.tiles[p.at] = ''
  }
  private explode() {
    const s = this.state
    const hit = new Map<number, string>()
    // 同一波连锁共用原地形，木箱始终截断本波火焰。
    for (let b = s.bombs.find((b) => b.fuse <= 0); b; b = s.bombs.find((b) => b.fuse <= 0)) {
      s.bombs.splice(s.bombs.indexOf(b), 1)
      for (const at of rays(s.tiles, b)) {
        hit.set(at, b.owner)
        const next = s.bombs.find((other) => other.at === at)
        if (next) next.fuse = 0
      }
    }
    for (const [at, owner] of hit) {
      s.tiles[at] =
        s.tiles[at] === 'crate' && Math.random() < 0.45 ? powers[Math.floor(Math.random() * 4)] : ''
      s.fire.push({ at, owner, ttl: 470 })
    }
  }
  private finish() {
    const s = this.state,
      live = s.players.filter((p) => p.alive)
    if (live.length <= 1) s.winner = live[0]?.id ?? 'draw'
    else if (this.solo && !s.players[0].alive) s.winner = 'out'
    else if (!s.time) {
      const top = Math.max(...live.map((p) => p.kills))
      const leaders = live.filter((p) => p.kills === top)
      s.winner = leaders.length === 1 ? leaders[0].id : 'draw'
    }
  }
  step(ms: number) {
    while (ms > 0 && !this.finished()) {
      const dt = Math.min(ms, 40)
      ms -= dt
      const s = this.state
      s.time = Math.max(0, s.time - dt)
      s.fire = s.fire.filter((f) => (f.ttl -= dt) > 0)
      for (const p of s.players) if (p.alive) this.move(p, dt)
      if (s.time <= 30000 - s.ring * 5000 && s.ring < 5) {
        s.ring++
        s.tiles.forEach((_, i) => {
          if (edge(i) === s.ring) s.tiles[i] = 'wall'
        })
        s.bombs = s.bombs.filter((b) => edge(b.at) > s.ring)
      }
      for (const b of s.bombs)
        if (s.fire.some((f) => f.at === b.at)) b.fuse = 0
        else b.fuse -= dt
      this.explode()
      for (const p of s.players) {
        if (!p.alive) continue
        if (s.tiles[p.at] === 'wall') {
          p.alive = false
          continue
        }
        const flame = s.fire.find((f) => f.at === p.at)
        if (!flame || p.immune > 0) continue
        if (p.shield) {
          p.shield = false
          p.immune = 1200
          continue
        }
        p.alive = false
        const killer = s.players.find((o) => o.id === flame.owner)
        if (killer && killer !== p) killer.kills++
      }
      this.finish()
    }
  }
}
