import type { GameRules } from '../../../shared/multiplayer/protocol'
import { Race, modes } from '../shared/race'

export default {
  min: 2,
  max: 4,
  settings: modes.length,
  avatars: 1,
  create: (players, setting) => new Race(players, setting),
} satisfies GameRules
