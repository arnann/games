import type { Match } from '../../../shared/multiplayer/protocol'
export const settings = [
  '经典 · 6 膛',
  '快局 · 3 膛（变体）',
  '续牌 · 6 膛（变体）',
  '续牌快局 · 3 膛（变体）',
]
export const spinMs = 1100
export const faces = ['A', 'K', 'Q', '小王', '大王']
export const rank = (id: number) => (id < 18 ? Math.floor(id / 6) : id - 15)
export const matches = (id: number, target: number) => id >= 18 || rank(id) === target
type Player = { id: string; name: string }
type Seat = Player & { bot: boolean; out: boolean; count: number; remaining: number; calls: number }
export type State = {
  seats: Seat[]
  round: number
  target: number
  revision: number
  left: number
  turn: number
  stage: 'play' | 'reveal' | 'trigger' | 'spin' | 'result' | 'end'
  mode: number
  capacity: number
  previous: { loser: number; risk: number; redealt: boolean } | null
  last: number
  count: number
  hand: number[]
  shown: number[]
  loser: number
  winner: string
  forfeit: boolean
}
type Action = { type: 'play' | 'call' | 'trigger'; cards?: number[]; revision: number }
export function keepHand(mode: number) {
  return mode >= 2
}
export function canContinue(s: State) {
  return keepHand(s.mode) && s.seats.filter((p) => !p.out && p.count > 0).length >= 2
}
export function mustCall(s: State) {
  return s.last >= 0 && s.seats.filter((p) => !p.out && p.count > 0).length === 1
}
function shuffle() {
  const deck = Array.from({ length: 20 }, (_, i) => i)
  for (let i = 19; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[deck[i], deck[j]] = [deck[j], deck[i]]
  }
  return deck
}
export class Tavern implements Match<State> {
  state: State
  private hands: number[][] = []
  private hidden: number[] = []
  // 每席的实弹位置仅由规则实例持有，绝不放进公开状态或座位快照。
  private readonly loaded: number[]
  private elapsed = 0
  constructor(players: Player[], setting = 0, practiceSize = 2) {
    const capacity = setting % 2 ? 3 : 6
    const group =
      players.length === 1
        ? [
            ...players,
            ...['黑猫掌柜', '夜枭先生', '铜帽老鸦']
              .slice(0, practiceSize - 1)
              .map((name, i) => ({ id: 'cpu' + i, name })),
          ]
        : players
    this.loaded = group.map(() => 1 + Math.floor(Math.random() * capacity))
    const seats = group.map(({ id, name }, i) => ({
      id,
      name,
      bot: i >= players.length,
      out: false,
      count: 0,
      remaining: capacity,
      calls: 0,
    }))
    this.state = {
      seats,
      capacity,
      mode: setting,
      previous: null,
      round: 0,
      target: 0,
      revision: 0,
      left: 0,
      turn: 0,
      stage: 'play',
      last: -1,
      count: 0,
      hand: [],
      shown: [],
      loser: -1,
      winner: '',
      forfeit: false,
    }
    this.deal(Math.floor(Math.random() * seats.length))
  }
  private deal(first: number) {
    const s = this.state,
      deck = shuffle()
    s.round++
    s.target = Math.floor(Math.random() * 3)
    this.hands = s.seats.map((p) => {
      p.count = p.out ? 0 : 5
      return deck.splice(0, p.count).sort((a, b) => a - b)
    })
    this.open(first)
  }
  private open(first: number) {
    const s = this.state
    s.loser = -1
    s.last = -1
    s.count = 0
    this.hidden = []
    s.shown = []
    s.turn = first
    this.transition('play', 20000)
  }
  private transition(stage: State['stage'], ms: number) {
    this.elapsed = 0
    this.state.stage = stage
    this.state.left = ms
    this.state.revision++
  }
  private next(from: number, needHand: boolean) {
    const seats = this.state.seats
    for (let offset = 1; offset <= seats.length; offset++) {
      const i = (from + offset) % seats.length
      if (!seats[i].out && (!needHand || seats[i].count > 0)) return i
    }
    throw Error('没有可行动的玩家')
  }
  viewFor(id: string) {
    const s = this.state,
      index = s.seats.findIndex((p) => p.id === id)
    return {
      revision: s.revision,
      state: {
        ...s,
        seats: s.seats.map((p) => ({ ...p })),
        hand: [...(this.hands[index] ?? [])],
        shown: index === s.last && index >= 0 ? [...this.hidden] : [...s.shown],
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
    const p = this.state.seats.find((p) => p.id === id)
    if (p) p.bot = true
  }
  input(id: string, data: unknown) {
    const s = this.state,
      a = data as Partial<Action> | null
    if (!a || a.revision !== s.revision) return
    if (s.stage === 'trigger') {
      const loser = s.seats[s.loser]
      if (a.type === 'trigger' && !loser.bot && loser.id === id) this.transition('spin', spinMs)
      return
    }
    const player = s.seats[s.turn]
    if (s.stage !== 'play' || player.bot || player.id !== id) return
    if (a.type === 'call' && s.last >= 0) return this.call()
    const cards = a.cards
    if (
      a.type !== 'play' ||
      mustCall(s) ||
      !Array.isArray(cards) ||
      cards.length < 1 ||
      cards.length > 3 ||
      new Set(cards).size !== cards.length ||
      cards.some((c) => !this.hands[s.turn].includes(c))
    )
      return
    this.play(cards)
  }
  private play(cards: number[]) {
    const s = this.state
    this.hidden = [...cards]
    this.hands[s.turn] = this.hands[s.turn].filter((c) => !cards.includes(c))
    s.last = s.turn
    s.count = cards.length
    s.seats[s.turn].count -= cards.length
    s.turn = this.next(s.turn, true)
    // 仅余一家有手牌时给出短暂读牌时间，然后自动质疑。
    this.transition('play', mustCall(s) ? 1600 : 20000)
  }
  private call() {
    const s = this.state
    s.shown = [...this.hidden]
    const lie = this.hidden.some((c) => !matches(c, s.target))
    s.loser = lie ? s.last : s.turn
    if (lie) s.seats[s.turn].calls++
    this.transition('reveal', 2100)
  }
  private resolveShot() {
    const s = this.state,
      loser = s.seats[s.loser]
    const risk = loser.remaining
    if (s.capacity - risk + 1 === this.loaded[s.loser]) {
      loser.out = true
      loser.count = 0
      this.hands[s.loser] = []
    } else loser.remaining--
    s.previous = {
      loser: s.loser,
      risk,
      redealt: !canContinue(s) && s.seats.filter((p) => !p.out).length > 1,
    }
    this.transition('result', 3400)
  }
  private advance() {
    const s = this.state,
      alive = s.seats.filter((p) => !p.out)
    if (alive.length === 1) {
      s.winner = alive[0].id
      this.transition('end', 0)
    } else if (canContinue(s)) {
      const loser = s.seats[s.loser]
      this.open(!loser.out && loser.count ? s.loser : this.next(s.loser, true))
    } else this.deal(s.seats[s.loser].out ? this.next(s.loser, false) : s.loser)
  }
  private auto() {
    const s = this.state,
      hand = this.hands[s.turn]
    // 决策只参考公开的声明、余牌和自己的手牌。
    const good = hand.filter((c) => matches(c, s.target))
    const doubt = 0.06 + 0.13 * (s.count - 1) + good.length * 0.06 + (good.length === 0 ? 0.18 : 0)
    if (mustCall(s) || (s.last >= 0 && Math.random() < doubt)) return this.call()
    const bad = hand.filter((c) => !matches(c, s.target))
    const cards = good.slice(0, Math.random() < 0.5 ? 2 : 3)
    if (bad.length && cards.length < 3 && (!cards.length || Math.random() < 0.34))
      cards.push(...bad.slice(0, cards.length ? 1 : Math.random() < 0.6 ? 1 : 2))
    this.play(cards)
  }
  step(ms: number) {
    if (this.finished()) return
    const s = this.state
    this.elapsed += ms
    s.left = Math.max(0, s.left - ms)
    if (s.stage === 'play') {
      if (!s.left || (s.seats[s.turn].bot && this.elapsed >= 1600)) this.auto()
    } else if (s.stage === 'trigger') {
      if (!s.left || (s.seats[s.loser].bot && this.elapsed >= 1300)) this.transition('spin', spinMs)
    } else if (!s.left) {
      if (s.stage === 'reveal') this.transition('trigger', 7000)
      else if (s.stage === 'spin') this.resolveShot()
      else if (s.stage === 'result') this.advance()
    }
  }
}
