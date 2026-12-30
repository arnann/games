import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, overlaps, health } from '../shared/rules'
const seats = [
  { id: 'a', name: '甲' },
  { id: 'b', name: '乙' },
]
function solo() {
  return new Game(seats.slice(0, 1), 0)
}
test('三张地图的家具出生无重叠，首件可从中门直接装车', () => {
  for (const level of [0, 1, 2]) {
    const g = new Game(seats, level),
      s = g.state
    for (const o of s.items) {
      assert.ok(![...s.walls, ...s.items].some((w) => w !== o && overlaps(w, o)))
    }
    g.input('a', { dir: 2 })
    g.step(190)
    g.input('a', { dir: 2, action: 'grab' })
    for (let i = 0; i < 10; i++) {
      g.input('a', { dir: 2 })
      g.step(300)
    }
    assert.ok(s.items[0].done)
    assert.equal(s.players[0].loads, 1)
    assert.equal(health(s), 100)
  }
})
test('双人合抬，方向相反时不动；一人退出自动切换单人推车', () => {
  const g = new Game(seats, 0),
    s = g.state,
    o = s.items[1]
  Object.assign(s.players[0], { x: 61, y: 108 })
  Object.assign(s.players[1], { x: 213, y: 108 })
  g.input('a', { dir: 2, action: 'grab' })
  g.step(100)
  assert.equal(o.x, 137)
  g.input('b', { dir: 4, action: 'grab' })
  g.step(100)
  assert.equal(o.carriers.length, 2)
  assert.equal(o.x, 137)
  g.input('b', { dir: 2 })
  g.step(80)
  assert.ok(o.x > 137)
  g.input('a', { dir: 0, action: 'turn' })
  assert.equal(o.h, 116)
  const old = o.x
  g.remove('b')
  g.input('a', { dir: 2 })
  g.step(100)
  assert.ok(o.x > old)
})
test('投掷可以穿窗并接住，撞墙扣完好度', () => {
  const g = new Game(seats, 0),
    s = g.state,
    o = s.items[0]
  Object.assign(o, { x: 264, y: 109 })
  Object.assign(s.players[0], { x: 230, y: 109 })
  Object.assign(s.players[1], { x: 425, y: 110 })
  g.input('a', { dir: 0, action: 'grab' })
  g.step(180)
  g.input('a', { dir: 0, action: 'throw' })
  g.step(120)
  assert.ok(o.x > 349)
  g.input('b', { dir: 0, action: 'grab' })
  assert.deepEqual(o.carriers, ['b'])
  assert.equal(o.vx, 0)
  g.step(180)
  g.input('b', { dir: 1, action: 'throw' })
  g.step(800)
  assert.ok(health(s) < 100)
})
test('单人推车支持大件，最后装车得三星，超时无法再操作', () => {
  const g = solo(),
    s = g.state
  const o = s.items[1]
  s.items.forEach((item) => (item.done = item !== o))
  Object.assign(o, { x: 620, y: 270 })
  Object.assign(s.players[0], { x: 540, y: 270 })
  g.input('a', { dir: 2, action: 'grab' })
  g.step(320)
  assert.equal(s.winner, 'clear')
  assert.equal(s.stars, 3)
  const late = solo()
  late.step(180000)
  assert.equal(late.state.winner, 'timeout')
  late.input('a', { dir: 1 })
  late.step(100)
  assert.equal(late.state.players[0].y, 270)
})
