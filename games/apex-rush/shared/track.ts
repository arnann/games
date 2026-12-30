export const levels = ['入门', '普通', '困难', '专家']
type Theme = 'bay' | 'sunset' | 'coral' | 'lake' | 'canyon' | 'snow' | 'neon' | 'lava'
type Course = { name: string; level: 0 | 1 | 2 | 3; theme: Theme; hint: string; points: number[][] }

export const wrap = (n: number, len: number) => ((n % len) + len) % len
export const deltaAngle = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b))
export const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x))

// 用等弧长采样统一赛道绘制、路线进度和弯道受力。正偏移在车手右侧。
function circuit({ name, level, theme, hint, points }: Course) {
  const halfRoad = [196, 174, 158, 146][level]
  const edge = halfRoad - 24
  const drift = [0.14, 0.24, 0.275, 0.31][level]
  const samples: { x: number; y: number; length: number }[] = []
  let length = 0
  for (let i = 0; i <= points.length * 120; i++) {
    const span = Math.floor(i / 120)
    const t = i / 120 - span
    function coord(axis: number) {
      const [a, b, c, d] = [-1, 0, 1, 2].map((k) => points[wrap(span + k, points.length)][axis])
      return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (-a + 3 * b - 3 * c + d)))
    }
    const x = coord(0),
      y = coord(1)
    if (i) length += Math.hypot(samples[i - 1].x - x, samples[i - 1].y - y)
    samples.push({ x, y, length })
  }
  const count = Math.round(length / 6)
  const stride = length / count
  let j = 1
  const line = Array.from({ length: count }, (_, i) => {
    const dist = i * stride
    while (samples[j].length < dist) j++
    const a = samples[j - 1],
      b = samples[j],
      t = (dist - a.length) / (b.length - a.length)
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
  })
  const path = line.map((p, i) => {
    const a = line[wrap(i - 5, count)],
      b = line[wrap(i + 5, count)]
    return { ...p, angle: Math.atan2(b.y - a.y, b.x - a.x) }
  })
  function at(dist: number, offset = 0) {
    const index = wrap(dist, length) / stride
    const i = Math.floor(index),
      t = index - i
    const a = path[i % count],
      b = path[(i + 1) % count]
    const angle = a.angle + deltaAngle(b.angle, a.angle) * t
    const curve =
      deltaAngle(path[wrap(i + 10, count)].angle, path[wrap(i - 10, count)].angle) / (20 * stride)
    return {
      x: a.x + (b.x - a.x) * t - Math.sin(angle) * offset,
      y: a.y + (b.y - a.y) * t + Math.cos(angle) * offset,
      angle,
      curve,
    }
  }
  const offsets = [
    [-60, 25, 65, 0, -45, 55, -30, 10, 40, -60],
    [-87, 60, 96, -35, -92, 74, 0, 90, -72],
    [90, -70, 35, -95, 70, 85, -30, -90],
    [-80, 92, -78, 10, 83, -90, 62],
  ][level]
  const pads = offsets.map((offset, i) => ({
    dist: (length * (i + 0.55)) / offsets.length,
    offset,
  }))
  return { name, level, theme, hint, halfRoad, edge, drift, length, path, at, pads }
}
export const tracks = [
  circuit({
    name: '碧浪海湾',
    level: 1,
    theme: 'bay',
    hint: '长弯接短弯，提前切入内线',
    points: [
      [0, -850],
      [620, -850],
      [1060, -540],
      [1090, -10],
      [730, 350],
      [405, 825],
      [-160, 830],
      [-580, 540],
      [-1090, 270],
      [-1130, -420],
      [-680, -835],
    ],
  }),
  circuit({
    name: '日落港',
    level: 1,
    theme: 'sunset',
    hint: '港湾反向弯，出弯再加速',
    points: [
      [0, -830],
      [680, -840],
      [1100, -520],
      [1160, 235],
      [880, 810],
      [420, 810],
      [105, 560],
      [-100, 510],
      [-325, 600],
      [-615, 795],
      [-990, 645],
      [-1200, -70],
      [-960, -705],
      [-520, -830],
    ],
  }),
  circuit({
    name: '珊瑚环岛',
    level: 0,
    theme: 'coral',
    hint: '宽路大圆弧，适合初次上手',
    points: [
      [0, -720],
      [610, -680],
      [1060, -400],
      [1190, 0],
      [1060, 400],
      [610, 680],
      [0, 720],
      [-610, 680],
      [-1060, 400],
      [-1190, 0],
      [-1060, -400],
      [-610, -680],
    ],
  }),
  circuit({
    name: '翡翠湖畔',
    level: 0,
    theme: 'lake',
    hint: '湖边长直道，练习氮气超车',
    points: [
      [0, -795],
      [570, -745],
      [860, -440],
      [1000, 100],
      [960, 585],
      [550, 825],
      [0, 810],
      [-620, 695],
      [-1080, 385],
      [-1130, -190],
      [-800, -640],
    ],
  }),
  circuit({
    name: '赤岩峡谷',
    level: 2,
    theme: 'canyon',
    hint: '穿过双峡口，注意连续变向',
    points: [
      [0, -850],
      [580, -835],
      [1010, -680],
      [1160, -340],
      [970, -50],
      [960, 210],
      [1060, 570],
      [840, 835],
      [420, 770],
      [0, 574],
      [-420, 755],
      [-780, 835],
      [-1115, 580],
      [-1060, 210],
      [-890, -70],
      [-945, -475],
      [-620, -800],
    ],
  }),
  circuit({
    name: '松林雪径',
    level: 2,
    theme: 'snow',
    hint: '雪林回头弯，提早收油刹车',
    points: [
      [0, -840],
      [630, -840],
      [1070, -650],
      [1150, -320],
      [945, -45],
      [680, 190],
      [575, 510],
      [350, 825],
      [-200, 815],
      [-780, 820],
      [-1120, 510],
      [-1030, 150],
      [-745, -180],
      [-690, -535],
      [-455, -815],
    ],
  }),
  circuit({
    name: '霓虹回廊',
    level: 3,
    theme: 'neon',
    hint: '狭窄的双回头弯，留出会车空间',
    points: [
      [0, -855],
      [620, -855],
      [1050, -730],
      [1180, -410],
      [990, -188],
      [480, -180],
      [292, 65],
      [470, 318],
      [915, 360],
      [1100, 573],
      [1005, 815],
      [580, 890],
      [0, 820],
      [-720, 870],
      [-1130, 650],
      [-1110, 300],
      [-765, 105],
      [-705, -170],
      [-880, -480],
      [-720, -805],
    ],
  }),
  circuit({
    name: '熔岩之心',
    level: 3,
    theme: 'lava',
    hint: '两侧急弯夹发卡，直道很短',
    points: [
      [0, -755],
      [475, -855],
      [930, -780],
      [1160, -500],
      [1060, -180],
      [890, 85],
      [945, 455],
      [805, 795],
      [475, 815],
      [254, 530],
      [0, 385],
      [-254, 530],
      [-490, 800],
      [-825, 780],
      [-1100, 460],
      [-1000, 95],
      [-838, -210],
      [-872, -580],
      [-550, -870],
    ],
  }),
]
export type Track = (typeof tracks)[number]
