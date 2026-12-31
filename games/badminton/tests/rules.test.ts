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
function send(g: Singles, i: number, shot: Shot | null, dx = 0, jump = false, lunge = false) {
  g.input(seats[i].id, { seq: g.state.seq, dx, jump, lunge, shot })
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
test('羽毛球：发球只能由发球方选择高短球，超时自动发球，得分保留发球权', () => {
  const g = new Singles(seats),
    s = g.state,
    a = s.server
  send(g, 1 - a, 0)
  send(g, a, 2)
  g.step(4500)
  assert.equal(s.phase, 'serve')
  g.step(600)
  assert.equal(s.flight?.shot, 0)
  assert.ok(s.flight!.end * side(a) > 0)
  assert.ok(position(s.flight!, crossing(s.flight!)).h > net)
  g.step(1900)
  assert.equal(s.players[a].score, 1)
  assert.equal(s.reason, '落地')
  g.step(1600)
  assert.equal(s.server, a)
  assert.ok(s.players[a].x * side(a) < 0)
  send(g, a, 1)
  g.step(40)
  assert.equal(s.flight!.end * side(a), 2.35)
})
test('不操作不会跑位，提前挥拍会挥空，原地接不到底线高球', () => {
  const { g, s, b } = serve()
  const p = s.players[b],
    { x } = p
  send(g, b, 0)
  g.step(360)
  assert.ok(p.swing > 0)
  g.step(1510)
  assert.equal(s.hits, 1)
  assert.equal(p.x, x)
  assert.equal(p.h, 0)
  assert.equal(s.phase, 'point')
})
test('双端镜像移动，手动跳跃有滞空时间，不能二段跳或空中跨步', () => {
  const { g, s } = serve()
  for (const i of [0, 1]) send(g, i, null, 1, true)
  g.step(180)
  for (const [i, p] of s.players.entries()) {
    const start = i === s.server ? 3.9 : 3.65
    assert.ok(Math.abs(p.x * side(i) + start - 6.15 * 0.78 * 0.18) < 1e-6)
    assert.ok(p.h > 1 && p.vy > 0)
    send(g, i, null, 0, true, true)
  }
  g.step(200)
  for (const p of s.players) {
    assert.ok(Math.abs(p.h - 1.444) < 1e-5)
    assert.equal(p.cool, 0)
  }
  g.step(400)
  for (const [i, p] of s.players.entries()) {
    assert.equal(p.h, 0)
    const start = p.x
    send(g, i, null, -1, false, true)
    g.step(180)
    assert.ok((start - p.x) * side(i) > 1.9 && p.cool > 1.6)
    send(g, i, null, 1, false, true)
    g.step(10)
    assert.equal(p.dash, 0)
  }
})
function retreat(jump: boolean) {
  const game = serve()
  const { g, b } = game
  for (let n = 0; n < 2; n++) {
    send(g, b, null, -1)
    g.step(170)
  }
  send(g, b, null)
  g.step(460)
  if (jump) send(g, b, null, 0, true)
  g.step(400)
  return game
}
test('同一记后场高球，原地拍够不到，起跳能截击并打出快速跳杀', () => {
  const ground = retreat(false)
  assert.ok(!reachable(ground.s, ground.b))
  const { g, s, b } = retreat(true)
  assert.ok(reachable(s, b))
  send(g, b, 2, 1)
  g.step(10)
  assert.equal(s.hits, 2)
  assert.equal(s.flight?.hitter, b)
  assert.equal(s.flight?.power, true)
  assert.equal(s.players[b].smashes, 1)
  assert.ok(position(s.flight!, crossing(s.flight!)).h > net)
  send(g, b, 0)
  g.step(560)
  assert.equal(s.hits, 2)
  assert.equal(s.server, b)
  assert.equal(s.reason, '落地')
  ground.g.step(160)
  send(ground.g, ground.b, 2, 1)
  ground.g.step(10)
  assert.equal(ground.s.flight?.power, false)
  assert.ok(ground.s.flight!.duration > s.flight!.duration)
})
test('网前接短球可控制吊球深浅，低位强杀挂网，贴地强推长球出界', () => {
  for (const [shot, dx] of [
    [1, -1],
    [1, 1],
    [2, 0],
    [0, 1],
  ] as const) {
    const { g, s, a, b } = serve(1)
    send(g, b, null, 1)
    g.step(210)
    send(g, b, null)
    g.step(shot === 1 ? 550 : 740)
    assert.ok(reachable(s, b))
    send(g, b, shot, dx)
    g.step(10)
    assert.equal(s.hits, 2)
    if (shot === 1) assert.equal(s.flight!.end * side(b), 1.5 + dx * 0.52)
    g.step(s.flight!.duration * 1000 + 25)
    assert.equal(s.reason, shot === 2 ? '挂网' : shot === 0 ? '出界' : '落地')
    assert.equal(s.server, shot === 1 ? b : a)
    assert.equal(s.players[b].faults, shot === 1 ? 0 : 1)
  }
})
test('后场被吊网前时，跨步可以救到普通跑动追不上的球', () => {
  for (const dash of [false, true]) {
    const { g, s, b, a } = serve()
    for (let n = 0; n < 2; n++) {
      send(g, b, null, -1)
      send(g, a, null, -1)
      g.step(180)
    }
    send(g, b, null)
    send(g, a, null)
    g.step(1030)
    send(g, b, 1)
    g.step(10)
    assert.equal(s.flight!.shot, 1)
    g.step(s.flight!.duration * 1000 - 435)
    send(g, a, null, 1, false, dash)
    g.step(220)
    send(g, a, 0, 1)
    g.step(240)
    assert.equal(s.hits, dash ? 3 : 2)
    assert.equal(s.phase, dash ? 'play' : 'point')
  }
})
test('拒绝伪造方向、过期球拍和非法球种，失联不持续移动', () => {
  const { g, s, b } = serve(),
    p = s.players[b],
    x = p.x
  const cmd = { seq: s.seq, dx: 1, jump: false, lunge: false, shot: 0 }
  for (const data of [
    null,
    { ...cmd, dx: 4 },
    { ...cmd, seq: s.seq - 1 },
    { ...cmd, shot: 7 },
    { ...cmd, jump: 1 },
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
