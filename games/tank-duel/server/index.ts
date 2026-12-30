import type { GameRules } from '../../../shared/multiplayer/protocol'
import { Battle, settings } from '../shared/rules'
export default {
  min: 2,
  max: 6,
  avatars: 1,
  settings: settings.length,
  create: (players, i) => new Battle(players, i),
} satisfies GameRules
