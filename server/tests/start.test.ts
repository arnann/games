import { strict as assert } from 'node:assert'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { test } from 'node:test'

for (const hub of [true, false]) {
  test(hub ? '重复启动时显示原大厅地址并跳过构建' : '其他服务占用端口时提示更换端口', async (t) => {
    const server = createServer((_req, res) => {
      if (hub) res.setHeader('X-Games-Hub', '1')
      res.end()
    })
    t.after(() => server.close())
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    const address = server.address()
    assert.ok(address && typeof address !== 'string')
    const child = spawn(process.execPath, ['--import', 'tsx', 'server/start.ts', '--lan'], {
      env: { ...process.env, GAMES_HOST: address.address, PORT: String(address.port) },
      timeout: 15000,
    })
    let output = ''
    for (const stream of [child.stdout, child.stderr]) {
      stream.setEncoding('utf8').on('data', (chunk) => (output += chunk))
    }
    const [code] = await once(child, 'close')
    assert.equal(code, hub ? 0 : 1, output)
    assert.ok(output.includes(`127.0.0.1:${address.port}`), output)
    assert.match(output, hub ? /已在运行/ : /已被占用.*PORT/)
    assert.doesNotMatch(output, /vite v|EADDRINUSE|Unhandled/)
  })
}
