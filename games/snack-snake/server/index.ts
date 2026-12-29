import type { GameRules } from '../../../shared/multiplayer/protocol'
import { SnakeMatch, colors, durations } from '../shared/snake'

export default {
  min: 2,
  max: colors.length,
  avatars: colors.length,
  settings: durations.length,
  create: (players, setting) => new SnakeMatch(players, setting),
} satisfies GameRules
