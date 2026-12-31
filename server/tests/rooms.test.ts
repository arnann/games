import { test, type TestContext } from 'node:test'
import { strict as assert } from 'node:assert'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { io, type Socket } from 'socket.io-client'
import { attachRooms } from '../rooms'
import type { GameRules, Entrance, Room, Request, Reply } from '../../shared/multiplayer/protocol'
import village from '../../games/moon-village/server/index'
import clash from '../../games/rune-clash/server/index'
import type { State as VillageState } from '../../games/moon-village/shared/rules'
import type { State as ClashState } from '../../games/rune-clash/shared/rules'
import type { ChatLine } from '../../shared/multiplayer/protocol'
import raceRules from '../../games/apex-rush/server/index'
import poolRules from '../../games/pool-hall/server/index'
import gomokuRules from '../../games/gomoku/server/index'
import snakeRules from '../../games/snack-snake/server/index'
import tankRules from '../../games/tank-duel/server/index'
import badmintonRules from '../../games/badminton/server/index'
import type { State as BadmintonState } from '../../games/badminton/shared/rules'
import hookRules from '../../games/hook-brawl/server/index'
import artilleryRules from '../../games/artillery-war/server/index'
import rules from '../../games/office-battle/server/index'
import drawRules from '../../games/draw-guess/server/index'
import type { Round } from '../../games/draw-guess/shared/types'
import type { Battle } from '../../games/office-battle/shared/battle'

const gameId = 'office-battle'
async function service<State = Battle>(t: TestContext, grace = 30000) {
  const app = createServer()
  const server = attachRooms(
    app,
    new Map<string, GameRules>([
      ['draw-guess', drawRules],
      ['moon-village', village],
      ['rune-clash', clash],
      [gameId, rules],
      ['second', rules],
      ['tank-duel', tankRules],
      ['hook-brawl', hookRules],
      ['badminton', badmintonRules],
      ['artillery-war', artilleryRules],
    ]),
    grace,
  )
  const clients: Socket[] = []
  t.after(async () => {
    clients.forEach((socket) => socket.disconnect())
    await server.close()
  })
  app.listen(0, '127.0.0.1')
  await once(app, 'listening')
  const address = app.address()
  if (!address || typeof address === 'string') throw Error('缺少测试端口')
  return async (name: string, code?: string, resume?: string, game = gameId) => {
    const socket = io('http://127.0.0.1:' + address.port, { forceNew: true, reconnection: false })
    clients.push(socket)
    const lines: ChatLine[] = []
    socket.on('history', (_, items) => lines.push(...items))
    socket.on('chat', (_, item) => lines.push(item))
    let latest: Room<State>
    socket.on('room', (r) => (latest = r))
    function waitFor(predicate: (r: Room<State>) => boolean) {
      if (latest && predicate(latest)) return Promise.resolve(latest)
      return new Promise<Room<State>>((resolve, reject) => {
        const timer = setTimeout(() => reject(Error('房间状态等待超时')), 12000)
        function check(room: Room<State>) {
          if (predicate(room)) {
            clearTimeout(timer)
            socket.off('room', check)
            resolve(room)
          }
        }
        socket.on('room', check)
      })
    }
    const profile = { name, avatar: 0 }
    const res: Reply = await socket
      .timeout(3000)
      .emitWithAck('enter', { gameId: game, profile, code, resume } satisfies Entrance)
    const send = (type: Request['type'], data?: unknown): Promise<Reply> =>
      socket.timeout(3000).emitWithAck('command', { type, data })
    return { ...res, send, socket, waitFor, lines }
  }
}

