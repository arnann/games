import { createServer } from 'node:http'
import { once } from 'node:events'
import { execFileSync } from 'node:child_process'
import { networkInterfaces } from 'node:os'
import { readFileSync } from 'node:fs'
import sirv from 'sirv'
import { attachGames } from './index'

const lan = process.argv.includes('--lan')
const deployment = process.argv.includes('--public')
const origin = process.env.PUBLIC_ORIGIN
if (
  deployment &&
  (lan || !origin || !origin.startsWith('https://') || new URL(origin).origin !== origin)
) {
  throw Error('公网容器必须配置有效的 HTTPS PUBLIC_ORIGIN')
}
const stats = { rooms: 0, online: 0 }
const port = Number(process.env.PORT || (lan ? 3030 : 4173))
const addresses = Object.entries(networkInterfaces()).flatMap(([name, entries]) =>
  (entries ?? [])
    .filter(
      (e) =>
        e.family === 'IPv4' &&
        !e.internal &&
        /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(e.address),
    )
    .map((e) => ({ name, host: e.address })),
)
const host = deployment
  ? '0.0.0.0'
  : lan
    ? process.env.GAMES_HOST ||
      addresses.find((a) => !/virtual|vpn|vethernet|vnic|vmware|vbox/i.test(a.name))?.host
    : '127.0.0.1'
if (!host) throw new Error('未找到局域网网卡，请将 GAMES_HOST 设为本机局域网 IPv4 地址。')
const url = `http://${host}:${port}/`
let serve: ReturnType<typeof sirv> | undefined
const app = createServer((req, res) => {
  if (!serve) {
    res.writeHead(503, { 'Retry-After': '2' }).end()
    return
  }
  res.setHeader('X-Games-Hub', '1')
  if (req.url === '/healthz') return res.writeHead(200).end('ok')
  if (deployment && req.url === '/api/stats') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
    res.end(JSON.stringify(stats))
    return
  }
  serve(req, res)
})

async function start() {
  // 先占用端口，避免重复启动时清空正在提供服务的 dist。
  app.listen(port, host)
  try {
    await once(app, 'listening')
  } catch (error) {
    if (deployment || (error as NodeJS.ErrnoException).code !== 'EADDRINUSE') throw error
    const response = await fetch(url, {
      method: 'HEAD',
      redirect: 'error',
      signal: AbortSignal.timeout(2000),
    }).catch(() => null)
    if (response?.ok && response.headers.get('X-Games-Hub') === '1') {
      console.log(`游戏大厅已在运行，直接打开 ${url} 即可。本次未重新构建。`)
      console.log('如需更新，请在原终端按 Ctrl+C 停止服务后重新启动。')
      return
    }
    throw new Error(
      `${host}:${port} 已被占用。请先停止占用该端口的程序，或设置环境变量 PORT 更换端口。`,
      { cause: error },
    )
  }

  if (lan) execFileSync(process.execPath, ['scripts/run.mjs', 'build'], { stdio: 'inherit' })
  const files = sirv('dist', { single: false })
  await attachGames(
    app,
    JSON.parse(readFileSync('dist/catalog.json', 'utf8')),
    deployment ? { origin: origin!, stats } : undefined,
  )
  serve = files
  console.log(
    `${deployment ? '容器内游戏大厅' : lan ? '局域网游戏大厅' : '本地预览'}   ${url}   按 Ctrl+C 停止`,
  )
  if (lan) console.log('仅在可信局域网使用。可设置 GAMES_HOST 和 PORT 选择网卡和端口。')
}

start().catch((error) => {
  app.close()
  console.error(error.message)
  process.exitCode = 1
})
