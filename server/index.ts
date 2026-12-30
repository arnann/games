import type { Server } from 'node:http'
import { existsSync } from 'node:fs'
import { attachRooms, type PublicOptions } from './rooms'
import type { GameRules } from '../shared/multiplayer/protocol'

export async function attachGames(http: Server, games: { id: string }[], options?: PublicOptions) {
  const registry = new Map<string, GameRules>()
  for (const { id } of games) {
    if (!/^[a-z0-9-]+$/.test(id)) throw new Error('无效游戏 ID')
    const file = new URL(`../games/${id}/server/index.ts`, import.meta.url)
    if (existsSync(file)) registry.set(id, (await import(file.href)).default)
  }
  if (registry.size) return attachRooms(http, registry, undefined, options)
}
