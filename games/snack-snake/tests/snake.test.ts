import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  SnakeMatch,
  cols,
  rows,
  countdown,
  tickMs,
  cooldown,
  durations,
  colors,
  standings,
} from '../shared/snake'

const players = colors.map((_, i) => ({
  id: String(i),
  name: '玩家' + i,
  avatar: 0,
  ready: true,
  online: true,
}))
const normal = tickMs * 2
function duel() {
  const game = new SnakeMatch(players.slice(0, 2), 2)
  const [a, b] = game.state.snakes
  a.body = [80, 79, 78, 77]
  a.dir = 0
  b.body = [200, 201, 202, 203]
  b.dir = 2
  game.state.snacks = Array.from({ length: 14 }, (_, i) => ({ cell: 400 + i, kind: 0 }))
  game.step(countdown)
  return { game, a, b }
}

test('开局倒计时、重复颜色分配、输入校验和连续转弯', () => {
  const match = new SnakeMatch(players, 0)
  assert.equal(new Set(match.state.snakes.map((s) => s.color)).size, 8)
  match.step(countdown)
  assert.equal(match.state.left, 90000)
  assert.equal(match.state.tick, 0)
  const { game, a } = duel()
  for (const invalid of [2, 0, 1.5, NaN, -1, 4, 'left', null, {}]) game.input(a.id, invalid)
  game.step(normal)
  assert.equal(a.body[0], 81)
  for (const d of [3, 1, 2, 3]) game.input(a.id, d)
  game.step(normal * 2)
  assert.equal(a.body[0], 80 - cols)
  assert.equal(a.dir, 2)
})
test('普通零食和金圈都增长一格，分别加 1 分和 5 分', () => {
  const { game, a } = duel()
  game.state.snacks.push({ cell: 81, kind: 1 }, { cell: 82, kind: 3 })
  game.state.gold = 6000
  game.step(normal)
  assert.equal(a.score, 1)
  assert.equal(a.body.length, 5)
  game.step(normal)
  assert.equal(a.score, 6)
  assert.equal(a.goldCount, 1)
  assert.equal(a.body.length, 6)
  assert.equal(game.state.gold, 0)
})
test('首局及再开独立计分，同分先比长度，两项都相同才并列', () => {
  for (let round = 0; round < 2; round++) {
    const { game, a, b } = duel()
    assert.equal(a.goldCount + b.goldCount + a.score + b.score, 0)
    assert.equal(standings([a, b]).winners.length, 2)
    game.state.left = 5 * normal
    game.state.snacks.push({ cell: 199, kind: 3 })
    game.state.gold = 6000
    for (let cell = 81; cell <= 85; cell++) game.state.snacks.push({ cell, kind: 1 })
    game.step(4 * normal)
    assert.deepEqual(standings([a, b]).winners, [b])
    game.step(normal)
    assert.ok(game.finished())
    assert.deepEqual([a.score, b.score, a.body.length, b.body.length], [5, 5, 9, 5])
    assert.deepEqual(standings([b, a]).winners, [a])
    assert.equal(b.goldCount, 1)
  }
})
test('同格抢食双双碰撞，保留分数，2 秒后重生', () => {
  const { game, a, b } = duel()
  b.body = [82, 83, 84, 85]
  a.score = 9
  game.state.snacks.push({ cell: 81, kind: 0 })
  game.step(normal)
  assert.equal(a.wait, 2000)
  assert.equal(b.wait, 2000)
  assert.equal(b.score, 0)
  game.step(2000)
  assert.equal(a.score, 9)
  assert.equal(a.body.length, 4)
  assert.equal(b.body.length, 4)
  assert.equal(new Set([...a.body, ...b.body]).size, 8)
})
test('撞墙、撞自己、撞对手、穿过腾出的尾格', () => {
  for (const [body, crash] of [
    [[35, 34, 33, 32], true],
    [[80, 116, 117, 81, 82], true],
    [[80, 116, 117, 81], false],
    [[199, 198, 197, 196], true],
  ] as const) {
    const { game, a, b } = duel()
    a.body = [...body]
    b.dir = 1
    game.step(normal)
    assert.equal(!!a.wait, crash)
  }
})
test('冲刺每步前进，冷却期间不能重复触发', () => {
  const { game, a, b } = duel()
  game.input(a.id, 'boost')
  game.step(tickMs)
  assert.equal(a.body[0], 81)
  assert.equal(b.body[0], 200)
  game.input(a.id, 'boost')
  assert.equal(a.cool, cooldown - tickMs)
  game.step(720)
  assert.equal(a.boost, 0)
  assert.equal(a.body[0], 90)
})
test('满员对局保持格子互斥，准时结算，退出只剩一人时提前结束', () => {
  const game = new SnakeMatch(
    players,
    0,
    players.map((p) => p.id),
  )
  game.step(countdown)
  for (let ms = 0; ms < durations[0] * 1000; ms += tickMs) {
    game.step(tickMs)
    const b = game.state
    const all = [...b.snakes.flatMap((s) => s.body), ...b.snacks.map((f) => f.cell)]
    assert.equal(new Set(all).size, all.length)
    assert.ok(all.every((c) => c >= 0 && c < cols * rows))
    assert.equal(b.snacks.filter((f) => f.kind === 3).length, Number(b.gold > 0))
  }
  assert.ok(game.finished())
  const { game: two } = duel()
  two.remove('1')
  assert.ok(two.finished())
  assert.equal(two.state.snakes[0].id, '0')
})
