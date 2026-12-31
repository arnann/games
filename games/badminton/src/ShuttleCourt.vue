<script setup lang="ts">
import { computed, onUnmounted, watch, ref } from 'vue'
import { useArena } from '@shared/multiplayer/arena'
import { type State, type Shot, recovery, shots, reachable, powerHeight } from '../shared/rules'
import { draw } from './game'
const props = defineProps<{
  state: State
  me: string
  locked: boolean
  muted: boolean
  act: (data: unknown) => void
}>()
const emit = defineEmits<{ record: [n: number] }>()
const index = computed(() => props.state.players.findIndex((p) => p.id === props.me))
const self = computed(() => props.state.players[index.value])
const held = new Set<string>()
const active = ref<number | null>(null)
let last = 0,
  timeout = 0,
  ctx: AudioContext | undefined
const keys = ['KeyJ', 'KeyK', 'KeyL']
const directions = ['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight']
const jumpKeys = ['KeyW', 'ArrowUp']
const down = (a: string, b: string) => Number(held.has(a) || held.has(b))
const receiving = computed(
  () => props.state.phase === 'play' && props.state.flight?.hitter !== index.value,
)
const ready = computed(() => reachable(props.state, index.value))
const serving = computed(() => props.state.phase === 'serve' && props.state.server === index.value)
function send(shot: Shot | null = null, lunge = false, jump = false) {
  if (props.locked) return
  props.act({
    dx: down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft'),
    jump,
    shot,
    lunge,
    seq: props.state.seq,
  })
}
function play(start: number, end: number, length: number) {
  if (
    props.muted ||
    props.locked ||
    !window.AudioContext ||
    !navigator.userActivation?.hasBeenActive
  )
    return
  const ac = (ctx ??= new AudioContext()),
    osc = ac.createOscillator(),
    volume = ac.createGain(),
    t = ac.currentTime
  osc.type = 'triangle'
  osc.frequency.setValueAtTime(start, t)
  osc.frequency.exponentialRampToValueAtTime(end, t + length)
  volume.gain.setValueAtTime(0.12, t)
  volume.gain.exponentialRampToValueAtTime(0.0001, t + length)
  osc.connect(volume).connect(ac.destination)
  osc.start()
  osc.stop(t + length)
}
function silence() {
  void ctx?.close()
  ctx = undefined
}
function reset() {
  held.clear()
  last = 0
  active.value = null
  clearTimeout(timeout)
  silence()
  send()
}
function strike(i: Shot) {
  if (!receiving.value && !(serving.value && i !== 2)) return
  active.value = i
  clearTimeout(timeout)
  timeout = window.setTimeout(() => (active.value = null), 220)
  send(i)
}
function key(e: KeyboardEvent) {
  const k = e.code
  if (e.type === 'keyup') {
    if (held.delete(k)) send()
    return
  }
  if (props.locked || e.ctrlKey || e.altKey || e.metaKey || e.isComposing) return
  if (
    e.target instanceof HTMLElement &&
    e.target.closest('input,select,textarea,[contenteditable]')
  )
    return
  if (!keys.includes(k) && !directions.includes(k) && !jumpKeys.includes(k) && k !== 'Space') return
  e.preventDefault()
  if (e.repeat) return
  if (k === 'Space') send(null, true)
  else if (jumpKeys.includes(k)) send(null, false, true)
  else if (keys.includes(k)) strike(keys.indexOf(k) as Shot)
  else {
    held.add(k)
    send()
  }
}
watch(() => props.locked, reset)
watch(
  () => props.muted,
  () => {
    if (props.muted) silence()
    else play(650, 215, 0.08)
  },
)
watch(
  () => props.state.seq,
  () => {
    const s = props.state
    if (s.phase === 'play') {
      if (s.flight?.power) {
        play(950, 70, 0.24)
        play(178, 34, 0.33)
      } else if (s.flight?.shot === 2) play(580, 53, 0.2)
      else play(1050, 150, 0.12)
    } else if (s.phase === 'point') {
      if (props.me === 'local') emit('record', s.record)
      play(420, s.server === index.value ? 980 : 156, 0.21)
    }
  },
)
onUnmounted(() => {
  clearTimeout(timeout)
  silence()
})
const { canvas } = useArena(
  (c, now) => {
    if (!props.locked && held.size && now - last >= 65) {
      send()
      last = now
    }
    draw(c, props.state, index.value)
  },
  key,
  reset,
)
</script>
<template>
  <canvas ref="canvas" aria-label="横版海滨羽毛球场，自己在左侧"></canvas>
  <div class="court-actions">
    <span><kbd>A</kbd> <kbd>D</kbd> 移动</span>
    <button
      v-for="(label, i) in shots"
      :key="label"
      :class="{
        pressed: active === i,
        power: i === 2 && ready && self.h > 0 && state.ball.h >= powerHeight,
        live: ready && (i !== 2 || state.ball.h >= 2.05),
      }"
      :disabled="locked || (!receiving && (!serving || i === 2))"
      @mousedown.prevent
      @click="strike(i as Shot)"
    >
      <kbd>{{ ['J', 'K', 'L'][i] }}</kbd>{{ serving ? ['发高球', '发短球', '扣杀'][i] : label }}
    </button>
    <button
      :disabled="locked || state.phase !== 'play' || !!self.h || !!self.dash"
      @mousedown.prevent
      @click="send(null, false, true)"
    >
      <kbd>W</kbd>起跳
    </button>
    <button
      class="lunge"
      :style="{ '--fill': (1 - self.cool / recovery) * 100 + '%' }"
      :disabled="locked || state.phase !== 'play' || !!self.cool || !!self.h"
      @mousedown.prevent
      @click="send(null, true)"
    >
      <kbd>空格</kbd>{{ self.cool ? (Math.ceil(self.cool * 10) / 10).toFixed(1) + 's' : '跨步' }}
    </button>
  </div>
</template>
