import type { GameRules } from '../../../shared/multiplayer/protocol'
import { Landlords, settings } from '../shared/rules'
export default {
  min: 2,
  max: 3,
  avatars: 1,
  settings: settings.length,
  create: (players, setting) => new Landlords(players, setting),
} satisfies GameRules
