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
const { keys, reset } = useMovement(props, { Space: 'drop' })
const { canvas } = useArena((ctx) => paint(ctx, props.state, props.me), keys, reset)
</script>
<template>
  <canvas ref="canvas" aria-label="炸弹派对战场"></canvas>
  <div class="controls">
    <b>WASD / 方向键</b> 移动 <b>空格</b> 放炸弹 &emsp; 金色箭头是你 · 闪红区域即将封锁
  </div>
</template>
