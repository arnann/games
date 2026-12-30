import type { Player, Match } from '../../../shared/multiplayer/protocol'

export const maps = [
  { name: '开放办公区', floor: '#ffd796', edge: '#ee8853', sky: '#8fd9f2', blocks: [] },
  { name: '圆桌会议室', floor: '#a7e7de', edge: '#249799', sky: '#98ccea', blocks: [[0, 0, 1.4]] },
  {
    name: '公司天台',
    floor: '#c1d6fa',
    edge: '#617abe',
    sky: '#ffba9f',
    blocks: [
      [-2, -2, 0.76],
      [2, 2, 0.76],
    ],
  },
  {
    name: '午餐食堂',
    floor: '#ffe6ba',
    edge: '#f37562',
    sky: '#84d8cc',
    blocks: [
      [-2, 0, 0.9],
      [2, 0, 0.9],
    ],
  },
  {
    name: '深夜机房',
    floor: '#aaa7ea',
    edge: '#6554a7',
    sky: '#514c92',
    blocks: [
      [0, 2, 0.75],
      [0, -2, 0.75],
    ],
  },
  {
    name: '年会舞台',
    floor: '#ffb2c3',
    edge: '#c4517f',
    sky: '#9581d7',
    blocks: [
      [-2.2, 2.2, 0.7],
      [2.2, -2.2, 0.7],
    ],
  },
]
export const pets = ['🐱', '🐰', '🐼', '🐻', '🐶', '🐷', '🐸', '🐧']
export const colors = [
  '#ff763a',
  '#4596ff',
  '#00b699',
  '#f34d81',
  '#9055ed',
  '#efb100',
  '#27788c',
  '#c14737',
  '#75b735',
  '#db5bde',
  '#3566c9',
  '#8d5f48',
]
export const powers = ['☕', '🛡️', '🍌', '🧲', '📦', '💨']
export const effects = [
  '咖啡 · 动力翻倍',
  '护盾 · 挡一次撞击',
  '香蕉 · 撞飞对方',
  '磁铁 · 吸引对手',
  '快递 · 重量翻倍',
  '冲刺 · 额外推力',
]
export type Vector = { x: number; z: number }
export type Shot = Vector & { round: number }
export type Chair = Vector &
  Pick<Player, 'id' | 'name' | 'avatar'> & {
    vx: number
    vz: number
    fired: boolean
    out: number
    power: number
    impact: number
    magnetMs: number
  }
export type Battle = {
  round: number
  map: number
  half: number
  turn: 'aim' | 'move' | 'over'
  left: number
  chairs: Chair[]
  items: (Vector & { kind: number })[]
  winner: string
}
export const radius = 0.76
export const aimTime = 5000
export const moveTime = 2450
const stepSize = 1000 / 60

export function botShot(chair: Chair, state: Battle): Shot {
  const target = state.chairs
    .filter((c) => !c.out && c !== chair)
    .sort(
      (a, b) => Math.hypot(a.x - chair.x, a.z - chair.z) - Math.hypot(b.x - chair.x, b.z - chair.z),
    )[0]
  const x = (target?.x ?? 0) * 0.62 - chair.x + Math.random() * 1.8 - 0.9
  const z = (target?.z ?? 0) * 0.62 - chair.z + Math.random() * 1.8 - 0.9
  const k =
    Math.min(0.65 + Math.random() * 0.3, Math.hypot(x, z) / 7 + 0.08) /
    Math.max(0.1, Math.hypot(x, z))
  return { round: state.round, x: x * k, z: z * k }
}

