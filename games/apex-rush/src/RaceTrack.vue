<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useArena } from '@shared/multiplayer/arena'
import { gameStorage } from '@shared/storage'
import game from '../game.json'
import {
  left,
  right,
  gas,
  brake,
  nitro,
  order,
  clock,
  lap,
  colors,
  type State,
} from '../shared/race'
import { levels, tracks } from '../shared/track'
import { createRenderer } from './game'

const props = defineProps<{
  state: State
  me: string
  locked: boolean
  act: (data: number) => void
}>()
const mine = computed(() => props.state.cars.find((c) => c.id === props.me)!)
const ranking = computed(() => order(props.state))
const save = gameStorage(game.id)
const recordKey = 'best-lap-' + props.state.map
function bestLap() {
  const saved = save.read<number>(recordKey, 0)
  return Number.isFinite(saved) && saved > 0 ? saved : 0
}
const best = ref(bestLap())
watch(
  () => props.state.cars.find((c) => c.id === props.me)!.best,
  (ms) => {
    if (!ms) return
    const current = bestLap()
    if (current && (!best.value || current < best.value)) best.value = current
    if (!best.value || ms < best.value) {
      best.value = ms
      save.write(recordKey, ms)
    }
  },
  { immediate: true },
)
const bindings: Record<string, number> = {
  KeyW: gas,
  ArrowUp: gas,
  KeyS: brake,
  ArrowDown: brake,
  KeyA: left,
  ArrowLeft: left,
  KeyD: right,
  ArrowRight: right,
  Space: nitro,
}
const held = new Map<string, number>()
const mask = ref(0)
let sent = 0
function change(code: string, bit: number) {
  if (props.locked || mine.value.finish) return
  if (bit) held.set(code, bit)
  else held.delete(code)
  mask.value = Array.from(held.values()).reduce((a, b) => a | b, 0)
  props.act(mask.value)
}
function key(e: KeyboardEvent) {
  if (!bindings[e.code] || e.metaKey || e.ctrlKey || e.altKey) return
  e.preventDefault()
  if (!e.repeat) change(e.code, e.type === 'keydown' ? bindings[e.code] : 0)
}
function clear() {
  held.clear()
  if (mask.value) props.act(0)
  mask.value = 0
}
watch(
  () => props.locked,
  () => {
    clear()
    props.act(0)
  },
)
const controls = [
  { bit: left, title: 'A / ← 左移' },
  { bit: right, title: 'D / → 右移' },
  { bit: gas, title: 'W / ↑ 加速' },
  { bit: brake, title: 'S / ↓ 刹车' },
  { bit: nitro, title: '空格 氮气' },
]
function press(e: PointerEvent, bit: number) {
  if (e.button !== 0) return
  const target = e.currentTarget as HTMLElement
  target.setPointerCapture(e.pointerId)
  change('mouse' + e.pointerId, bit)
}
const draw = createRenderer(props.state.map, props.state.cars.length)
let drawn = false
const { canvas } = useArena(
  (c, now) => {
    if (props.locked && drawn) return
    drawn = true
    if (!props.locked && !mine.value.finish && mask.value && now - sent > 100) {
      props.act(mask.value)
      sent = now
    }
    draw(c, props.state, props.me, now, props.me !== 'local')
  },
  key,
  clear,
)
</script>
<template>
  <div class="strip">
    <strong
      >{{ state.name }} · {{ levels[tracks[state.map].level] }} &nbsp; 第 {{ lap(state, mine) }} /
      {{ state.laps }} 圈</strong
    >
    <span>最佳圈速 {{ best ? clock(best) : '—' }}</span>
    <span v-if="state.deadline"
      >冲线剩余 {{ Math.max(0, Math.ceil((state.deadline - state.time) / 1000)) }}s</span
    >
    <span v-else>用时 {{ clock(Math.max(0, state.time)) }}</span>
  </div>
  <div class="scores">
    <div
      v-for="(a, i) in ranking"
      :key="a.id"
      class="seat"
      :class="{ active: a.id === me, out: a.left }"
      :style="{ color: colors[a.index] }"
    >
      <b>{{ i + 1 }} · {{ a.id === me ? '我 · ' : '' }}{{ a.name }}</b>
      <small>{{
        a.left ? '退出' : a.finish ? clock(a.finish) : '第 ' + lap(state, a) + ' 圈'
      }}</small>
    </div>
  </div>
  <canvas
    ref="canvas"
    :aria-label="state.name + '赛道，W 加速，S 刹车，A D 左右走线，空格使用氮气'"
  />
  <div class="controls">
    <button
      v-for="k in controls"
      :key="k.bit"
      :class="{ selected: mask & k.bit }"
      :disabled="locked || !!mine.finish"
      @pointerdown.prevent="press($event, k.bit)"
      @lostpointercapture="change('mouse' + $event.pointerId, 0)"
      @contextmenu.prevent
    >
      {{ k.title }}
    </button>
  </div>
  <div class="hint">自动巡航 · 按住加速，入弯前向内侧移动 · 压过青色箭头补充氮气</div>
</template>
