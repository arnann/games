import { onMounted, onUnmounted, ref } from 'vue'

export function useArena(
  paint: (ctx: CanvasRenderingContext2D, now: number) => void,
  keys: (e: KeyboardEvent) => void,
  reset: () => void,
) {
  const canvas = ref<HTMLCanvasElement>()
  let frame = 0
  const controller = new AbortController()
  onMounted(() => {
    const el = canvas.value!
    el.width = 1920
    el.height = 1080
    const ctx = el.getContext('2d')!
    ctx.scale(2, 2)
    function draw(t: number) {
      ctx.save()
      paint(ctx, t)
      ctx.restore()
      frame = requestAnimationFrame(draw)
    }
    const options = { signal: controller.signal }
    window.addEventListener('keydown', keys, options)
    window.addEventListener('keyup', keys, options)
    window.addEventListener('blur', reset, options)
    window.addEventListener(
      'pagehide',
      (event) => {
        if (!event.persisted) stop()
      },
      options,
    )
    frame = requestAnimationFrame(draw)
  })
  function stop() {
    controller.abort()
    cancelAnimationFrame(frame)
  }
  onUnmounted(stop)
  function point(e: PointerEvent) {
    const box = canvas.value!.getBoundingClientRect()
    return {
      x: ((e.clientX - box.left) * 960) / box.width,
      y: ((e.clientY - box.top) * 540) / box.height,
    }
  }
  return { canvas, point }
}
export function brushes(c: CanvasRenderingContext2D) {
  function box(x: number, y: number, w: number, h: number, color: string, r = 0) {
    c.fillStyle = color
    if (!r) return c.fillRect(x, y, w, h)
    c.beginPath()
    c.roundRect(x, y, w, h, r)
    c.fill()
  }
  function dot(x: number, y: number, r: number, color: string) {
    c.beginPath()
    c.arc(x, y, r, 0, Math.PI * 2)
    c.fillStyle = color
    c.fill()
  }
  function line(x: number, y: number, u: number, v: number, w: number, color: string) {
    c.strokeStyle = color
    c.lineWidth = w
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(u, v)
    c.stroke()
  }
  function text(label: string, x: number, y: number, size: number, color = '#fff') {
    c.fillStyle = color
    c.font = 'bold ' + size + 'px "Microsoft YaHei", sans-serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(label, x, y)
  }
  return { box, dot, line, text }
}
export function blast(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  progress: number,
) {
  const { dot, line } = brushes(c)
  c.save()
  c.globalAlpha = 1 - progress
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4,
      t = r * progress * (1.2 + (i % 3) * 0.4)
    line(
      x + t * Math.cos(a) * 0.68,
      y + t * Math.sin(a) * 0.68,
      x + t * Math.cos(a),
      y + t * Math.sin(a),
      4,
      '#ffdf6c',
    )
  }
  dot(x, y, r * (0.54 + progress * 0.55), '#ff722a')
  dot(x, y, r * 0.57, '#ffe24c')
  dot(x, y, r * 0.33, '#fff6cb')
  c.restore()
}
