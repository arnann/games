import { copyFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { catalog, gamesDir, readGame, root } from './catalog.mjs'

const [command, id, ...rest] = process.argv.slice(2)
const output = join(root, 'dist')

async function run() {
  const single = command === 'dev-game' || command === 'build-game'
  if (rest.length || (single ? !id : id))
    throw new Error('单游戏命令需要一个游戏 ID，其他命令无需参数。')
  if (command === 'validate') {
    console.log(`校验通过，共 ${catalog().length} 款游戏。`)
    return
  }
  const game = single ? readGame(id) : null
  const { build, createServer } = await import('vite')
  const { default: vue } = await import('@vitejs/plugin-vue')
  function config(item) {
    return {
      root: item ? join(gamesDir, item.id) : root,
      cacheDir: join(root, 'node_modules', '.vite', item?.id ?? '_portal'),
      configFile: false,
      base: './',
      publicDir: false,
      appType: 'mpa',
      resolve: { alias: { '@shared': join(root, 'shared') } },
      plugins: [vue()],
      server: { fs: { allow: [root] } },
      build: {
        outDir: item ? join(output, 'games', item.id) : output,
        emptyOutDir: true,
      },
    }
  }
  if (command === 'dev' || command === 'dev-game') {
    const options = config(game)
    if (!single)
      options.plugins.push({
        name: 'games-catalog',
        configureServer(server) {
          server.middlewares.use('/catalog.json', (_req, res) => {
            res.setHeader('Content-Type', 'application/json; charset=utf-8')
            res.setHeader('Cache-Control', 'no-store')
            try {
              res.end(JSON.stringify(catalog()))
            } catch (error) {
              res.statusCode = 500
              res.end(JSON.stringify({ error: error.message }))
            }
          })
        },
      })
    const server = await createServer(options)
    const { attachGames } = await import('../server/index.ts')
    await attachGames(server.httpServer, game ? [game] : catalog())
    await server.listen()
    server.printUrls()
    return
  }
  async function buildGame(item) {
    const options = config(item)
    await build(options)
    copyFileSync(join(options.root, item.cover), join(options.build.outDir, item.cover))
  }
  if (command === 'build-game') return buildGame(game)
  if (command !== 'build') throw new Error('未知命令')
  const games = catalog(gamesDir, true)
  await build(config(null))
  for (const item of games) await buildGame(item)
  writeFileSync(join(output, 'catalog.json'), JSON.stringify(games, null, 2) + '\n')
  console.log(`已构建大厅和 ${games.length} 款已发布游戏。`)
}

run().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
