import type { GameRules } from '../../../shared/multiplayer/protocol'
import { Clash, settings } from '../shared/rules'
export default {
  min: 2,
  max: 4,
  settings: settings.length,
  avatars: 1,
  create: (players, setting) => new Clash(players, setting),
} satisfies GameRules
