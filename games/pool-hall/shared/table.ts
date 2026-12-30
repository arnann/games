export const L = 48,
  R = 912,
  T = 54,
  B = 486,
  r = 12
export type Point = { x: number; y: number }
export type Ball = Point & { n: number; vx: number; vy: number; down: boolean }
export const pockets = [
  { x: L, y: T },
  { x: 480, y: T - 5 },
  { x: R, y: T },
  { x: L, y: B },
  { x: 480, y: B + 5 },
  { x: R, y: B },
]
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
export function rack(short = false) {
  const balls: Ball[] = []
  const add = (n: number, x: number, y: number) =>
    balls.push({ n, x, y, vx: 0, vy: 0, down: false })
  add(0, 264, 270)
  const order = short ? [1, 5, 2, 4, 3, 6] : [1, 10, 3, 6, 8, 14, 12, 5, 11, 7, 2, 15, 4, 13, 9]
  for (let row = 0; row < (short ? 3 : 5); row++) {
    for (let i = 0; i <= row; i++)
      add(order[balls.length - 1], 696 + row * 20.86, 270 + (i - row / 2) * 24.08)
  }
  return balls
}
export function freeSpot(balls: Ball[], p: Point) {
  return (
    Number.isFinite(p.x) &&
    Number.isFinite(p.y) &&
    p.x >= L + r &&
    p.x <= R - r &&
    p.y >= T + r &&
    p.y <= B - r &&
    pockets.every((h) => distance(p, h) > 26) &&
    balls.every((b) => !b.n || b.down || distance(b, p) > 2 * r + 0.05)
  )
}
export function spot(balls: Ball[]) {
  for (let y = 270; y >= T + r; y -= 26)
    for (let x = 264; x < R - r; x += 26) if (freeSpot(balls, { x, y })) return { x, y }
  throw Error('无可用摆球点')
}
export type HitLog = { first: number; rail: boolean; sunk: number[]; impact: number }
export function newLog(): HitLog {
  return { first: 0, rail: false, sunk: [], impact: 0 }
}

// 固定 4 毫秒一步，最高速下一步位移小于半个球径。球心坐标和绘图使用同一张 960 × 540 球桌。
export function integrate(balls: Ball[], log: HitLog) {
  const dt = 0.004
  for (const b of balls) {
    if (b.down || (!b.vx && !b.vy)) continue
    b.x += b.vx * dt
    b.y += b.vy * dt
    const speed = Math.hypot(b.vx, b.vy)
    const drag = Math.max(0, 1 - (132 / speed + 0.19) * dt)
    b.vx *= drag
    b.vy *= drag
    if (pockets.some((h) => distance(b, h) < (h.x === 480 ? 22 : 24))) {
      b.down = true
      b.vx = 0
      b.vy = 0
      log.sunk.push(b.n)
      continue
    }
    for (const axis of ['x', 'y'] as const) {
      const min = axis === 'x' ? L + r : T + r,
        max = axis === 'x' ? R - r : B - r
      if (b[axis] >= min && b[axis] <= max) continue
      const v = axis === 'x' ? 'vx' : 'vy'
      if (log.first) log.rail = true
      log.impact = Math.max(log.impact, Math.abs(b[v]) * 0.6)
      b[axis] = Math.min(max, Math.max(min, b[axis]))
      b[v] = Math.abs(b[v]) * (b[axis] === min ? 0.82 : -0.82)
    }
  }
  for (let i = 0; i < balls.length; i++) {
    const a = balls[i]
    if (a.down) continue
    for (let j = i + 1; j < balls.length; j++) {
      const b = balls[j]
      if (b.down) continue
      const dx = b.x - a.x,
        dy = b.y - a.y,
        d2 = dx * dx + dy * dy
      if (d2 >= 4 * r * r) continue
      const d = Math.sqrt(d2),
        nx = d ? dx / d : 1,
        ny = d ? dy / d : 0
      const offset = (2 * r - d) * 0.5
      a.x -= nx * offset
      a.y -= ny * offset
      b.x += nx * offset
      b.y += ny * offset
      const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny
      if (closing <= 0) continue
      if (!a.n && !log.first) log.first = b.n
      log.impact = Math.max(log.impact, closing)
      const impulse = 0.985 * closing
      a.vx -= nx * impulse
      a.vy -= ny * impulse
      b.vx += nx * impulse
      b.vy += ny * impulse
    }
  }
  return balls.some((b) => !b.down && (b.vx !== 0 || b.vy !== 0))
}

// 求母球沿瞄准线首次接触的位置，供预览和电脑选球共用。
export function trace(balls: Ball[], angle: number) {
  const [cue] = balls
  const x = Math.cos(angle),
    y = Math.sin(angle)
  let length = Math.min(
    x > 0 ? (R - r - cue.x) / x : x < 0 ? (L + r - cue.x) / x : Infinity,
    y > 0 ? (B - r - cue.y) / y : y < 0 ? (T + r - cue.y) / y : Infinity,
  )
  let target: Ball | undefined
  for (const b of balls) {
    if (b.down || !b.n) continue
    const dx = b.x - cue.x,
      dy = b.y - cue.y
    const along = x * dx + y * dy,
      cross = x * dy - y * dx
    if (along <= 0 || Math.abs(cross) > 2 * r) continue
    const hit = along - Math.sqrt(4 * r * r - cross * cross)
    if (hit < length) {
      length = hit
      target = b
    }
  }
  return { x: cue.x + x * length, y: cue.y + y * length, target }
}
