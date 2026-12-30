import type { Match, Player } from '../../../shared/multiplayer/protocol'

export const cols = 36,
  rows = 22
export const durations = [90, 60, 30]
export const colors = [
  '#a1ed48',
  '#ff8573',
  '#50d9ff',
  '#ffd44b',
  '#c29aff',
  '#ff8dd2',
  '#42e3b3',
  '#ffab50',
]
export const flavors = ['青苹果', '西瓜', '海盐', '柠檬', '葡萄', '草莓', '薄荷', '橘子']
export const tickMs = 80,
  cooldown = 5000,
  countdown = 3000
const respawn = 2000,
  boostTime = 800
export type Snake = {
  id: string
  name: string
  color: number
  body: number[]
  dir: number
  score: number
  goldCount: number
  wait: number
  boost: number
  cool: number
}
export type Food = { cell: number; kind: number }
export type Board = {
  snakes: Snake[]
  snacks: Food[]
  ready: number
  left: number
  gold: number
  tick: number
}

export function neighbor(cell: number, dir: number) {
  if ((dir === 0 && cell % cols === cols - 1) || (dir === 2 && cell % cols === 0)) return -1
  const next = cell + [1, cols, -1, -cols][dir]
  return next >= 0 && next < cols * rows ? next : -1
}

export function chooseColor(preferred: number, taken: number[]) {
  return taken.includes(preferred) ? colors.findIndex((_, i) => !taken.includes(i)) : preferred
}

export function compareSnakes(a: Snake, b: Snake) {
  return b.score - a.score || b.body.length - a.body.length
}

export function standings(snakes: Snake[]) {
  const ranking = [...snakes].sort(compareSnakes)
  const winners = ranking.filter((s) => compareSnakes(s, ranking[0]) === 0)
  return { ranking, winners }
}

export class SnakeMatch implements Match<Board> {
  state: Board
  private queue = new Map<string, number[]>()
  private lag = 0
  private nextGold = 10000
  private bots: Set<string>
  constructor(players: Player[], setting: number, bots: string[] = []) {
    this.bots = new Set(bots)
    this.state = {
      snakes: [],
      snacks: [],
      ready: countdown,
      left: durations[setting] * 1000,
      gold: 0,
      tick: 0,
    }
    for (const p of players) {
      const snake: Snake = {
        id: p.id,
        name: p.name,
        color: chooseColor(
          p.avatar,
          this.state.snakes.map((s) => s.color),
        ),
        body: [],
        dir: 0,
        score: 0,
        goldCount: 0,
        wait: 0,
        boost: 0,
        cool: 0,
      }
      this.state.snakes.push(snake)
      this.spawn(snake)
    }
    this.feed()
  }

  private occupied() {
    return new Set(this.state.snakes.flatMap((s) => s.body))
  }

  private spawn(s: Snake) {
    const busy = this.occupied()
    for (const f of this.state.snacks) busy.add(f.cell)
    const heads = this.state.snakes.filter((o) => o.body.length).map((o) => o.body[0])
    // 出生时给蛇头前方留出直道，尽量远离其他蛇头。
    for (const clearance of [7, 4, 1]) {
      const offset = Math.floor(Math.random() * rows * cols)
      for (let n = 0; n < cols * rows; n++) {
        const cell = (offset + n) % (cols * rows)
        const x = cell % cols,
          y = Math.floor(cell / cols)
        if (x < 4 || x >= cols - 4 || y < 2 || y >= rows - 2) continue
        if (
          heads.some(
            (h) => Math.abs((h % cols) - x) + Math.abs(Math.floor(h / cols) - y) < clearance,
          )
        )
          continue
        const sign = x < cols / 2 ? 1 : -1
        const body = [cell, cell - sign, cell - sign * 2, cell - sign * 3]
        if (body.some((c) => busy.has(c))) continue
        let free = true
        for (let j = 1; j <= clearance; j++) if (busy.has(cell + sign * j)) free = false
        if (!free) continue
        s.body = body
        s.dir = sign === 1 ? 0 : 2
        s.wait = 0
        return
      }
    }
    s.wait = 400
  }

  private feed(gold = false) {
    const b = this.state
    const need = 10 + b.snakes.length * 2 - b.snacks.length + (b.gold > 0 ? 1 : 0)
    if (!gold && need <= 0) return
    const busy = this.occupied()
    for (const f of b.snacks) busy.add(f.cell)
    for (let i = 0; i < (gold ? 1 : need); i++) {
      const start = Math.floor(Math.random() * cols * rows)
      for (let j = 0; j < cols * rows; j++) {
        const cell = (start + j) % (cols * rows)
        if (busy.has(cell)) continue
        b.snacks.push({ cell, kind: gold ? 3 : Math.floor(Math.random() * 3) })
        busy.add(cell)
        if (gold) b.gold = 6000
        break
      }
    }
  }

