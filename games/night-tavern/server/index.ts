import type { GameRules } from '../../../shared/multiplayer/protocol'
import { Tavern, settings } from '../shared/rules'
export default {
  min: 2,
  max: 4,
  avatars: 1,
  settings: settings.length,
  create: (players, setting) => new Tavern(players, setting),
} satisfies GameRules
