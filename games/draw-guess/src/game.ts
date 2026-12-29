import { ref, watch } from 'vue'
import { height, width, maxLines, palette, widths, type Edit, type Ink } from '../shared/types'

function render(canvas: HTMLCanvasElement, line: Ink) {
  const ctx = canvas.getContext('2d')!
  const { points, color, size } = line
  ctx.fillStyle = ctx.strokeStyle = palette[color]
  ctx.lineWidth = widths[size]
  ctx.lineJoin = ctx.lineCap = 'round'
  ctx.beginPath()
  if (points.length === 2) {
    ctx.arc(points[0], points[1], ctx.lineWidth / 2, 0, Math.PI * 2)
    ctx.fill()
  } else {
    ctx.moveTo(points[0], points[1])
    for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1])
    ctx.stroke()
  }
}

export function drawing(send: (action: Edit) => void, allowed: () => boolean) {
  const canvas = ref<HTMLCanvasElement>()
  const color = ref(0),
    size = ref(1),
    count = ref(0)
  const history: Ink[] = []
  let stroke: { pointer: number; ink: Ink } | undefined
  let timer = 0
  function stop() {
    if (stroke) flush()
    clearTimeout(timer)
    timer = 0
    stroke = undefined
  }
  function refresh() {
    const el = canvas.value
    if (!el) return
    const ctx = el.getContext('2d')!
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, width, height)
    for (const line of history) render(el, line)
  }
  watch(
    canvas,
    () => {
      stop()
      refresh()
    },
    { flush: 'post' },
  )
  function receive(reset: boolean, lines: Ink[], local = false) {
    if (reset) {
      stroke = undefined
      stop()
      history.length = 0
    }
    history.push(...lines)
    count.value = history.length
    if (reset) refresh()
    // 画手已经在指针移动时渲染了这些线段。
    else if (!local && canvas.value) for (const line of lines) render(canvas.value, line)
  }
  function offline(edit: Edit) {
    if (edit.kind === 'ink') return receive(false, [edit.ink], true)
    if (edit.kind === 'clear') return receive(true, [])
    do {
      if (history.pop()?.start) break
    } while (history.length)
    count.value = history.length
    refresh()
  }
  function flush() {
    clearTimeout(timer)
    timer = 0
    if (!stroke || !allowed() || count.value >= maxLines) return
    const ink = stroke.ink
    if (!ink.start && ink.points.length === 2) return
    send({ kind: 'ink', ink })
    stroke.ink = { ...ink, start: false, points: ink.points.slice(-2) }
  }
  function coords(event: PointerEvent) {
    const r = canvas.value!.getBoundingClientRect()
    return [
      Math.round(Math.max(0, Math.min(1, (event.clientX - r.left) / r.width)) * width),
      Math.round(Math.max(0, Math.min(1, (event.clientY - r.top) / r.height)) * height),
    ]
  }
  function down(event: PointerEvent) {
    if (
      !allowed() ||
      event.button !== 0 ||
      !event.isPrimary ||
      !canvas.value ||
      count.value >= maxLines
    )
      return
    canvas.value.setPointerCapture(event.pointerId)
    const ink = { start: true, color: color.value, size: size.value, points: coords(event) }
    stroke = { pointer: event.pointerId, ink }
    render(canvas.value, ink)
    timer = window.setTimeout(flush, 36)
  }
  function move(event: PointerEvent) {
    if (
      !stroke ||
      stroke.pointer !== event.pointerId ||
      !canvas.value ||
      !allowed() ||
      count.value >= maxLines
    )
      return
    const [x, y] = coords(event)
    const { ink } = stroke
    const last = ink.points.slice(-2)
    if (last[0] === x && last[1] === y) return
    render(canvas.value, { ...ink, points: [...last, x, y] })
    ink.points.push(x, y)
    if (ink.points.length >= 128) flush()
    else if (!timer) timer = window.setTimeout(flush, 36)
  }
  function end(event: PointerEvent) {
    if (stroke?.pointer !== event.pointerId) return
    if (event.type === 'pointerup') move(event)
    stop()
  }
  function save() {
    if (!canvas.value) return
    const link = document.createElement('a')
    link.download = '你画我猜-' + Date.now() + '.png'
    link.href = canvas.value.toDataURL('image/png')
    link.click()
  }
  return { canvas, color, size, count, down, move, end, stop, receive, offline, save }
}
