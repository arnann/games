import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { catalog, checkId, readGame, root } from '../catalog.mjs'

test('游戏 ID 拒绝路径、大小写混用和 Windows 保留名', () => {
  for (const id of ['', '../escape', 'a/b', 'a\\b', 'Game', 'a--b', 'aux', 'com1', '-a']) {
    assert.throws(() => checkId(id))
  }
  for (const id of ['2048', 'space-shooter', 'snake2']) checkId(id)
})

test('生成三种游戏，校验元数据、发布筛选、重名保护和 TypeScript', (t) => {
  // 在独立目录组合模板，从上层仓库解析 node_modules，不碰实际游戏。
  const dir = mkdtempSync(join(root, '.game-test-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const games = join(dir, 'games')
  mkdirSync(games)
  for (const name of ['scripts', 'templates', 'shared', 'tsconfig.json', 'index.html', 'portal']) {
    cpSync(join(root, name), join(dir, name), { recursive: true })
  }
  const run = (...args) => spawnSync(process.execPath, args, { cwd: dir, encoding: 'utf8' })
  const create = (...args) => run('scripts/create-game.mjs', ...args)
  assert.deepEqual(catalog(games), [])
  for (const engine of ['canvas', 'three', 'vanilla']) {
    const result = create(engine, '--template', engine, '--name', '测试游戏')
    assert.equal(result.status, 0, result.stderr)
    const game = readGame(engine, games)
    assert.equal(game.name, '测试游戏')
    assert.equal(game.status, 'developing')
    assert.equal(game.engine, engine)
  }
  const info = join(games, 'canvas', 'game.json')
  const source = readFileSync(info, 'utf8')
  assert.notEqual(create('canvas').status, 0)
  assert.equal(readFileSync(info, 'utf8'), source)
  assert.notEqual(create('new-game', '--template', '../scripts').status, 0)
  const typecheck = run(join(root, 'node_modules/vue-tsc/bin/vue-tsc.js'), '--noEmit')
  assert.equal(typecheck.status, 0, typecheck.stdout + typecheck.stderr)
  const update = (fields) =>
    writeFileSync(info, JSON.stringify({ ...JSON.parse(source), ...fields }))
  assert.equal(catalog(games).length, 3)
  assert.deepEqual(catalog(games, true), [])
  update({ status: 'released' })
  const build = run('scripts/run.mjs', 'build')
  assert.equal(build.status, 0, build.stdout + build.stderr)
  const published = JSON.parse(readFileSync(join(dir, 'dist', 'catalog.json'), 'utf8'))
  assert.deepEqual(
    published.map((game) => game.id),
    ['canvas'],
  )
  assert.match(
    readFileSync(join(dir, 'dist', 'games', 'canvas', 'index.html'), 'utf8'),
    /\.\/assets\//,
  )
  assert.deepEqual(
    catalog(games, true).map((game) => game.id),
    ['canvas'],
  )
  for (const invalid of [
    { id: 'other' },
    { createdAt: '2026-02-30' },
    { status: 'ready' },
    { entry: '../index.html' },
    { players: 0 },
  ]) {
    update(invalid)
    assert.throws(() => catalog(games))
  }
  update({})
  rmSync(join(games, 'three', 'cover.webp'))
  assert.throws(() => catalog(games), /cover.webp/)
})
