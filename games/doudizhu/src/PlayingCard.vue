<script setup lang="ts">
import { faces, rank, suits } from '../shared/cards'
defineProps<{ id: number }>()
</script>
<template>
  <span class="paper-card" :class="{ red: id === 53 || (id < 52 && id % 2 === 1), back: id < 0 }">
    <template v-if="id >= 0">
      <span v-if="id < 52" class="corner"
        ><b>{{ faces[rank(id)] }}</b
        ><span>{{ suits[id % 4] }}</span></span
      >
      <span v-else class="joker">{{ id === 53 ? '大' : '小' }}<br />王</span>
      <span class="pip">{{ id < 52 ? suits[id % 4] : '♛' }}</span>
    </template>
    <span v-else>✦</span>
  </span>
</template>
