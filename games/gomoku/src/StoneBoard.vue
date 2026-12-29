<script setup lang="ts">
import { ref, watchEffect } from 'vue'
import { size } from '../shared/rules'
const props = defineProps<{ moves: number[]; line: number[]; enabled: boolean; demo?: boolean }>()
const emit = defineEmits<{ place: [cell: number] }>()
const surface = ref<HTMLCanvasElement>()
const cursor = ref(-1)
const step = 64,
  extent = (size + 1) * step
const pos = (n: number) => step * (n + 1)
const x = (n: number) => pos(n % size),
  y = (n: number) => pos(Math.floor(n / size))
function hit(e: MouseEvent) {
  const r = surface.value!.getBoundingClientRect()
  const col = Math.round(((e.clientX - r.left) / r.width) * (size + 1)) - 1
  const row = Math.round(((e.clientY - r.top) / r.height) * (size + 1)) - 1
  return col >= 0 && row >= 0 && col < size && row < size ? col + row * size : -1
}
function place(n: number) {
  if (props.enabled && n >= 0 && !props.moves.includes(n)) emit('place', n)
}
function key(e: KeyboardEvent) {
  if (!props.enabled) return
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    place(cursor.value)
    return
  }
  const n = cursor.value < 0 ? 112 : cursor.value
  const delta: Record<string, number> = {
    ArrowUp: -size,
    ArrowDown: size,
    ArrowLeft: n % size ? -1 : 0,
    ArrowRight: n % size === size - 1 ? 0 : 1,
  }
  if (delta[e.key] !== undefined) {
    e.preventDefault()
    cursor.value = Math.min(size * size - 1, Math.max(0, n + delta[e.key]))
  }
}
watchEffect(() => {
  const ctx = surface.value?.getContext('2d')
  if (!ctx) return
  ctx.clearRect(0, 0, extent, extent)
  function disc(cx: number, cy: number, r: number, color: string | CanvasGradient) {
    ctx!.fillStyle = color
    ctx!.beginPath()
    ctx!.arc(cx, cy, r, 0, Math.PI * 2)
    ctx!.fill()
  }
  ctx.font = 'bold 21px Georgia'
  ctx.fillStyle = '#69411e'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.strokeStyle = '#79512b'
  ctx.lineWidth = 2
  ctx.beginPath()
  for (let i = 0; i < size; i++) {
    ctx.moveTo(pos(i), step)
    ctx.lineTo(pos(i), extent - step)
    ctx.moveTo(step, pos(i))
    ctx.lineTo(extent - step, pos(i))
    ctx.fillText(String.fromCharCode(65 + i), pos(i), extent - 27)
    ctx.fillText(String(size - i), 26, pos(i))
  }
  ctx.stroke()
  ctx.strokeRect(step, step, extent - 2 * step, extent - 2 * step)
  for (const c of [48, 56, 112, 168, 176]) disc(x(c), y(c), 7, '#563512')
  function stone(cell: number, black: boolean) {
    const a = x(cell),
      b = y(cell)
    const grad = ctx!.createRadialGradient(a - 10, b - 14, 0, a, b, 31)
    grad.addColorStop(0, black ? '#676c6c' : 'white')
    grad.addColorStop(0.44, black ? '#252a2a' : '#fffdf3')
    grad.addColorStop(1, black ? '#080e10' : '#cac0a9')
    ctx!.shadowColor = '#46260894'
    ctx!.shadowBlur = 6
    ctx!.shadowOffsetY = 5
    disc(a, b, 29, grad)
    ctx!.shadowBlur = 0
    ctx!.shadowOffsetY = 0
  }
  props.moves.forEach((cell, i) => stone(cell, i % 2 === 0))
  const last = props.moves.at(-1)
  if (props.line.length) {
    const a = props.line[0],
      b = props.line.at(-1)!
    ctx.lineWidth = 7
    ctx.strokeStyle = '#e34929'
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(x(a), y(a))
    ctx.lineTo(x(b), y(b))
    ctx.stroke()
  } else if (last !== undefined) disc(x(last), y(last), 7, '#ee4f32')
  if (props.enabled && cursor.value >= 0 && !props.moves.includes(cursor.value)) {
    ctx.save()
    ctx.globalAlpha = 0.58
    stone(cursor.value, props.moves.length % 2 === 0)
    ctx.restore()
  }
})
</script>
<template>
  <canvas
    ref="surface"
    :width="extent"
    :height="extent"
    :tabindex="demo ? -1 : 0"
    :aria-label="demo ? '五子棋示例棋盘' : '五子棋棋盘，点击交叉点落子，或用方向键选择后按回车'"
    :class="{ live: enabled }"
    @click="place(hit($event))"
    @mousemove="cursor = hit($event)"
    @mouseleave="cursor = -1"
    @keydown="key"
    @focus="cursor = 112"
  ></canvas>
</template>
