import { cpSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { checkId, gamesDir, root } from './catalog.mjs'

function createGame() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { template: { type: 'string', default: 'canvas' }, name: { type: 'string' } },
  })
  if (positionals.length !== 1)
    throw new Error('用法：pnpm create-game <id> [--template canvas|vanilla|three] [--name 中文名]')
  const [id] = positionals
  checkId(id)
  const engine = values.template
  if (!['vanilla', 'canvas', 'three'].includes(engine))
    throw new Error('未知模板，请选 vanilla、canvas 或 three。')
  const name = values.name?.trim() || id
  const dir = join(gamesDir, id)
  const date = new Date()
  const createdAt = new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10)
  const game = {
    id,
    name,
    description: '点击方块试试，开始制作你的小游戏。',
    version: '0.1.0',
    category: 'casual',
    tags: [],
    engine,
    cover: 'cover.webp',
    entry: 'index.html',
    platforms: ['desktop', 'mobile'],
    orientation: 'any',
    players: 1,
    status: 'developing',
    createdAt,
  }
  // mkdir 独占创建，避免同名项目被覆盖。
  mkdirSync(dir)
  for (const part of ['base', engine])
    cpSync(join(root, 'templates', part), dir, { recursive: true })
  writeFileSync(join(dir, 'game.json'), JSON.stringify(game, null, 2) + '\n')
  writeFileSync(
    join(dir, 'README.md'),
    `# ${name}\n\n${game.description}\n\n## 操作\n\n点击或轻触方块，键盘可使用空格或回车。\n\n## 本地运行\n\n在仓库根目录运行 \`pnpm dev:game ${id}\`。\n\n## 资源来源\n\n默认封面来自仓库模板。发布前请补充实际资源和授权说明。\n`,
  )
  console.log(`已创建 games/${id}，运行 pnpm dev:game ${id} 开始开发。`)
}
try {
  createGame()
} catch (error) {
  console.error(error.code === 'EEXIST' ? '目录已存在，未覆盖任何文件。' : error.message)
  process.exitCode = 1
}
