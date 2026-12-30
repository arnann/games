<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useArena } from '@shared/multiplayer/arena'
import { targets, groupName, type State } from '../shared/rules'
import { distance, freeSpot, trace, type Point } from '../shared/table'
import { createRenderer, paintOf } from './game'
import { tableAudio } from './audio'

const props = defineProps<{
  state: State
  me: string
  locked: boolean
  act: (data: unknown) => void
}>()
const active = computed(() => props.state.players[props.state.active])
const myTurn = computed(
  () => active.value.id === props.me && props.state.phase === 'aim' && !props.locked,
)
const angle = ref(props.state.angle),
  power = ref(props.state.power)
const placement = ref(false),
  frozen = ref(false),
  drag = ref<Point>()
const placing = computed(
  () => myTurn.value && props.state.hand && (!props.state.placed || placement.value),
)
const validBalls = computed(() => targets(props.state).sort((a, b) => a.n - b.n))
const targetText = computed(() => {
  if (!props.state.eight) return '任意彩球'
  if (validBalls.value[0]?.n === 8) return '黑八'
  return active.value.group ? groupName[active.value.group] : '待分组'
})
const warning = computed(() => {
  if (!myTurn.value || placing.value) return ''
  const b = trace(props.state.balls, angle.value).target
  return b && !validBalls.value.includes(b) ? '不能先碰 ' + b.n + ' 号' : ''
})
const displayPower = computed({
  get: () => (myTurn.value ? power.value : Math.round(props.state.power)),
  set: (value: number) => {
    power.value = value
    dirty = true
  },
})
const { muted, enable, toggle, play } = tableAudio()
let cursor: Point | undefined,
  lastSent = 0,
  dirty = false
