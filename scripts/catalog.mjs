import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const root = fileURLToPath(new URL('../', import.meta.url))
export const gamesDir = join(root, 'games')
const statuses = ['draft', 'developing', 'testing', 'released', 'archived']

export function checkId(id) {
  if (
    !id ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) ||
    /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/.test(id)
  ) {
    throw new Error('游戏 ID 只能用小写英文、数字和单个连字符，且不能是 Windows 保留名。')
  }
}

function isText(value) {
  return typeof value === 'string' && value.trim().length > 0
}

export function readGame(id, base = gamesDir) {
  checkId(id)
  const dir = join(base, id)
  const game = JSON.parse(readFileSync(join(dir, 'game.json'), 'utf8').replace(/^\uFEFF/, ''))
  const requireField = (ok, field) => {
    if (!ok) throw new Error(`games/${id} 的 ${field} 不符合规范`)
  }
  requireField(game?.id === id, 'id（须与目录名一致）')
  for (const key of ['name', 'description', 'category', 'engine'])
    requireField(isText(game[key]), key)
  requireField(/^\d+\.\d+\.\d+$/.test(game.version), 'version')
  requireField(statuses.includes(game.status), 'status')
  requireField(['any', 'landscape', 'portrait'].includes(game.orientation), 'orientation')
  requireField(Number.isInteger(game.players) && game.players > 0, 'players')
  requireField(Array.isArray(game.tags) && game.tags.every(isText), 'tags')
  requireField(
    Array.isArray(game.platforms) &&
      game.platforms.length &&
      game.platforms.every((p) => ['desktop', 'mobile'].includes(p)),
    'platforms',
  )
  requireField(
    /^\d{4}-\d{2}-\d{2}$/.test(game.createdAt) &&
      Number.isFinite(Date.parse(game.createdAt)) &&
      new Date(game.createdAt).toISOString().slice(0, 10) === game.createdAt,
    'createdAt',
  )
  requireField(game.entry === 'index.html', 'entry')
  requireField(game.cover === 'cover.webp', 'cover')
  for (const file of [game.entry, game.cover, 'README.md', 'src/main.ts']) {
    const info = statSync(join(dir, file), { throwIfNoEntry: false })
    requireField(info?.isFile() && info.size > 0, file)
  }
  return game
}

export function catalog(base = gamesDir, releasedOnly = false) {
  const games = readdirSync(base, { withFileTypes: true })
    .filter((item) => item.isDirectory() && !item.name.startsWith('.'))
    .map((item) => readGame(item.name, base))
    .filter((game) => !releasedOnly || game.status === 'released')
  return games.sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id))
}
