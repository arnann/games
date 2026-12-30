import type { Player } from '../../../shared/multiplayer/protocol'
import {
  rack,
  newLog,
  integrate,
  freeSpot,
  spot,
  trace,
  pockets,
  distance,
  r,
  L,
  R,
  T,
  B,
  type Point,
} from './table'

export const settings = ['双人黑八 · 多人积分', '15 球积分赛', '6 球快赛']
type Seat = Pick<Player, 'id' | 'name'>
export const groupName = ['未分组', '全色', '花色']
export const group = (n: number) => (n === 8 ? 0 : n < 8 ? 1 : 2)
function initial(players: Seat[], setting: number) {
  const eight = players.length === 2 && setting === 0
  return {
    eight,
    mode: eight ? '双人黑八' : settings[setting === 2 ? 2 : 1],
    balls: rack(setting === 2),
    players: players.map(({ id, name }) => ({ id, name, left: false, score: 0, group: 0 })),
    active: 0,
    turn: 1,
    phase: 'aim' as 'aim' | 'rolling',
    clock: 45000,
    angle: 0,
    power: 86,
    hand: false,
    placed: true,
    notice: '开球 · 瞄准球堆后击球',
    winner: '',
    forfeit: false,
    sound: 0,
    kind: '',
    intensity: 0,
  }
}
export type State = ReturnType<typeof initial>
export function targets(s: State, index = s.active) {
  const set = s.players[index].group
  const live = s.balls.filter((b) => b.n && !b.down)
  if (!s.eight) return live
  const own = live.filter((b) => b.n !== 8 && (!set || group(b.n) === set))
  return own.length ? own : live.filter((b) => b.n === 8)
}
function direction(a: Point, b: Point) {
  return Math.atan2(b.y - a.y, b.x - a.x)
}
function chooseShot(s: State) {
  const cue = s.balls[0]
  const options = targets(s)
  let angle = direction(cue, options[0]),
    power = 63,
    best = Infinity
  for (const b of options) {
    const straight = direction(cue, b)
    if (trace(s.balls, straight).target === b && best > 2000 + distance(cue, b)) {
      angle = straight
      best = 2000 + distance(cue, b)
    }
    for (const h of pockets) {
      const length = distance(b, h)
      const nx = (h.x - b.x) / length,
        ny = (h.y - b.y) / length
      const ghost = { x: b.x - 2 * r * nx, y: b.y - 2 * r * ny }
      if (ghost.x < L + r || ghost.x > R - r || ghost.y < T + r || ghost.y > B - r) continue
      const aim = direction(cue, ghost)
      const cut = nx * Math.cos(aim) + ny * Math.sin(aim)
      if (cut < 0.42 || trace(s.balls, aim).target !== b) continue
      const blocked = s.balls.some((o) => {
        if (o.down || o === b || !o.n) return false
        const x = o.x - b.x,
          y = o.y - b.y,
          d = x * nx + y * ny
        return d > 0 && d < length && Math.abs(x * ny - y * nx) < 2 * r
      })
      const cost = distance(cue, ghost) + length + 600 * (1 - cut)
      if (!blocked && cost < best) {
        angle = aim
        best = cost
        power = Math.min(96, 23 + Math.sqrt(distance(cue, ghost) + length / (cut * cut)) * 1.38)
      }
    }
  }
  return { angle: angle + (Math.random() - 0.5) * 0.024, power }
}
export class PoolMatch {
  state: State
  private cpu: boolean
  private log = newLog()
  private legal: number[] = []
  private elapsed = 0
  private think = 0
  private soundWait = 0
  constructor(players: Seat[], setting = 0, cpu = false) {
    this.cpu = cpu
    this.state = initial(players, setting)
    if (!cpu) this.state.active = Math.floor(Math.random() * players.length)
  }
  finished() {
    return Boolean(this.state.winner)
  }
  rename(id: string, name: string) {
    const player = this.state.players.find((p) => p.id === id)
    if (player) {
      player.name = name
    }
  }
  remove(id: string) {
    const s = this.state,
      p = s.players.find((p) => p.id === id)
    if (!p || p.left || this.finished()) return
    p.left = true
    const live = s.players.filter((p) => !p.left)
    if (live.length === 1) {
      s.winner = live[0].id
      s.forfeit = true
    } else if (s.phase === 'aim' && s.players[s.active] === p)
      this.next('玩家已退出', false, s.hand)
  }
  input(id: string, data: unknown) {
    const s = this.state
    if (
      this.finished() ||
      s.phase !== 'aim' ||
      s.players[s.active].id !== id ||
      !data ||
      typeof data !== 'object'
    )
      return
    const d = data as Record<string, unknown>
    if (d.turn !== s.turn) return
    const cue = s.balls[0]
    if (d.type === 'place') {
      if (!s.hand || typeof d.x !== 'number' || typeof d.y !== 'number') return
      const p = { x: d.x, y: d.y }
      if (!freeSpot(s.balls, p)) return
      Object.assign(cue, p)
      if (!s.placed) s.angle = direction(cue, targets(s)[0])
      s.placed = true
      return
    }
    if (!s.placed || (d.type !== 'aim' && d.type !== 'shoot')) return
    const { angle, power } = d
    if (
      typeof angle !== 'number' ||
      !Number.isFinite(angle) ||
      Math.abs(angle) > Math.PI * 2 ||
      typeof power !== 'number' ||
      !Number.isFinite(power) ||
      power < 6 ||
      power > 100
    )
      return
    s.angle = angle
    s.power = power
    if (d.type === 'aim') return
    this.legal = targets(s).map((b) => b.n)
    this.log = newLog()
    s.phase = 'rolling'
    s.hand = false
    s.notice = '球在滚动…'
    const speed = power * 13
    cue.vx = Math.cos(angle) * speed
    cue.vy = Math.sin(angle) * speed
    this.effect('cue', speed)
  }
  private effect(kind: string, value: number) {
    const s = this.state
    s.kind = kind
    s.intensity = Math.min(1, value / 760)
    s.sound++
    this.soundWait = 55
  }
  private next(message: string, again: boolean, hand = false) {
    const s = this.state
    if (!again || s.players[s.active].left) {
      do {
        s.active = (s.active + 1) % s.players.length
      } while (s.players[s.active].left)
    }
    s.turn++
    s.clock = 45000
    s.phase = 'aim'
    s.hand = hand
    s.placed = !hand
    s.notice = message + (hand ? ' · 自由球' : again ? ' · 继续击球' : ' · 换人')
    const cue = s.balls[0]
    if (cue.down) Object.assign(cue, spot(s.balls), { down: false, vx: 0, vy: 0 })
    s.angle = direction(cue, targets(s)[0])
    s.power = 52
    this.think = 0
  }
  private settle() {
    const s = this.state,
      p = s.players[s.active]
    const { sunk, first, rail } = this.log
    const foul = sunk.includes(0)
      ? '白球落袋'
      : !first
        ? '未碰到彩球'
        : !this.legal.includes(first)
          ? '首碰球不合法'
          : !rail && !sunk.length
            ? '碰球后未碰库'
            : ''
    if (s.eight) {
      if (sunk.includes(8)) {
        const win = !foul && this.legal.includes(8)
        s.winner = s.players[win ? s.active : 1 - s.active].id
        s.notice = win ? '合法打进黑八' : foul ? foul + '，黑八同落' : '提前打进黑八'
        return
      }
      if (!foul && sunk.length && !p.group) {
        p.group = group(sunk[0])
        s.players[1 - s.active].group = 3 - p.group
      }
      for (const seat of s.players)
        if (seat.group)
          seat.score = s.balls.filter((b) => b.n && b.down && group(b.n) === seat.group).length
    } else {
      if (!foul && !p.left) p.score += sunk.length
      if (s.balls.every((b) => !b.n || b.down)) {
        const live = s.players.filter((p) => !p.left).sort((a, b) => b.score - a.score)
        s.winner = live[0].score === live[1].score ? 'draw' : live[0].id
        s.notice = foul ? foul + '，本杆不计分' : '球桌已清空'
        return
      }
    }
    const again = !foul && !p.left && sunk.some((n) => !s.eight || group(n) === p.group)
    const message = foul
      ? '犯规 · ' + foul
      : sunk.length
        ? '落袋 ' + sunk.join('、') + ' 号'
        : '未进球'
    this.next(message, again, Boolean(foul))
  }
  step(ms: number) {
    const s = this.state
    this.elapsed += ms
    while (this.elapsed >= 4 && !this.finished()) {
      this.elapsed -= 4
      this.soundWait -= 4
      if (s.phase === 'rolling') {
        const count = this.log.sunk.length
        this.log.impact = 0
        const moving = integrate(s.balls, this.log)
        if (this.log.sunk.length > count) this.effect('pocket', 520)
        else if (this.log.impact > 40 && this.soundWait <= 0) this.effect('hit', this.log.impact)
        if (!moving) this.settle()
      } else if (this.cpu && s.active === 1) {
        this.think += 4
        const id = s.players[1].id,
          turn = s.turn
        if (this.think === 600) {
          if (!s.placed) this.input(id, { type: 'place', turn, ...spot(s.balls) })
          this.input(id, { type: 'aim', turn, ...chooseShot(s) })
        }
        if (this.think >= 1500)
          this.input(id, { type: 'shoot', turn, angle: s.angle, power: s.power })
      } else if (!this.cpu && (s.clock -= 4) <= 0) this.next('击球超时', false, true)
    }
  }
}
