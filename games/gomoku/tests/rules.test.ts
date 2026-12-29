import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Gomoku, grid, size, winningLine } from '../shared/rules'
import { computerMove } from '../src/game'

const seats = [
  { id: 'a', name: '黑' },
  { id: 'b', name: '白' },
]
test('四个方向及长连胜出，不能跨棋盘边缘连线', () => {
  for (const delta of [1, size, size - 1, size + 1]) {
    const cells = new Uint8Array(225)
    const run = Array.from({ length: 6 }, (_, i) => 80 + i * delta)
    for (const pos of run) cells[pos] = 2
    assert.deepEqual(winningLine(cells, run[2]), delta === size - 1 ? [...run].reverse() : run)
  }
  const cells = new Uint8Array(225)
  cells.fill(1, 12, 17)
  assert.deepEqual(winningLine(cells, 14), [])
})
test('先手可选，拒绝越界、越权、重复落子及过期请求，结算后棋局锁定', () => {
  const match = new Gomoku(seats, 1)
  const s = match.state
  const play = (id: string, cell: number, revision = s.revision) =>
    match.input(id, { action: 'play', cell, revision })
  play('a', 0)
  play('missing', 0)
  for (const cell of [-1, 225, NaN, 4.2]) play('b', cell)
  assert.equal(s.moves.length, 0)
  play('b', 0)
  play('a', 0)
  play('a', 1, 0)
  assert.equal(s.moves.length, 1)
  for (let i = 1; i < 5; i++) {
    play('a', i + 15)
    play('b', i)
  }
  assert.equal(s.winner, 'b')
  assert.equal(s.reason, 'five')
  assert.deepEqual(s.line, [0, 1, 2, 3, 4])
  play('a', 20)
  match.remove('b')
  assert.equal(s.winner, 'b')
  assert.equal(s.moves.length, 9)
})
test('悔棋仅最后落子人发起，须对方答复，可拒绝或撤销', () => {
  const match = new Gomoku(seats)
  const s = match.state
  function act(id: string, action: string) {
    match.input(id, { action, revision: s.revision, cell: s.moves.length })
  }
  act('a', 'play')
  act('b', 'undo')
  assert.equal(s.undo, '')
  act('a', 'undo')
  act('a', 'accept')
  act('b', 'play')
  assert.equal(s.undo, 'a')
  assert.deepEqual(s.moves, [0])
  act('b', 'decline')
  act('a', 'undo')
  act('a', 'cancel')
  assert.equal(s.undo, '')
  act('a', 'undo')
  act('b', 'accept')
  assert.equal(s.moves.length, 0)
  act('a', 'play')
  assert.equal(grid(s.moves)[0], 1)
  act('a', 'resign')
  assert.equal(s.winner, 'b')
  assert.equal(s.reason, 'resign')
  const next = new Gomoku(seats)
  next.remove('a')
  assert.equal(next.state.reason, 'left')
  assert.equal(next.state.winner, 'b')
})
test('满盘且未连五为和棋', () => {
  const game = new Gomoku(seats)
  const groups: number[][] = [[], []]
  for (let n = 0; n < 225; n++)
    groups[((n % size) + 2 * Math.floor(n / size)) % 4 < 2 ? 0 : 1].push(n)
  groups.sort((a, b) => b.length - a.length)
  for (let i = 0; i < 225; i++)
    game.input(seats[i % 2].id, { action: 'play', cell: groups[i % 2].shift(), revision: i })
  assert.equal(game.state.moves.length, 225)
  assert.equal(game.state.reason, 'draw')
})
test('电脑会堵住四连并优先取胜', () => {
  assert.equal(computerMove([0, 15, 1, 16, 2, 17, 3]), 4)
  assert.equal(computerMove([0, 15, 1, 16, 2, 17, 3, 18, 80]), 19)
})
