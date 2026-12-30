import type { Match } from '../../../shared/multiplayer/protocol'
export const settings = ['经典 · 每人 6 支签', '快局 · 每人 3 支签']
export const faces = ['A', 'K', 'Q', '小王', '大王']
export const rank = (id: number) => (id < 18 ? Math.floor(id / 6) : id - 15)
export const matches = (id: number, target: number) => id >= 18 || rank(id) === target
type Player = { id: string; name: string }
type Seat = Player & { bot: boolean; out: boolean; count: number; sticks: number; calls: number }
export type State = {
  seats: Seat[]
  round: number
  target: number
  revision: number
  left: number
  turn: number
  stage: 'play' | 'reveal' | 'end'
  last: number
  count: number
  hand: number[]
  shown: number[]
  loser: number
  winner: string
  forfeit: boolean
}
type Action = { type: 'play' | 'call'; cards?: number[]; revision: number }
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
  private elapsed = 0
  constructor(players: Player[], setting = 0) {
    const group = players.length === 1 ? [...players, { id: 'cpu', name: '黑猫掌柜' }] : players
    const seats = group.map(({ id, name }, i) => ({
      id,
      name,
      bot: i >= players.length,
      out: false,
      count: 0,
      sticks: setting === 1 ? 3 : 6,
      calls: 0,
    }))
    this.state = {
      seats,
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
    s.loser = -1
    s.last = -1
    s.count = 0
    this.hidden = []
    s.shown = []
    this.hands = s.seats.map((p) => {
      p.count = p.out ? 0 : 5
      return deck.splice(0, p.count).sort((a, b) => a - b)
    })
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
    const player = s.seats[s.turn]
    if (!a || s.stage !== 'play' || a.revision !== s.revision || player.bot || player.id !== id)
      return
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
    this.transition('play', 20000)
  }
  private call() {
    const s = this.state
    s.shown = [...this.hidden]
    const lie = this.hidden.some((c) => !matches(c, s.target))
    s.loser = lie ? s.last : s.turn
    if (lie) s.seats[s.turn].calls++
    const loser = s.seats[s.loser]
    // 每人独立一筒，仅有一支黑签。安全签抽完不放回。
    if (Math.floor(Math.random() * loser.sticks) === 0) loser.out = true
    else loser.sticks--
    this.transition('reveal', 4000)
  }
  private advance() {
    const s = this.state,
      alive = s.seats.filter((p) => !p.out)
    if (alive.length === 1) {
      s.winner = alive[0].id
      this.transition('end', 0)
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
    if (s.stage === 'reveal') {
      if (!s.left) this.advance()
    } else if (!s.left || (s.seats[s.turn].bot && this.elapsed >= 1600)) this.auto()
  }
}
