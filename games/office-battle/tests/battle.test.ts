import { test } from 'node:test'
import assert from 'node:assert/strict'
import { OfficeMatch, maps, botShot, moveTime, aimTime } from '../shared/battle'

const players = Array.from({ length: 12 }, (_, i) => ({
  id: String(i),
  name: '玩家' + i,
  online: true,
  ready: true,
  avatar: i % 8,
}))
test('出手立即生效，每人限一次，拒绝非法值、过期回合并限制最大力度', () => {
  const match = new OfficeMatch(players.slice(0, 2), 0)
  const s = match.state
  s.items = []
  match.input('0', { x: NaN, z: 1, round: 1 })
  match.input('0', { x: 0, z: 0, round: 1 })
  match.input('1', { x: 0, z: 1, round: 2 })
  assert.ok(s.chairs.every((c) => !c.fired))
  match.input('0', { x: 0, z: -80, round: 1 })
  match.input('0', { x: 0, z: 1, round: 1 })
  assert.equal(s.chairs[0].vz, -18)
  match.step(150)
  assert.ok(s.chairs[0].z < 5.65)
  assert.equal(s.turn, 'aim')
  assert.ok(s.chairs[0].vz < 0 && s.chairs[0].vz >= -18)
  assert.equal(s.chairs[1].vz, 0)
  match.input('1', { x: 0, z: 0.5, round: 1 })
  assert.equal(s.chairs[1].vz, 9)
  assert.equal(s.turn, 'move')
})
test('超时不代发，下一回合恢复发射机会', () => {
  const match = new OfficeMatch(players.slice(0, 2), 0)
  const s = match.state
  s.items = []
  match.input('0', { x: 0.2, z: 0, round: 1 })
  match.step(aimTime + 50)
  assert.equal(s.round, 2)
  assert.ok(s.chairs.every((c) => !c.fired))
  assert.equal(s.chairs[1].z, -5.65)
  match.input('0', { x: 0, z: -1, round: 1 })
  assert.equal(s.chairs[0].fired, false)
  match.input('0', { x: 0, z: -1, round: 2 })
  assert.equal(s.chairs[0].fired, true)
})
test('同时对冲发生碰撞', () => {
  const duel = new OfficeMatch(players.slice(0, 2), 0)
  duel.state.items = []
  duel.input('0', { x: 0, z: -1, round: 1 })
  duel.input('1', { x: 0, z: 1, round: 1 })
  duel.step(900)
  assert.ok(duel.state.chairs.every((c) => c.impact > 0))
  assert.ok(duel.state.chairs[0].vz > 0)
})
test('淘汰后只能观战，回合转换收缩场地', () => {
  const match = new OfficeMatch(players.slice(0, 3), 0)
  match.state.items = []
  match.input('0', { x: 0, z: 1, round: 1 })
  match.step(aimTime + 50)
  const s = match.state
  assert.equal(s.round, 2)
  assert.ok(s.half < 8)
  assert.equal(s.chairs[0].out, 1)
  const old = s.chairs[0].z
  match.input('0', { x: 0, z: -1, round: 2 })
  match.step(aimTime + 50)
  assert.equal(s.chairs[0].z, old)
})
test('全部地图 12 人完成对局，位置数值有效', () => {
  for (const map of maps.keys()) {
    const match = new OfficeMatch(players, map)
    for (let i = 0; i < 15 && !match.finished(); i++) {
      for (const c of match.state.chairs) match.input(c.id, botShot(c, match.state))
      match.step(moveTime + 50)
      for (const c of match.state.chairs) assert.ok(Number.isFinite(c.x + c.z))
    }
    assert.ok(match.finished())
  }
})
