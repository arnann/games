export const durations = [60, 30, 90]
// 房间协议用一个整数表示设置，前一组保留原来的时间选项。
export const roundOptions = [0, 1, 2, 3, 5, 10]
export const settings = roundOptions.flatMap((rounds) =>
  durations.map((seconds) => ({ rounds, seconds })),
)
export function roundsFor(setting: number, players: number) {
  return settings[setting].rounds || (players <= 2 ? 5 : players <= 4 ? 3 : 2)
}
export const palette = [
  '#252438',
  '#818198',
  '#f34f65',
  '#ff8e34',
  '#ffcc28',
  '#43c36e',
  '#00b8be',
  '#3280ee',
  '#8654ed',
  '#fc75bf',
  '#965332',
  '#ffffff',
]
export const widths = [4, 9, 18, 34]
export const width = 960,
  height = 600
export type Ink = { start: boolean; color: number; size: number; points: number[] }
export type Edit = { kind: 'ink'; ink: Ink } | { kind: 'undo' | 'clear' }
export type Action = Edit | { kind: 'choose'; index: number } | { kind: 'guess'; text: string }
export type Person = { id: string; name: string; score: number; gain: number; solved: boolean }
export type Round = {
  phase: 'choose' | 'draw' | 'reveal' | 'end'
  round: number
  rounds: number
  turn: number
  total: number
  painter: string
  players: Person[]
  left: number
  category: string
  length: number
  answer: string
  messages: { name: string; text: string; correct: boolean }[]
  options?: string[]
  patch?: { reset: boolean; lines: Ink[] }
}

export function validInk(ink: Ink) {
  return (
    !!ink &&
    typeof ink.start === 'boolean' &&
    Number.isInteger(ink.color) &&
    ink.color >= 0 &&
    ink.color < palette.length &&
    Number.isInteger(ink.size) &&
    ink.size >= 0 &&
    ink.size < widths.length &&
    Array.isArray(ink.points) &&
    ink.points.length >= 2 &&
    ink.points.length <= 128 &&
    ink.points.length % 2 === 0 &&
    ink.points.every((v, i) => Number.isInteger(v) && v >= 0 && v <= (i % 2 ? height : width))
  )
}
export const maxLines = 4000
