import test from 'node:test'
import assert from 'node:assert/strict'
import { Battle, W, H } from '../shared/rules'
const players = [
  { id: 'a', name: '甲' },
  { id: 'b', name: '乙' },
]
const fire = { dx: 0, dy: 0, angle: 0, fire: true }
function setup(setting = 2) {
  const battle = new Battle(players, setting)
  battle.state.wait = 0
  battle.state.walls = []
  battle.state.pickup = Infinity
  return battle
}
test('坦克随机地图中心对称，双方出生点均没有障碍', () => {
  const { walls } = new Battle(players).state
  assert.ok(walls.length >= 30)
  for (const p of walls) {
    assert.ok(p.x > 90 && p.x < 870)
    assert.ok(walls.some((q) => p.x + q.x === W && p.y + q.y === H && q.brick === p.brick))
  }
})
test('钢墙反弹误伤，砖墙被击碎后吞掉炮弹', () => {
  for (const brick of [false, true]) {
    const b = setup(),
      s = b.state
    s.walls.push({ x: 210, y: 270, brick })
    b.input('a', fire)
    b.step(510)
    assert.equal(s.shots.length, 0)
    assert.equal(s.tanks[0].hp, brick ? 3 : 2)
    assert.equal(s.walls.length, brick ? 0 : 1)
  }
})
test('处理非法输入、斜向限速和松键超时', () => {
  const b = setup(),
    s = b.state
  b.input('a', { ...fire, dx: Infinity })
  b.input('c', fire)
  b.step(10)
  assert.equal(s.shots.length, 0)
  b.input('a', { ...fire, dx: 1, dy: 1, fire: false })
  b.step(400)
  const { x, y } = s.tanks[0]
  assert.ok(Math.hypot(x - 90, y - 270) < 46 && x > 110)
  b.step(800)
  assert.equal(s.tanks[0].x, x)
})
test('激光穿墙，先胜一局后不再处理输入', () => {
  const b = setup(),
    s = b.state
  s.walls.push({ x: 210, y: 270, brick: false })
  s.loot.push({ x: 90, y: 270, kind: 2 })
  s.tanks[1].hp = 1
  b.input('a', fire)
  b.step(40)
  assert.equal(s.winner, 'a')
  assert.equal(s.tanks[0].score, 1)
  assert.equal(s.tanks[0].ammo, 1)
  b.step(5000)
  assert.equal(s.round, 1)
})
test('平局不计分，限时后重置地图、生命并累计分数', () => {
  const b = setup(1),
    s = b.state
  for (let i = 0; i < 4; i++) {
    s.wait = 0
    s.clock = 10
    s.tanks[1].hp = i ? 2 : 3
    b.step(1750)
    assert.equal(s.tanks[0].score, i)
    if (i < 3) {
      assert.equal(s.round, i + 2)
      assert.equal(s.tanks[1].hp, 3)
    }
  }
  assert.ok(b.finished())
  assert.equal(s.winner, 'a')
})
test('联机主动离场显示弃权原因', () => {
  const b = setup()
  b.remove('a')
  assert.ok(b.state.forfeit)
  assert.equal(b.state.winner, 'b')
})

const six = Array.from({ length: 6 }, (_, i) => ({ id: String(i), name: '坦克' + i }))
test('2–6 人出生点互不重叠且避开墙体，所有座位均有输入', () => {
  for (let n = 2; n <= 6; n++) {
    const b = new Battle(six.slice(0, n)),
      s = b.state
    s.wait = 0
    for (const t of s.tanks) {
      assert.ok(s.walls.every((w) => Math.abs(w.x - t.x) > 47 || Math.abs(w.y - t.y) > 47))
      assert.ok(s.tanks.every((p) => p === t || Math.hypot(p.x - t.x, p.y - t.y) > 200))
      b.input(t.id, fire)
    }
    b.step(10)
    assert.equal(s.shots.length, n)
  }
})
test('六人激光可穿过多人，淘汰者停止操作，未结束时有人离场仍可比赛', () => {
  const b = new Battle(six),
    s = b.state
  s.wait = 0
  s.walls = []
  s.tanks.forEach((t, i) => {
    t.x = 90 + i * 140
    t.y = i === 5 ? 90 : 270
    t.hp = i === 2 ? 1 : 3
  })
  const t = s.tanks[0]
  t.arm = 2
  t.ammo = 1
  b.input('0', fire)
  b.step(40)
  assert.deepEqual(
    s.tanks.map((t) => t.hp),
    [3, 2, 0, 2, 2, 3],
  )
  b.input('2', fire)
  b.step(40)
  assert.equal(s.shots.length, 0)
  b.remove('5')
  assert.equal(b.finished(), false)
  s.clock = 1
  b.step(1700)
  assert.equal(s.tanks[0].score, 1)
  assert.equal(s.round, 2)
  assert.equal(s.tanks[2].hp, 3)
  assert.equal(s.tanks[5].hp, 0)
  assert.equal(s.tanks[5].left, true)
})
test('三人场淘汰首人继续作战，最后存活者获胜，超时并列不计分', () => {
  const b = new Battle(six.slice(0, 3), 2),
    s = b.state
  s.wait = 0
  s.tanks[0].hp = 0
  s.clock = 50
  b.step(60)
  assert.equal(s.result, '本局平局')
  b.step(3600)
  s.tanks[0].hp = 0
  b.step(40)
  assert.ok(!s.result)
  s.tanks[1].hp = 0
  b.step(40)
  assert.equal(s.winner, '2')
})
