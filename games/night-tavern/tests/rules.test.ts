import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Tavern, rank, matches, mustCall } from '../shared/rules'
const players = ['甲', '乙', '丙', '丁'].map((id) => ({ id, name: id }))
function table(count = 2, mode = 0) {
  const game = new Tavern(players.slice(0, count), mode)
  const s = game.state
  const view = (i: number) => game.viewFor(s.seats[i].id).state
  const send = (type: string, cards: number[] = []) =>
    game.input(s.seats[s.turn].id, { type, cards, revision: s.revision })
  return { game, s, view, send }
}
test('20 张牌无重复，指定点数和两张王都能当真牌', () => {
  const { s, view } = table(4)
  const deck = s.seats.flatMap((_, i) => view(i).hand)
  assert.equal(new Set(deck).size, 20)
  assert.deepEqual(
    [0, 1, 2, 3, 4].map((r) => deck.filter((c) => rank(c) === r).length),
    [6, 6, 6, 1, 1],
  )
  for (const r of [0, 1, 2]) {
    assert.equal(deck.filter((c) => matches(c, r)).length, 8)
    assert.ok(matches(18, r) && matches(19, r))
  }
  assert.deepEqual(s.hand, [])
})
test('跟牌后只能质疑最新一手，翻牌前仅本人能见暗牌', () => {
  const { game, s, view, send } = table(3)
  const first = s.turn
  const cards = view(first).hand.slice(0, 3)
  send('play', cards)
  const second = s.turn
  assert.deepEqual(view(first).shown, cards)
  assert.deepEqual(view(second).shown, [])
  assert.deepEqual(s.shown, [])
  assert.equal(s.count, 3)
  const recent = view(second).hand.slice(0, 2)
  send('play', recent)
  assert.deepEqual(view(first).shown, [])
  assert.deepEqual(view(s.turn).shown, [])
  const judge = s.turn
  send('call')
  assert.deepEqual(s.shown, recent)
  const loser = recent.every((c) => matches(c, s.target)) ? judge : second
  assert.equal(s.loser, loser)
  assert.equal(s.stage, 'reveal')
  assert.equal(view(loser).seats[loser].remaining, 6)
  game.step(s.left)
  assert.equal(s.stage, 'trigger')
  game.step(s.left)
  assert.equal(s.stage, 'spin')
  game.step(s.left)
  assert.equal(s.stage, 'result')
  assert.ok(s.seats[loser].out || s.seats[loser].remaining === 5)
  game.step(s.left)
  assert.equal(s.round, 2)
  assert.deepEqual(s.shown, [])
  assert.ok(!s.seats[s.turn].out)
  assert.ok(s.seats.every((p) => p.count === (p.out ? 0 : 5)))
})
test('不可越权、伪造牌、重放、超张数、首手质疑；只剩一家必须质疑', (t) => {
  t.mock.method(Math, 'random', () => 0)
  const { s, view, game, send } = table()
  const first = s.turn,
    other = 1 - first,
    hand = view(first).hand,
    revision = s.revision
  game.input(s.seats[other].id, { type: 'play', cards: view(other).hand.slice(0, 1), revision })
  send('call')
  for (const cards of [[], [hand[0], hand[0]], hand, [-1], [view(other).hand[0]]])
    send('play', cards)
  assert.equal(s.revision, revision)
  send('play', hand.slice(0, 3))
  send('play', view(other).hand.slice(0, 1))
  game.input(s.seats[first].id, { type: 'play', cards: hand.slice(3), revision })
  assert.equal(s.seats[first].count, 2)
  send('play', hand.slice(3))
  assert.ok(mustCall(s))
  send('play', view(other).hand.slice(0, 1))
  assert.equal(s.turn, other)
  send('call')
  for (let i = 0; i < 3; i++) game.step(s.left)
  assert.ok(s.seats[s.loser].out)
  game.step(s.left)
  assert.equal(s.winner, s.seats.find((p) => !p.out)!.id)
})
test('同轮跟牌不补牌，只有输家能扣扳机，重复输入和重连不会重复判定', (t) => {
  const random = t.mock.method(Math, 'random', () => 0.9)
  const { s, game, view, send } = table()
  const first = s.turn,
    other = 1 - first
  send('play', view(first).hand.slice(0, 2))
  send('play', view(other).hand.slice(0, 1))
  assert.equal(view(first).hand.length, 3)
  assert.equal(view(other).hand.length, 4)
  send('call')
  const loser = s.loser
  const trigger = () => ({ type: 'trigger', revision: s.revision })
  const early = trigger()
  game.input(s.seats[loser].id, early)
  game.step(s.left)
  const valid = trigger()
  game.input(s.seats[1 - loser].id, valid)
  game.input(s.seats[loser].id, early)
  assert.equal(s.stage, 'trigger')

  const calls = random.mock.callCount()
  game.input(s.seats[loser].id, valid)
  game.input(s.seats[loser].id, valid)
  assert.equal(view(first).stage, 'spin')
  assert.equal(view(other).previous, null)
  game.step(s.left - 1)
  assert.equal(random.mock.callCount(), calls)
  game.step(1)
  game.input(s.seats[loser].id, trigger())
  assert.equal(random.mock.callCount(), calls)
  assert.equal(view(other).previous?.risk, 6)
  assert.equal(view(first).seats[loser].remaining, 5)
  assert.equal(s.seats[1 - loser].remaining, 6)
  game.step(s.left)
  assert.equal(s.round, 2)
  assert.equal(s.turn, loser)
  assert.equal(view(loser).hand.length, 5)
  assert.equal(s.seats[loser].remaining, 5)
})
test('续牌保留点数和余牌，清空声明，最后一家质疑后才重发', (t) => {
  t.mock.method(Math, 'random', () => 0.95)
  const { s, game, view, send } = table(2, 3)
  const target = s.target
  const settle = () => {
    send('call')
    for (let i = 0; i < 4; i++) game.step(s.left)
  }
  send('play', view(s.turn).hand.slice(0, 2))
  const hands = s.seats.map((_, i) => view(i).hand)
  settle()
  assert.equal(s.round, 1)
  assert.equal(s.target, target)
  assert.equal(s.last, -1)
  assert.deepEqual(
    s.seats.map((_, i) => view(i).hand),
    hands,
  )
  assert.equal(s.previous?.redealt, false)
  assert.equal(s.previous?.risk, 3)
  assert.equal(s.seats[s.previous!.loser].remaining, 2)
  while (!mustCall(s)) send('play', view(s.turn).hand.slice(0, 3))
  settle()
  assert.equal(s.round, 2)
  assert.ok(s.previous?.redealt)
  assert.ok(s.seats.every((p) => p.count === 5))
})
test('质疑真牌由质疑者承担，假牌由出牌者承担，续牌跳过已淘汰席位', (t) => {
  t.mock.method(Math, 'random', () => 0)
  for (const lie of [true, false]) {
    const { s, game, view, send } = table(3, 2)
    const first = s.turn
    const card = view(first).hand.find((c) => c < 18)!
    s.target = (rank(card) + Number(lie)) % 3
    send('play', [card])
    const caller = s.turn
    send('call')
    assert.equal(s.loser, lie ? first : caller)
    assert.equal(s.seats[caller].calls, Number(lie))
    for (let i = 0; i < 4; i++) game.step(s.left)
    const eliminated = s.previous!.loser
    assert.equal(s.seats[eliminated].out, true)
    assert.equal(view(eliminated).hand.length, 0)
    assert.equal(s.turn, (eliminated + 1) % 3)
    assert.equal(s.round, 1)
  }
})
test('跳过空手玩家，托管和超时可完成双人到四人整局', () => {
  const { s, send, view } = table(3)
  const first = s.turn
  for (const size of [3, 1, 1, 2, 1, 1]) send('play', view(s.turn).hand.slice(0, size))
  assert.equal(s.turn, (first + 1) % 3)
  for (let count = 1; count <= 4; count++) {
    const game = new Tavern(players.slice(0, count), 1)
    game.remove('甲')
    for (let i = 0; i < 300 && !game.finished(); i++) game.step(20000)
    assert.ok(game.finished())
    assert.equal(game.state.seats.filter((p) => !p.out).length, 1)
  }
})
test('每席开局固定一发，连续空膛后按原弹位淘汰，重发不会重新装填', (t) => {
  // 第一位第六膛，第二位第一膛。之后洗牌随机数固定为 0。
  const rng = t.mock.method(Math, 'random', () => 0)
  rng.mock.mockImplementationOnce(() => 0.999)
  const { s, game, view, send } = table()
  for (let n = 1; n <= 6; n++) {
    assert.equal(s.round, n)
    assert.equal(s.turn, 0)
    assert.equal(view(0).hand.length, 5)
    assert.equal(s.seats[0].remaining, 7 - n)
    assert.equal(s.seats[1].remaining, 6)
    assert.ok(!('loaded' in view(0)) && !('loaded' in view(1)))
    const offSuit = view(0).hand.find((c) => !matches(c, 1))!
    s.target = 1
    send('play', [offSuit])
    send('call')
    for (let i = 0; i < 4; i++) game.step(s.left)
    assert.equal(s.seats[0].out, n === 6)
  }
  assert.equal(s.winner, players[1].id)
})
test('双人最后一手后自动质疑，桌上其他玩家不再补牌', (t) => {
  t.mock.method(Math, 'random', () => 0)
  const { s, game, view, send } = table()
  for (const n of [3, 1, 2]) send('play', view(s.turn).hand.slice(0, n))
  assert.equal(s.left, 1600)
  game.step(1600)
  assert.equal(s.stage, 'reveal')
  assert.deepEqual(
    s.seats.map((p) => p.count),
    [0, 4],
  )
  for (let i = 0; i < 4; i++) game.step(s.left)
  assert.ok(game.finished())
  assert.equal(s.round, 1)
})
test('单人练习可选二到四人桌，只有本人可操作自己的席位', () => {
  for (const n of [2, 3, 4]) {
    const game = new Tavern(players.slice(0, 1), 0, n)
    assert.equal(game.state.seats.length, n)
    assert.equal(game.state.seats.filter((p) => p.bot).length, n - 1)
    for (let i = 0; i < 750 && !game.finished(); i++) game.step(20000)
    assert.ok(game.finished())
  }
})
