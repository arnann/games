<script setup lang="ts">
import { faces, rank } from '../shared/rules'
defineProps<{ id: number }>()
const suits = ['♠', '♥', '♣', '✦', '✦']
</script>
<template>
  <span class="back" v-if="id < 0"><i>✦</i></span>
  <span v-else class="face" :class="['tone-' + rank(id), { wild: id >= 18 }]" aria-hidden="true">
    <b>{{ faces[rank(id)] }}</b>
    <svg v-if="id >= 18" viewBox="0 0 80 90">
      <path d="M10 30L6 6 29 20H51L74 6 70 30V58Q40 93 10 58Z" fill="currentColor" />
      <path d="M17 36L34 42 27 47 21 45ZM63 36L46 42 53 47 59 45ZM34 52H46L40 58Z" fill="#ffeba9" />
      <path d="M40 22L44 29 40 36 36 29Z" fill="#ffe59a" />
    </svg>
    <strong v-else>{{ suits[rank(id)] }}</strong>
    <b>{{ faces[rank(id)] }}</b>
  </span>
</template>
