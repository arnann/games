import type { GameRules } from '../../../shared/multiplayer/protocol'
import { OfficeMatch, pets, maps } from '../shared/battle'

export default {
  min: 2,
  max: 12,
  settings: maps.length,
  avatars: pets.length,
  create: (players, map) => new OfficeMatch(players, map),
} satisfies GameRules
