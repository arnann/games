import type { GameRules } from '../../../shared/multiplayer/protocol'
import { Village, settings } from '../shared/rules'
export default {
  min: 2,
  max: 6,
  settings: settings.length,
  avatars: 1,
  create: (players, setting) => new Village(players, setting),
} satisfies GameRules
