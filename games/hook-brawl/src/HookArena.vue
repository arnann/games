<script setup lang="ts">
import { computed, watch, ref, onUnmounted } from 'vue'
import { gameStorage } from '@shared/storage'
import { useArena } from '@shared/multiplayer/arena'
import { type State, type Point, castDelay, dashDelay, canCast } from '../shared/rules'
import { draw, colors } from './game'
import game from '../game.json'
import { useSound } from './sound'
const props = defineProps<{
  state: State
  me: string
  locked: boolean
  act: (d: unknown) => void
}>()
const self = computed(() => props.state.players.find((p) => p.id === props.me)!)
const meIndex = computed(() => props.state.players.indexOf(self.value))
const save = gameStorage(game.id)
const best = ref(save.read<number>('best', 0))
watch(
  () => props.state.winner,
  (win) => {
    if (win && !props.state.forfeit && props.me === 'local' && self.value.score > best.value) {
      best.value = self.value.score
      save.write('best', best.value)
    }
  },
)
const { mute, toggle, play, stop } = useSound(save)
const held = new Set<string>()
let cursor: Point | undefined,
  press = false,
  shot = false,
  dash = false,
  last = 0
const keys = [
  'KeyA',
  'KeyD',
  'KeyW',
  'KeyS',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Space',
]
function reset() {
  held.clear()
  press = shot = dash = false
  cursor = undefined
  last = 0
  props.act({ dx: 0, dy: 0, angle: self.value.angle, fire: false, dash: false })
  stop()
}
watch(() => props.locked, reset)
onUnmounted(stop)
function key(e: KeyboardEvent) {
  if (!keys.includes(e.code) || props.locked || e.ctrlKey || e.altKey || e.metaKey) return
  if (e.type === 'keyup') {
    held.delete(e.code)
    return
  }
  if (
    e.target instanceof HTMLElement &&
    e.target.closest('input,select,textarea,[contenteditable]')
  )
    return
  e.preventDefault()
  held.add(e.code)
  if (e.code === 'Space' && !e.repeat) dash = true
}
function pointer(e: PointerEvent) {
  if (props.locked) return
  cursor = point(e)
  if (e.type === 'pointerdown') {
    canvas.value?.setPointerCapture(e.pointerId)
    if (e.button === 0) press = shot = true
    if (e.button === 2) dash = true
  }
  if (e.type === 'pointercancel' || e.type === 'lostpointercapture' || !(e.buttons & 1))
    press = false
}
const down = (a: string, b: string) => Number(held.has(a) || held.has(b))
let newest = 0
const { canvas, point } = useArena(
  (c, now) => {
    const p = self.value,
      s = props.state
    const angle = cursor ? Math.atan2(cursor.y - p.y, cursor.x - p.x) : p.angle
    if (!props.locked && now - last >= 40) {
      if (!p.respawn && !s.ready)
        props.act({
          dx: down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft'),
          dy: down('KeyS', 'ArrowDown') - down('KeyW', 'ArrowUp'),
          angle,
          fire: press || shot,
          dash,
        })
      shot = dash = false
      last = now
    }
    for (const e of s.effects)
      if (e.id > newest) {
        newest = e.id
        if (!props.locked && (e.owner === meIndex.value || e.kind === 'sink')) play(e.kind)
      }
    draw(c, s, meIndex.value, angle, cursor)
  },
  key,
  reset,
)
function cooldown(ms: number) {
  return ms > 0 ? (Math.ceil(ms / 100) / 10).toFixed(1) + 's' : '就绪'
}
function hookStatus() {
  const s = props.state,
    i = meIndex.value
  if (s.ready || self.value.respawn) return '等待中'
  if (s.hooks.some((h) => h.target === i)) return '被钩住'
  if (self.value.cast) return cooldown(self.value.cast)
  if (self.value.dash) return '冲刺中'
  return canCast(s, i) ? '就绪' : '收绳中'
}
</script>
<template>
  <div class="rank-strip">
    <div
      v-for="(p, i) in state.players"
      :key="p.id"
      :style="{ '--team': colors[i] }"
      :class="{ me: p.id === me, gone: p.left }"
      :title="p.name"
    >
      <b>{{ i + 1 }} · {{ p.id === me ? '我' : p.name }}</b>
      <strong>{{ p.left ? '离席' : p.respawn ? '↺ ' + p.score : p.score }}</strong>
    </div>
  </div>
  <canvas
    ref="canvas"
    aria-label="海盗码头战场"
    @pointermove="pointer"
    @pointerdown="pointer"
    @pointerup="pointer"
    @pointercancel="pointer"
    @lostpointercapture="pointer"
    @contextmenu.prevent
  />
  <div class="dock">
    <span>WASD 移动 · 鼠标瞄准</span>
    <b :style="{ '--progress': (1 - self.cast / castDelay) * 100 + '%' }"
      >左键出钩 &ensp;{{ hookStatus() }}</b
    >
    <b :style="{ '--progress': (1 - self.boost / dashDelay) * 100 + '%' }"
      >空格冲刺 &ensp;{{ cooldown(self.boost) }}</b
    >
    <span v-if="me === 'local'">练习最高 {{ best }} 分</span>
    <button @click="toggle">{{ mute ? '音效关' : '音效开' }}</button>
  </div>
</template>
