import type { Match } from '../../../shared/multiplayer/protocol'
export const settings = ['标准 · 12 回合', '闪电 · 8 回合']
export const rune = {
  spark: 0,
  bolt: 1,
  drain: 2,
  pierce: 3,
  storm: 4,
  shield: 5,
  heal: 6,
  charge: 7,
} as const
export const cards = [
  { name: '星火', cost: 0, power: 3, desc: '对目标造成 3 点伤害', color: '#ff9575', symbol: '✦' },
  { name: '雷矛', cost: 3, power: 7, desc: '对目标造成 7 点伤害', color: '#ffcd6b', symbol: 'ϟ' },
  {
    name: '汲血',
    cost: 2,
    power: 4,
    desc: '造成 4 点伤害，吸取至多 3 点',
    color: '#ff739b',
    symbol: '♢',
  },
  {
    name: '虚刃',
    cost: 2,
    power: 4,
    desc: '穿透护盾，造成 4 点伤害',
    color: '#d59aff',
    symbol: '✧',
  },
  {
    name: '风暴',
    cost: 3,
    power: 0,
    desc: '对每个对手造成 5 点伤害',
    color: '#89c9ff',
    symbol: '✺',
  },
  {
    name: '镜盾',
    cost: 1,
    power: 0,
    desc: '抵挡所有普通伤害，各反击 3 点',
    color: '#7cffe4',
    symbol: '⬡',
  },
  {
    name: '春雨',
    cost: 2,
    power: 0,
    desc: '恢复 5 点生命，上限 20',
    color: '#8bee98',
    symbol: '❧',
  },
  { name: '蓄力', cost: 0, power: 0, desc: '额外获得 2 点能量', color: '#ffe4a8', symbol: '✴' },
]
type Seat = {
  id: string
  name: string
  hp: number
  energy: number
  locked: boolean
  left: boolean
  last: string
  delta: number
}
type Play = { card: number; target: string }
export type State = {
  seats: Seat[]
  left: number
  round: number
  limit: number
  hand: number[]
  winner: string
  forfeit: boolean
}
const pick = <T>(list: T[]) => list[Math.floor(Math.random() * list.length)]
const draw = (hand: number[]) =>
  pick(cards.map((_, i) => i).filter((i) => i !== rune.charge && !hand.includes(i)))
export class Clash implements Match<State> {
  state: State
  private hands = new Map<string, number[]>()
  private plays = new Map<string, Play>()
  private duration: number
  constructor(players: { id: string; name: string }[], setting = 0) {
    this.duration = setting === 1 ? 15000 : 30000
    const seats = players.map(({ id, name }) => {
      const hand: number[] = [rune.spark, rune.shield]
      while (hand.length < 5) hand.push(draw(hand))
      this.hands.set(id, hand)
      return { id, name, hp: 20, energy: 2, locked: false, left: false, last: '', delta: 0 }
    })
    this.state = {
      seats,
      left: this.duration,
      limit: setting === 1 ? 8 : 12,
      round: 1,
      hand: [],
      winner: '',
      forfeit: false,
    }
  }
  viewFor(id: string) {
    return {
      revision: this.state.round,
      state: {
        ...this.state,
        seats: this.state.seats.map((p) => ({ ...p })),
        hand: [...(this.hands.get(id) ?? [])],
      },
    }
  }
  finished() {
    return !!this.state.winner
  }
  rename(id: string, name: string) {
    const p = this.state.seats.find((p) => p.id === id)
    if (p) p.name = name
  }
  remove(id: string) {
    const s = this.state,
      p = s.seats.find((o) => o.id === id)
    if (!p || this.finished()) return
    p.left = true
    p.hp = 0
    this.plays.delete(id)
    for (const [who, play] of this.plays)
      if (play.target === id) {
        this.plays.delete(who)
        s.seats.find((o) => o.id === who)!.locked = false
      }
    if (this.alive().length === 1) {
      s.winner = this.alive()[0].id
      s.forfeit = true
    } else if (!this.alive().length) s.winner = 'draw'
  }
  private alive() {
    return this.state.seats.filter((o) => o.hp > 0)
  }
  input(id: string, data: unknown) {
    const p = this.alive().find((o) => o.id === id)
    const a = data as (Partial<Play> & { round?: number }) | null
    if (
      !a ||
      this.finished() ||
      !p ||
      p.locked ||
      a.round !== this.state.round ||
      typeof a.card !== 'number'
    )
      return
    if (a.card !== rune.charge && !this.hands.get(id)!.includes(a.card)) return
    const card = cards[a.card]
    if (card.cost > p.energy) return
    const target = this.alive().find((o) => o.id === a.target && o !== p)
    if (card.power && !target) return
    this.plays.set(id, { card: a.card, target: card.power ? target!.id : '' })
    p.locked = true
  }
  private autoPlay(p: Seat) {
    const available = this.hands
      .get(p.id)!
      .filter((i) => cards[i].cost <= p.energy && (i !== rune.heal || p.hp <= 16))
    const opponents = this.alive().filter((o) => o !== p)
    const card = available.length ? pick(available) : rune.charge
    this.plays.set(p.id, { card, target: cards[card].power ? pick(opponents).id : '' })
  }
  step(ms: number) {
    if (this.finished()) return
    const s = this.state,
      alive = this.alive()
    s.left = Math.max(0, s.left - ms)
    if (s.left && alive.some((p) => p.id !== 'cpu' && !p.locked)) return
    for (const p of alive) {
      if (!this.plays.has(p.id)) this.autoPlay(p)
      p.delta = 0
    }
    // 所有行动按回合初的存活名单计算，最后一起扣血，避免先手优势。
    for (const p of alive) {
      const { card: i, target } = this.plays.get(p.id)!
      const card = cards[i]
      p.last =
        card.name + (target ? ' → ' + (s.seats.findIndex((o) => o.id === target) + 1) + ' 号' : '')
      if (i === rune.heal) p.delta += 5
      for (const o of alive) {
        if (o === p || (i !== rune.storm && target !== o.id)) continue
        if (this.plays.get(o.id)!.card === rune.shield && i !== rune.pierce) p.delta -= 3
        else {
          const damage = i === rune.storm ? 5 : card.power
          o.delta -= damage
          if (i === rune.drain) p.delta += Math.min(3, o.hp)
        }
      }
      p.energy = Math.min(6, p.energy - card.cost + (i === rune.charge ? 3 : 1))
      const hand = this.hands.get(p.id)!
      if (i !== rune.charge) hand[hand.indexOf(i)] = draw(hand)
      p.locked = false
    }
    for (const p of alive) {
      const next = Math.max(0, Math.min(20, p.hp + p.delta))
      p.delta = next - p.hp
      p.hp = next
    }
    this.plays.clear()
    const survivors = this.alive().sort((a, b) => b.hp - a.hp)
    if (survivors.length <= 1 || s.round === s.limit) {
      s.winner =
        !survivors.length || survivors[0].hp === survivors[1]?.hp ? 'draw' : survivors[0].id
    } else {
      s.round++
      s.left = this.duration
    }
  }
}
