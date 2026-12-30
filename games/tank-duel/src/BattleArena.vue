<script setup lang="ts">
import { computed, watch } from 'vue'
import { useArena } from '@shared/multiplayer/arena'
import { arms, type State } from '../shared/rules'
import { draw, colors } from './game'
const props = defineProps<{
  state: State
  me: string
  locked: boolean
  act: (d: unknown) => void
}>()
const tank = computed(() => props.state.tanks.find((t) => t.id === props.me)!)
const tracks: Parameters<typeof draw>[4] = props.state.tanks.map(() => [])
const down = new Set<string>()
let cursor: { x: number; y: number } | undefined
let last = 0,
  shoot = false,
  tap = false
function reset() {
  down.clear()
  shoot = false
  tap = false
  cursor = undefined
  props.act({ dx: 0, dy: 0, fire: false, angle: tank.value.angle })
}
watch(() => props.locked, reset)
function key(e: KeyboardEvent) {
  if (
    ![
      'KeyA',
      'KeyD',
      'KeyW',
      'KeyS',
      'ArrowLeft',
      'ArrowRight',
      'ArrowUp',
      'ArrowDown',
      'Space',
    ].includes(e.code) ||
    e.ctrlKey ||
    e.metaKey ||
    props.locked
  )
    return
  e.preventDefault()
  if (e.type === 'keydown') {
    down.add(e.code)
    if (e.code === 'Space' && !e.repeat) tap = true
  } else down.delete(e.code)
}
function pointer(e: PointerEvent) {
  cursor = point(e)
  if (e.type === 'pointerdown' && e.button === 0) {
    canvas.value!.setPointerCapture(e.pointerId)
    shoot = true
    tap = true
  }
  if (e.type === 'pointerup' || e.type === 'pointercancel') shoot = false
}
const held = (a: string, b: string) => Number(down.has(a) || down.has(b))
const { canvas, point } = useArena(
  (ctx, now) => {
    const t = tank.value
    const angle = cursor ? Math.atan2(cursor.y - t.y, cursor.x - t.x) : t.angle
    if (t.hp && !props.locked && now - last >= 39) {
      props.act({
        angle,
        dx: held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft'),
        dy: held('KeyS', 'ArrowDown') - held('KeyW', 'ArrowUp'),
        fire: shoot || tap || down.has('Space'),
      })
      last = now
      tap = false
    }
    draw(ctx, props.state, props.me, angle, tracks)
  },
  key,
  reset,
)
</script>
<template>
  <div class="scores" :class="{ multiple: state.tanks.length > 2 }">
    <div
      class="seat"
      v-for="(p, i) in state.tanks"
      :class="{ out: !p.hp }"
      :style="{ color: colors[i] }"
      :key="p.id"
      :title="p.name"
    >
      <b>{{ i + 1 }} {{ p.id === me ? '我' : p.name }}</b
      ><small>{{ p.left ? '退出' : p.hp ? '♥' + p.hp : '出局' }} · {{ p.score }}胜</small>
    </div>
    <strong
      >第 {{ state.round }} 局 · {{ Math.ceil(state.clock / 1000) }}s · 先胜{{
        state.target
      }}局</strong
    >
  </div>
  <canvas
    ref="canvas"
    aria-label="坦克战场"
    @pointerdown="pointer"
    @pointermove="pointer"
    @pointerup="pointer"
    @pointercancel="pointer"
    @contextmenu.prevent
  />
  <div v-if="!tank.hp" class="controls">本局已出局 · 观战中，下局自动回归</div>
  <div v-else class="controls">
    <b
      >{{ tank.stun ? '电磁麻痹' : tank.shield ? '护盾生效' : arms[tank.arm] }}
      {{ tank.ammo ? '× ' + tank.ammo : '' }}</b
    >
    &ensp; WASD / 方向键移动 &ensp; 鼠标瞄准 &ensp; 左键 / 空格开火 &ensp; · &ensp; 小心反弹！
  </div>
</template>