export class OfficeMatch implements Match<Battle> {
  state: Battle
  private slideLeft = 0
  private lag = 0
  constructor(players: Player[], map: number) {
    this.state = {
      round: 1,
      map,
      half: 8,
      turn: 'aim',
      left: aimTime,
      items: [],
      winner: '',
      chairs: players.map(({ id, name, avatar }, i) => {
        const angle = (i * 2 * Math.PI) / players.length
        return {
          id,
          name,
          avatar,
          x: 5.65 * Math.sin(angle),
          z: 5.65 * Math.cos(angle),
          vx: 0,
          vz: 0,
          fired: false,
          out: 0,
          power: -1,
          impact: 0,
          magnetMs: 0,
        }
      }),
    }
    this.placeItems()
  }
  private placeItems() {
    const s = this.state
    s.items = []
    for (
      let i = 0;
      i < 60 && s.items.length < Math.min(4, Math.ceil(this.alive().length / 3));
      i++
    ) {
      const x = (Math.random() - 0.5) * s.half * 1.55,
        z = (Math.random() - 0.5) * s.half * 1.55
      if (
        [...this.alive(), ...s.items].some((p) => Math.hypot(x - p.x, z - p.z) < 1.7) ||
        maps[s.map].blocks.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + 1)
      )
        continue
      s.items.push({ x, z, kind: Math.floor(Math.random() * powers.length) })
    }
  }
  private alive() {
    return this.state.chairs.filter((p) => !p.out)
  }
  input(id: string, data: unknown) {
    const shot = data as Shot
    const s = this.state
    const chair = s.chairs.find((c) => c.id === id)
    if (
      s.turn !== 'aim' ||
      !chair ||
      chair.out ||
      chair.fired ||
      shot?.round !== s.round ||
      !Number.isFinite(shot.x) ||
      !Number.isFinite(shot.z)
    )
      return
    const strength = Math.hypot(shot.x, shot.z)
    if (!Number.isFinite(strength) || strength < 0.01) return
    const speed = 18 * (chair.power === 0 ? 2 : chair.power === 5 ? 1.48 : 1)
    chair.vx = (shot.x / Math.max(1, strength)) * speed
    chair.vz = (shot.z / Math.max(1, strength)) * speed
    chair.fired = true
    if ([0, 5].includes(chair.power)) chair.power = -1
    this.slideLeft = moveTime
    if (this.alive().every((c) => c.fired)) this.finishAiming()
  }
  rename(id: string, name: string) {
    const player = this.state.chairs.find((p) => p.id === id)
    if (player) {
      player.name = name
    }
  }
  remove(id: string) {
    const chair = this.alive().find((c) => c.id === id)
    if (chair) chair.out = this.state.round
    this.checkEnd()
  }
  finished() {
    return this.state.turn === 'over'
  }
  private checkEnd() {
    const all = this.alive()
    if (all.length > 1) return false
    this.state.turn = 'over'
    this.state.winner = all[0]?.id ?? ''
    this.state.left = 0
    return true
  }
  private finishAiming() {
    this.state.turn = 'move'
    this.state.left = this.slideLeft
  }
  step(ms: number) {
    this.lag += ms
    const s = this.state
    while (this.lag >= stepSize && !this.finished()) {
      this.lag -= stepSize
      s.left -= stepSize
      // 先松手的人已在滑行，尚未发射的人仍可瞄准，也会被撞走。
      if (this.slideLeft > 0) {
        this.slideLeft = Math.max(0, this.slideLeft - stepSize)
        this.physics()
        if (s.turn === 'aim') {
          const alive = this.alive()
          if (alive.length <= 1 || alive.every((c) => c.fired)) this.finishAiming()
        }
      }
      if (s.turn === 'aim' && s.left <= 0) this.finishAiming()
      if (s.left > 0) continue
      if (this.checkEnd()) break
      // The final overtime contraction forces a result even when everyone stays still.
      s.half = s.round >= 15 ? 0 : Math.max(1.7, 8 - s.round * 0.49)
      for (const c of this.alive()) {
        if (Math.max(Math.abs(c.x), Math.abs(c.z)) >= s.half) c.out = s.round
        c.vx = c.vz = 0
        c.fired = false
      }
      if (this.checkEnd()) break
      s.round++
      s.turn = 'aim'
      s.left = aimTime
      this.slideLeft = 0
      this.placeItems()
    }
  }
  private physics() {
    const s = this.state,
      dt = stepSize / 1000
    const all = this.alive()
    for (const a of all) {
      if (a.power === 3) {
        for (const b of all) {
          const d = Math.hypot(a.x - b.x, a.z - b.z)
          if (d > 1.6 && d < 5) {
            b.vx += ((a.x - b.x) * dt * 9) / d
            b.vz += ((a.z - b.z) * dt * 9) / d
          }
        }
        a.magnetMs -= stepSize
        if (a.magnetMs <= 0) a.power = -1
      }
      a.x += a.vx * dt
      a.z += a.vz * dt
      a.vx *= 0.967
      a.vz *= 0.967
      for (const [x, z, r] of maps[s.map].blocks) {
        if (Math.max(Math.abs(x), Math.abs(z)) + r > s.half) continue
        const d = Math.hypot(a.x - x, a.z - z)
        if (d >= radius + r) continue
        const nx = d ? (a.x - x) / d : 1,
          nz = d ? (a.z - z) / d : 0
        a.x = x + nx * (r + radius)
        a.z = z + nz * (r + radius)
        const speed = Math.min(0, nx * a.vx + nz * a.vz)
        a.vx -= 1.82 * speed * nx
        a.vz -= 1.82 * speed * nz
        if (speed < -1) a.impact++
      }
      const index = s.items.findIndex((item) => Math.hypot(item.x - a.x, item.z - a.z) < 1.02)
      if (index >= 0) {
        a.power = s.items.splice(index, 1)[0].kind
        a.magnetMs = a.power === 3 ? 700 : 0
      }
    }
    for (let i = 0; i < all.length; i++)
      for (let j = i + 1; j < all.length; j++) collide(all[i], all[j])
    for (const a of all) if (Math.max(Math.abs(a.x), Math.abs(a.z)) > s.half) a.out = s.round
  }
}
function collide(a: Chair, b: Chair) {
  const dx = b.x - a.x,
    dz = b.z - a.z,
    d = Math.hypot(dx, dz)
  if (d >= radius * 2) return
  const nx = d ? dx / d : 1,
    nz = d ? dz / d : 0
  const overlap = (radius * 2 - d) / 2
  a.x -= nx * overlap
  a.z -= nz * overlap
  b.x += nx * overlap
  b.z += nz * overlap
  const closing = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz
  if (closing <= 0) return
  const massA = a.power === 4 ? 2 : 1,
    massB = b.power === 4 ? 2 : 1
  const impulse = (2.09 * closing) / (1 / massA + 1 / massB)
  const pushA = a.power === 1 ? 0 : impulse / massA + (b.power === 2 ? 6 : 0)
  const pushB = b.power === 1 ? 0 : impulse / massB + (a.power === 2 ? 6 : 0)
  a.vx -= pushA * nx
  a.vz -= pushA * nz
  b.vx += pushB * nx
  b.vz += pushB * nz
  if (closing > 1) {
    a.impact++
    b.impact++
    for (const c of [a, b]) if ([1, 2, 4].includes(c.power)) c.power = -1
  }
}
