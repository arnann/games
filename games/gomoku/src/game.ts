import { axes, grid, offset, size } from '../shared/rules'

function evaluate(cells: Uint8Array, cell: number, stone: number) {
  let score = 0
  for (const [dx, dy] of axes) {
    let length = 1,
      open = 0
    for (const sign of [1, -1]) {
      let c = offset(cell, dx * sign, dy * sign)
      while (cells[c] === stone) {
        length++
        c = offset(c, dx * sign, dy * sign)
      }
      if (cells[c] === 0) open++
    }
    if (length >= 5) return 1000000
    if (open) score += [0, 2, 20, 400, 9000][length] * (open === 2 ? 6 : 1)
  }
  return score
}

export function computerMove(moves: number[]) {
  const cells = grid(moves)
  const side = 1 + (moves.length % 2)
  let choice = -1,
    best = -Infinity
  for (let cell = 0; cell < cells.length; cell++) {
    if (cells[cell]) continue
    const center = (size - 1) / 2
    const weight =
      evaluate(cells, cell, side) +
      evaluate(cells, cell, 3 - side) * 0.9 -
      Math.hypot((cell % size) - center, Math.floor(cell / size) - center)
    if (weight > best) {
      choice = cell
      best = weight
    }
  }
  return choice
}
