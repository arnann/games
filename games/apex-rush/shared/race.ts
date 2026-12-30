import type { Player } from '../../../shared/multiplayer/protocol'
import { tracks, clamp, wrap, type Track } from './track'

// 前三项保留原有房间设置的编号。赛道编号同时用于按图保存最佳圈速。
const defaults = [
  [0, 2],
  [1, 1],
  [1, 3],
]
export const modes = [
  ...defaults,
  ...tracks.flatMap((_, map) =>
    [1, 2, 3]
      .filter((laps) => !defaults.some(([m, l]) => m === map && l === laps))
      .map((laps) => [map, laps]),
  ),
].map(([map, laps]) => ({ map, laps, name: tracks[map].name }))
export const settings = modes.map((m) => m.name + ' · ' + m.laps + ' 圈')
export const colors = ['#ff5047', '#31cdff', '#ffd639', '#bc8aff']
export const gas = 1,
  brake = 2,
  left = 4,
  right = 8,
  nitro = 16
type Seat = Pick<Player, 'id' | 'name'>
function grid(players: Seat[], setting: number) {
  const mode = modes[setting]
  return {
    ...mode,
    time: -3000,
    winner: '',
    forfeit: false,
    deadline: 0,
    cars: players.map(({ id, name }, i) => ({
      id,
      name,
      index: i,
      dist: -50,
      offset: (i - (players.length - 1) / 2) * 74,
      speed: 0,
      slide: 0,
      boost: 0,
      charge: 50,
      hit: 0,
      flash: 0,
      braking: false,
      left: false,
      finish: 0,
      lapStart: 0,
      best: 0,
    })),
  }
}
export type State = ReturnType<typeof grid>
export type Car = State['cars'][number]
export const lap = (s: State, c: Car) =>
  clamp(1 + Math.floor(c.dist / tracks[s.map].length), 1, s.laps)
