import { brushes } from '@shared/multiplayer/arena'
import { colors, type State, type Car } from '../shared/race'
import { tracks, clamp, wrap, type Track } from '../shared/track'
import { origin, scenery } from './scenery'

type Context = CanvasRenderingContext2D
function coupe(c: Context, car: Car, now: number) {
  const { dot, box, line, text } = brushes(c)
  const color = colors[car.index]
  const glass = '#132738'
  c.save()
  c.rotate(Math.atan2(car.slide, Math.max(240, car.speed)) * 0.72)
  box(-39, -19, 85, 45, '#0c0e1a88', 12)
  for (const side of [-1, 1]) {
    if (car.boost || car.flash) {
      const tail = 30 + Math.sin(now / 33) * 9
      line(-39, side * 12, -40 - tail, side * 12, 10, '#15c9ffb0')
      line(-39, side * 12, -31 - tail, side * 12, 5, '#edfffd')
    }
    if (Math.abs(car.slide) > 130 || car.braking) {
      for (let i = 0; i < 6; i++) {
        const t = wrap(now / 170 + i / 6, 1)
        c.globalAlpha = (1 - t) * 0.43
        dot(-28 - t * 58, side * (18 + t * 6), 5 + t * 10, '#ffffff')
      }
      c.globalAlpha = 1
    }
    for (const x of [-30, 15]) box(x, side * 20 - 4, 17, 8, '#141a24', 3)
  }
  box(-41, -21, 82, 42, '#11182b', 10)
  box(-39, -20, 79, 40, color, 9)
  box(-37, -18, 74, 36, '#0002', 8)
  box(-35, -16, 73, 32, color, 7)
  box(-37, -4, 76, 8, '#fffadd')
  box(-37, -1, 76, 2, color)
  box(-23, -17, 42, 34, glass, 8)
  box(-12, -15, 19, 30, color, 4)
  box(9, -13, 5, 26, '#7bdcfaae', 2)
  box(-20, -11, 3, 22, '#6593a4', 1)
  for (const side of [-1, 1]) {
    line(21, side * 11, 32, side * 9, 2, '#17192f66')
    box(7, side * 21 - 3, 6, 6, color, 2)
    box(34, side * 12 - 5, 4, 10, '#ffffec', 2)
    box(-39, side * 12 - 5, 4, 10, car.braking ? '#fff7bc' : '#ff263b', 2)
    if (car.braking) dot(-39, side * 12, 8, '#ff39398c')
    line(-25, side * 18, 24, side * 18, 1.4, '#fff9')
  }
  box(-36, -22, 6, 44, '#131f31', 2)
  box(-34, -20, 1, 40, '#52637d')
  c.rotate(Math.PI / 2)
  dot(0, 2, 9, '#fff9ed')
  text(String(car.index + 1), 0, 3, 14, '#171f36')
  c.restore()
}
function mini(c: Context, s: State, track: Track, me: string) {
  const { box, dot } = brushes(c)
  c.save()
  c.translate(866, 76)
  box(-79, -61, 158, 122, '#10182ccf', 14)
  c.beginPath()
  for (const p of track.path) c.lineTo(p.x * 0.053, p.y * 0.053)
  c.closePath()
  c.strokeStyle = '#96adbb'
  c.lineWidth = 5
  c.stroke()
  box(-2, track.path[0].y * 0.053 - 6, 4, 12, '#fff')
  for (const car of s.cars
    .filter((a) => !a.left)
    .sort((a, b) => Number(a.id === me) - Number(b.id === me))) {
    const p = track.at(car.dist)
    const x = p.x * 0.053,
      y = p.y * 0.053
    const mine = car.id === me
    dot(x, y, mine ? 7.2 : 5.5, mine ? '#fff' : '#10182c')
    dot(x, y, mine ? 5 : 4, colors[car.index])
  }
  c.restore()
}
export function createRenderer(map: number, seats: number) {
  const track = tracks[map],
    layer = scenery(track, seats)
  let last = 0
  const view = new Map<string, { dist: number; offset: number }>()
  return (c: Context, s: State, me: string, now: number, online: boolean) => {
    const { box, line, text } = brushes(c)
    const mine = s.cars.find((a) => a.id === me)!
    const t = online ? 1 - Math.exp(-Math.min(100, now - last) / 38) : 1
    last = now
    for (const a of s.cars) {
      const old = view.get(a.id) ?? a
      view.set(a.id, {
        dist: old.dist + (a.dist - old.dist) * t,
        offset: old.offset + (a.offset - old.offset) * t,
      })
    }
    const focus = mine.finish ? (s.cars.find((a) => !a.finish && !a.left) ?? mine) : mine
    const pos = view.get(focus.id)!
    const center = track.at(pos.dist, pos.offset * 0.42)
    const heading = track.at(pos.dist + 55).angle
    const scale = 0.98 - focus.speed * 0.00047
    c.save()
    c.translate(480, 369)
    c.rotate(-Math.PI / 2 - heading)
    c.scale(scale, scale)
    c.translate(-center.x, -center.y)
    c.drawImage(layer, -origin.x, -origin.y)
    const racers = s.cars.filter((a) => !a.left && !a.finish)
    for (const a of racers) {
      const v = view.get(a.id)!
      const p = track.at(v.dist, v.offset)
      c.save()
      c.translate(p.x, p.y)
      c.rotate(p.angle)
      coupe(c, a, now)
      c.restore()
    }
    for (const a of racers) {
      const v = view.get(a.id)!
      const p = track.at(v.dist, v.offset)
      const label = a === mine ? '我' : a.name.slice(0, 5)
      c.save()
      c.translate(p.x, p.y)
      c.rotate(Math.PI / 2 + heading)
      const w = clamp(label.length * 14 + 14, 32, 90)
      box(-w / 2, -68, w, 20, '#0d1c33e8', 5)
      text(label, 0, -58, 13, colors[a.index])
      c.restore()
    }
    c.restore()
    if (focus.boost)
      for (let i = 0; i < 40; i++) {
        const x = 480 + ((i % 2) * 2 - 1) * (140 + ((i * 73) % 340))
        const y = wrap(now * 1.4 + i * 137, 710) - 90
        line(x, y, x + (x - 480) * 0.05, y + 60, 2, '#e4fdff73')
      }
    mini(c, s, track, me)
    box(15, 15, 156, 85, '#0c172ce6', 12)
    c.font = 'italic 900 43px Arial'
    c.textAlign = 'right'
    c.fillStyle = '#fff'
    c.fillText(String(Math.round(focus.speed * 0.48)), 108, 61)
    text('km/h', 135, 52, 14, '#bdd5e7')
    for (let i = 0; i < 18; i++)
      box(
        29 + i * 7.2,
        74,
        5.2,
        12,
        i < focus.speed / 30 ? (i >= 13 ? '#ff7644' : '#dfff50') : '#324056',
        1,
      )
    box(15, 465, 208, 60, '#0c172ce6', 12)
    text('氮气', 49, 485, 15, '#fff')
    text(Math.floor(focus.charge) + '%', 181, 485, 14, '#66ffe5')
    for (let i = 0; i < 2; i++) {
      const x = 29 + i * 92
      box(x, 502, 87, 10, '#3e4a5d', 3)
      const amt = clamp(focus.charge - i * 50, 0, 50)
      if (amt) box(x, 502, (87 * amt) / 50, 10, amt === 50 ? '#5bffe2' : '#46b2cd', 3)
    }
    if (s.time < 750) {
      const msg = s.time < 0 ? String(Math.ceil(-s.time / 1000)) : 'GO!'
      box(398, 152, 164, 89, '#0a1429e6', 18)
      text(msg, 480, 199, 60, s.time < 0 ? '#fff' : '#dcff47')
    } else {
      const msg = mine.finish
        ? '已冲线 · 观战 ' + focus.name
        : mine.hit
          ? '撞到护栏'
          : mine.flash
            ? '能量 +32%'
            : mine.boost
              ? '氮气加速'
              : ''
      if (msg) {
        box(341, 20, 278, 35, '#10182cdd', 10)
        text(msg, 480, 38, 17, mine.hit ? '#ff8866' : '#70ffe4')
      }
    }
  }
}
