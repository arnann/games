import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DrawingMatch } from '../server/index'
import { settings, type Ink } from '../shared/types'

const players = ['a', 'b', 'c'].map((id) => ({ id, name: id }))
const line: Ink = { start: true, color: 1, size: 2, points: [0, 0, 960, 600] }

test('仅画手能拿到候选词和答案，猜中按时间计分且不会重复得分', () => {
  const game = new DrawingMatch(players, 0)
  const options = game.viewFor('a').state.options!
  assert.equal(new Set(options).size, 3)
  assert.equal(game.viewFor('b').state.options, undefined)
  game.input('b', { kind: 'choose', index: 1, turn: 1 })
  game.input('a', { kind: 'choose', index: 3, turn: 1 })
  assert.equal(game.state.phase, 'choose')
  game.input('a', { kind: 'choose', index: 1, turn: 1 })
  const answer = options[1]
  assert.equal(game.viewFor('a').state.answer, answer)
  assert.equal(game.state.answer, '')
  assert.equal(game.state.length, answer.length)
  game.step(12500)
  const guess = (id: string, text: string) => game.input(id, { kind: 'guess', text, turn: 1 })
  guess('a', answer)
  guess('b', '错误答案')
  guess('c', answer + '？')
  guess('b', answer.split('').join(' '))
  guess('b', answer)
  assert.deepEqual(
    game.state.players.map((p) => p.score),
    [5, 14, 0],
  )
  assert.equal(game.state.messages.length, 2)
  assert.equal(game.viewFor('c').state.answer, '')
  assert.ok(!JSON.stringify(game.state.messages).includes(answer))
  game.step(40000)
  guess('c', answer)
  assert.equal(game.state.answer, answer)
  assert.deepEqual(
    game.state.players.map((p) => p.score),
    [10, 14, 10],
  )
  game.step(5000)
  assert.equal(game.state.painter, 'b')
  assert.equal(game.state.messages.length, 0)
  assert.ok(game.state.players.every((p) => !p.solved && p.gain === 0))
  assert.ok(game.viewFor('b').state.options!.every((word) => !options.includes(word)))
})

test('只接受当题画手的合法笔迹，增量传输，重连、整笔撤销、清空均可重建画板', () => {
  const game = new DrawingMatch(players, 0)
  game.step(12000)
  const cursor = game.viewFor('b').revision
  const draw = (ink: Ink, id = 'a', turn = 1) => game.input(id, { kind: 'ink', turn, ink })
  draw(line, 'b')
  draw(line, 'a', 2)
  draw({ ...line, points: [5, 7, 1] })
  draw({ ...line, points: [5, 601] })
  draw({ ...line, color: -1 })
  draw({ ...line, size: 10 })
  game.input('a', null)
  assert.equal(game.viewFor('b', cursor).state.patch, undefined)
  draw(line)
  const first = game.viewFor('b', cursor)
  assert.deepEqual(first.state.patch, { reset: false, lines: [line] })
  draw(line)
  const tail = { ...line, start: false }
  draw(tail)
  game.input('b', { kind: 'clear', turn: 1 })
  const delta = game.viewFor('b', first.revision)
  assert.deepEqual(delta.state.patch, { reset: false, lines: [line, tail] })
  assert.deepEqual(game.viewFor('c').state.patch, { reset: true, lines: [line, line, tail] })
  game.input('a', { kind: 'undo', turn: 1 })
  assert.deepEqual(game.viewFor('b', delta.revision).state.patch, { reset: true, lines: [line] })
  game.input('a', { kind: 'clear', turn: 1 })
  assert.deepEqual(game.viewFor('b', delta.revision).state.patch, { reset: true, lines: [] })
})

test('双人默认交替画满五轮才结算，累计积分且每题清空画板', () => {
  const game = new DrawingMatch(players.slice(0, 2), 0)
  const s = game.state
  assert.equal(s.total, 10)
  assert.equal(s.rounds, 5)
  for (let turn = 1; turn <= 10; turn++) {
    const [artist, guest] = turn % 2 ? ['a', 'b'] : ['b', 'a']
    assert.equal(s.phase, 'choose')
    assert.equal(s.painter, artist)
    assert.equal(s.turn, turn)
    assert.equal(s.round, Math.ceil(turn / 2))
    assert.deepEqual(game.viewFor(guest).state.patch?.lines, [])
    game.input(artist, { kind: 'choose', turn, index: 0 })
    game.input(artist, { kind: 'ink', turn, ink: line })
    game.step(artist === 'a' ? 1000 : 11000)
    game.input(guest, { kind: 'guess', turn, text: game.viewFor(artist).state.answer })
    assert.equal(s.phase, 'reveal')
    game.step(5000)
  }
  assert.ok(game.finished())
  assert.deepEqual(
    s.players.map((p) => p.score),
    [95, 100],
  )
})

test('八人十轮的 80 题都有三个互不重复的候选词', () => {
  const group = Array.from({ length: 8 }, (_, i) => ({ id: String(i), name: String(i) }))
  const game = new DrawingMatch(
    group,
    settings.findIndex((s) => s.rounds === 10 && s.seconds === 30),
  )
  const seen = new Set<string>()
  assert.equal(game.state.total, 80)
  for (let i = 0; i < 80; i++) {
    const options = game.viewFor(String(i % 8)).state.options!
    assert.equal(options.length, 3)
    options.forEach((word) => seen.add(word))
    game.step(47000)
  }
  assert.equal(seen.size, 240)
  assert.ok(game.finished())
})

test('多人局中途退出只删除该玩家的后续题目，轮次不变', () => {
  const game = new DrawingMatch(players, 0)
  assert.equal(game.state.rounds, 3)
  game.step(77000)
  game.remove('a')
  assert.equal(game.state.total, 7)
  for (const painter of ['b', 'c', 'b', 'c', 'b', 'c']) {
    assert.equal(game.state.painter, painter)
    game.step(77000)
  }
  assert.ok(game.finished())
})

test('手选一轮，超时自动选词、揭晓、换人，最后一题后结束', () => {
  const game = new DrawingMatch(
    players.slice(0, 2),
    settings.findIndex((s) => s.rounds === 1 && s.seconds === 30),
  )
  const first = game.viewFor('a').state.options![0]
  game.step(12000)
  assert.equal(game.viewFor('a').state.answer, first)
  game.step(30000)
  assert.equal(game.state.phase, 'reveal')
  assert.equal(game.state.answer, first)
  game.step(5000)
  assert.equal(game.state.painter, 'b')
  game.input('b', { kind: 'choose', index: 1, turn: 1 })
  assert.equal(game.state.left, 12000)
  game.step(47000)
  assert.ok(game.finished())
})

test('画手退出跳过选词或提前揭晓，少于两人结束', () => {
  const game = new DrawingMatch([...players, { id: 'd', name: 'd' }], 2)
  game.remove('a')
  assert.equal(game.state.painter, 'b')
  game.step(12000)
  assert.equal(game.state.left, 90000)
  game.remove('b')
  assert.equal(game.state.phase, 'reveal')
  game.step(5000)
  assert.equal(game.state.painter, 'c')
  game.remove('d')
  assert.ok(game.finished())
})
