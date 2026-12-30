// 0–51 按 3 至 2 分组，52、53 为小王和大王。
export const faces = [
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  '10',
  'J',
  'Q',
  'K',
  'A',
  '2',
  '小王',
  '大王',
]
export const suits = ['♠', '♥', '♣', '♦']
export const rank = (id: number) => (id < 52 ? Math.floor(id / 4) : id - 39)
export const label = (id: number) => faces[rank(id)] + (id < 52 ? suits[id % 4] : '')
export const sortHand = (hand: number[]) => hand.sort((a, b) => b - a)
export type Kind =
  | '单张'
  | '对子'
  | '三张'
  | '三带一'
  | '三带二'
  | '顺子'
  | '连对'
  | '飞机'
  | '飞机带单'
  | '飞机带对'
  | '四带二'
  | '四带两对'
  | '炸弹'
  | '王炸'
export type Play = { kind: Kind; high: number; cards: number[] }

function group(cards: number[]) {
  const rows = faces.map(() => [] as number[])
  for (const id of cards) rows[rank(id)].push(id)
  return rows
}

export function identify(cards: number[]): Play | undefined {
  const n = cards.length
  if (
    !n ||
    n > 20 ||
    new Set(cards).size !== n ||
    cards.some((id) => !Number.isInteger(id) || id < 0 || id >= 54)
  )
    return
  const rows = group(cards)
  const ranks = rows.map((_, i) => i).filter((i) => rows[i].length)
  const ofSize = (size: number) => ranks.filter((i) => rows[i].length === size)
  const run = (keys: number[]) => keys.at(-1)! <= 11 && keys.at(-1)! - keys[0] + 1 === keys.length
  function play(kind: Kind, high = ranks.at(-1)!): Play {
    return { kind, high, cards: sortHand([...cards]) }
  }
  if (ranks.length === 1) return play((['单张', '对子', '三张', '炸弹'] as const)[n - 1])
  if (n === 2 && ranks[0] === 13) return play('王炸')
  if (n >= 5 && n === ranks.length && run(ranks)) return play('顺子')
  const pairs = ofSize(2),
    triples = ofSize(3),
    quads = ofSize(4)
  if (pairs.length >= 3 && pairs.length * 2 === n && run(pairs)) return play('连对')
  if (quads.length === 1) {
    if (n === 6) return play('四带二', quads[0])
    if (n === 8 && pairs.length === 2) return play('四带两对', quads[0])
  }
  if (triples.length === 1) {
    if (n === 4) return play('三带一', triples[0])
    if (n === 5 && pairs.length === 1) return play('三带二', triples[0])
  }
  // 飞机的翅膀不能与机身同点。单翅可拆对子，不可带三张或四张同点牌。
  if (triples.length >= 2 && run(triples) && !quads.length) {
    const high = triples.at(-1)!
    if (n === triples.length * 3) return play('飞机', high)
    if (n === triples.length * 4) return play('飞机带单', high)
    if (n === triples.length * 5 && pairs.length === triples.length) return play('飞机带对', high)
  }
}

export function beats(move: Play, previous?: Play) {
  if (!previous) return true
  if (move.kind === previous.kind)
    return move.cards.length === previous.cards.length && move.high > previous.high
  return move.kind === '王炸' || (move.kind === '炸弹' && previous.kind !== '王炸')
}

// 按主体点数和长度枚举，花色等价。每种主体优先用小的散牌作附件。
export function choices(hand: number[], previous?: Play) {
  const rows = group(hand)
  const result: Play[] = []
  function add(cards: number[]) {
    const move = identify(cards)
    if (move && beats(move, previous)) result.push(move)
  }
  const singles = rows.map((_, i) => i).filter((i) => rows[i].length)
  const fillers = singles.slice().sort((a, b) => rows[a].length - rows[b].length || a - b)
  function wings(keys: number[], body: number[], count: number) {
    const others = fillers.filter((i) => !keys.includes(i))
    const loose = others.flatMap((i) => rows[i].slice(0, 2)).slice(0, count)
    if (loose.length === count) add([...body, ...loose])
    const paired = others.filter((i) => rows[i].length >= 2).slice(0, count)
    if (paired.length === count) add([...body, ...paired.flatMap((i) => rows[i].slice(0, 2))])
  }
  for (const i of singles) {
    for (let size = 1; size <= rows[i].length; size++) {
      const body = rows[i].slice(0, size)
      add(body)
      if (size === 3 || size === 4) wings([i], body, size === 3 ? 1 : 2)
    }
    for (const size of [1, 2, 3]) {
      const keys: number[] = [],
        body: number[] = []
      for (let j = i; j <= 11 && rows[j].length >= size; j++) {
        keys.push(j)
        body.push(...rows[j].slice(0, size))
        if (keys.length < [0, 5, 3, 2][size]) continue
        add(body)
        if (size === 3) wings(keys, body, keys.length)
      }
    }
  }
  if (rows[13].length && rows[14].length) add([52, 53])
  function cost(move: Play) {
    if (move.cards.length === hand.length) return -1000
    const used = group(move.cards)
    let value = move.high - move.cards.length * 3
    if (move.kind === '炸弹' || move.kind === '王炸') value += 100
    for (const i of singles) {
      if (!used[i].length) continue
      if (used[i].length < rows[i].length) value += rows[i].length === 4 ? 65 : 5
      if (i >= 13 && rows[13].length && rows[14].length) value += 30
      if (i >= 12 && move.high < i) value += 9
    }
    return value
  }
  return result.sort((a, b) => cost(a) - cost(b))
}
