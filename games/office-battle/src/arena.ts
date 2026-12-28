import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { maps, powers, colors, type Battle, type Vector } from '../shared/battle'

export function arena(root: HTMLElement, map: number) {
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-12, 12, 10, -10, 0.1, 120)
  const renderer = new T.WebGLRenderer({ antialias: true })
  const labels = document.createElement('canvas'),
    ctx = labels.getContext('2d')!
  root.prepend(renderer.domElement, labels)
  const theme = maps[map]
  scene.background = new T.Color(theme.sky)
  scene.fog = new T.Fog(theme.sky, 39, 62)
  camera.position.set(0, 26, 18)
  camera.lookAt(0, 0, 0)
  const sun = new T.DirectionalLight(0xfff4e6, 2.05)
  sun.position.set(-5, 11, 6)
  scene.add(new T.HemisphereLight(0xfffaff, 0xffdddc, 1.86), sun)
  const ink = '#24304a'
  const materials = new Map<string, T.MeshStandardMaterial>()
  const geometry = new Map<string, T.BufferGeometry>()
  function shape(
    parent: T.Object3D,
    color: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    kind = 'box',
  ) {
    if (!materials.has(color))
      materials.set(color, new T.MeshStandardMaterial({ color, roughness: 0.8 }))
    const key = kind === 'soft' ? [w, h, d].join() : kind
    if (!geometry.has(key))
      geometry.set(
        key,
        kind === 'soft'
          ? new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.23)
          : kind === 'ball'
            ? new T.SphereGeometry(0.5, 16, 12)
            : kind === 'cyl'
              ? new T.CylinderGeometry(0.5, 0.5, 1, 32)
              : new T.BoxGeometry(),
      )
    const mesh = new T.Mesh(geometry.get(key), materials.get(color))
    mesh.position.set(x, y, z)
    if (kind !== 'soft') mesh.scale.set(w, h, d)
    parent.add(mesh)
    return mesh
  }
  const stage = new T.Group()
  scene.add(stage)
  shape(stage, ink, 0, -0.57, 0, 16.15, 0.6, 16.15, 'soft')
  shape(stage, theme.edge, 0, -0.29, 0, 16.1, 0.46, 16.1, 'soft')
  shape(stage, theme.floor, 0, -0.1, 0, 16, 0.2, 16)
  for (let i = -7; i < 8; i += 2) {
    shape(stage, theme.edge, i, 0.005, 0, 0.022, 0.01, 16)
    shape(stage, theme.edge, 0, 0.005, i, 16, 0.01, 0.022)
  }
  for (let i = 0; i < 4; i++) {
    const edge = new T.Group()
    stage.add(edge)
    edge.rotation.y = (i * Math.PI) / 2
    shape(edge, theme.edge, 0, 0.012, -7.82, 16, 0.02, 0.36)
    shape(edge, '#fff5d8', 0, 0.015, -7.55, 15.2, 0.02, 0.08)
    for (let n = -10; n <= 10; n++)
      shape(edge, '#fff3ce', n * 0.74, 0.03, -7.82, 0.33, 0.015, 0.32).rotation.y = 0.42
    shape(edge, '#fff8dc', 0, 0.02, -1, 0.7, 0.02, 0.06)
    shape(edge, '#fff8dc', 1.8, 0.02, -1.8, 0.74, 0.02, 0.09)
    shape(edge, '#fff8dc', 1.8, 0.02, -1.5, 0.09, 0.02, 0.64)
  }
  const obstacles = theme.blocks.map(([x, z, r]) => {
    const obj = new T.Group()
    obj.position.set(x, 0, z)
    scene.add(obj)
    shape(obj, ink, 0, 0.25, 0, r * 1.85, 0.5, r * 1.85, 'cyl')
    shape(obj, theme.edge, 0, 0.55, 0, r * 2, 0.25, r * 2, 'cyl')
    shape(obj, '#fff2ce', 0, 0.72, 0, r * 1.87, 0.1, r * 1.87, 'cyl')
    if (map === 4) {
      shape(obj, ink, 0, 1, 0, 0.88, 0.8, 0.88, 'soft')
      for (let i = 0; i < 3; i++) shape(obj, '#47ebd7', 0, 1 + i * 0.14, 0.46, 0.59, 0.05, 0.06)
    } else if (map === 1) {
      shape(obj, ink, 0, 0.8, 0, 1.1, 0.06, 0.7)
      shape(obj, '#557298', 0, 1.1, -0.32, 1.1, 0.65, 0.06).rotation.x = -0.26
    } else {
      shape(obj, theme.edge, 0, 1, 0, r, 0.47, r, 'cyl')
      for (let i = -1; i <= 1; i++)
        shape(
          obj,
          i ? '#21ae85' : '#64d779',
          i * 0.2,
          1.27,
          0,
          0.32,
          0.7,
          0.42,
          'ball',
        ).rotation.z = -i * 0.65
    }
    return { obj, extent: Math.max(Math.abs(x), Math.abs(z)) + r }
  })
  // Rooftops and lit windows sit well below the playing surface.
  for (let i = 0; i < 32; i++) {
    const side = i % 4,
      n = Math.floor(i / 4),
      k = n * 4 - 14
    const x = side < 2 ? (side ? 1 : -1) * (11 + Math.sin(n * 42)) : k
    const z = side < 2 ? k : side === 2 ? -17 : 9
    const y = -5 - ((i * 37) % 9)
    const building = new T.Group()
    scene.add(building)
    building.position.set(x, y, z)
    const wall =
      map === 4
        ? '#47529c'
        : ['#5796bd', '#509ec5', '#6596c6', '#46a8b2', '#686cb2', '#8d66bb'][map]
    shape(building, wall, 0, -6, 0, 3.5, 12, 3.6)
    shape(building, '#a0cee1', 0, 0, 0, 3.65, 0.23, 3.75)
    shape(building, wall, 0.5, 0.28, -0.5, 1.5, 0.45, 1.23)
    shape(building, '#d4edf2', 0.5, 0.55, -0.5, 0.88, 0.12, 0.88, 'cyl')
    for (let j = 0; j < 5; j++)
      shape(building, map === 4 ? '#ffdc89' : '#a2dbf0', 0, -0.65 - j * 1.25, 1.82, 2.9, 0.54, 0.02)
  }
  function model(avatar: number, color: string) {
    const g = new T.Group()
    scene.add(g)
    const fur = [
      '#ff9a28',
      '#fff1eb',
      '#fffdfa',
      '#b7714c',
      '#f0bf7d',
      '#ff9fbc',
      '#71ce51',
      '#354966',
    ][avatar]
    const ear = [2, 4, 7].includes(avatar) ? ink : fur
    shape(g, ink, 0, 0.24, 0, 0.85, 0.19, 0.85, 'cyl')
    for (const side of [-1, 1]) {
      for (const z of [-1, 1]) {
        shape(g, ink, side * 0.43, 0.17, z * 0.35, 0.23, 0.29, 0.32, 'soft')
        shape(g, ink, side * 0.26, 0.25, z * 0.2, 0.53, 0.11, 0.13).rotation.y = -side * z * 0.65
      }
      shape(g, ink, side * 0.61, 0.81, 0.02, 0.15, 0.55, 0.16)
      shape(g, color, side * 0.61, 1, 0.04, 0.24, 0.2, 0.63, 'soft')
      shape(g, fur, side * 0.53, 1.15, 0.24, 0.32, 0.36, 0.41, 'ball')
      shape(g, ink, side * 0.28, 0.66, 0.71, 0.39, 0.37, 0.44, 'soft')
      shape(
        g,
        fur,
        side * 0.42,
        1.58,
        0.1,
        0.48,
        avatar === 1 ? 1.1 : 0.53,
        0.43,
        'ball',
      ).position.y = avatar === 1 ? 2.41 : 2.08
      shape(
        g,
        ear,
        side * 0.46,
        2.07,
        0.04,
        0.48,
        avatar === 1 ? 0.86 : 0.52,
        0.45,
        avatar === 0 ? 'soft' : 'ball',
      ).rotation.z = -side * 0.4
      if (avatar === 1) shape(g, '#ff9dba', side * 0.42, 2.46, 0.25, 0.19, 0.74, 0.1, 'ball')
    }
    shape(g, color, 0, 0.53, 0, 1.32, 0.32, 1.23, 'soft')
    shape(g, color, 0, 1.07, -0.55, 1.26, 1.18, 0.28, 'soft').rotation.x = -0.19
    shape(g, '#fffaf0', 0, 1, 0, 0.94, 0.83, 0.92, 'soft')
    shape(g, '#e33846', 0, 1, 0.47, 0.17, 0.49, 0.08)
    shape(g, fur, 0, 1.72, 0.14, 1.42, 1.06, 1.26, 'soft')
    shape(g, avatar === 5 ? '#ef6c97' : '#ffead2', 0, 1.69, 0.72, 0.53, 0.38, 0.23, 'ball')
    shape(g, avatar === 7 ? '#ffac42' : ink, 0, 1.76, 0.849, 0.16, 0.12, 0.12, 'ball')
    for (const side of [-1, 1]) {
      if (avatar === 2) shape(g, ink, side * 0.34, 1.95, 0.71, 0.4, 0.4, 0.15, 'ball')
      shape(g, ink, side * 0.34, 1.98, 0.756, 0.16, 0.25, 0.12, 'ball')
      shape(g, '#ffffff', side * 0.34 - 0.02, 2.04, 0.82, 0.056, 0.07, 0.04, 'ball')
      shape(g, '#ff8074', side * 0.5, 1.8, 0.74, 0.22, 0.09, 0.06, 'ball')
    }
    if (avatar === 0)
      for (const k of [-1, 0, 1]) shape(g, '#db5a18', k * 0.22, 2.25, 0.21, 0.11, 0.045, 0.43)
    return g
  }
  const cast = new Map<string, { body: T.Group; shadow: T.Mesh; impact: number; fall: number }>()
  const particles: { x: number; y: number; life: number; color: string }[] = []
  const point = new T.Vector3()
  let width = 0,
    height = 0,
    zoom = 8
  const tilt = camera.position.y / camera.position.length()
  function project(x: number, z: number, y = 0) {
    point.set(x, y, z).project(camera)
    return [((point.x + 1) * width) / 2, ((1 - point.y) * height) / 2]
  }
  function pointerAim(me: Vector, dx: number, dy: number, click: boolean) {
    const scale = height / (camera.top - camera.bottom)
    if (!scale) return
    if (click) {
      const [x, y] = project(me.x, me.z, 1.1)
      dx -= x
      dy -= y
      if (Math.hypot(dx, dy) < 6) return { x: 0, z: 0 }
    }
    // 满力滑行约 9 格。单击按场地距离换算，拖动使用固定的短行程。
    const distance = click ? 9 * scale : Math.min(145, width * 0.28)
    return { x: dx / distance, z: dy / (tilt * distance) }
  }
  function tag(text: string, x: number, y: number, bg: string, size: number, fg = 'white') {
    ctx.font = 'bold ' + size + 'px system-ui'
    const w = ctx.measureText(text).width + 14
    x = Math.max(w / 2 + 2, Math.min(width - w / 2 - 2, x))
    y = Math.max(size * 0.85, y)
    ctx.fillStyle = bg
    ctx.beginPath()
    ctx.roundRect(x - w / 2, y - size * 0.78, w, size * 1.58, 7)
    ctx.fill()
    ctx.fillStyle = fg
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, x, y)
  }
  const shadowMat = new T.MeshStandardMaterial({
    color: '#3e284a',
    transparent: true,
    opacity: 0.22,
  })
  function draw(s: Battle, id: string, aim: Vector, dt: number) {
    if (width !== root.clientWidth || height !== root.clientHeight) {
      width = root.clientWidth
      height = root.clientHeight
      if (!width || !height) return
      const ratio = Math.min(2, devicePixelRatio)
      labels.width = width * ratio
      labels.height = height * ratio
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      renderer.setPixelRatio(ratio)
      renderer.setSize(width, height, false)
    }
    if (!width || !height) return
    zoom += (s.half - zoom) * Math.min(1, dt / 210)
    stage.scale.set(zoom / 8, 1, zoom / 8)
    for (const { obj, extent } of obstacles) obj.visible = extent <= s.half
    const halfH = Math.max(zoom * 0.823 + 1.68, ((zoom + 1.45) * height) / width)
    camera.top = halfH + 0.55
    camera.bottom = -halfH + 0.55
    camera.right = (halfH * width) / height
    camera.left = -camera.right
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    ctx.clearRect(0, 0, width, height)
    const scale = height / (halfH * 2)
    const font = Math.max(11, Math.min(15, scale * 0.47))
    const ring = (x: number, z: number, r: number, color: string, line: number) => {
      const [a, b] = project(x, z)
      ctx.beginPath()
      ctx.ellipse(a, b, r * scale, r * scale * 0.823, 0, 0, Math.PI * 2)
      ctx.strokeStyle = color
      ctx.lineWidth = line
      ctx.stroke()
    }
    if (s.turn !== 'over' && s.round < 15) {
      const edge = Math.max(1.7, 8 - s.round * 0.49)
      const [x, y] = project(-edge, -edge)
      ctx.strokeStyle = '#e53246'
      ctx.lineWidth = 2
      ctx.setLineDash([6, 6])
      ctx.strokeRect(x, y, edge * scale * 2, edge * scale * 1.646)
      ctx.setLineDash([])
    }
    for (const item of s.items) {
      const [x, y] = project(item.x, item.z)
      tag(powers[item.kind], x, y, '#ffffffec', font + 5)
    }
    for (const [i, c] of s.chairs.entries()) {
      if (!cast.has(c.id)) {
        const body = model(c.avatar, colors[i])
        const shadow = shape(scene, ink, c.x, 0.06, c.z, 1.65, 0.01, 1.32, 'cyl')
        shadow.material = shadowMat
        body.position.set(c.x, 0, c.z)
        cast.set(c.id, { body, shadow, impact: c.impact, fall: c.out ? 2 : 0 })
      }
      const unit = cast.get(c.id)!
      const { body, shadow } = unit
      const p = body.position
      const lerp = Math.min(1, dt / 48)
      p.x += (c.x - p.x) * lerp
      p.z += (c.z - p.z) * lerp
      shadow.position.set(p.x, 0.06, p.z)
      shadow.visible = !c.out
      if (c.out) {
        unit.fall += dt / 530
        body.rotation.z += dt * 0.009
        body.scale.setScalar(Math.max(0, 1 - unit.fall))
        p.y = -unit.fall * unit.fall * 6
        body.visible = unit.fall < 1
        continue
      }
      body.rotation.y = Math.sin(i * 7) * 0.34 + Math.min(1, Math.max(-1, c.vx * 0.055))
      body.rotation.z = -Math.min(0.3, Math.max(-0.3, c.vx * 0.03))
      const [x, y] = project(p.x, p.z, 3.08)
      if (c.impact !== unit.impact) {
        particles.push({ x, y, life: 1, color: colors[i] })
        unit.impact = c.impact
      }
      const mine = id === c.id
      if (mine || c.power === 1) ring(p.x, p.z, 1.03, c.power === 1 ? '#167ef5' : '#fff', 4)
      tag(
        (mine ? '你 · ' : '') + c.name + (c.power >= 0 ? ' ' + powers[c.power] : ''),
        x,
        y - 6,
        mine ? '#ffdd39' : ink,
        font,
        mine ? ink : 'white',
      )
    }
    for (const fx of particles) {
      fx.life -= dt / 410
      if (fx.life <= 0) continue
      ctx.globalAlpha = fx.life
      for (let j = 0; j < 9; j++) {
        const distance = (1 - fx.life) * 53 + 13
        ctx.fillStyle = j % 2 ? fx.color : '#fff'
        ctx.fillRect(fx.x + Math.cos(j * 0.7) * distance, fx.y + Math.sin(j * 0.7) * distance, 6, 6)
      }
      ctx.globalAlpha = 1
    }
    while (particles.length && particles[0].life <= 0) particles.shift()
    const me = s.chairs.find((c) => c.id === id)
    if (s.turn === 'aim' && me && !me.out && Math.hypot(aim.x, aim.z) > 0.01) {
      const [x, y] = project(me.x, me.z, 1.1)
      const length = Math.max(28, Math.hypot(aim.x, aim.z * 0.823) * Math.min(5.4 * scale, 170))
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(Math.atan2(aim.z * 0.823, aim.x))
      ctx.beginPath()
      ctx.moveTo(0, -5)
      ctx.lineTo(length - 18, -5)
      ctx.lineTo(length - 18, -13)
      ctx.lineTo(length + 4, 0)
      ctx.lineTo(length - 18, 13)
      ctx.lineTo(length - 18, 5)
      ctx.lineTo(0, 5)
      ctx.closePath()
      ctx.lineWidth = 4
      ctx.strokeStyle = ink
      ctx.stroke()
      ctx.fillStyle = '#ffdc32'
      ctx.fill()
      ctx.restore()
    }
    renderer.render(scene, camera)
  }
  function dispose() {
    for (const item of [...materials.values(), ...geometry.values(), shadowMat]) item.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
    renderer.domElement.remove()
    labels.remove()
  }
  return { draw, dispose, pointerAim }
}