export function order(s: State) {
  return [...s.cars].sort(
    (a, b) =>
      Number(a.left) - Number(b.left) ||
      (a.finish || Infinity) - (b.finish || Infinity) ||
      b.dist - a.dist,
  )
}
export const clock = (ms: number) => (ms / 1000).toFixed(2) + 's'
const dt = 0.01
function drive(c: Car, keys: number, track: Track) {
  const { edge, drift } = track
  const curve = track.at(c.dist).curve
  c.hit = Math.max(0, c.hit - 10)
  c.flash = Math.max(0, c.flash - 10)
  c.braking = !!(keys & brake)
  if (keys & nitro && c.charge >= 50 && !c.boost && !c.braking) {
    c.boost = 1350
    c.charge -= 50
  }
  c.boost = Math.max(0, c.boost - 10)
  c.charge = Math.min(100, c.charge + 2.8 * dt)
  const max = c.braking ? 95 : c.boost ? 550 : keys & gas ? 394 : 187
  c.speed += clamp(max - c.speed, (c.braking ? -420 : -160) * dt, (c.boost ? 520 : 184) * dt)
  const steer = Number(!!(keys & right)) - Number(!!(keys & left))
  const force = clamp(curve * c.speed * c.speed * drift, -225, 225)
  c.slide += (steer * Math.min(245, c.speed * 1.25) - force - c.slide) * dt * 6
  c.offset += c.slide * dt
  if (Math.abs(c.offset) > edge) {
    const side = Math.sign(c.offset)
    c.offset = side * edge
    c.slide = -side * 94
    if (!c.hit) {
      c.speed *= 0.59
      c.hit = 520
      c.boost = 0
    }
  }
  // 弯道内圈路径较短。限制曲率补偿以避免发卡弯处速度突变。
  const advance = (c.speed * dt) / clamp(1 - curve * c.offset, 0.69, 1.4)
  c.dist += advance
}
function collect(c: Car, track: Track, start: number) {
  const before = wrap(start, track.length),
    advance = c.dist - start
  for (const pad of track.pads) {
    if (before < pad.dist && before + advance >= pad.dist && Math.abs(c.offset - pad.offset) < 49) {
      c.charge = Math.min(100, c.charge + 32)
      c.speed = Math.min(550, c.speed + 88)
      c.flash = 460
    }
  }
}
function contact(a: Car, b: Car, track: Track) {
  const gap = wrap(a.dist - b.dist + track.length / 2, track.length) - track.length / 2
  const side = a.offset - b.offset
  if (Math.abs(gap) >= 75 || Math.abs(side) >= 41) return
  if (75 - Math.abs(gap) < 41 - Math.abs(side)) {
    const [front, rear] = gap > 0 ? [a, b] : [b, a]
    const diff = Math.max(0, rear.speed - front.speed)
    rear.dist -= 75 - Math.abs(gap)
    rear.speed -= diff * 0.75
    front.speed += diff * 0.25
  } else {
    const sign = side > 0 ? 1 : -1
    const mid = clamp((a.offset + b.offset) / 2, -track.edge + 20.5, track.edge - 20.5)
    a.offset = mid + sign * 20.5
    b.offset = mid - sign * 20.5
    if ((a.slide - b.slide) * sign < 0) {
      a.slide = sign * 68
      b.slide = -sign * 68
    }
  }
}
function pilot(c: Car, track: Track) {
  const bend = track.at(c.dist + 115).curve
  const goal = clamp(bend * 30000 + (c.index === 1 ? 18 : -17), -82, 82)
  const error = goal - c.offset - c.slide * 0.16
  const cruise = (c.index === 1 ? 274 : 244) + (track.level - 1) * 16 - Math.abs(bend) * 15000
  return (
    (c.speed < cruise ? gas : 0) |
    (error > 9 ? right : error < -9 ? left : 0) |
    (c.index === 1 && wrap(c.dist, track.length) > track.length - 450 && c.charge > 95 ? nitro : 0)
  )
}
export class Race {
  state: State
  private elapsed = 0
  private commands = new Map<string, { keys: number; expires: number; tapped: boolean }>()
  constructor(
    players: Seat[],
    setting = 0,
    private practice = false,
  ) {
    this.state = grid(players, setting)
  }
  finished() {
    return !!this.state.winner
  }
  rename(id: string, name: string) {
    const player = this.state.cars.find((p) => p.id === id)
    if (player) {
      player.name = name
    }
  }
  remove(id: string) {
    const s = this.state
    const car = s.cars.find((c) => c.id === id)
    if (!car || car.left || this.finished()) return
    if (!car.finish) car.left = true
    const live = order(s).filter((c) => !c.left)
    if (live.length === 1 || live.every((c) => c.finish)) {
      s.winner = live[0].id
      s.forfeit = !live[0].finish
    }
  }
  input(id: string, keys: unknown) {
    if (
      this.finished() ||
      typeof keys !== 'number' ||
      !Number.isInteger(keys) ||
      keys < 0 ||
      keys > 31
    )
      return
    if (!this.state.cars.some((c) => c.id === id && !c.left && !c.finish)) return
    // 保留两个服务端帧之间按下又松开的氮气键。
    const tapped = this.state.time >= 0 && (!!(keys & nitro) || !!this.commands.get(id)?.tapped)
    this.commands.set(id, { keys, expires: this.state.time + 320, tapped })
  }
  step(ms: number) {
    this.elapsed += ms
    while (this.elapsed >= 10 && !this.finished()) {
      this.elapsed -= 10
      this.tick()
    }
  }
  private tick() {
    const s = this.state,
      track = tracks[s.map]
    s.time += 10
    if (s.time <= 0) return
    const live = s.cars.filter((c) => !c.left && !c.finish)
    const starts = live.map((c) => c.dist)
    for (const c of live) {
      const cmd = this.commands.get(c.id)
      const keys =
        this.practice && c.index ? pilot(c, track) : cmd && cmd.expires >= s.time ? cmd.keys : 0
      drive(c, cmd?.tapped ? keys | nitro : keys, track)
      if (cmd) cmd.tapped = false
    }
    for (let i = 0; i < live.length; i++)
      for (let j = 0; j < i; j++) contact(live[i], live[j], track)
    for (const [i, c] of live.entries()) {
      c.dist = Math.max(c.dist, starts[i])
      collect(c, track, starts[i])
      const line = (Math.floor(starts[i] / track.length) + 1) * track.length
      if (c.dist < line) continue
      const at = s.time - (10 * (c.dist - line)) / (c.dist - starts[i])
      if (line > 0) c.best = Math.min(c.best || Infinity, at - c.lapStart)
      c.lapStart = at
      if (line >= s.laps * track.length) {
        c.finish = at
        c.dist = line
        if (!s.deadline) s.deadline = s.time + 9000
      }
    }
    if (s.deadline && (s.time >= s.deadline || s.cars.every((c) => c.left || c.finish))) {
      const [first, second] = order(s)
      s.winner = first.finish === second.finish ? 'draw' : first.id
    }
  }
}
