import type { Match } from '../../../shared/multiplayer/protocol'
import { beats, choices, identify, rank, sortHand, type Play } from './cards'
export const settings = ['经典 · 每手 30 秒', '快局 · 每手 15 秒']
type Player = { id: string; name: string }
type Seat = Player & {
  bot: boolean
  auto: boolean
  count: number
  bid: number
  plays: number
  passed: boolean
  score: number
}
export type State = {
  seats: Seat[]
  turn: number
  revision: number
  left: number
  deal: number
  stage: 'bid' | 'play' | 'end'
  bid: number
  landlord: number
  bottom: number[]
  hand: number[]
  previous?: Play
  leader: number
  multiplier: number
  spring: string
  winner: string
  forfeit: boolean
  remaining: number[][]
}
type Action = {
  revision: number
  type: 'bid' | 'play' | 'pass' | 'auto'
  bid?: number
  cards?: number[]
  active?: boolean
}
function shuffle() {
  const deck = Array.from({ length: 54 }, (_, i) => i)
  for (let i = 53; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[deck[i], deck[j]] = [deck[j], deck[i]]
  }
  return deck
}
export class Landlords implements Match<State> {
  state: State
  private hands: number[][] = []
  private kitty: number[] = []
  private duration: number
  private elapsed = 0
  constructor(players: Player[], setting = 0) {
    const seats: Seat[] = players.map(({ id, name }) => ({
      id,
      name,
      bot: false,
      auto: false,
      count: 17,
      bid: -1,
      plays: 0,
      passed: false,
      score: 0,
    }))
    while (seats.length < 3)
      seats.push({
        ...seats[0],
        id: 'cpu' + seats.length,
        name: seats.length === 1 ? '阿橘' : '豆包',
        bot: true,
      })
    this.duration = setting === 1 ? 15000 : 30000
    this.state = {
      seats,
      turn: 0,
      revision: 0,
      left: 0,
      deal: 0,
      stage: 'bid',
      bid: 0,
      landlord: -1,
      bottom: [],
      hand: [],
      leader: -1,
      multiplier: 1,
      spring: '',
      winner: '',
      forfeit: false,
      remaining: [],
    }
    this.deal()
  }
  private deal() {
    const deck = shuffle(),
      s = this.state
    s.deal++
    s.bid = 0
    s.landlord = -1
    for (const p of s.seats) p.bid = -1
    this.hands = s.seats.map((_, i) => sortHand(deck.slice(17 * i, 17 * (i + 1))))
    this.kitty = deck.slice(51)
    this.next(Math.floor(Math.random() * 3))
  }
  private next(index: number) {
    const s = this.state
    s.turn = index
    s.left = this.duration
    s.revision++
    this.elapsed = 0
  }
  viewFor(id: string) {
    const s = this.state,
      index = s.seats.findIndex((p) => p.id === id)
    return {
      revision: s.revision,
      state: { ...s, seats: s.seats.map((p) => ({ ...p })), hand: [...(this.hands[index] ?? [])] },
    }
  }
  rename(id: string, name: string) {
    const seat = this.state.seats.find((p) => p.id === id)
    if (seat) seat.name = name
  }
  remove(id: string) {
    const seat = this.state.seats.find((p) => p.id === id)
    if (seat) seat.bot = true
  }
  finished() {
    return !!this.state.winner
  }
  input(id: string, data: unknown) {
    const s = this.state,
      p = s.seats.find((o) => o.id === id)
    const action = data as Partial<Action> | null
    if (!p || p.bot || this.finished() || !action || action.revision !== s.revision) return
    if (action.type === 'auto' && typeof action.active === 'boolean') {
      if (p.auto !== action.active && p === s.seats[s.turn]) this.elapsed = 0
      p.auto = action.active
      return
    }
    if (p !== s.seats[s.turn] || p.auto) return
    if (s.stage === 'bid') {
      const bid = action.bid
      if (
        action.type === 'bid' &&
        typeof bid === 'number' &&
        Number.isInteger(bid) &&
        (bid === 0 || (bid > s.bid && bid <= 3))
      )
        this.call(bid)
      return
    }
    if (action.type === 'pass' && s.previous) this.pass()
    if (action.type !== 'play' || !Array.isArray(action.cards)) return
    const move = identify(action.cards)
    if (move && beats(move, s.previous) && move.cards.every((c) => this.hands[s.turn].includes(c)))
      this.play(move)
  }
  private call(value: number) {
    const s = this.state
    s.seats[s.turn].bid = value
    if (value) {
      s.landlord = s.turn
      s.bid = value
    }
    if (value === 3 || s.seats.every((p) => p.bid >= 0)) {
      if (s.landlord === -1) return this.deal()
      s.stage = 'play'
      s.bottom = this.kitty
      const hand = this.hands[s.landlord]
      hand.push(...this.kitty)
      sortHand(hand)
      s.seats[s.landlord].count = hand.length
      this.next(s.landlord)
    } else this.next((s.turn + 1) % 3)
  }
  private pass() {
    const s = this.state
    s.seats[s.turn].passed = true
    this.next((s.turn + 1) % 3)
    if (s.turn === s.leader) {
      s.previous = undefined
      for (const p of s.seats) p.passed = false
    }
  }
  private play(move: Play) {
    const s = this.state,
      p = s.seats[s.turn]
    this.hands[s.turn] = this.hands[s.turn].filter((c) => !move.cards.includes(c))
    p.count = this.hands[s.turn].length
    p.plays++
    for (const seat of s.seats) seat.passed = false
    s.leader = s.turn
    s.previous = move
    if (move.kind === '炸弹' || move.kind === '王炸') s.multiplier *= 2
    if (p.count === 0) return this.settle()
    this.next((s.turn + 1) % 3)
  }
  private settle() {
    const s = this.state,
      won = s.turn === s.landlord
    s.winner = won ? '地主' : '农民'
    s.stage = 'end'
    s.remaining = this.hands.map((hand) => [...hand])
    if (won && s.seats.every((p, i) => i === s.landlord || !p.plays)) s.spring = '春天'
    if (!won && s.seats[s.landlord].plays === 1) s.spring = '反春'
    if (s.spring) s.multiplier *= 2
    const base = s.bid * s.multiplier * (won ? 1 : -1)
    s.seats.forEach((p, i) => (p.score = base * (i === s.landlord ? 2 : -1)))
    s.revision++
  }
  private chooseBid(hand: number[]) {
    const s = this.state
    let power = 0
    for (const card of hand) {
      const r = rank(card)
      if (r >= 11) power += [1, 2, 3, 4][r - 11]
    }
    for (let i = 0; i <= 12; i++) if (hand.filter((c) => rank(c) === i).length === 4) power += 5
    const bid = power >= 13 ? 3 : power >= 10 ? 2 : power >= 7 ? 1 : 0
    return bid > s.bid ? bid : 0
  }
  private computer() {
    const s = this.state,
      hand = this.hands[s.turn]
    if (s.stage === 'bid') return this.call(this.chooseBid(hand))
    const moves = choices(hand, s.previous)
    let best = moves[0]
    if (!best) return this.pass()
    if (best.cards.length !== hand.length) {
      const ally = s.turn !== s.landlord && s.leader !== s.landlord
      if (
        s.previous &&
        ally &&
        (s.seats[s.leader].count <= 2 ||
          s.previous.high >= 9 ||
          best.high >= 12 ||
          best.kind === '炸弹' ||
          best.kind === '王炸')
      )
        return this.pass()
      const next = (s.turn + 1) % 3
      const rival = next === s.landlord || s.turn === s.landlord
      if (rival && s.seats[next].count === 1 && best.kind === '单张') {
        const nonSingle = moves.find(
          (m) => m.kind !== '单张' && m.kind !== '炸弹' && m.kind !== '王炸',
        )
        best =
          nonSingle ?? moves.filter((m) => m.kind === '单张').sort((a, b) => b.high - a.high)[0]
      }
    }
    this.play(best)
  }
  step(ms: number) {
    if (this.finished()) return
    const s = this.state,
      p = s.seats[s.turn]
    this.elapsed += ms
    s.left = Math.max(0, s.left - ms)
    if (!s.left || ((p.auto || p.bot) && this.elapsed >= 900)) this.computer()
  }
}
