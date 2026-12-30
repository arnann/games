import type { GameRules } from '../../../shared/multiplayer/protocol'
import { Game, settings } from '../shared/rules'
export default {
  min: 2,
  max: 4,
  avatars: 1,
  settings: settings.length,
  create: (players, i) => new Game(players, i),
} satisfies GameRules
