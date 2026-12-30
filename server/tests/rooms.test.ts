import { test, type TestContext } from 'node:test'
import { strict as assert } from 'node:assert'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { io, type Socket } from 'socket.io-client'
import { attachRooms } from '../rooms'
import type { GameRules, Entrance, Room, Request, Reply } from '../../shared/multiplayer/protocol'
import tankRules from '../../games/tank-duel/server/index'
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
      [gameId, rules],
      ['second', rules],
      ['tank-duel', tankRules],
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
    return { ...res, send, socket, waitFor }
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
