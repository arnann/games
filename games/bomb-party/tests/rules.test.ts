import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, rays, W, edge } from '../shared/rules'
const seats = Array.from({ length: 8 }, (_, i) => ({ id: String(i), name: '玩家' + i }))
function setup() {
  return new Game(seats.slice(0, 2), 0)
}
test('八人出生点互不重复，三种模式均可在引爆前拐弯离开', () => {
  for (const mode of [0, 1, 2]) {
    const s = new Game(seats, mode).state
    assert.equal(new Set(s.players.map((p) => p.at)).size, 8)
    for (const p of s.players) {
      assert.equal(s.tiles[p.at], '')
      const danger = rays(s.tiles, { at: p.at, range: p.range, owner: p.id, fuse: 0 })
      let reachable = new Set([p.at])
      for (let i = 0; i < 3; i++) {
        reachable = new Set(
          [...reachable].flatMap((a) =>
            [1, -1, W, -W].map((d) => a + d).filter((a) => !s.tiles[a]),
          ),
        )
      }
      assert.ok([...reachable].some((a) => !danger.includes(a)))
    }
  }
})
test('拒绝非法放弹、超容量和重复，踩回炸弹会受阻', () => {
  const g = setup(),
    s = g.state
  for (const dir of [NaN, 1.5, 5, '2']) g.input('0', { dir, action: 'drop' })
  assert.equal(s.bombs.length, 0)
  g.input('0', { dir: 2, action: 'drop' })
  g.step(40)
  g.input('0', { dir: 4, action: 'drop' })
  g.step(240)
  assert.equal(s.bombs.length, 1)
  assert.equal(s.players[0].at, 19)
})
test('连锁爆炸，木箱和钢墙阻断十字火焰', () => {
  const g = setup(),
    s = g.state
  s.tiles[21] = 'crate'
  s.bombs = [
    { at: 18, owner: '0', range: 2, fuse: 30 },
    { at: 20, owner: '1', range: 5, fuse: 999 },
  ]
  g.step(40)
  assert.equal(s.bombs.length, 0)
  assert.notEqual(s.tiles[21], 'crate')
  assert.ok(s.fire.some((f) => f.at === 20 + W))
  assert.ok(!s.fire.some((f) => f.at === 22 || f.at === 19 + W))
  assert.equal(s.winner, '1')
})
test('护盾抵挡一次并短暂无敌，缩圈不受护盾影响', () => {
  const g = setup(),
    s = g.state
  s.tiles[19] = 'shield'
  g.input('0', { dir: 2 })
  g.step(20)
  g.input('0', { dir: 0 })
  assert.equal(s.players[0].shield, true)
  s.fire.push({ at: 19, owner: '1', ttl: 450 })
  g.step(500)
  assert.ok(s.players[0].alive && !s.players[0].shield)
  s.players[0].shield = true
  s.time = 30020
  g.step(40)
  assert.equal(s.winner, 'draw')
  assert.equal(s.ring, 1)
  assert.ok(s.tiles.every((v, i) => edge(i) > 1 || v === 'wall'))
})
test('离开房间判胜，单人电脑局限时结束', () => {
  const g = setup()
  g.remove('1')
  assert.ok(g.finished() && g.state.forfeit)
  const solo = new Game([{ id: 'local', name: '我' }, ...seats.slice(1, 4)], 1, true)
  solo.step(60000)
  assert.ok(solo.finished())
})
