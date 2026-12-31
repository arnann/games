import type { GameRules } from '../../../shared/multiplayer/protocol'
import { Brawl, settings } from '../shared/rules'
export default {
  min: 2,
  max: 8,
  avatars: 1,
  settings: settings.length,
  create: (players, index) => new Brawl(players, index),
} satisfies GameRules
