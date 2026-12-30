import { randomInt, randomUUID, createHash, timingSafeEqual } from 'node:crypto'
import type { Server as HttpServer } from 'node:http'
import { Server, type Socket } from 'socket.io'
import type {
  ChatLine,
  Entrance,
  GameRules,
  Match,
  Reply,
  Request,
  Room,
} from '../shared/multiplayer/protocol'

type Seat = {
  since: number
  talk: () => boolean
  rename: () => boolean
  token: string
  socket?: Socket
  expires: number
  revision?: number
}
type Table = {
  history: ChatLine[]
  view: Room<unknown>
  rules: GameRules
  seats: Map<string, Seat>
  match?: Match
  password?: Buffer
  activeAt: number
}
type Ack = (reply: Reply) => void

export type PublicOptions = {
  origin: string
  stats: { rooms: number; online: number }
  idleMs?: number
}
// 口令仅在入房时校验，房间快照和重连凭据不包含口令。
function digest(code: string, value: string) {
  return createHash('sha256').update(code).update(value).digest()
}
function clean(value: unknown) {
  if (typeof value !== 'string' || /[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(value)) return ''
  return value.trim().replace(/\s+/g, ' ')
}
function quota(limit: number, ms: number) {
  let reset = 0,
    count = 0
  return () => {
    const now = Date.now()
    if (now >= reset) {
      reset = now + ms
      count = 0
    }
    return ++count <= limit
  }
}
export function attachRooms(
  http: HttpServer,
  registry: Map<string, GameRules>,
  grace = 30000,
  publicHost?: PublicOptions,
) {
  // Caddy overwrites this header. The container port has no host port mapping.
  const clients = new Map<string, { connect: () => boolean; enter: () => boolean; until: number }>()
  function limits(ip: string) {
    let client = clients.get(ip)
    if (!client) {
      client = { connect: quota(60, 60000), enter: quota(60, 60000), until: 0 }
      clients.set(ip, client)
    }
    client.until = Date.now() + 60000
    return client
  }
  const io = new Server(http, {
    serveClient: false,
    perMessageDeflate: publicHost ? { threshold: 1024, zlibDeflateOptions: { level: 2 } } : false,
    maxHttpBufferSize: 8192,
    allowRequest: (req, done) => {
      const origin = req.headers.origin
      if (publicHost) {
        const ip = req.headers['x-real-ip']
        const allowed =
          typeof ip === 'string' &&
          req.headers.host === new URL(publicHost.origin).host &&
          (!origin || origin === publicHost.origin) &&
          limits(ip).connect()
        return done(null, allowed)
      }
      done(
        null,
        !origin ||
          origin === 'http://' + req.headers.host ||
          origin === 'https://' + req.headers.host,
      )
    },
  })
  const tables = new Map<string, Table>()
  function permissions(table: Table) {
    const waiting = table.view.phase === 'waiting'
    return {
      chatLock: table.view.phase === 'playing' ? (table.match?.chatLock ?? '') : '',
      canRename: waiting || (table.view.phase === 'playing' && !!table.match?.rename),
    }
  }
  function publish(table: Table, line: Omit<ChatLine, 'seq'>) {
    const entry = { ...line, seq: (table.history.at(-1)?.seq ?? 0) + 1 }
    table.history.push(entry)
    if (table.history.length > 40) table.history.shift()
    io.to(table.view.code).emit('chat', table.view.code, entry)
  }
  function broadcast(table: Table) {
    const room = table.view
    if (table.match?.finished()) {
      if (room.phase !== 'finished') table.activeAt = Date.now()
      room.phase = 'finished'
      room.paused = false
    }
    room.social = permissions(table)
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
    const messages = quota(180, 1000)
    const controls = quota(25, 1000)
    const ip = socket.request.headers['x-real-ip'] as string
    if (publicHost) {
      socket.use((_, next) => {
        if (messages()) next()
        else socket.disconnect(true)
      })
    }
    let membership: { table: Table; id: string } | undefined
    socket.on('enter', (req: Entrance, reply: Ack) => {
      if (typeof reply !== 'function') return
      if (publicHost && !limits(ip).enter()) return reply({ error: '入房过于频繁，请稍后再试' })
      const rules = registry.get(req?.gameId)
      if (!rules || membership) return reply({ error: '无法进入游戏，请刷新重试' })
      const { profile, code, resume, gameId } = req
      const name = clean(profile?.name)
      if (
        !name ||
        name.length > 12 ||
        !Number.isInteger(profile.avatar) ||
        profile.avatar < 0 ||
        profile.avatar >= rules.avatars
      )
        return reply({ error: '请填写 1 至 12 个字符的昵称并选择头像' })
      const pass = req.passphrase
      if (
        pass !== undefined &&
        (typeof pass !== 'string' || pass.length > 48 || (pass.length > 0 && pass.length < 4))
      )
        return reply({ error: '房间口令需要 4 至 48 个字符' })
      let table = code ? tables.get(code) : undefined
      if (code === undefined && !resume) {
        if (publicHost && pass === undefined) return reply({ prompt: 'create' })
        if (publicHost && tables.size >= 100)
          return reply({ error: '房间数量已达上限，请稍后重试' })
        let key: string
        do {
          key = String(randomInt(100000, 1000000))
        } while (tables.has(key))
        table = {
          history: [],
          rules,
          seats: new Map(),
          activeAt: Date.now(),
          password: pass ? digest(key, pass) : undefined,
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
        if (table.password) {
          if (pass === undefined) return reply({ prompt: 'join' })
          if (!timingSafeEqual(table.password, digest(room.code, pass)))
            return reply({ error: '房间口令不正确' })
        }
        if (room.phase !== 'waiting') return reply({ error: '本局已开始，请等房主返回准备室' })
        if (room.players.length >= rules.max) return reply({ error: '房间已满' })
        if (room.players.some((p) => p.name === name))
          return reply({ error: '房间中已有同名玩家，换个昵称吧' })
        id = randomUUID()
        seat = {
          token: randomUUID(),
          socket,
          expires: 0,
          since: table.history.at(-1)?.seq ?? 0,
          talk: quota(6, 5000),
          rename: quota(3, 30000),
        }
        table.seats.set(id, seat)
        room.players.push({ name, avatar: profile.avatar, id, ready: false, online: true })
      }
      table.activeAt = Date.now()
      membership = { table, id }
      socket.join(room.code)
      appoint(table)
      reply({ ticket: { id, code: room.code, token: seat.token } })
      if (resume)
        socket.emit(
          'history',
          room.code,
          table.history.filter((m) => m.seq > seat.since),
        )
      broadcast(table)
    })
    socket.on('command', (req: Request, reply: Ack) => {
      if (!membership || !req || typeof reply !== 'function') return
      const { table, id } = membership
      const room = table.view
      const me = room.players.find((p) => p.id === id)!
      const { type, data } = req
      const reject = (error = '当前无法执行此操作') => reply({ error })
      if (publicHost && type !== 'input' && type !== 'leave' && !controls())
        return reject('操作过于频繁')
      if (type === 'leave') {
        membership = undefined
        socket.leave(room.code)
        drop(table, id)
        return reply({})
      }
      if (type === 'chat' || type === 'rename') {
        const seat = table.seats.get(id)!
        const { chatLock, canRename } = permissions(table)
        const value = clean(data)
        if (!value) return reject('请输入有效内容')
        if (type === 'chat') {
          if (chatLock) return reject(chatLock)
          if (value.length > 160) return reject('每条消息最多 160 字')
          if (!seat.talk()) return reject('发言太快，稍等一下')
          publish(table, { id, name: me.name, text: value })
        } else {
          if (!canRename) return reject('请回到准备室改名')
          if (value.length > 12) return reject('昵称最多 12 个字符')
          if (value === me.name) return reply({})
          if (room.players.some((p) => p.name === value)) return reject('房间中已有同名玩家')
          if (!seat.rename()) return reject('改名太频繁，请稍后再试')
          table.match?.rename?.(id, value)
          publish(table, { id, name: me.name, text: value, renamed: true })
          me.name = value
          broadcast(table)
        }
        table.activeAt = Date.now()
        return reply({})
      }
      if (type === 'input') {
        if (room.phase === 'playing' && !room.paused) {
          table.activeAt = Date.now()
          table.match?.input(id, data)
        }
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
      table.activeAt = Date.now()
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
  let cleanup = 0
  let last = performance.now()
  const interval = setInterval(() => {
    const now = performance.now()
    const dt = Math.min(now - last, 200)
    last = now
    if (publicHost && now >= cleanup) {
      cleanup = now + 1000
      const time = Date.now()
      let online = 0
      for (const [ip, item] of clients) if (item.until < time) clients.delete(ip)
      for (const [code, table] of tables) {
        if (time - table.activeAt > (publicHost.idleMs ?? 1800000)) {
          tables.delete(code)
          io.to(code).emit('expired')
          io.in(code).disconnectSockets(true)
        } else for (const seat of table.seats.values()) if (seat.socket) online++
      }
      publicHost.stats.rooms = tables.size
      publicHost.stats.online = online
    }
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
