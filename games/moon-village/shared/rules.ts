import type { Match } from '../../../shared/multiplayer/protocol'
export const settings = ['标准 · 讨论 90 秒', '速推 · 讨论 40 秒']
export const roles = {
  狼人: '给一人留下假狼迹。隐藏身份，让村民投错人。',
  预言家: '查明一人的真实身份。引导大家投出狼人。',
  巡夜人: '检查一人的狼迹。狼人和被嫁祸者都有狼迹。',
  村民: '守望一户，得知此人是否被嫁祸。被嫁祸者一定是好人。',
}
type Role = keyof typeof roles
type Seat = { id: string; name: string; bot: boolean; ready: boolean; claim: string }
type Phase = '夜幕' | '讨论' | '投票' | '加赛' | '揭晓'
export type State = {
  seats: Seat[]
  phase: Phase
  left: number
  winner: string
  forfeit: boolean
  role?: Role
  report: string
  candidates: string[]
  reveal: { role: Role; vote: number }[]
  reason: string
}
const pick = <T>(items: T[]) => items[Math.floor(Math.random() * items.length)]
export class Village implements Match<State> {
  state: State
  private roles = new Map<string, Role>()
  private actions = new Map<string, string>()
  private votes = new Map<string, string>()
  private wolf: string
  private discussion: number
  constructor(players: { id: string; name: string }[], setting = 0) {
    const seats: Seat[] = players.map(({ id, name }) => ({
      id,
      name,
      bot: false,
      ready: false,
      claim: '',
    }))
    while (seats.length < 4)
      seats.push({
        id: 'cpu' + seats.length,
        name: ['阿榛', '松果', '青禾', '白桦'][seats.length],
        ready: false,
        bot: true,
        claim: '',
      })
    const deck: Role[] = ['狼人', '预言家', '巡夜人', ...Array(seats.length - 3).fill('村民')]
    for (const p of seats)
      this.roles.set(p.id, deck.splice(Math.floor(Math.random() * deck.length), 1)[0])
    this.wolf = seats.find((p) => this.roles.get(p.id) === '狼人')!.id
    this.discussion = setting === 1 ? 40000 : 90000
    this.state = {
      seats,
      phase: '夜幕',
      left: 30000,
      winner: '',
      forfeit: false,
      report: '',
      candidates: [],
      reveal: [],
      reason: '',
    }
  }
  get chatLock() {
    return this.state.phase === '夜幕' ? '夜间请保持安静，天亮后可聊天' : ''
  }
  private number(id: string) {
    return this.state.seats.findIndex((p) => p.id === id) + 1
  }
  private clue(id: string) {
    const target = this.actions.get(id)!
    const framed = target === this.actions.get(this.wolf)
    const label = this.number(target) + ' 号'
    switch (this.roles.get(id)) {
      case '狼人':
        return { text: '你嫁祸了 ' + label + '，你和对方都有狼迹。', suspect: true }
      case '预言家':
        return {
          text: label + '的身份是' + this.roles.get(target) + '。',
          suspect: target === this.wolf,
        }
      case '巡夜人':
        return {
          text:
            label +
            (framed || target === this.wolf ? ' 有狼迹，可能被嫁祸。' : ' 没有狼迹，一定是好人。'),
          suspect: framed || target === this.wolf,
        }
      default:
        return {
          text: label + (framed ? ' 被嫁祸了，一定是好人。' : ' 没被嫁祸，身份未知。'),
          suspect: framed ? false : undefined,
        }
    }
  }
  viewFor(id: string) {
    const s = this.state
    return {
      revision: 0,
      state: {
        ...s,
        seats: s.seats.map((p) => ({ ...p })),
        role: this.roles.get(id),
        report: s.phase !== '夜幕' && this.actions.has(id) ? this.clue(id).text : '',
      },
    }
  }
  finished() {
    return !!this.state.winner
  }
  remove(id: string) {
    const seat = this.state.seats.find((p) => p.id === id)
    if (seat) seat.bot = true
  }
  input(id: string, data: unknown) {
    const s = this.state,
      p = s.seats.find((p) => p.id === id)
    const a = data as { phase?: string; target?: string; action?: string } | null
    if (!a || this.finished() || a.phase !== s.phase || !p || p.ready || p.bot) return
    if (s.phase === '讨论' && a.action === 'ready') {
      p.ready = true
      return
    }
    const t = s.seats.find((o) => o.id === a.target && o !== p)
    if (!t) return
    if (s.phase === '讨论') {
      if (a.action === 'suspect' || a.action === 'trust')
        p.claim = (a.action === 'suspect' ? '怀疑 ' : '相信 ') + this.number(t.id) + ' 号'
      return
    }
    if (a.action !== 'lock') return
    if (s.phase === '夜幕') this.actions.set(id, t.id)
    else {
      if (!s.candidates.includes(t.id)) return
      this.votes.set(id, t.id)
    }
    p.ready = true
  }
  private autoVote(p: Seat) {
    const s = this.state,
      clue = this.clue(p.id)
    const scores = s.seats
      .filter((o) => o !== p && s.candidates.includes(o.id))
      .map((o) => {
        const n = this.number(o.id) + ' 号'
        let score = Math.random()
        for (const speaker of s.seats) {
          if (speaker.claim === '怀疑 ' + n) score += 1
          if (speaker.claim === '相信 ' + n) score -= 0.7
        }
        if (o.id === this.actions.get(p.id) && clue.suspect !== undefined)
          score += clue.suspect ? (this.roles.get(p.id) === '预言家' ? 10 : 1.5) : -10
        return { score, id: o.id }
      })
    return scores.sort((a, b) => b.score - a.score)[0].id
  }
  step(ms: number) {
    if (this.finished()) return
    const s = this.state
    s.left = Math.max(0, s.left - ms)
    if (s.left && s.seats.some((p) => !p.bot && !p.ready)) return
    for (const p of s.seats) p.ready = false
    if (s.phase === '夜幕') {
      for (const p of s.seats)
        if (!this.actions.has(p.id)) this.actions.set(p.id, pick(s.seats.filter((o) => o !== p)).id)
      s.phase = '讨论'
      s.left = this.discussion
      for (const p of s.seats)
        if (p.bot) {
          const suspect = this.clue(p.id).suspect
          p.claim =
            suspect === undefined
              ? '暂无线索'
              : (suspect ? '怀疑 ' : '相信 ') + this.number(this.actions.get(p.id)!) + ' 号'
        }
    } else if (s.phase === '讨论') {
      s.phase = '投票'
      s.candidates = s.seats.map((p) => p.id)
      s.left = 30000
    } else {
      for (const p of s.seats) if (!this.votes.has(p.id)) this.votes.set(p.id, this.autoVote(p))
      const tally = s.candidates
        .map((id) => ({ id, count: [...this.votes.values()].filter((v) => v === id).length }))
        .sort((a, b) => b.count - a.count)
      const top = tally.filter((t) => t.count === tally[0].count)
      if (top.length > 1 && s.phase === '投票') {
        s.phase = '加赛'
        s.left = 20000
        s.candidates = top.map((t) => t.id)
        this.votes.clear()
        return
      }
      const caught = top.length === 1 && top[0].id === this.wolf
      s.winner = caught ? '好人' : '狼人'
      s.reason =
        top.length === 1
          ? this.number(top[0].id) + ' 号以 ' + top[0].count + ' 票出局'
          : '加赛仍然平票，狼人逃脱'
      s.phase = '揭晓'
      s.reveal = s.seats.map((p) => ({
        role: this.roles.get(p.id)!,
        vote: this.number(this.votes.get(p.id)!),
      }))
    }
  }
}