function reset() {
  drag.value = undefined
  frozen.value = false
  placement.value = false
  cursor = undefined
  dirty = false
}
watch(
  () => [props.state.turn, props.state.placed, props.locked] as const,
  ([turn, placed, locked], [old, was, before]) => {
    if (turn === old && placed === was && locked === before) return
    reset()
    angle.value = props.state.angle
    power.value = Math.round(props.state.power)
  },
)
watch(
  () => props.state.sound,
  () => {
    if (!props.locked) play(props.state.kind, props.state.intensity)
  },
)
function send(type: 'aim' | 'shoot') {
  if (!myTurn.value || placing.value) return
  props.act({ type, turn: props.state.turn, angle: angle.value, power: power.value })
  dirty = false
}
function shoot() {
  if (!myTurn.value || placing.value) return
  enable()
  send('shoot')
  reset()
}
function aimAt(p: Point) {
  const cue = props.state.balls[0]
  if (distance(p, cue) < 6) return
  angle.value = Math.atan2(p.y - cue.y, p.x - cue.x)
  dirty = true
}
function down(e: PointerEvent) {
  if (e.button !== 0 || !e.isPrimary) return
  enable()
  if (!myTurn.value) return
  const p = point(e)
  if (placing.value) {
    if (freeSpot(props.state.balls, p)) {
      props.act({ type: 'place', turn: props.state.turn, ...p })
      reset()
    }
    return
  }
  if (!frozen.value) aimAt(p)
  drag.value = p
  canvas.value!.setPointerCapture(e.pointerId)
}
function move(e: PointerEvent) {
  if (!e.isPrimary || !myTurn.value) return
  const p = point(e)
  cursor = p
  if (placing.value) return
  if (drag.value) {
    const length = distance(drag.value, p)
    if (length >= 7) {
      power.value = Math.max(6, Math.min(100, Math.round(length / 1.65)))
      dirty = true
    }
  } else if (!frozen.value) aimAt(p)
}
function up(e: PointerEvent) {
  if (!drag.value || !e.isPrimary || e.button !== 0) return
  move(e)
  if (distance(drag.value, point(e)) >= 7) shoot()
  else {
    frozen.value = !frozen.value
    drag.value = undefined
  }
}
function key(e: KeyboardEvent) {
  if (e.type !== 'keydown' || !myTurn.value || e.ctrlKey || e.metaKey || e.altKey) return
  if (e.code === 'Escape') {
    reset()
    return
  }
  if (placing.value) return
  if (!['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) return
  e.preventDefault()
  if (e.code === 'Space') {
    if (!e.repeat) shoot()
    return
  }
  if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
    const a = angle.value + (e.code === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 0.0008 : 0.004)
    angle.value = Math.atan2(Math.sin(a), Math.cos(a))
    frozen.value = true
  } else power.value = Math.min(100, Math.max(6, power.value + (e.code === 'ArrowUp' ? 1 : -1)))
  dirty = true
}
const render = createRenderer()
const { canvas, point } = useArena(
  (ctx, now) => {
    if (myTurn.value && dirty && now - lastSent > 80) {
      lastSent = now
      send('aim')
    }
    render(ctx, props.state, {
      angle: myTurn.value ? angle.value : props.state.angle,
      power: myTurn.value ? power.value : props.state.power,
      dragging: Boolean(drag.value),
      placing: placing.value,
      point: cursor,
    })
  },
  key,
  reset,
)
</script>
<template>
  <div class="scores">
    <div
      v-for="(p, i) in state.players"
      :key="p.id"
      class="seat"
      :class="{ active: i === state.active, out: p.left }"
    >
      <b>{{ p.id === me ? '我 · ' : '' }}{{ p.name }}</b>
      <small v-if="p.left">已退出</small>
      <small v-else-if="state.eight">{{ groupName[p.group] }} · {{ p.score }} / 7</small>
      <small v-else>{{ p.score }} 分</small>
    </div>
  </div>
  <div class="match-strip">
    <strong>{{ state.mode }} · 第 {{ state.turn }} 杆</strong>
    <span
      >{{
        state.phase === 'rolling' ? '击球中' : active.id === me ? '轮到你了' : active.name + ' 击球'
      }}
      <template v-if="me !== 'local' && state.phase === 'aim'">
        · {{ Math.ceil(state.clock / 1000) }}s</template
      >
    </span>
    <div class="targets">
      <span>{{ targetText }}</span>
      <i
        v-for="b in validBalls"
        :key="b.n"
        :class="{ stripe: b.n > 8 }"
        :style="{ '--ball': paintOf(b.n) }"
        >{{ b.n }}</i
      >
    </div>
  </div>
  <canvas
    ref="canvas"
    aria-label="台球桌，指向目标后按住鼠标拉杆，松手击球"
    @pointerdown="down"
    @pointermove="move"
    @pointerup="up"
    @pointercancel="reset"
    @contextmenu.prevent="reset"
  />
  <div class="controls">
    <button :aria-pressed="!muted" @click="toggle">{{ muted ? '开启音效' : '关闭音效' }}</button>
    <span class="outcome" :class="{ warning: !!warning || placing }">{{
      placing
        ? state.notice.replace(' · 自由球', '') + ' · 点击空位摆白球'
        : warning || state.notice
    }}</span>
    <button v-if="myTurn && state.hand && state.placed" @click="placement = !placement">
      {{ placement ? '取消摆球' : '重摆白球' }}
    </button>
    <label
      >力度<input
        aria-label="击球力度"
        v-model.number="displayPower"
        type="range"
        min="6"
        max="100"
        :disabled="!myTurn || placing"
      /><output>{{ displayPower }}%</output></label
    >
    <button class="shoot" :disabled="!myTurn || placing" @click="shoot">击球</button>
  </div>
  <div class="tips">
    {{ frozen ? '方向已锁定，Esc 解锁' : '移动鼠标瞄准 · 单击锁定' }} &ensp; 按住拉杆，松手击球
    &ensp; ← → 微调 &ensp; ↑ ↓ 力度 &ensp; 空格击球
  </div>
</template>
