import type { Match, Player } from '../../../shared/multiplayer/protocol'

export const size = 15
export const names = ['黑棋', '白棋']
export type Seat = Pick<Player, 'id' | 'name'>
export type Position = {
  seats: Seat[]
  moves: number[]
  line: number[]
  winner: string
  reason: '' | 'five' | 'draw' | 'resign' | 'left'
  undo: string
  revision: number
}
export function grid(moves: number[]) {
  const cells = new Uint8Array(size * size)
  moves.forEach((cell, i) => (cells[cell] = 1 + (i % 2)))
  return cells
}
export const axes = [
  [1, 0],
  [0, 1],
  [1, 1],
  [1, -1],
]
export function offset(cell: number, dx: number, dy: number) {
  const x = (cell % size) + dx,
    y = Math.floor(cell / size) + dy
  return x < 0 || y < 0 || x >= size || y >= size ? -1 : y * size + x
}
export function winningLine(cells: Uint8Array, cell: number) {
  if (!cells[cell]) return []
  for (const [dx, dy] of axes) {
    const run = [cell]
    for (const sign of [1, -1]) {
      let index = offset(cell, dx * sign, dy * sign)
      while (cells[index] === cells[cell]) {
        if (sign === 1) run.push(index)
        else run.unshift(index)
        index = offset(index, dx * sign, dy * sign)
      }
    }
    if (run.length >= 5) return run
  }
  return []
}
export type Action = 'play' | 'undo' | 'accept' | 'decline' | 'cancel' | 'resign'
export type Command = { action: Action; revision: number; cell?: number }

export class Gomoku implements Match<Position> {
  state: Position
  constructor(players: Seat[], first = 0) {
    const seats = players.map(({ id, name }) => ({ id, name }))
    if (first === 1) seats.reverse()
    this.state = { seats, moves: [], winner: '', reason: '', line: [], undo: '', revision: 0 }
  }
  finished() {
    return !!this.state.reason
  }
  step() {
    /* 回合制，无需计时 */
  }
  rename(id: string, name: string) {
    const player = this.state.seats.find((p) => p.id === id)
    if (player) {
      player.name = name
      this.state.revision++
    }
  }
  remove(id: string) {
    const s = this.state
    if (this.finished() || !s.seats.some((p) => p.id === id)) return
    s.winner = s.seats.find((p) => p.id !== id)!.id
    s.reason = 'left'
    s.undo = ''
  }
  input(id: string, data: unknown) {
    const s = this.state
    const command = data as Partial<Command> | null
    if (this.finished() || command?.revision !== s.revision || !s.seats.some((p) => p.id === id))
      return
    const { action, cell } = command
    const mine = s.seats[s.moves.length % 2].id === id
    if (action === 'resign') {
      this.remove(id)
      s.reason = 'resign'
    } else if (s.undo) {
      if (id === s.undo) {
        if (action !== 'cancel') return
      } else if (action === 'accept') s.moves.pop()
      else if (action !== 'decline') return
      s.undo = ''
    } else if (action === 'undo' && s.moves.length && !mine) {
      s.undo = id
    } else if (
      action === 'play' &&
      mine &&
      typeof cell === 'number' &&
      Number.isInteger(cell) &&
      cell >= 0 &&
      cell < size * size &&
      !s.moves.includes(cell)
    ) {
      s.moves.push(cell)
      s.line = winningLine(grid(s.moves), cell)
      if (s.line.length) {
        s.winner = id
        s.reason = 'five'
      } else if (s.moves.length === size * size) s.reason = 'draw'
    } else return
    s.revision++
  }
}