  input(id: string, data: unknown) {
    const s = this.state.snakes.find((o) => o.id === id)
    if (!s?.body.length || this.finished()) return
    if (data === 'boost') {
      if (!this.state.ready && !s.cool) {
        s.boost = boostTime
        s.cool = cooldown
      }
      return
    }
    if (typeof data !== 'number' || !Number.isInteger(data) || data < 0 || data > 3) return
    const queue = this.queue.get(id) ?? []
    const dir = queue.at(-1) ?? s.dir
    if (queue.length >= 2 || data % 2 === dir % 2) return
    queue.push(data)
    this.queue.set(id, queue)
  }
  rename(id: string, name: string) {
    const player = this.state.snakes.find((p) => p.id === id)
    if (player) {
      player.name = name
    }
  }
  remove(id: string) {
    this.queue.delete(id)
    this.state.snakes = this.state.snakes.filter((s) => s.id !== id)
    if (this.state.snakes.length < 2) this.state.left = 0
  }
  finished() {
    return this.state.left <= 0
  }

  step(ms: number) {
    const b = this.state
    if (this.finished()) return
    const delay = Math.min(ms, b.ready)
    b.ready -= delay
    const elapsed = Math.min(ms - delay, b.left)
    b.left -= elapsed
    this.lag += elapsed
    while (this.lag >= tickMs) {
      this.lag -= tickMs
      b.tick++
      if (b.gold > 0) {
        b.gold = Math.max(0, b.gold - tickMs)
        if (!b.gold) b.snacks = b.snacks.filter((f) => f.kind !== 3)
      }
      this.nextGold -= tickMs
      if (this.nextGold <= 0) {
        this.feed(true)
        this.nextGold += 15000
      }
      this.move()
    }
  }

  private steer(s: Snake, busy: Set<number>) {
    let best = -Infinity,
      dir = s.dir
    for (const d of [s.dir, (s.dir + 1) % 4, (s.dir + 3) % 4]) {
      const cell = neighbor(s.body[0], d)
      if (cell < 0 || busy.has(cell)) continue
      const distance = Math.min(
        ...this.state.snacks.map(
          (f) =>
            Math.abs((f.cell % cols) - (cell % cols)) +
            Math.abs(Math.floor(f.cell / cols) - Math.floor(cell / cols)) -
            (f.kind === 3 ? 4 : 0),
        ),
      )
      const value = (d === s.dir ? 1 : 0) + Math.random() * 4.5 - distance
      if (value > best) {
        dir = d
        best = value
      }
    }
    return dir
  }

  private move() {
    const b = this.state
    const busy = this.occupied()
    const targets = new Map<Snake, number>()
    const counts = new Map<number, number>()
    const food = new Map(b.snacks.map((f) => [f.cell, f]))
    for (const s of b.snakes) {
      s.cool = Math.max(0, s.cool - tickMs)
      if (s.wait) {
        s.wait = Math.max(0, s.wait - tickMs)
        continue
      }
      if (!s.boost && b.tick % 2) continue
      s.boost = Math.max(0, s.boost - tickMs)
      s.dir = this.bots.has(s.id) ? this.steer(s, busy) : (this.queue.get(s.id)?.shift() ?? s.dir)
      const target = neighbor(s.body[0], s.dir)
      targets.set(s, target)
      counts.set(target, (counts.get(target) ?? 0) + 1)
    }
    // 同一时间步先确定全部去向，再结算碰撞。移动时腾出的尾格允许通行。
    for (const [s, target] of targets) if (!food.has(target)) busy.delete(s.body.at(-1)!)
    const drops: number[] = []
    for (const [s, target] of targets) {
      if (target < 0 || busy.has(target) || counts.get(target)! > 1) {
        drops.push(...s.body.filter((_, i) => i % 3 === 1).slice(0, 4))
        s.body = []
        s.wait = respawn
        s.boost = 0
        this.queue.delete(s.id)
        continue
      }
      s.body.unshift(target)
      const snack = food.get(target)
      if (!snack) {
        s.body.pop()
        continue
      }
      s.score += snack.kind === 3 ? 5 : 1
      if (snack.kind === 3) {
        b.gold = 0
        s.goldCount++
      }
      b.snacks = b.snacks.filter((f) => f !== snack)
    }
    if (drops.length) {
      const taken = this.occupied()
      for (const cell of drops)
        if (!taken.has(cell) && b.snacks.length < 34) b.snacks.push({ cell, kind: 0 })
    }
    for (const s of b.snakes) if (!s.wait && !s.body.length) this.spawn(s)
    this.feed()
  }
}
