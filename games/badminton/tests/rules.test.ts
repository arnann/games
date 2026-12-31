import test from 'node:test'
import assert from 'node:assert/strict'
import {
  Singles,
  side,
  reachable,
  crossing,
  position,
  net,
  hasWon,
  type Shot,
} from '../shared/rules'
const seats = [
  { id: 'a', name: '甲' },
  { id: 'b', name: '乙' },
]
function send(g: Singles, i: number, shot: Shot | null, dx = 0, dz = 0, lunge = false) {
  g.input(seats[i].id, { seq: g.state.seq, dx, dz, lunge, shot })
}
function serve(shot: Shot = 0) {
  const g = new Singles(seats),
    s = g.state,
    a = s.server,
    b = 1 - a
  send(g, a, shot)
  g.step(10)
  return { g, s, a, b }
}
test('羽毛球：发球只能由发球方选择高短球，超时自动斜线发球，得分换区', () => {
  const g = new Singles(seats),
    s = g.state,
    a = s.server
  send(g, 1 - a, 0)
  send(g, a, 2)
  g.step(4500)
  assert.equal(s.phase, 'serve')
  g.step(600)
  assert.equal(s.flight?.shot, 0)
  assert.ok(s.flight!.end.x * side(a) < 0)
  assert.ok(position(s.flight!, crossing(s.flight!)).h > net)
  g.step(1900)
  assert.equal(s.players[a].score, 1)
  assert.equal(s.reason, '落地')
  g.step(1600)
  assert.equal(s.server, a)
  assert.ok(s.players[a].x * side(a) < 0)
  send(g, a, 1)
  g.step(40)
  assert.equal(s.flight!.end.z * side(a), -2.65)
  assert.ok(s.flight!.end.x * side(a) > 0)
})
test('不操作不会跑位，提前挥拍会挥空，原地接不到底线高球', () => {
  const { g, s, b } = serve()
  const p = s.players[b],
    { x, z } = p
  send(g, b, 0)
  g.step(360)
  assert.ok(p.swing > 0)
  g.step(1510)
  assert.equal(s.hits, 1)
  assert.equal(p.x, x)
  assert.equal(p.z, z)
  assert.equal(s.phase, 'point')
})
test('双方以各自视角手动走位，斜向归一化，松键停步，跨步不可连续触发', () => {
  const { g, s } = serve()
  g.step(350) // 发球动作结束后再比较双方移速。
  for (const i of [0, 1]) {
    const p = s.players[i],
      { x, z } = p
    send(g, i, null, -1, -1)
    g.step(100)
    assert.ok(p.x * side(i) < x * side(i) && p.z * side(i) < z * side(i))
    assert.ok(Math.abs(Math.hypot(p.x - x, p.z - z) - 0.595) < 0.0001)
    send(g, i, null)
    const stopped = p.z
    g.step(50)
    assert.equal(p.z, stopped)
    send(g, i, null, 0, 1, true)
    g.step(180)
    assert.ok(p.cool > 2 && p.dash === 0 && Math.abs(p.z - stopped) > 1.8)
    send(g, i, null, 0, -1, true)
    g.step(10)
    assert.equal(p.dash, 0)
  }
})
test('后撤到位可高点扣杀，方向决定边线，不能连击自己的球', () => {
  const { g, s, b } = serve()
  for (let i = 0; i < 4; i++) {
    send(g, b, null, 0, 1)
    g.step(90)
  }
  send(g, b, null)
  g.step(1130)
  assert.ok(reachable(s, b))
  send(g, b, 2, 1)
  g.step(10)
  assert.equal(s.hits, 2)
  assert.equal(s.flight?.hitter, b)
  assert.equal(s.flight?.shot, 2)
  assert.ok(s.flight!.end.x * side(b) > 0)
  assert.equal(s.players[b].smashes, 1)
  send(g, b, 0)
  g.step(800)
  assert.equal(s.hits, 2)
  assert.equal(s.server, b)
})
test('短发上网吊球，低位强杀挂网，贴地打边线出界，判分只记一次', () => {
  for (const shot of [1, 2, 0] as const) {
    const { g, s, b, a } = serve(1)
    send(g, b, null, 0, -1)
    g.step(200)
    send(g, b, null)
    g.step(shot === 1 ? 670 : 850)
    assert.ok(reachable(s, b))
    send(g, b, shot, shot === 0 ? -1 : 0)
    g.step(10)
    assert.equal(s.hits, 2)
    if (shot === 1) assert.equal(Math.abs(s.flight!.end.z), 1.45)
    g.step(shot === 2 ? 600 : 1900)
    assert.equal(s.reason, shot === 2 ? '挂网' : shot === 0 ? '出界' : '落地')
    assert.equal(s.players[shot === 1 ? b : a].score, 1)
    assert.equal(s.players[b].faults, shot === 1 ? 0 : 1)
  }
})
test('后场被吊网前时，及时跨步能救到普通跑动追不上的球', () => {
  for (const lunge of [false, true]) {
    const { g, s, a, b } = serve()
    // 接发球方后撤，发球方在后场中间等待。
    for (let i = 0; i < 4; i++) {
      send(g, b, null, 0, 1)
      g.step(90)
    }
    send(g, b, null)
    send(g, a, null, -1)
    g.step(200)
    for (let i = 0; i < 3; i++) {
      send(g, a, null, 0, 1)
      g.step(170)
    }
    send(g, a, null)
    g.step(420)
    send(g, b, 1)
    g.step(10)
    assert.equal(s.flight?.shot, 1)
    const remaining = 550
    g.step(s.flight!.duration * 1000 - remaining)
    send(g, a, null, 0, -1, lunge)
    g.step(180)
    send(g, a, null, 0, -1)
    g.step(170)
    send(g, a, 0, 0, -1)
    g.step(220)
    assert.equal(s.hits, lunge ? 3 : 2)
    assert.equal(s.phase, lunge ? 'play' : 'point')
  }
})
test('拒绝伪造方向、过期球拍和非法球种，失联不持续移动', () => {
  const { g, s, b } = serve(),
    p = s.players[b],
    x = p.x
  const cmd = { seq: s.seq, dx: 1, dz: 0, lunge: false, shot: 0 }
  for (const data of [
    null,
    { ...cmd, dx: 4 },
    { ...cmd, seq: s.seq - 1 },
    { ...cmd, shot: 7 },
    { ...cmd, dz: NaN },
    { ...cmd, lunge: 1 },
  ])
    g.input(p.id, data)
  g.step(100)
  assert.equal(p.x, x)
  send(g, b, null, 1)
  g.step(330)
  const stop = p.x
  g.step(150)
  assert.equal(p.x, stop)
})
test('抢分与 21 分制加分到 30，离场与结算锁定', () => {
  assert.equal(hasWon(7, 6, 7), true)
  assert.equal(hasWon(11, 10, 11), true)
  assert.equal(hasWon(21, 20, 21), false)
  assert.equal(hasWon(21, 19, 21), true)
  assert.equal(hasWon(29, 28, 21), false)
  assert.equal(hasWon(30, 29, 21), true)
  const { g, a, s } = serve()
  s.players[a].score = 6
  g.step(2100)
  assert.equal(s.winner, seats[a].id)
  g.remove(s.winner)
  g.step(5000)
  assert.ok(!s.forfeit)
  const fresh = new Singles(seats)
  fresh.remove('b')
  assert.equal(fresh.state.winner, 'a')
  assert.ok(fresh.state.forfeit)
})
test('三档陪练均能完成无人接拍的一局，不代替真人跑动', () => {
  for (let i = 0; i < 3; i++) {
    const g = new Singles(seats.slice(0, 1), 0, i)
    g.step(110000)
    assert.ok(g.finished())
    assert.equal(g.state.players[0].steps, 0)
    assert.equal(g.state.players[1].score, 7)
  }
})
