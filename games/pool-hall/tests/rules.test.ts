import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PoolMatch, targets } from '../shared/rules'
import { trace } from '../shared/table'

const seats = ['a', 'b', 'c', 'd'].map((id) => ({ id, name: id }))
function match(count = 2, setting = 0, cpu = false) {
  const m = new PoolMatch(seats.slice(0, count), setting, cpu)
  m.state.active = 0
  return m
}
function shoot(m: PoolMatch, angle = 0, power = 86) {
  const s = m.state
  m.input(s.players[s.active].id, { type: 'shoot', turn: s.turn, angle, power })
  assert.equal(s.phase, 'rolling')
}
function settle(m: PoolMatch, delta = 40) {
  for (let ms = 0; ms < 12000 && m.state.phase === 'rolling' && !m.finished(); ms += delta)
    m.step(delta)
  assert.ok(m.finished() || m.state.phase === 'aim')
}
// 沿竖直线打向顶端中袋，保留指定的其他彩球。
function lineUp(m: PoolMatch, n: number, ...others: number[]) {
  for (const b of m.state.balls) {
    b.down = !!b.n && b.n !== n && !others.includes(b.n)
    if (!b.n || b.n === n) Object.assign(b, { x: 480, y: b.n ? 115 : 220 })
  }
}
function pot(m: PoolMatch, n: number, ...others: number[]) {
  lineUp(m, n, ...others)
  shoot(m, -Math.PI / 2, 40)
  settle(m)
}
test('台球：拒绝越权、过期、非法参数及滚动期间重复出杆', () => {
  const m = match()
  const shot = { type: 'shoot', turn: 1, angle: 0, power: 80 }
  m.input('b', shot)
  for (const patch of [
    { turn: 0 },
    { angle: NaN },
    { power: Infinity },
    { power: 101 },
    { power: 0 },
    { power: '86' },
  ])
    m.input('a', { ...shot, ...patch })
  assert.equal(m.state.phase, 'aim')
  shoot(m)
  const speed = m.state.balls[0].vx
  m.input('a', shot)
  assert.equal(m.state.balls[0].vx, speed)
  settle(m)
  assert.equal(m.state.active, 1)
  assert.equal(m.state.hand, false)
})
test('台球：相同开球在不同帧间隔下得到相同球位，进球分组并连杆', () => {
  const a = match(),
    b = match()
  assert.equal(trace(a.state.balls, 0).target?.n, 1)
  for (const m of [a, b]) shoot(m, 0, 100)
  settle(a, 17)
  settle(b, 50)
  assert.deepEqual(a.state.balls, b.state.balls)
  assert.deepEqual(
    a.state.players.map((p) => p.group),
    [1, 2],
  )
  assert.equal(a.state.players[0].score, 1)
  assert.equal(a.state.active, 0)
  assert.equal(targets(a.state).length, 6)
})
test('台球：超时罚自由球，不能贴球、出界或未摆球直接出杆', () => {
  const m = match()
  m.step(45000)
  const s = m.state
  assert.equal(s.active, 1)
  assert.equal(s.hand, true)
  for (const [x, y] of [
    [696, 270],
    [1, 20],
    [480, 66],
    [NaN, 200],
  ])
    m.input('b', { type: 'place', turn: 2, x, y })
  m.input('b', { type: 'shoot', angle: 0, power: 80, turn: 2 })
  assert.equal(s.placed, false)
  assert.equal(s.phase, 'aim')
  m.input('b', { type: 'place', turn: 2, x: 280, y: 200 })
  assert.equal(s.placed, true)
  assert.equal(s.balls[0].x, 280)
  shoot(m)
})
test('台球：白球进袋复位，弱杆未碰库与首碰错误均犯规', () => {
  const m = match()
  pot(m, 0, 1, 8)
  assert.match(m.state.notice, /白球落袋/)
  assert.equal(m.state.balls[0].down, false)
  assert.equal(m.state.hand, true)
  const weak = match()
  lineUp(weak, 1, 8)
  shoot(weak, -Math.PI / 2, 14)
  settle(weak)
  assert.match(weak.state.notice, /未碰库/)
  const wrong = match()
  wrong.state.players[0].group = 1
  pot(wrong, 9, 1, 8)
  assert.match(wrong.state.notice, /首碰球不合法/)
  assert.equal(wrong.state.hand, true)
})
test('台球：清完己方球才可打进黑八', () => {
  for (const early of [false, true]) {
    const m = match()
    m.state.players[0].group = 1
    m.state.players[1].group = 2
    pot(m, 8, early ? 1 : 9)
    assert.equal(m.state.winner, early ? 'b' : 'a')
  }
})
test('台球：多人默认积分，快赛也支持双人，清台按总分决定胜负或平局', () => {
  const m = match(3)
  assert.equal(m.state.eight, false)
  pot(m, 8, 5)
  assert.equal(m.state.players[0].score, 1)
  assert.equal(m.state.active, 0)
  pot(m, 5)
  assert.equal(m.state.winner, 'a')
  const quick = match(2, 2)
  assert.equal(quick.state.balls.length, 7)
  quick.state.players[0].score = 2
  quick.state.players[1].score = 3
  pot(quick, 4)
  assert.equal(quick.state.winner, 'draw')
})
test('台球：跳过退出者，最后一人获胜', () => {
  const m = match(4)
  m.remove('b')
  m.remove('a')
  assert.equal(m.state.active, 2)
  m.remove('c')
  assert.equal(m.state.winner, 'd')
  assert.ok(m.state.forfeit)
})
test('台球：单人练习不限时，电脑接手自由球后自动摆球出杆', () => {
  const m = match(2, 0, true)
  m.step(50000)
  assert.equal(m.state.turn, 1)
  shoot(m, 0, 6)
  settle(m)
  assert.ok(m.state.hand)
  m.step(1500)
  assert.equal(m.state.phase, 'rolling')
  assert.ok(m.state.placed)
  settle(m)
  assert.equal(m.state.turn, 3)
})
