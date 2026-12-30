export type Profile = { name: string; avatar: number }
export type Player = Profile & { id: string; ready: boolean; online: boolean }
export type ChatLine = { seq: number; id: string; name: string; text: string; renamed?: boolean }
export type Room<State> = {
  social?: { chatLock: string; canRename: boolean }
  code: string
  host: string
  players: Player[]
  phase: 'waiting' | 'playing' | 'finished'
  state: State | null
  settings: number
  paused: boolean
  gameId: string
}
export type Entrance = {
  gameId: string
  profile: Profile
  code?: string
  resume?: string
  passphrase?: string
}
export type Ticket = { code: string; id: string; token: string }
export type Command =
  'chat' | 'rename' | 'ready' | 'start' | 'pause' | 'settings' | 'reset' | 'input' | 'leave'
export type Request = { type: Command; data?: unknown }
export type Reply = { error?: string; ticket?: Ticket; prompt?: 'create' | 'join' }
export interface Match<State = unknown> {
  state: State
  /** 按座位发送独立视图。首次连接或重连时 previous 为空，须返回完整快照。 */
  viewFor?(id: string, previous?: number): { state: State; revision: number }
  readonly chatLock?: string
  rename?(id: string, name: string): void
  input(id: string, data: unknown): void
  remove(id: string): void
  step(ms: number): void
  finished(): boolean
}
export interface GameRules {
  min: number
  max: number
  settings: number
  avatars: number
  create(players: Player[], settings: number): Match
}
