import { OfficeMatch, botShot, type Shot, type Vector } from '../shared/battle'
import type { Profile } from '@shared/multiplayer/protocol'

const moves: Record<string, [number, number]> = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
}
const aliases: Record<string, string> = {
  KeyW: 'ArrowUp',
  KeyS: 'ArrowDown',
  KeyA: 'ArrowLeft',
  KeyD: 'ArrowRight',
}

export function keyboardAim(aim: Vector, code: string) {
  if (code === 'Space') return { x: 0, z: 0 }
  const step = moves[aliases[code] ?? code]
  if (step) return { x: aim.x + step[0] * 0.2, z: aim.z + step[1] * 0.2 }
}

export function practice(profile: Profile, map: number) {
  const players = [profile.name, '奶糖', '小卷', '虾饺', '豆花'].map((name, i) => ({
    name,
    avatar: (profile.avatar + i) % 8,
    id: String(i),
    online: true,
    ready: true,
  }))
  const match = new OfficeMatch(players, map)
  let waiting = true
  function aimBots() {
    const state = match.state
    for (const c of state.chairs.slice(1)) {
      if (!c.out) match.input(c.id, botShot(c, state))
    }
  }
  aimBots()
  return {
    match,
    get waiting() {
      return waiting
    },
    input(shot: Shot) {
      if (shot.round === match.state.round && Math.hypot(shot.x, shot.z) > 0) waiting = false
      match.input('0', shot)
    },
    fire() {
      if (!waiting) match.launch()
    },
    tick(ms: number) {
      if (waiting) return
      const round = match.state.round
      match.step(ms)
      if (round !== match.state.round) aimBots()
    },
  }
}
