import { test } from 'node:test'
import assert from 'node:assert/strict'
import { OfficeMatch, maps, botShot } from '../shared/battle'

const players = Array.from({ length: 12 }, (_, i) => ({
  id: String(i),
  name: '玩家' + i,
  online: true,
  ready: true,
  avatar: i % 8,
}))
test('同步发射、非法值、过期回合、最大力度与碰撞', () => {
  const match = new OfficeMatch(players.slice(0, 2), 0)
  const s = match.state
  s.items = []
  match.input('0', { x: 0, z: -80, round: 1 })
  match.input('0', { x: NaN, z: 1, round: 1 })
  match.input('1', { x: 0, z: 1, round: 2 })
  match.step(4900)
  assert.equal(s.chairs[0].z, 5.65)
  match.step(150)
  assert.ok(s.chairs[0].vz < 0 && s.chairs[0].vz >= -18)
  assert.equal(s.chairs[1].vz, 0)
  const duel = new OfficeMatch(players.slice(0, 2), 0)
  duel.state.items = []
  duel.input('0', { x: 0, z: -1, round: 1 })
  duel.input('1', { x: 0, z: 1, round: 1 })
  duel.step(5800)
  assert.ok(duel.state.chairs.every((c) => c.impact > 0))
  assert.ok(duel.state.chairs[0].vz > 0)
})
test('淘汰后只能观战，回合转换收缩场地', () => {
  const match = new OfficeMatch(players.slice(0, 3), 0)
  match.state.items = []
  match.input('0', { x: 0, z: 1, round: 1 })
  match.step(7600)
  const s = match.state
  assert.equal(s.round, 2)
  assert.ok(s.half < 8)
  assert.equal(s.chairs[0].out, 1)
  const old = s.chairs[0].z
  match.input('0', { x: 0, z: -1, round: 2 })
  match.step(7600)
  assert.equal(s.chairs[0].z, old)
})
test('全部地图 12 人完成对局，位置数值有效', () => {
  for (const map of maps.keys()) {
    const match = new OfficeMatch(players, map)
    for (let i = 0; i < 15 && !match.finished(); i++) {
      for (const c of match.state.chairs) match.input(c.id, botShot(c, match.state))
      match.step(7500)
      for (const c of match.state.chairs) assert.ok(Number.isFinite(c.x + c.z))
    }
    assert.ok(match.finished())
  }
})
