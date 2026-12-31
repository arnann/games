<script setup lang="ts">
import { computed } from 'vue'
import { spinMs, type State } from '../shared/rules'
const props = defineProps<{ state: State; risk: number }>()
const resolved = computed(() => props.state.stage === 'result' || props.state.stage === 'end')
const hit = computed(() => resolved.value && props.state.seats[props.state.loser].out)
// 动画跟随对局时钟，暂停、旁观及重连时都落在同一帧。
const angle = computed(() => {
  if (props.state.stage !== 'spin') return 0
  const t = props.state.left / spinMs
  return -360 * t * t * t
})
</script>
<template>
  <svg class="cylinder" viewBox="-86 -88 172 174" aria-hidden="true">
    <defs>
      <linearGradient id="brass" x2="0.4" y2="1">
        <stop stop-color="#fff0b1" />
        <stop offset=".45" stop-color="#d79250" />
        <stop offset="1" stop-color="#804335" />
      </linearGradient>
      <radialGradient id="steel">
        <stop stop-color="#796079" />
        <stop offset="1" stop-color="#352540" />
      </radialGradient>
    </defs>
    <circle r="80" cy="3" fill="#120d20" />
    <circle r="77" fill="url(#brass)" />
    <circle r="72" fill="url(#steel)" stroke="#281228" stroke-width="3" />
    <g :transform="'rotate(' + angle + ')'">
      <g
        v-for="i in state.capacity"
        :key="i"
        :transform="'rotate(' + ((i - 1) * 360) / state.capacity + ')'"
      >
        <circle
          cy="-48"
          r="18"
          fill="#171023"
          :stroke="i > risk ? '#796479' : 'url(#brass)'"
          stroke-width="3"
        />
        <circle v-if="i === 1 && resolved" cy="-48" r="12" :fill="hit ? '#ff785c' : '#79e1b8'" />
        <path
          v-if="i === 1 && resolved && !hit"
          d="M-6 -48 L-1 -43 L7 -53"
          stroke="#183d39"
          stroke-width="3"
          fill="none"
        />
        <path
          v-else-if="i > risk"
          d="M-6 -54 L6 -42 M-6 -42 L6 -54"
          stroke="#886a86"
          stroke-width="3"
        />
        <circle
          v-else-if="i === 1 && hit"
          cy="-48"
          r="6"
          fill="#ffc37b"
          stroke="#a8383a"
          stroke-width="2"
        />
        <circle v-else cy="-48" r="5" fill="#4c3448" />
      </g>
      <circle r="22" fill="url(#brass)" stroke="#241127" stroke-width="3" />
      <circle r="14" fill="#271a35" />
      <path d="M0 -11L3 -3 L11 0 L3 3 L0 11 L-3 3 L-11 0 L-3 -3Z" fill="#ffe6a7" />
    </g>
    <path d="M-11 -84 H11 L0 -66 Z" fill="#ffda84" stroke="#3e1c30" stroke-width="2" />
  </svg>
</template>
<style scoped>
.cylinder {
  height: clamp(126px, 21vh, 168px);
  max-width: 100%;
  filter: drop-shadow(0 6px 7px #13081999);
}
@media (prefers-reduced-motion: reduce) {
  .cylinder > g {
    transform: none;
  }
}
</style>
