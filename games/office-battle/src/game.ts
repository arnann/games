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

export function dragAim(dx: number, dy: number, width: number, tilt: number): Vector {
  const distance = Math.hypot(dx, dy)
  if (distance < 5) return { x: 0, z: 0 }
  // 用屏幕距离决定力度，俯视角只修正方向。
  const power = Math.min(1, distance / Math.min(160, width * 0.28))
  const z = dy / tilt
  const scale = power / Math.hypot(dx, z)
  return { x: dx * scale, z: z * scale }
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
  function fireBots() {
    const state = match.state
    for (const c of state.chairs.slice(1)) {
      if (!c.out) match.input(c.id, botShot(c, state))
    }
  }
  return {
    match,
    get waiting() {
      return match.state.turn === 'aim' && !match.state.chairs[0].out
    },
    fire(shot: Shot) {
      if (!this.waiting) return
      match.input('0', shot)
      if (match.state.chairs[0].fired) fireBots()
    },
    tick(ms: number) {
      if (this.waiting) return
      match.step(ms)
      if (match.state.turn === 'aim' && match.state.chairs[0].out) fireBots()
    },
  }
}
