import type { GameRules } from '../../../shared/multiplayer/protocol'
import { Singles, settings } from '../shared/rules'
export default {
  min: 2,
  max: 2,
  avatars: 1,
  settings: settings.length,
  create: (players, setting) => new Singles(players, setting),
} satisfies GameRules
