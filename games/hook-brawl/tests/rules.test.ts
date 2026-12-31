import test from 'node:test'
import assert from 'node:assert/strict'
import {
  Brawl,
  goal,
  hazards,
  duration,
  distance,
  bounds,
  canCast,
  castDelay,
} from '../shared/rules'
const crew = Array.from({ length: 8 }, (_, i) => ({ id: 'p' + i, name: '水手' + i }))
const idle = { dx: 0, dy: 0, angle: 0, fire: false, dash: false }
const shoot = { ...idle, fire: true }
function match(count = 2, map = 0) {
  const game = new Brawl(crew.slice(0, count), map)
  game.step(2000)
  return game
}
test('钩子大乱斗：命中加一分，拉进漩涡再加两分，复活保护在主动出钩时解除', () => {
  const g = match(),
    s = g.state,
    [a, b] = s.players
  g.input(a.id, shoot)
  g.step(860)
  assert.equal(s.hooks[0]?.target, 1)
  assert.equal(a.score, 1)
  g.step(510)
  assert.equal(a.score, 3)
  assert.equal(a.sinks, 1)
  assert.equal(b.falls, 1)
  assert.ok(b.respawn > 0)
  assert.equal(s.hooks.length, 0)
  g.input(b.id, shoot)
  g.step(1680)
  assert.equal(b.respawn, 0)
  assert.ok(b.guard > 0)
  assert.equal(s.hooks.length, 0)
  g.input(b.id, shoot)
  g.step(10)
  assert.equal(b.guard, 0)
})
test('冲刺能断绳、闪避、跨越漩涡，冷却期不能再冲刺', () => {
  const g = match(),
    s = g.state,
    [a, b] = s.players
  g.input(a.id, shoot)
  g.step(850)
  g.input(b.id, { ...idle, dy: -1, dash: true })
  g.step(200)
  assert.equal(s.hooks.length, 0)
  assert.equal(a.score, 1)
  assert.equal(b.falls, 0)
  assert.ok(b.y < 130 && b.boost > 0)
  g.input(b.id, { ...idle, dy: 1, dash: true })
  g.step(50)
  assert.equal(b.dash, 0)
  a.x = 260
  g.input(a.id, { ...idle, dash: true })
  g.step(200)
  assert.ok(a.x > 390 && a.respawn === 0)
})
test('命中最近的目标，受击和退出会切断已有绳索', () => {
  const g = match(3),
    s = g.state,
    [a, b, c] = s.players
  c.x = 230
  c.y = 270
  g.input(c.id, shoot)
  g.input(a.id, shoot)
  g.step(135)
  assert.equal(s.hooks.length, 1)
  assert.equal(s.hooks[0].target, 2)
  g.remove(c.id)
  assert.equal(s.hooks.length, 0)
  assert.ok(!g.finished())
  g.remove(b.id)
  assert.ok(s.forfeit && g.finished())
  assert.equal(s.winner, a.id)
})
test('拒绝非法输入，断线自动停止移动，空钩收回，连发受冷却限制', () => {
  const g = match(),
    s = g.state,
    p = s.players[0]
  for (const angle of [NaN, Infinity, 5, '1']) g.input(p.id, { ...shoot, angle })
  g.input(p.id, { ...shoot, dx: 5 })
  g.input('unknown', shoot)
  g.step(10)
  assert.equal(s.hooks.length, 0)
  g.input(p.id, { ...shoot, angle: Math.PI, dy: 1 })
  g.step(400)
  assert.ok(p.y < 322 && p.y > 310)
  assert.equal(s.hooks.length, 0)
  g.input(p.id, shoot)
  g.step(10)
  assert.equal(s.hooks.length, 0)
})
test('倒计时不能抢先出钩，冷却结束仍需等远距离空钩收回', () => {
  const g = new Brawl(crew.slice(0, 2)),
    s = g.state,
    p = s.players[0]
  p.y = 100
  g.input(p.id, shoot)
  g.step(2010)
  assert.equal(s.hooks.length, 0)
  g.input(p.id, shoot)
  g.step(castDelay + 10)
  assert.equal(p.cast, 0)
  assert.equal(s.hooks[0]?.phase, 'back')
  assert.equal(canCast(s, 0), false)
  g.step(500)
  assert.equal(canCast(s, 0), true)
})
test('达到目标分或超时即结算，同分平局，自己落水扣分至零为止', () => {
  const g = match(),
    s = g.state,
    p = s.players[0]
  p.score = goal - 1
  g.input(p.id, shoot)
  g.step(1200)
  assert.equal(s.winner, p.id)
  const clock = s.clock
  g.step(1000)
  assert.equal(s.clock, clock)
  const other = match()
  other.state.players.forEach((q, i) => {
    q.x = 328
    q.score = i
  })
  other.state.clock = 40
  other.step(80)
  assert.equal(other.state.winner, 'draw')
  assert.ok(other.state.players.every((q) => q.score === 0))
  assert.deepEqual(
    other.state.effects.map((e) => e.penalty),
    [false, true],
  )
})
test('三张地图均允许八人安全出生，电脑练习能正常结算且坐标不会越界', () => {
  for (let map = 0; map < 3; map++) {
    const g = new Brawl(crew.slice(0, 1), map, 8)
    const s = g.state
    assert.equal(s.players.length, 8)
    assert.ok(
      s.players.every((p) => hazards(map, duration).every((v) => distance(p, v) > v.radius)),
    )
    for (let i = 0; i < 1000 && !g.finished(); i++) {
      g.step(100)
      assert.ok(
        s.players.every(
          (p) =>
            p.x >= bounds.left && p.x <= bounds.right && p.y >= bounds.top && p.y <= bounds.bottom,
        ),
      )
      assert.ok(s.hooks.length <= 8)
    }
    assert.ok(g.finished())
    assert.ok(s.players.some((p) => p.hits > 0))
  }
})
