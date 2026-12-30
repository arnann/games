import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Clash } from '../shared/rules'
const players = ['甲', '乙', '丙', '丁'].map((id) => ({ id, name: id }))
test('只发送本人手牌，不可越权、重复出牌，镜盾同时反击', () => {
  const game = new Clash(players)
  const s = game.state
  assert.deepEqual(s.hand, [])
  const hand = game.viewFor('甲').state.hand
  assert.equal(new Set(hand).size, 5)
  for (const card of [33, -1, 1, [2, 3, 4, 6].find((i) => !hand.includes(i))]) {
    game.input('甲', { round: 1, card, target: '乙' })
    assert.equal(s.seats[0].locked, false)
  }
  game.input('甲', { round: 1, card: 0, target: '甲' })
  assert.equal(s.seats[0].locked, false)
  game.input('甲', { round: 1, card: 0, target: '乙' })
  game.input('甲', { round: 1, card: 7 })
  assert.equal(game.viewFor('乙').state.seats[0].last, '')
  assert.ok(!('hand' in game.viewFor('乙').state.seats[0]))
  game.input('乙', { round: 1, card: 5 })
  game.input('丙', { round: 1, card: 0, target: '乙' })
  game.input('丁', { round: 1, card: 7 })
  game.step(10)
  assert.deepEqual(
    s.seats.map((o) => o.hp),
    [17, 20, 17, 20],
  )
  assert.equal(s.seats[3].energy, 5)
  assert.equal(s.round, 2)
  game.input('甲', { round: 1, card: 7 })
  assert.equal(s.seats[0].locked, false)
})
test('同时耗尽生命平局，退出解锁原目标，单人可完整托管', () => {
  const duel = new Clash(players.slice(0, 2))
  for (const p of duel.state.seats) {
    p.hp = 3
    duel.input(p.id, { round: 1, card: 0, target: p.id === '甲' ? '乙' : '甲' })
  }
  duel.step(1)
  assert.equal(duel.state.winner, 'draw')
  const game = new Clash(players.slice(0, 3))
  game.input('甲', { round: 1, card: 0, target: '丙' })
  game.remove('丙')
  assert.equal(game.state.seats[0].locked, false)
  game.remove('乙')
  assert.equal(game.state.winner, '甲')
  const solo = new Clash([players[0], { id: 'cpu', name: '电脑' }], 1)
  for (let i = 0; i < 8; i++) solo.step(15000)
  assert.ok(solo.finished())
})
