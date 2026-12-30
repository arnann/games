import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Race, modes, gas, brake, right, left, nitro, lap, order } from '../shared/race'
import { tracks } from '../shared/track'

const { edge } = tracks[0]
const players = ['a', 'b', 'c', 'd'].map((id) => ({ id, name: id }))
function start(count = 2, setting = 0) {
  const r = new Race(players.slice(0, count), setting)
  r.step(3000)
  return r
}
test('赛车：倒计时不能抢跑，固定步长与帧率无关', () => {
  const a = new Race(players),
    b = start(4)
  a.input('a', gas | right)
  a.step(3000)
  assert.deepEqual(a.state, b.state)
  for (let i = 0; i < 100; i++) a.step(17)
  b.step(1700)
  assert.deepEqual(a.state, b.state)
  assert.equal(lap(a.state, a.state.cars[0]), 1)
  assert.equal(a.state.cars[0].best, 0)
})
test('赛车：非法操作不生效，松键或输入过期后恢复巡航', () => {
  const m = start()
  const [a, b] = m.state.cars
  for (const bit of [NaN, Infinity, 0.5, 32, -1, '1', { speed: 600 }]) m.input('a', bit)
  m.input('stranger', nitro)
  m.step(1100)
  assert.equal(a.speed, 187)
  m.input('a', gas)
  m.input('b', brake)
  m.step(250)
  assert.ok(a.speed > 187 && b.speed < 187)
  m.step(650)
  assert.equal(a.speed, 187)
  assert.equal(b.speed, 187)
})
test('赛车：短按氮气消耗一格，压过箭头加速带仅充能一次', () => {
  const m = start()
  const [a] = m.state.cars
  m.input('a', nitro)
  m.input('a', 0)
  m.step(40)
  assert.ok(a.boost && a.charge < 1)
  const pad = tracks[0].pads[0]
  Object.assign(a, { dist: pad.dist - 1, offset: pad.offset, speed: 200 })
  m.step(40)
  assert.ok(a.flash && a.charge >= 32 && a.speed > 280)
  m.step(100)
  assert.ok(a.charge < 33)
})
test('赛车：侧碰分离、追尾减速、撞墙丢失冲刺', () => {
  const r = start()
  const [a, b] = r.state.cars
  Object.assign(a, { offset: -12, speed: 300 })
  Object.assign(b, { offset: 12, speed: 300 })
  r.step(10)
  assert.ok(b.offset - a.offset >= 41)
  Object.assign(b, { offset: a.offset, dist: a.dist + 74, speed: 130 })
  r.step(10)
  assert.ok(a.speed < 250 && b.speed > 150)
  Object.assign(a, { offset: -edge, slide: -140, speed: 300, boost: 600 })
  r.input('a', left)
  r.step(10)
  assert.equal(a.offset, -edge)
  assert.ok(a.hit && a.speed < 200 && !a.boost)
})
test('赛车：首圈过线更新圈速，冠军产生九秒后按进度结算', () => {
  const r = start(3)
  const { length } = tracks[0]
  const [a] = r.state.cars
  r.state.time = 20000
  Object.assign(a, { dist: length - 1, speed: 300, lapStart: 500 })
  r.step(10)
  assert.ok(a.best > 19500 && a.best < 19510)
  assert.equal(lap(r.state, a), 2)
  assert.ok(!a.finish)
  r.state.time = 39000
  a.dist = length * 2 - 1
  r.step(10)
  assert.ok(a.finish && a.best < 19500)
  r.step(8990)
  assert.ok(!r.finished())
  r.step(10)
  assert.equal(r.state.winner, 'a')
  assert.equal(order(r.state)[0], a)
})
test('赛车：快赛只跑一圈，同一帧冲线按照过线时间排序', () => {
  const r = start(2, 1)
  for (const c of r.state.cars)
    Object.assign(c, { speed: 320, dist: tracks[1].length - (c.index ? 1 : 2) })
  r.step(10)
  assert.equal(r.state.winner, 'b')
  assert.equal(order(r.state)[0].id, 'b')
})
test('赛车：掉队者退出不影响其他人，最后一人自动获胜', () => {
  const r = start(4)
  r.remove('b')
  r.remove('c')
  assert.ok(!r.finished())
  r.remove('a')
  assert.equal(r.state.winner, 'd')
  assert.ok(r.state.forfeit)
})
test('赛车：全部 24 种赛道与圈数组合均可开局和结算', () => {
  assert.equal(tracks.length, 8)
  assert.equal(modes.length, 24)
  assert.equal(new Set(modes.map((m) => m.map + '-' + m.laps)).size, 24)
  for (const [mode, config] of modes.entries()) {
    const r = new Race(players.slice(0, 3), mode, true)
    assert.equal(r.state.map, config.map)
    assert.equal(r.state.laps, config.laps)
    const { edge } = tracks[config.map]
    r.step(180000)
    assert.ok(r.finished())
    assert.ok(r.state.cars.slice(1).some((c) => c.finish > 0))
    for (const c of r.state.cars) assert.ok(Number.isFinite(c.dist) && Math.abs(c.offset) <= edge)
  }
})

test('赛车：每档两张图，难度提高时路面变窄且侧滑增大', () => {
  for (let level = 0; level < 4; level++) {
    const group = tracks.filter((t) => t.level === level)
    assert.equal(group.length, 2)
    for (const track of group) {
      const easier = tracks.find((t) => t.level === level - 1)
      if (easier) {
        assert.ok(track.edge < easier.edge && track.drift > easier.drift)
        assert.ok(track.pads.length < easier.pads.length)
      }
      assert.ok(track.pads.every((p) => Math.abs(p.offset) + 40 <= track.halfRoad))
      assert.deepEqual(track.at(0), track.at(track.length))
      for (let d = 0; d < track.length; d += 6) {
        const { curve } = track.at(d)
        assert.ok(Math.abs(curve) * (track.halfRoad + 19) < 1, track.name)
      }
    }
  }
})
test('赛车：全部赛道四人并排起步，联机设置与原有三种赛制兼容', () => {
  assert.deepEqual(
    modes.slice(0, 3).map(({ map, laps }) => [map, laps]),
    [
      [0, 2],
      [1, 1],
      [1, 3],
    ],
  )
  for (const [i, mode] of modes.entries()) {
    const r = start(4, i)
    const { edge } = tracks[mode.map]
    assert.ok(r.state.cars.every((c) => Math.abs(c.offset) <= edge))
    assert.equal(new Set(r.state.cars.map((c) => c.offset)).size, 4)
    r.step(200000)
    assert.ok(r.finished())
    assert.ok(order(r.state)[0].finish > 0)
  }
})
