import { randomInt, randomUUID } from 'node:crypto'
import type { Server as HttpServer } from 'node:http'
import { Server, type Socket } from 'socket.io'
import type {
  Entrance,
  GameRules,
  Match,
  Reply,
  Request,
  Room,
} from '../shared/multiplayer/protocol'

type Seat = { token: string; socket?: Socket; expires: number; revision?: number }
type Table = {
  view: Room<unknown>
  rules: GameRules
  seats: Map<string, Seat>
  match?: Match
}
type Ack = (reply: Reply) => void

export function attachRooms(http: HttpServer, registry: Map<string, GameRules>, grace = 30000) {
  const io = new Server(http, {
    serveClient: false,
    maxHttpBufferSize: 8192,
    allowRequest: (req, done) => {
      const origin = req.headers.origin
      done(
        null,
        !origin ||
          origin === 'http://' + req.headers.host ||
          origin === 'https://' + req.headers.host,
      )
    },
  })
  const tables = new Map<string, Table>()
  function broadcast(table: Table) {
    const room = table.view
    if (table.match?.finished()) {
      room.phase = 'finished'
      room.paused = false
    }
    if (!table.match?.viewFor) {
      io.to(room.code).emit('room', room)
      return
    }
    for (const [id, seat] of table.seats) {
      if (!seat.socket) continue
      const { state, revision } = table.match.viewFor(id, seat.revision)
      seat.socket.emit('room', { ...room, state })
      seat.revision = revision
    }
  }
  function appoint(table: Table) {
    const room = table.view
    if (!room.players.some((p) => p.id === room.host && p.online)) {
      room.host = room.players.find((p) => p.online)?.id ?? ''
    }
  }
  function drop(table: Table, id: string) {
    const room = table.view
    table.seats.delete(id)
    if (!table.seats.size) {
      tables.delete(room.code)
      return
    }
    room.players = room.players.filter((p) => p.id !== id)
    if (room.phase === 'playing') table.match?.remove(id)
    appoint(table)
    broadcast(table)
  }
  io.on('connection', (socket) => {
    let membership: { table: Table; id: string } | undefined
    socket.on('enter', (req: Entrance, reply: Ack) => {
      if (typeof reply !== 'function') return
      const rules = registry.get(req?.gameId)
      if (!rules || membership) return reply({ error: '无法进入游戏，请刷新重试' })
      const { profile, code, resume, gameId } = req
      const name = typeof profile?.name === 'string' ? profile.name.trim() : ''
      if (
        !name ||
        name.length > 12 ||
        !Number.isInteger(profile.avatar) ||
        profile.avatar < 0 ||
        profile.avatar >= rules.avatars
      )
        return reply({ error: '请填写 1 至 12 个字符的昵称并选择头像' })
      let table = code ? tables.get(code) : undefined
      if (code === undefined && !resume) {
        let key: string
        do {
          key = String(randomInt(100000, 1000000))
        } while (tables.has(key))
        table = {
          rules,
          seats: new Map(),
          view: {
            code: key,
            gameId,
            players: [],
            host: '',
            settings: 0,
            state: null,
            paused: false,
            phase: 'waiting',
          },
        }
        tables.set(key, table)
      }
      if (!table || table.view.gameId !== gameId)
        return reply({ error: '找不到房间，请核对房间号' })
      const room = table.view
      let id: string
      let seat: Seat
      if (resume) {
        const found = [...table.seats].find(([, s]) => s.token === resume)
        if (!found || (!found[1].socket && found[1].expires < Date.now()))
          return reply({ error: '重连已过期，请重新加入' })
        ;[id, seat] = found
        const old = seat.socket
        seat.socket = socket
        seat.revision = undefined
        old?.disconnect(true)
        room.players.find((p) => p.id === id)!.online = true
      } else {
        if (room.phase !== 'waiting') return reply({ error: '本局已开始，请等房主返回准备室' })
        if (room.players.length >= rules.max) return reply({ error: '房间已满' })
        if (room.players.some((p) => p.name === name))
          return reply({ error: '房间中已有同名玩家，换个昵称吧' })
        id = randomUUID()
        seat = { token: randomUUID(), socket, expires: 0 }
        table.seats.set(id, seat)
        room.players.push({ name, avatar: profile.avatar, id, ready: false, online: true })
      }
      membership = { table, id }
      socket.join(room.code)
      appoint(table)
      reply({ ticket: { id, code: room.code, token: seat.token } })
      broadcast(table)
    })
    socket.on('command', (req: Request, reply: Ack) => {
      if (!membership || !req || typeof reply !== 'function') return
      const { table, id } = membership
      const room = table.view
      const me = room.players.find((p) => p.id === id)!
      const { type, data } = req
      const reject = (error = '当前无法执行此操作') => reply({ error })
      if (type === 'leave') {
        membership = undefined
        socket.leave(room.code)
        drop(table, id)
        return reply({})
      }
      if (type === 'input') {
        if (room.phase === 'playing' && !room.paused) table.match?.input(id, data)
        return reply({})
      }
      if (type === 'ready' && room.phase === 'waiting') me.ready = Boolean(data)
      else if (id !== room.host) return reject('只有房主可以操作')
      else if (
        type === 'settings' &&
        room.phase === 'waiting' &&
        typeof data === 'number' &&
        Number.isInteger(data) &&
        data >= 0 &&
        data < table.rules.settings
      )
        room.settings = data
      else if (type === 'start' && room.phase === 'waiting') {
        if (room.players.length < table.rules.min) return reject('还需要更多玩家')
        if (!room.players.every((p) => p.online && (p.ready || p.id === id)))
          return reject('还有玩家未准备或离线')
        table.match = table.rules.create(room.players, room.settings)
        for (const seat of table.seats.values()) seat.revision = undefined
        room.state = table.match.state
        room.phase = 'playing'
      } else if (type === 'pause' && room.phase === 'playing') room.paused = Boolean(data)
      else if (type === 'reset' && room.phase === 'finished') {
        room.phase = 'waiting'
        room.players.forEach((p) => (p.ready = false))
        table.match = undefined
        room.state = null
      } else return reject()
      reply({})
      broadcast(table)
    })
    socket.on('disconnect', () => {
      if (!membership) return
      const { table, id } = membership
      const seat = table.seats.get(id)
      if (seat?.socket !== socket) return
      seat.socket = undefined
      seat.expires = Date.now() + grace
      const player = table.view.players.find((p) => p.id === id)!
      player.online = false
      player.ready = false
      appoint(table)
      broadcast(table)
    })
  })
  let last = performance.now()
  const interval = setInterval(() => {
    const now = performance.now()
    const dt = Math.min(now - last, 200)
    last = now
    for (const table of tables.values()) {
      for (const [id, seat] of table.seats)
        if (!seat.socket && seat.expires <= Date.now()) drop(table, id)
      if (table.view.phase === 'playing' && !table.view.paused && table.seats.size) {
        table.match?.step(dt)
        broadcast(table)
      }
    }
  }, 40)
  interval.unref()
  http.once('close', () => clearInterval(interval))
  return io
}
