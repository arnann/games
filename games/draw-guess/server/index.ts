import type { GameRules, Match, Player } from '../../../shared/multiplayer/protocol'
import {
  roundsFor,
  settings,
  maxLines,
  validInk,
  type Ink,
  type Round,
  type Action,
} from '../shared/types'
import { deck, type Word } from './words'

const normalize = (text: string) => text.normalize('NFKC').replace(/\s+/g, '').toLowerCase()

export class DrawingMatch implements Match<Round> {
  state: Round
  private words = deck()
  private choices: Word[] = []
  private secret = ''
  private order: { id: string; round: number }[]
  private lines: Ink[] = []
  private base = 0
  private duration: number
  readonly chatLock = '本局请使用猜词区，结算后恢复聊天'
  private guesses = new Map<string, number>()
  constructor(players: Pick<Player, 'id' | 'name'>[], setting: number) {
    this.duration = settings[setting].seconds * 1000
    const rounds = roundsFor(setting, players.length)
    this.order = Array.from({ length: rounds }, (_, i) =>
      players.map(({ id }) => ({ id, round: i + 1 })),
    ).flat()
    this.state = {
      players: players.map(({ id, name }) => ({ id, name, score: 0, gain: 0, solved: false })),
      phase: 'choose',
      painter: '',
      turn: 0,
      round: 1,
      rounds,
      total: this.order.length,
      left: 0,
      category: '',
      answer: '',
      length: 0,
      messages: [],
    }
    this.next()
  }
  viewFor(id: string, previous?: number) {
    const s = this.state
    const revision = this.base + this.lines.length
    const reset = previous === undefined || previous < this.base || previous > revision
    const state = { ...s }
    if (reset || previous !== revision) {
      state.patch = { reset, lines: this.lines.slice(reset ? 0 : previous! - this.base) }
    }
    if (id === s.painter) {
      if (s.phase === 'choose') state.options = this.choices.map((c) => c.word)
      if (s.phase === 'draw') state.answer = this.secret
    }
    return { state, revision }
  }
  private truncate(length: number) {
    // 撤销、清空或新题都会令旧的增量位置失效。
    this.base += this.lines.length + 1
    this.lines.length = length
  }
  private next() {
    const s = this.state
    const next = this.order.shift()
    if (!next) {
      this.finish()
      return
    }
    this.truncate(0)
    this.guesses.clear()
    this.choices = this.words.splice(0, 3)
    this.secret = ''
    s.phase = 'choose'
    s.turn++
    s.round = next.round
    s.painter = next.id
    s.left = 12000
    s.category = ''
    s.length = 0
    s.answer = ''
    s.messages = []
    for (const p of s.players) {
      p.solved = false
      p.gain = 0
    }
  }
  private choose(index: number) {
    const s = this.state
    const card = this.choices[index]
    this.secret = card.word
    s.category = card.category
    s.length = Array.from(card.word).length
    s.phase = 'draw'
    s.left = this.duration
    this.choices = []
  }
  private reveal() {
    const s = this.state
    s.phase = 'reveal'
    s.answer = this.secret
    s.left = 5000
  }
  private finish() {
    this.state.phase = 'end'
    this.state.left = 0
    this.state.answer = this.secret
  }
  private everyoneSolved() {
    return this.state.players.every((p) => p.solved || p.id === this.state.painter)
  }
  input(id: string, data: unknown) {
    const s = this.state
    const a = data as Action & { turn: number }
    const player = s.players.find((p) => p.id === id)
    if (!player || a?.turn !== s.turn) return
    if (
      s.phase === 'choose' &&
      s.painter === id &&
      a.kind === 'choose' &&
      Number.isInteger(a.index) &&
      this.choices[a.index]
    ) {
      this.choose(a.index)
      return
    }
    if (s.phase !== 'draw') return
    if (id === s.painter) {
      if (a.kind === 'clear') this.truncate(0)
      if (a.kind === 'undo' && this.lines.length) {
        let i = this.lines.length - 1
        while (i > 0 && !this.lines[i].start) i--
        this.truncate(i)
      }
      if (a.kind === 'ink' && this.lines.length < maxLines && validInk(a.ink)) {
        const { start, color, size, points } = a.ink
        this.lines.push({ start, color, size, points })
      }
      return
    }
    if (player.solved || a.kind !== 'guess' || typeof a.text !== 'string' || a.text.length > 32)
      return
    const text = a.text.trim()
    const value = normalize(text)
    if (!value) return
    const correct = value === normalize(this.secret)
    if (!correct && this.guesses.has(id) && this.guesses.get(id)! - s.left < 350) return
    this.guesses.set(id, s.left)
    if (correct) {
      player.solved = true
      player.gain = 10 + Math.floor(s.left / 10000)
      player.score += player.gain
      const painter = s.players.find((p) => p.id === s.painter)!
      painter.gain += 5
      painter.score += 5
      s.messages.push({ name: player.name, correct: true, text: '猜对了！ +' + player.gain })
      if (this.everyoneSolved()) this.reveal()
    } else if (!value.includes(normalize(this.secret))) {
      s.messages.push({ name: player.name, text, correct: false })
    }
    if (s.messages.length > 32) s.messages.shift()
  }
  step(ms: number) {
    const s = this.state
    while (ms > 0 && !this.finished()) {
      const used = Math.min(ms, s.left)
      s.left -= used
      ms -= used
      if (s.left > 0) return
      if (s.phase === 'choose') this.choose(0)
      else if (s.phase === 'draw') this.reveal()
      else this.next()
    }
  }
  remove(id: string) {
    if (this.finished()) return
    const s = this.state
    s.players = s.players.filter((p) => p.id !== id)
    this.order = this.order.filter((p) => p.id !== id)
    s.total = s.turn + this.order.length
    if (s.players.length < 2) this.finish()
    else if (id === s.painter && s.phase === 'choose') this.next()
    else if (s.phase === 'draw' && (id === s.painter || this.everyoneSolved())) this.reveal()
  }
  finished() {
    return this.state.phase === 'end'
  }
}
export default {
  min: 2,
  max: 8,
  avatars: 1,
  settings: settings.length,
  create: (players, setting) => new DrawingMatch(players, setting),
} satisfies GameRules
