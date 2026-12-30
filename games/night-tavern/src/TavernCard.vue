<script setup lang="ts">
import { faces, rank } from '../shared/rules'
defineProps<{ id: number }>()
</script>
<template>
  <span v-if="id < 0" class="card-back">
    <svg viewBox="0 0 90 90" aria-hidden="true">
      <path d="M15 29L18 8L35 21H55L72 8L75 29V51Q45 87 15 51Z" fill="#ffd998" />
      <path d="M24 34L40 40L33 44L27 42ZM66 34L50 40L57 44L63 42ZM41 49H49L45 53Z" fill="#5a3278" />
    </svg>
  </span>
  <span v-else class="face" :class="'tone-' + rank(id)">
    <span aria-hidden="true">{{ ['♠', '♥', '♣', '✦', '✦'][rank(id)] }}</span>
    <strong>{{ faces[rank(id)] }}</strong>
    <span aria-hidden="true">{{ ['♠', '♥', '♣', '✦', '✦'][rank(id)] }}</span>
  </span>
</template>
