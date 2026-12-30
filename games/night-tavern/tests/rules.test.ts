import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Tavern, rank, matches, mustCall } from '../shared/rules'
const players = ['甲', '乙', '丙', '丁'].map((id) => ({ id, name: id }))
function table(count = 2) {
  const game = new Tavern(players.slice(0, count))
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
  assert.ok(s.seats[loser].out || s.seats[loser].sticks === 5)
  game.step(4000)
  assert.equal(s.round, 2)
  assert.deepEqual(s.shown, [])
  assert.ok(!s.seats[s.turn].out)
  assert.ok(s.seats.every((p) => p.count === (p.out ? 0 : 5)))
})
test('不可越权、伪造牌、重放、超张数、首手质疑；只剩一家必须质疑', () => {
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
  s.seats.forEach((p) => (p.sticks = 1))
  send('call')
  assert.ok(s.seats[s.loser].out)
  game.step(4000)
  assert.equal(s.winner, s.seats.find((p) => !p.out)!.id)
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
