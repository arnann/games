import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Village } from '../shared/rules'
const players = ['甲', '乙', '丙', '丁'].map((id) => ({ id, name: id }))
test('身份、嫁祸与夜报只向本人发送，投票结束才公布票型', () => {
  const game = new Village(players)
  const find = (role: string) => players.find((p) => game.viewFor(p.id).state.role === role)!.id
  const wolf = find('狼人'),
    seer = find('预言家'),
    watch = find('巡夜人'),
    villager = find('村民')
  assert.ok(!('role' in game.state))
  assert.ok(game.chatLock)
  for (const p of players) {
    game.input(p.id, { phase: '夜幕', action: 'lock', target: p.id })
    assert.ok(!game.state.seats.find((o) => o.id === p.id)?.ready)
    assert.equal(game.viewFor(p.id).state.report, '')
    game.input(p.id, {
      phase: '夜幕',
      action: 'lock',
      target: p.id === seer || p.id === villager ? wolf : villager,
    })
  }
  game.step(1)
  assert.equal(game.chatLock, '')
  assert.match(game.viewFor(seer).state.report, /身份是狼人/)
  assert.match(game.viewFor(watch).state.report, /有狼迹/)
  assert.equal(game.state.report, '')
  assert.deepEqual(game.viewFor(villager).state.reveal, [])
  game.input(wolf, { action: 'suspect', phase: '讨论', target: villager })
  assert.match(game.state.seats.find((p) => p.id === wolf)!.claim, /怀疑/)
  game.step(90000)
  for (const p of players)
    game.input(p.id, { phase: '投票', action: 'lock', target: p.id === wolf ? seer : wolf })
  assert.deepEqual(game.viewFor(seer).state.reveal, [])
  game.step(1)
  assert.equal(game.state.winner, '好人')
  assert.equal(game.state.reveal.length, 4)
})
test('同票加赛只允许投并列席位，再同票狼胜', () => {
  const game = new Village(players)
  game.step(30000)
  game.step(90000)
  for (const phase of ['投票', '加赛']) {
    players.forEach((p, i) =>
      game.input(p.id, { phase, action: 'lock', target: i % 2 ? '甲' : '乙' }),
    )
    game.step(1)
    if (phase === '投票') {
      assert.deepEqual(game.state.candidates, ['甲', '乙'])
      game.input('甲', { phase: '加赛', action: 'lock', target: '丙' })
      assert.equal(game.state.seats[0].ready, false)
    }
  }
  assert.equal(game.state.winner, '狼人')
})
test('两人补足四席，中途退出与超时有电脑接管', () => {
  const game = new Village(players.slice(0, 2))
  assert.equal(game.state.seats.filter((p) => p.bot).length, 2)
  game.remove('乙')
  for (let i = 0; i < 4; i++) game.step(90000)
  assert.ok(game.finished())
})