test('真实双端连接，房主权限、准备、同步出局和重开', async (t) => {
  const enter = await service(t)
  const a = await enter('甲')
  const { code, id, token } = a.ticket!
  assert.match(code, /^\d{6}$/)
  assert.ok((await a.send('start')).error)
  assert.ok((await enter('甲', code)).error)
  assert.ok((await enter('乙', code, undefined, 'second')).error)
  const b = await enter('乙', code)
  const initial = await b.waitFor((r) => r.players.length === 2)
  assert.equal(JSON.stringify(initial).includes(token), false)
  assert.ok((await a.send('start')).error)
  assert.ok((await b.send('settings', 1)).error)
  assert.ok((await b.send('start')).error)
  await b.send('ready', true)
  await a.send('start')
  await a.send('pause', true)
  await b.waitFor((r) => r.paused)
  assert.ok((await b.send('pause', false)).error)
  assert.ok((await enter('丙', code)).error)
  await a.send('pause', false)
  await b.send('input', { x: 0, z: -1, round: 1 })
  const [one, two] = await Promise.all(
    [a, b].map((client) => client.waitFor((r) => r.phase === 'finished')),
  )
  assert.deepEqual(one.state, two.state)
  assert.equal(one.state?.winner, id)
  await a.send('reset')
  const again = await b.waitFor((r) => r.phase === 'waiting')
  assert.equal(again.state, null)
  assert.ok(again.players.every((p) => !p.ready))
  await b.send('ready', true)
  await a.send('start')
  await b.waitFor((r) => r.phase === 'playing')
  await a.send('leave')
  const final = await b.waitFor((r) => r.phase === 'finished')
  assert.equal(final.host, b.ticket!.id)
  assert.equal(final.state?.winner, b.ticket!.id)
})
test('房主转移、原席重连与超时回收', async (t) => {
  const enter = await service(t, 900)
  const a = await enter('甲')
  const { code, id, token } = a.ticket!
  const b = await enter('乙', code)
  a.socket.disconnect()
  const offline = await b.waitFor((r) => r.host === b.ticket!.id)
  assert.equal(offline.players[0].online, false)
  const rejoined = await enter('甲', code, token)
  assert.equal(rejoined.ticket?.id, id)
  await b.waitFor((r) => r.players.every((p) => p.online))
  rejoined.socket.disconnect()
  await b.waitFor((r) => r.players.length === 1)
  assert.ok((await enter('甲', code, token)).error)
  await b.send('leave')
  assert.ok((await enter('丙', code)).error)
})
test('满员 12 人可开局，其他房间独立', async (t) => {
  const enter = await service(t)
  const host = await enter('甲')
  const code = host.ticket!.code
  const other = await enter('甲')
  const guests = await Promise.all(Array.from({ length: 11 }, (_, i) => enter('玩家' + i, code)))
  assert.ok((await enter('溢出', code)).error)
  await Promise.all(guests.map((c) => c.send('ready', true)))
  await host.send('start')
  await Promise.all(guests.map((c) => c.waitFor((r) => r.state?.chairs.length === 12)))
  const separate = await other.waitFor((r) => r.phase === 'waiting')
  assert.notEqual(separate.code, code)
  assert.equal(separate.players.length, 1)
})

test('三端联机时只给画手发题，猜中不泄题，重连补全笔迹', async (t) => {
  const enter = await service<Round>(t)
  const join = (name: string, code?: string, token?: string) =>
    enter(name, code, token, 'draw-guess')
  const a = await join('甲')
  const code = a.ticket!.code
  const b = await join('乙', code)
  const c = await join('丙', code)
  await b.send('ready', true)
  await c.send('ready', true)
  await a.send('start')
  assert.ok((await a.send('chat', '偷看')).error)
  assert.ok((await a.send('rename', '改名')).error)
  const choices = (await a.waitFor((r) => r.state?.phase === 'choose')).state!.options!
  assert.equal(choices.length, 3)
  const waiting = await c.waitFor((r) => r.state?.phase === 'choose')
  assert.equal(waiting.state?.options, undefined)
  await a.send('input', { kind: 'choose', turn: 1, index: 0 })
  const ink = { start: true, color: 0, size: 1, points: [9, 10, 33, 40] }
  await a.send('input', { kind: 'ink', turn: 1, ink })
  await b.send('input', { kind: 'guess', turn: 1, text: choices[0] })
  const result = await c.waitFor((r) => !!r.state?.players[1].solved)
  assert.equal(result.state?.answer, '')
  assert.equal(result.state?.phase, 'draw')
  assert.equal(result.state?.options, undefined)
  assert.ok(!JSON.stringify(result.state?.messages).includes(choices[0]))
  c.socket.disconnect()
  await a.waitFor((r) => !r.players[2].online)
  // 暂停时没有定时广播，重连的第一帧必须自带完整笔迹。
  await a.send('pause', true)
  const again = await join('丙', code, c.ticket!.token)
  const restored = await again.waitFor((r) => r.paused)
  assert.equal(restored.state?.answer, '')
  assert.deepEqual(restored.state?.patch, { reset: true, lines: [ink] })
  await a.send('pause', false)
  await again.send('input', { kind: 'guess', turn: 1, text: choices[0] })
  const revealed = await b.waitFor((r) => r.state?.phase === 'reveal')
  assert.equal(revealed.state?.answer, choices[0])
  assert.equal(revealed.state?.players[0].score, 10)
})

