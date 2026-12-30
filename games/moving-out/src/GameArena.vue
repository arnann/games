<script setup lang="ts">
import { useArena } from '@shared/multiplayer/arena'
import { useMovement } from '@shared/multiplayer/movement'
import type { State } from '../shared/rules'
import { paint } from './game'
const props = defineProps<{
  state: State
  me: string
  locked: boolean
  act: (data: unknown) => void
}>()
const { keys, reset } = useMovement(props, { Space: 'grab', KeyE: 'turn', KeyF: 'throw' })
const { canvas } = useArena((ctx) => paint(ctx, props.state, props.me), keys, reset)
</script>
<template>
  <canvas ref="canvas" aria-label="办公室搬运地图"></canvas>
  <div class="controls">
    <b>WASD / 方向键</b> 移动 <b>空格</b> 搬起 / 放下 <b>E</b> 旋转 <b>F</b> 投掷
  </div>
</template>
