import type { GameRules } from '../../../shared/multiplayer/protocol'
import { Gomoku } from '../shared/rules'
export default {
  min: 2,
  max: 2,
  settings: 2,
  avatars: 1,
  create: (players, setting) => new Gomoku(players, setting),
} satisfies GameRules