for (const [game, count] of [
  ['tank-duel', 6],
  ['hook-brawl', 8],
  ['artillery-war', 4],
] as const) {
  test(game + ' 满员入房、重连、掉线回收、结算和同房重开', async (t) => {
    const enter = await service<{ winner: string }>(t, 1200)
    const host = await enter('房主', undefined, undefined, game)
    const { code, id } = host.ticket!
    const guests = await Promise.all(
      Array.from({ length: count - 1 }, (_, i) => enter('玩家' + i, code, undefined, game)),
    )
    assert.ok((await enter('多余', code, undefined, game)).error)
    await Promise.all(guests.map((g) => g.send('ready', true)))
    await host.send('start')
    await host.waitFor((r) => r.phase === 'playing')
    const one = guests[0]
    one.socket.disconnect()
    const back = await enter('玩家0', code, one.ticket!.token, game)
    assert.equal(back.ticket?.id, one.ticket?.id)
    const dropped = guests.pop()!
    dropped.socket.disconnect()
    await back.waitFor((r) => r.players.length === count - 1 && r.phase === 'playing')
    for (const g of guests.slice(1)) await g.send('leave')
    // Finish on a normal timeout/exit, then verify the host can prepare a new match.
    await back.send('leave')
    const end = await host.waitFor((r) => r.phase === 'finished')
    assert.equal(end.state?.winner, id)
    await host.send('reset')
    const again = await enter('玩家0', code, undefined, game)
    await again.send('ready', true)
    await host.send('start')
    await again.waitFor((r) => r.phase === 'playing' && r.players.length === 2)
  })
}

test('飞羽对决双端选赛制、发球、移动、重连、离场结算与再开', async (t) => {
  const enter = await service<BadmintonState>(t)
  const a = await enter('甲', undefined, undefined, 'badminton')
  const code = a.ticket!.code
  const b = await enter('乙', code, undefined, 'badminton')
  assert.ok((await enter('丙', code, undefined, 'badminton')).error)
  await a.send('settings', 1)
  await b.send('ready', true)
  await a.send('start')
  const { state } = await b.waitFor((r) => r.phase === 'playing')
  assert.equal(state?.goal, 11)
  const [server, receiver] = state?.server ? [b, a] : [a, b]
  const cmd = { dx: 0, jump: false, lunge: false, shot: 0, seq: state!.seq }
  await server.send('input', cmd)
  const play = await receiver.waitFor((r) => r.state?.hits === 1)
  await receiver.send('input', { ...cmd, seq: play.state!.seq, dx: -1, jump: true, shot: null })
  await a.waitFor((r) => !!r.state?.players.some((p) => p.steps > 0 && p.h > 0))
  await a.send('pause', true)
  await b.waitFor((r) => r.paused)
  b.socket.disconnect()
  const back = await enter('乙', code, b.ticket!.token, 'badminton')
  assert.equal((await back.waitFor((r) => r.paused)).state?.hits, 1)
  await a.send('pause', false)
  await back.send('leave')
  const end = await a.waitFor((r) => r.phase === 'finished')
  assert.equal(end.state?.winner, a.ticket!.id)
  await a.send('reset')
  await a.waitFor((r) => r.phase === 'waiting')
  const again = await enter('乙', code, undefined, 'badminton')
  await again.send('ready', true)
  await a.send('start')
  assert.equal((await again.waitFor((r) => r.phase === 'playing')).state?.hits, 0)
})

