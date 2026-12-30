import { shallowRef } from 'vue'
import { askRoomPassword } from './password'
import { io } from 'socket.io-client'
import type { ChatLine, Command, Entrance, Reply, Room, Ticket } from './protocol'

export function roomClient<State>(
  gameId: string,
  events: {
    room: (room: Room<State>, id: string) => void
    status: (status: string) => void
    error: (message: string) => void
    closed: () => void
  },
) {
  const socket = io({ autoConnect: false, forceNew: true, timeout: 4000 })
  const chat = shallowRef<ChatLine[]>([])
  const key = 'games:' + gameId + ':seat'
  let ticket: Ticket | undefined
  let login: Entrance | undefined
  let connected = false
  let dialog: HTMLDialogElement | undefined
  function dismiss() {
    dialog?.remove()
    dialog = undefined
  }
  function forget() {
    dismiss()
    chat.value = []
    ticket = undefined
    connected = false
    login = undefined
    try {
      sessionStorage.removeItem(key)
    } catch {
      /* ephemeral connection */
    }
    socket.disconnect()
    events.status('')
    events.closed()
  }
  function fail(message: string) {
    forget()
    events.error(message)
  }
  function requestSeat(passphrase?: string) {
    if (!login) return
    socket
      .timeout(5000)
      .emit('enter', { ...login, passphrase }, (err: Error | null, res: Reply) => {
        if (!login) return
        if (!err && res?.prompt) {
          dismiss()
          dialog = askRoomPassword(res.prompt, (value) => {
            dismiss()
            if (value === null) forget()
            else requestSeat(value)
          })
          return
        }
        if (err || !res?.ticket) return fail(res?.error ?? '连接超时，请重试')
        ticket = res.ticket
        connected = true
        login = { ...login, code: ticket.code, resume: ticket.token }
        try {
          sessionStorage.setItem(key, JSON.stringify(login))
        } catch {
          /* unavailable */
        }
        events.status('')
      })
  }
  socket.on('connect', () => requestSeat())
  socket.on('history', (code: string, lines: ChatLine[]) => {
    if (ticket?.code === code) chat.value = lines
  })
  socket.on('chat', (code: string, line: ChatLine) => {
    if (ticket?.code === code) chat.value = [...chat.value.slice(-39), line]
  })
  socket.on('expired', () => fail('房间长时间无操作，已关闭'))
  socket.on('room', (room: Room<State>) => {
    if (ticket && room.code === ticket.code) events.room(room, ticket.id)
  })
  socket.on('disconnect', (reason) => {
    dismiss()
    connected = false
    if (!login) return
    if (reason === 'io server disconnect') return fail('此座位已在其他页面恢复')
    events.status('连接中断，正在重连…')
  })
  socket.on('connect_error', () => {
    if (!ticket) fail('无法连接房间服务，请检查网络与服务状态')
    else events.status('正在尝试重连…')
  })
  function enter(request: Omit<Entrance, 'gameId'>) {
    if (login) return
    login = { ...request, gameId }
    events.status('正在连接…')
    socket.connect()
  }
  function send(type: Command, data?: unknown, done?: (error?: string) => void) {
    if (!connected) return done?.('正在重连，请稍后再试')
    socket.timeout(3000).emit('command', { type, data }, (err: Error | null, res: Reply) => {
      if (type === 'leave') return forget()
      if (done) return done(err ? '请求超时' : res?.error)
      if (err && type !== 'input') events.error('请求超时')
      else if (res?.error) events.error(res.error)
    })
  }
  return {
    enter,
    send,
    chat,
    resume(invite: string) {
      try {
        const req = JSON.parse(sessionStorage.getItem(key) ?? 'null')
        if (req?.resume && (!invite || req.code === invite)) enter(req)
      } catch {
        /* no session */
      }
    },
    leave() {
      if (connected) send('leave')
      else forget()
    },
    dispose() {
      dismiss()
      login = undefined
      socket.removeAllListeners()
      socket.disconnect()
    },
  }
}
