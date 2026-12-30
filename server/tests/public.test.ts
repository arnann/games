import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { io } from 'socket.io-client'
import { attachRooms } from '../rooms'
import rules from '../../games/tank-duel/server/index'
import type { Reply } from '../../shared/multiplayer/protocol'

test(
  '公网模式询问口令，公开状态无口令，断线恢复免重复输入，空闲自动回收',
  { timeout: 9000 },
  async (t) => {
    const app = createServer()
    const stats = { rooms: 0, online: 0 }
    const server = attachRooms(app, new Map([['tank-duel', rules]]), 30000, {
      origin: 'https://games.test',
      stats,
      idleMs: 1700,
    })
    app.listen(0, '127.0.0.1')
    await once(app, 'listening')
    const address = app.address()
    if (!address || typeof address === 'string') throw Error()
    const sockets = Array.from({ length: 3 }, () =>
      io('http://127.0.0.1:' + address.port, {
        transports: ['websocket'],
        forceNew: true,
        reconnection: false,
        extraHeaders: {
          Host: 'games.test',
          Origin: 'https://games.test',
          'X-Real-IP': '127.0.0.1',
        },
      }),
    )
    t.after(async () => {
      sockets.forEach((s) => s.disconnect())
      await server.close()
    })
    const enter = (
      i: number,
      code?: string,
      passphrase?: string,
      resume?: string,
    ): Promise<Reply> =>
      sockets[i].timeout(2000).emitWithAck('enter', {
        gameId: 'tank-duel',
        profile: { name: '玩家' + i, avatar: 0 },
        passphrase,
        code,
        resume,
      })
    assert.equal((await enter(0)).prompt, 'create')
    const { code } = (await enter(0, undefined, '练习房间')).ticket!
    assert.equal((await enter(1, code)).prompt, 'join')
    assert.match((await enter(1, code, '错误口令')).error!, /口令/)
    const visible = new Promise((resolve) => sockets[1].once('room', resolve))
    const { id, token } = (await enter(1, code, '练习房间')).ticket!
    assert.ok(!JSON.stringify(await visible).includes('练习房间'))
    sockets[1].disconnect()
    assert.equal((await enter(2, code, undefined, token)).ticket!.id, id)
    await new Promise((resolve) => sockets[0].once('expired', resolve))
    assert.deepEqual(stats, { rooms: 0, online: 0 })
  },
)
