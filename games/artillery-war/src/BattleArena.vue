<script setup lang="ts">
import { computed, reactive, watch } from 'vue'
import { useArena } from '@shared/multiplayer/arena'
import { weapons, type State } from '../shared/rules'
import { draw, colors } from './game'
const props = defineProps<{
  state: State
  me: string
  locked: boolean
  act: (d: unknown) => void
}>()
const player = computed(() => props.state.pilots.find((p) => p.id === props.me)!)
const current = computed(() => props.state.pilots[props.state.active])
const can = computed(
  () =>
    !props.locked &&
    current.value === player.value &&
    props.state.phase === 'aim' &&
    !player.value.vy,
)
const aim = reactive({
  degrees: player.value.x < 480 ? 46 : 134,
  power: 72,
  type: 0,
  target: 480,
})
watch(
  () => aim.type,
  (type) => {
    if (type !== 3) return
    const enemies = props.state.pilots.filter((p) => p.hp && p.id !== props.me)
    const towardRight = aim.degrees < 90
    const target = enemies.find((p) => p.x > player.value.x === towardRight) ?? enemies[0]
    if (target) aim.target = Math.round(target.x)
  },
)
const shot = computed(() => ({ ...aim, angle: (aim.degrees * Math.PI) / 180 }))
let origin: { x: number; y: number } | undefined
let held = 0,
  last = 0
function reset() {
  origin = undefined
  held = 0
}
watch(
  () => props.state.turn,
  () => {
    reset()
    aim.type = 0
  },
)
watch(can, (ok) => {
  if (!ok) reset()
})
function shoot() {
  if (can.value) props.act({ ...shot.value, turn: props.state.turn })
}
function move(dir: number) {
  if (can.value)
    props.act({ turn: props.state.turn, move: dir, jump: !dir, angle: shot.value.angle })
}
function key(e: KeyboardEvent) {
  if (
    e.metaKey ||
    e.ctrlKey ||
    !['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD', 'KeyW', 'ArrowUp', 'Space', 'Escape'].includes(
      e.code,
    )
  )
    return
  if (e.target instanceof HTMLInputElement && e.code.startsWith('Arrow')) return
  e.preventDefault()
  if (e.type === 'keyup') {
    held = 0
    return
  }
  if (!can.value || e.repeat) return
  if (e.code === 'Escape') return reset()
  if (e.code === 'Space') return shoot()
  if (e.code === 'KeyW' || e.code === 'ArrowUp') return move(0)
  held = ['KeyA', 'ArrowLeft'].includes(e.code) ? -1 : 1
  last = performance.now()
  move(held)
}
function pointer(e: PointerEvent) {
  if (!can.value) return
  const p = point(e)
  if (aim.type === 3) {
    aim.target = Math.round(Math.min(960, Math.max(0, p.x)))
    if (e.type === 'pointerdown' && e.button === 0) shoot()
    return
  }
  if (e.type === 'pointerdown' && e.button === 0) {
    origin = p
    canvas.value!.setPointerCapture(e.pointerId)
    return
  }
  if (!origin) return
  const x = p.x - origin.x,
    y = Math.max(0, origin.y - p.y),
    dist = Math.hypot(x, y)
  if (dist >= 8) {
    aim.degrees = Math.round((Math.atan2(y, x) * 180) / Math.PI)
    aim.power = Math.min(100, Math.max(12, Math.round(dist / 2.2)))
  }
  if (e.type === 'pointerup') {
    if (dist >= 8) shoot()
    reset()
  }
}
const { canvas, point } = useArena(
  (ctx, now) => {
    if (held && now - last > 85) {
      last = now
      move(held)
    }
    draw(ctx, props.state, props.me, shot.value, can.value, origin)
  },
  key,
  reset,
)
</script>
<template>
  <div class="scores" :class="{ multiple: state.pilots.length > 2 }">
    <div
      class="seat"
      v-for="(p, i) in state.pilots"
      :class="{ out: !p.hp, active: state.active === i }"
      :style="{ color: colors[i] }"
      :key="p.id"
      :title="p.name"
    >
      <b>{{ i + 1 }} {{ p.id === me ? '我' : p.name }}</b
      ><small>{{ p.left ? '退出' : p.hp ? '♥ ' + p.hp : '出局' }}</small>
    </div>
    <strong
      >第 {{ state.turn }} 回合 ·
      {{
        state.phase === 'aim'
          ? current.id === me
            ? '你发射'
            : state.active + 1 + '号瞄准'
          : '弹道结算'
      }}
      {{ state.limit ? Math.ceil(Math.max(0, state.clock) / 1000) + 's' : '' }}</strong
    >
  </div>
  <canvas
    ref="canvas"
    aria-label="弹道战场，向目标拖动后松开发射"
    @pointerdown="pointer"
    @pointermove="pointer"
    @pointerup="pointer"
    @pointercancel="reset"
    @contextmenu.prevent
  />
  <div class="controls" v-if="!player.hp">已出局 · 正在观战</div>
  <div v-else class="controls">
    <button
      v-for="(weapon, i) in weapons"
      :key="weapon"
      :class="{ selected: aim.type === i }"
      :disabled="!can || !player.ammo[i]"
      @click="aim.type = i"
    >
      {{ weapon }} {{ i ? '×' + player.ammo[i] : '∞' }}
    </button>
    <template v-if="aim.type !== 3">
      <label
        >角度
        <input
          type="range"
          v-model.number="aim.degrees"
          :disabled="!can"
          min="0"
          max="180"
        /><output>{{ aim.degrees }}°</output></label
      >
      <label
        >力度
        <input type="range" v-model.number="aim.power" :disabled="!can" min="12" max="100" /><output
          >{{ aim.power }}%</output
        ></label
      >
    </template>
    <label v-else
      >空袭位置 <input type="range" v-model.number="aim.target" :disabled="!can" min="0" max="960"
    /></label>
    <button class="fire" @click="shoot" :disabled="!can">发射</button>
  </div>
  <div class="controls" v-if="player.hp">
    <b>体力 {{ player.fuel }} / 90</b> &ensp; A D 移动 &ensp; W 跳跃 &ensp;
    {{ aim.type === 3 ? '点击空袭位置' : '向发射方向拖动，松手开火' }} &ensp; 空格发射
  </div>
</template>
