import type { Player } from '../../../shared/multiplayer/protocol'
export const W = 960,
  H = 540,
  sea = 493,
  unit = 4
export const settings = ['每回合 30 秒', '每回合 45 秒', '不限时']
export const weapons = ['火箭弹', '手榴弹', '香蕉弹', '空袭']
type Pilot = Pick<Player, 'id' | 'name'>
type Point = { x: number; y: number }
type Moving = Point & { vx: number; vy: number }
type Shell = Moving & { type: number; age: number; split?: boolean }
export function ground(map: number[], x: number) {
  return map[Math.max(0, Math.min(map.length - 1, Math.round(x / unit)))]
}
function terrain() {
  const phase = Math.random() * 6.28,
    hill = Math.random() * 50
  return Array.from({ length: W / unit + 1 }, (_, i) => {
    const x = i * unit
    return Math.round(
      324 +
        62 * Math.cos(x / 76 + phase) +
        17 * Math.sin(x / 28 + phase) +
        hill * Math.sin(x / 131),
    )
  })
}
function wind() {
  return Math.round(Math.random() * 100) - 50
}
function arena(players: Pilot[], setting: number) {
  const map = terrain(),
    limit = [30000, 45000, 0][setting]
  return {
    map,
    wind: wind(),
    turn: 1,
    active: Math.floor(Math.random() * players.length),
    limit,
    clock: limit,
    pilots: players.map(({ id, name }, i) => {
      const x = Math.round((140 + (i * 680) / (players.length - 1)) / unit) * unit
      return {
        id,
        name,
        x,
        y: ground(map, x) - 15,
        vx: 0,
        vy: 0,
        hp: 100,
        left: false,
        fuel: 90,
        ammo: [-1, 2, 2, 1],
        chute: false,
      }
    }),
    shells: [] as Shell[],
    fx: [] as (Point & { life: number; r: number })[],
    phase: 'aim' as 'aim' | 'flight' | 'settle',
    rest: 0,
    winner: '',
    forfeit: false,
  }
}
export type State = ReturnType<typeof arena>
export type Aim = { angle: number; power: number; type: number; target: number }
export function launch(p: Point, d: Aim): Shell {
  return {
    x: p.x,
    y: p.y - 7,
    vx: Math.cos(d.angle) * d.power * 6.4,
    vy: -Math.sin(d.angle) * d.power * 6.4,
    type: d.type,
    age: 0,
  }
}
export function fly(b: Shell, wind: number, dt: number) {
  b.vx += wind * dt
  b.vy += 340 * dt
  b.x += b.vx * dt
  b.y += b.vy * dt
  b.age += dt
}
function contact(s: State, b: Shell) {
  return (
    b.y >= ground(s.map, b.x) ||
    b.y >= sea ||
    s.pilots.some((p) => p.hp && Math.hypot(p.x - b.x, p.y - b.y) < 17 && b.age > 0.11)
  )
}
export class Battle {
  state: State
  private solo: boolean
  private think = 0
  constructor(players: Pilot[], setting = 0, solo = false) {
    this.solo = solo
    this.state = arena(players, setting)
  }
  rename(id: string, name: string) {
    const player = this.state.pilots.find((p) => p.id === id)
    if (player) {
      player.name = name
    }
  }
  remove(id: string) {
    const s = this.state,
      p = s.pilots.find((p) => p.id === id)
    if (!p || this.finished()) return
    p.left = true
    p.hp = 0
    const alive = s.pilots.filter((p) => p.hp)
    if (s.pilots.filter((p) => !p.left).length === 1 || (s.phase === 'aim' && alive.length < 2)) {
      s.forfeit = alive.length === 1
      s.winner = alive[0]?.id ?? 'draw'
    } else if (s.phase === 'aim' && s.pilots[s.active] === p) this.nextTurn()
  }
  private nextTurn() {
    const s = this.state
    do {
      s.active = (s.active + 1) % s.pilots.length
    } while (!s.pilots[s.active].hp)
    s.turn++
    s.clock = s.limit
    s.wind = wind()
    s.phase = 'aim'
    s.pilots[s.active].fuel = 90
    this.think = 0
  }
  finished() {
    return !!this.state.winner
  }
  input(id: string, data: unknown) {
    const s = this.state,
      p = s.pilots[s.active]
    if (
      this.finished() ||
      s.phase !== 'aim' ||
      id !== p.id ||
      !p.hp ||
      !data ||
      typeof data !== 'object' ||
      p.vy !== 0
    )
      return
    const d = data as Aim & { turn: number; move: number; jump: boolean }
    if (d.turn !== s.turn) return
    if (d.move === 1 || d.move === -1) {
      const x = p.x + d.move * 6,
        y = ground(s.map, x) - 15
      if (
        p.fuel < 6 ||
        x < 14 ||
        x > W - 14 ||
        y < p.y - 10 ||
        s.pilots.some((other) => other !== p && other.hp && Math.abs(other.x - x) < 30)
      )
        return
      p.fuel -= 6
      p.x = x
      if (y <= p.y + 6) p.y = y
      else p.vy = 1
      return
    }
    if (d.jump === true && p.fuel >= 30) {
      p.fuel -= 30
      p.vy = -166
      p.vx =
        s.pilots.length === 2
          ? p.x < s.pilots[1 - s.active].x
            ? 90
            : -90
          : Number.isFinite(d.angle) && d.angle > Math.PI / 2
            ? -90
            : 90
      return
    }
    if (
      !Number.isInteger(d.type) ||
      !p.ammo[d.type] ||
      ![d.angle, d.power, d.target].every(Number.isFinite) ||
      d.angle < 0 ||
      d.angle > Math.PI ||
      d.power < 12 ||
      d.power > 100 ||
      d.target < 0 ||
      d.target > W
    )
      return
    if (d.type > 0) p.ammo[d.type]--
    s.phase = 'flight'
    if (d.type === 3) {
      for (const dx of [-46, 0, 46])
        s.shells.push({
          x: d.target + dx,
          y: -50 - Math.abs(dx) * 2,
          vx: 0,
          vy: 198,
          age: 0,
          type: 3,
        })
    } else s.shells.push(launch(p, d))
  }
  private bot() {
    const s = this.state,
      p = s.pilots[1],
      other = s.pilots[0]
    let best = Infinity
    const aim = { angle: 2, power: 75, target: other.x, type: 0, turn: s.turn }
    // Evaluate legal trajectories against the current terrain before adding aiming error.
    for (let degree = 24; degree < 82; degree += 4)
      for (let power = 25; power <= 100; power += 2) {
        const angle = ((p.x > other.x ? 180 - degree : degree) * Math.PI) / 180
        const b = launch(p, { ...aim, angle, power })
        while (b.age < 5 && b.x >= 0 && b.x <= W) {
          fly(b, s.wind, 0.02)
          if (contact(s, b)) {
            const score = Math.hypot(b.x - other.x, b.y - other.y)
            if (score < best) {
              best = score
              aim.angle = angle
              aim.power = power
            }
            break
          }
        }
      }
    aim.power = Math.min(100, aim.power + (Math.random() - 0.5) * 6)
    if (best > 55 && p.ammo[3]) aim.type = 3
    this.input(p.id, aim)
  }
  private explode(b: Shell) {
    const s = this.state,
      r = [52, 64, 36, 38][b.type]
    s.fx.push({ x: b.x, y: b.y, r, life: 540 })
    if (b.y >= sea) return
    for (let i = 0; i < s.map.length; i++) {
      const x = i * unit,
        dx = x - b.x
      if (Math.abs(dx) > r) continue
      const depth = Math.sqrt(r * r - dx * dx)
      if (s.map[i] <= b.y + depth + 2) s.map[i] = Math.max(s.map[i], Math.round(b.y + depth))
    }
    for (const p of s.pilots) {
      if (!p.hp) continue
      const d = Math.hypot(p.x - b.x, p.y - b.y)
      if (d > r * 1.65) continue
      p.hp = Math.max(0, p.hp - Math.ceil([41, 54, 22, 25][b.type] * (1 - d / (r * 1.65))))
      p.vx = (p.x > b.x ? 1 : -1) * 85
      p.vy = -95
    }
  }
  private projectile(b: Shell, dt: number) {
    const s = this.state
    fly(b, b.type === 3 ? 0 : s.wind, dt)
    if (b.x < 0 || b.x > W || b.age > 6) return
    if (b.type === 2 && b.vy >= 0 && !b.split) {
      for (let i = -2; i <= 2; i++)
        s.shells.push({ ...b, vx: b.vx + i * 53, vy: Math.abs(i) * 22, split: true })
      return
    }
    if (b.type === 1 && b.age < 1.85 && b.y < sea) {
      if (b.y >= ground(s.map, b.x)) {
        b.y = ground(s.map, b.x) - 2
        b.vy = -Math.abs(b.vy) * 0.46
        b.vx *= 0.72
      }
    } else if (contact(s, b) || b.type === 1) {
      this.explode(b)
      return
    }
    s.shells.push(b)
  }
  private tick(ms: number) {
    const s = this.state,
      dt = ms / 1000
    s.fx = s.fx.filter((f) => (f.life -= ms) > 0)
    for (const p of s.pilots) {
      if (!p.hp) continue
      if (p.vy || p.y < ground(s.map, p.x) - 15) {
        p.vy += 340 * dt
        p.chute = p.vy > 170
        if (p.chute) p.vy = 180
        const x = Math.max(14, Math.min(W - 14, p.x + p.vx * dt))
        if (
          ground(s.map, x) >= p.y + 10 &&
          s.pilots.every((o) => o === p || !o.hp || Math.abs(o.x - x) >= 30)
        )
          p.x = x
        p.y += p.vy * dt
        const y = ground(s.map, p.x) - 15
        if (p.y >= y && p.vy > 0) {
          p.y = y
          p.vy = 0
          p.vx = 0
          p.chute = false
        }
      }
      if (p.y + 14 >= sea) p.hp = 0
    }
    if (s.phase === 'aim') {
      if (!s.pilots[s.active].hp || (s.limit && (s.clock -= ms) <= 0)) {
        s.phase = 'settle'
        s.rest = 500
        return
      }
      if (this.solo && s.active === 1 && (this.think += ms) > 1500) this.bot()
    } else if (s.phase === 'flight') {
      const shots = s.shells
      s.shells = []
      for (const b of shots) this.projectile(b, dt)
      if (!s.shells.length) {
        s.phase = 'settle'
        s.rest = 850
      }
    } else if ((s.rest -= ms) <= 0 && s.pilots.every((p) => !p.hp || !p.vy)) {
      const alive = s.pilots.filter((p) => p.hp)
      if (alive.length < 2) {
        s.winner = alive[0]?.id ?? 'draw'
        return
      }
      this.nextTurn()
    }
  }
  step(ms: number) {
    while (ms > 0 && !this.finished()) {
      this.tick(Math.min(ms, 10))
      ms -= 10
    }
  }
}
