import type { GameRules } from '../../../shared/multiplayer/protocol'
import { PoolMatch, settings } from '../shared/rules'
export default {
  min: 2,
  max: 4,
  avatars: 1,
  settings: settings.length,
  create: (players, setting) => new PoolMatch(players, setting),
} satisfies GameRules