test('聊天按房隔离，重连按席位恢复，重名和刷屏受限，对局可改名', async (t) => {
  const enter = await service(t)
  const host = await enter('甲')
  const other = await enter('外人')
  const code = host.ticket!.code
  await host.send('chat', '入房前')
  const guest = await enter('乙', code)
  assert.ok((await guest.send('rename', ' 甲 ')).error)
  assert.ok((await guest.send('chat', '   ')).error)
  assert.ok((await guest.send('chat', '字'.repeat(161))).error)
  await guest.send('rename', '新人')
  await guest.send('chat', '准备好了')
  await guest.send('ready', true)
  await host.send('start')
  await host.send('pause', true)
  await guest.send('rename', '高手')
  const room = await host.waitFor((r) => r.state?.chairs[1]?.name === '高手')
  assert.equal(room.players[1].name, '高手')
  assert.equal(host.lines[2].name, '新人')
  assert.equal(host.lines[2].text, '准备好了')
  guest.socket.disconnect()
  await host.waitFor((r) => !r.players[1].online)
  await host.send('chat', '等你回来')
  const back = await enter('乙', code, guest.ticket!.token)
  const restored = await back.waitFor((r) => r.paused)
  assert.equal(restored.players[1].name, '高手')
  assert.deepEqual(
    back.lines.map((l) => l.text),
    ['新人', '准备好了', '高手', '等你回来'],
  )
  for (let i = 0; i < 4; i++) assert.ok(!(await host.send('chat', '好')).error)
  assert.ok((await host.send('chat', '好')).error)
  assert.deepEqual(other.lines, [])
})
test('双人推理夜间禁言，讨论开放，投票结算可重开', async (t) => {
  const enter = await service<VillageState>(t)
  const a = await enter('甲', undefined, undefined, 'moon-village')
  const b = await enter('乙', a.ticket!.code, undefined, 'moon-village')
  await b.send('ready', true)
  await a.send('start')
  assert.ok((await a.send('chat', '夜聊')).error)
  assert.ok((await a.send('rename', '换人')).error)
  for (const p of [a, b])
    await p.send('input', {
      phase: '夜幕',
      action: 'lock',
      target: p === a ? b.ticket!.id : a.ticket!.id,
    })
  const r = await a.waitFor((r) => r.state?.phase === '讨论')
  assert.ok(r.state?.report)
  assert.equal(r.state.seats.length, 4)
  assert.ok(!(await b.send('chat', '讨论')).error)
  for (const p of [a, b]) await p.send('input', { phase: '讨论', action: 'ready' })
  for (const phase of ['投票', '加赛']) {
    const room = await a.waitFor((r) => r.state?.phase === phase || r.phase === 'finished')
    if (room.phase === 'finished') break
    for (const p of [a, b])
      await p.send('input', {
        phase,
        action: 'lock',
        target: room.state!.candidates.find((id) => id !== p.ticket!.id),
      })
  }
  await b.waitFor((r) => r.phase === 'finished')
  await a.send('reset')
  assert.ok(!(await a.send('rename', '新名字')).error)
})
test('符文双人暗选，重连保留手牌与锁定，结算后可同房再开', async (t) => {
  const enter = await service<ClashState>(t)
  const a = await enter('甲', undefined, undefined, 'rune-clash')
  const code = a.ticket!.code
  const b = await enter('乙', code, undefined, 'rune-clash')
  await b.send('ready', true)
  await a.send('start')
  const hand = (await b.waitFor((r) => !!r.state)).state!.hand
  await b.send('input', { round: 1, card: 0, target: a.ticket!.id })
  const first = await a.waitFor((r) => !!r.state?.seats[1].locked)
  assert.equal(first.state?.seats[1].last, '')
  b.socket.disconnect()
  const back = await enter('乙', code, b.ticket!.token, 'rune-clash')
  const resumed = await back.waitFor((r) => !!r.state?.seats[1].locked)
  assert.deepEqual(resumed.state?.hand, hand)
  await a.send('input', { round: 1, card: 5 })
  await back.waitFor((r) => r.state?.round === 2 && r.state.seats[1].hp === 17)
  for (let round = 2; round <= 12; round++) {
    for (const p of [a, back]) await p.send('input', { round, card: 7 })
    await a.waitFor((r) => r.state?.round === round + 1 || r.phase === 'finished')
  }
  await a.send('reset')
  await back.send('ready', true)
  await a.send('start')
  await back.waitFor((r) => r.state?.round === 1)
})

test('所有允许对局改名的游戏按玩家 ID 更新展示名', () => {
  for (const [rules, key] of [
    [raceRules, 'cars'],
    [poolRules, 'players'],
    [gomokuRules, 'seats'],
    [snakeRules, 'snakes'],
    [tankRules, 'tanks'],
    [hookRules, 'players'],
    [badmintonRules, 'players'],
    [artilleryRules, 'pilots'],
    [clash, 'seats'],
  ] as const) {
    const players = ['甲', '乙'].map((id) => ({
      id,
      name: id,
      avatar: 0,
      online: true,
      ready: true,
    }))
    const match = rules.create(players, 0)
    match.rename('乙', '小枫')
    const list = (match.state as unknown as Record<string, { id: string; name: string }[]>)[key]
    assert.equal(list.find((p) => p.id === '乙')?.name, '小枫')
    assert.equal(list.find((p) => p.id === '甲')?.name, '甲')
  }
})
