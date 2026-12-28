export type Profile = { name: string; avatar: number }
export type Player = Profile & { id: string; ready: boolean; online: boolean }
export type Room<State> = {
  code: string
  host: string
  players: Player[]
  phase: 'waiting' | 'playing' | 'finished'
  state: State | null
  settings: number
  paused: boolean
  gameId: string
}
export type Entrance = { gameId: string; profile: Profile; code?: string; resume?: string }
export type Ticket = { code: string; id: string; token: string }
export type Command = 'ready' | 'start' | 'pause' | 'settings' | 'reset' | 'input' | 'leave'
export type Request = { type: Command; data?: unknown }
export type Reply = { error?: string; ticket?: Ticket }
export interface Match<State = unknown> {
  state: State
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
