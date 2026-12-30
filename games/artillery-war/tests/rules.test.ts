import test from 'node:test'
import assert from 'node:assert/strict'
import { Battle, fly, launch, sea } from '../shared/rules'
const players = [
  { id: 'a', name: '甲' },
  { id: 'b', name: '乙' },
]
const shot = { angle: Math.PI / 4, power: 75, type: 0, target: 820, turn: 1 }
function setup(setting = 0, practice = false) {
  const b = new Battle(players, setting, practice),
    s = b.state
  s.map.fill(335)
  for (const p of s.pilots) p.y = 320
  s.wind = 0
  s.active = 0
  return b
}
test('非当回合、重复、越界和过期发射均无效', () => {
  const b = setup(),
    s = b.state
  b.input('b', shot)
  for (const data of [
    { turn: 0 },
    { power: Infinity },
    { type: 9 },
    { angle: -1 },
    { target: 999 },
  ])
    b.input('a', { ...shot, ...data })
  assert.equal(s.shells.length, 0)
  b.input('a', shot)
  b.input('a', shot)
  assert.equal(s.shells.length, 1)
  b.step(5000)
  assert.equal(s.active, 1)
  assert.equal(s.turn, 2)
  assert.ok(s.pilots[1].hp < 100)
  assert.ok(s.map.some((y) => y > 335))
})
test('同一初速度下顺风比逆风飞得更远', () => {
  const a = launch({ x: 100, y: 300 }, shot),
    b = { ...a }
  for (let i = 0; i < 100; i++) {
    fly(a, 50, 0.01)
    fly(b, -50, 0.01)
  }
  assert.ok(a.x > b.x)
  assert.equal(a.y, b.y)
})
test('移动和跳跃消耗体力，空中不能发射，超时换手', () => {
  const b = setup(),
    s = b.state,
    p = s.pilots[0]
  b.input('a', { turn: 1, move: 1 })
  b.input('a', { turn: 1, jump: true })
  b.input('a', shot)
  assert.equal(p.fuel, 54)
  assert.equal(s.shells.length, 0)
  b.step(1400)
  assert.equal(p.vy, 0)
  assert.ok(p.x > 200)
  b.step(29500)
  assert.equal(s.active, 1)
})
test('香蕉弹只在顶点分裂一次，空袭只有一次机会', () => {
  const b = setup(2),
    s = b.state
  b.input('a', { ...shot, type: 2 })
  b.step(1100)
  assert.equal(s.shells.length, 5)
  assert.equal(s.pilots[0].ammo[2], 1)
  b.step(5200)
  assert.equal(s.active, 1)
  b.input('b', { ...shot, turn: 2, type: 3, target: 140 })
  assert.equal(s.shells.length, 3)
  assert.equal(s.pilots[1].ammo[3], 0)
  b.step(4000)
  assert.ok(s.pilots[0].hp < 100)
  b.step(50000)
  assert.equal(s.turn, 3)
})
test('手榴弹弹跳后引爆', () => {
  const b = setup(),
    s = b.state
  b.input('a', { ...shot, type: 1, angle: 0.2, power: 36 })
  b.step(600)
  assert.equal(s.shells.length, 1)
  assert.ok(s.shells[0].y < 335)
  b.step(1400)
  assert.equal(s.shells.length, 0)
  assert.ok(s.map.some((y) => y > 335))
})
test('地形破坏后坠入水面判负，离场判负', () => {
  const b = setup(),
    s = b.state
  s.map.fill(sea + 30, 0, 80)
  b.step(3000)
  assert.equal(s.winner, 'b')
  const other = setup()
  other.remove('b')
  assert.equal(other.state.winner, 'a')
  assert.ok(other.state.forfeit)
})
test('单人电脑会在自己的回合发射并交还操作权', () => {
  const b = setup(0, true)
  b.state.active = 1
  b.step(8000)
  assert.equal(b.state.active, 0)
})

const group = Array.from({ length: 4 }, (_, i) => ({ id: String(i), name: '炮手' + i }))
test('三人和四人场按座位轮转，出局、离场均跳过，最后一人取胜', () => {
  for (const n of [3, 4]) {
    const b = new Battle(group.slice(0, n)),
      s = b.state
    s.active = 0
    assert.equal(new Set(s.pilots.map((p) => p.x)).size, n)
    for (let i = 0; i < n; i++) {
      s.clock = 1
      b.step(600)
      assert.equal(s.active, (i + 1) % n)
    }
    if (n === 4) {
      s.pilots[1].hp = 0
      s.clock = 1
      b.step(600)
      assert.equal(s.active, 2)
    }
    const current = s.active
    b.remove(String(current))
    assert.equal(s.active, (current + 1) % n)
    assert.ok(!b.finished())
    b.remove(String(s.active))
    assert.ok(b.finished())
  }
})
test('多人炮弹已发射后离场，落点仍会结算，下一位可正常行动', () => {
  const b = new Battle(group),
    s = b.state
  s.active = 0
  s.wind = 0
  b.input('0', shot)
  b.remove('0')
  assert.equal(s.phase, 'flight')
  b.step(6000)
  assert.equal(s.active, 1)
  assert.equal(s.phase, 'aim')
  b.input('1', { ...shot, turn: s.turn })
  assert.equal(s.phase, 'flight')
})
