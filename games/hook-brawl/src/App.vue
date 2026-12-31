<script setup lang="ts">
import { ref } from 'vue'
import Duel from '@shared/multiplayer/DuelRoom.vue'
import HookArena from './HookArena.vue'
import { Brawl, settings, goal } from '../shared/rules'
import { colors } from './game'
import game from '../game.json'
const size = ref(4)
function practice(name: string, i: number) {
  return new Brawl([{ id: 'local', name }], i, size.value)
}
</script>
<template>
  <Duel
    :game="game"
    :settings="settings"
    :practice="practice"
    :names="['浪花', '海盐', '泡泡', '水手', '船长']"
  >
    <template #settings="{ setting, select, disabled }">
      <select
        :disabled="disabled"
        :value="setting"
        aria-label="选择海图"
        @change="select(Number(($event.target as HTMLSelectElement).value))"
      >
        <option v-for="(label, i) in settings" :key="label" :value="i">{{ label }}</option>
      </select>
      <label class="crew"
        >单人练习<select v-model="size" aria-label="练习人数">
          <option :value="2">双人对决</option>
          <option :value="4">四人混战</option>
          <option :value="8">八人混战</option>
        </select></label
      >
    </template>
    <template #help>
      <p>
        <b>金箭头指向你。</b> WASD 或方向键移动，鼠标瞄准，左键发射钩索，按住连续出钩。命中得 1
        分，还能拖走对方。
      </p>
      <p>
        <b>把漩涡放在你和对手之间。</b> 拖进漩涡再得 2 分。收绳时可以走动调整方向。自己落水扣 1
        分，最低 0 分。
      </p>
      <p>
        <b>空格或右键冲刺。</b>
        有移动输入时沿移动方向冲刺，否则朝鼠标冲刺。可以挣脱钩索、跨过漩涡，也会松开你钩住的人。小心落点！
      </p>
      <p>
        落水后自动复活，短暂保护在出钩时解除。90 秒内先拿
        {{ goal }} 分获胜，超时按最高分判胜，并列平局。单人或房主按 P 暂停。
      </p>
    </template>
    <template #default="props"><HookArena v-bind="props" /></template>
    <template #verdict="{ state, me }">{{
      state.winner === 'draw'
        ? '平分秋色'
        : state.winner === me
          ? '你是码头钩王！'
          : state.players.find((p) => p.id === state.winner)?.name + ' 获胜'
    }}</template>
    <template #result="{ state }">
      <div class="board-row">
        <span>水手</span><span>命中</span><span>拖落</span><span>得分</span>
      </div>
      <div
        class="board-row"
        v-for="p in [...state.players].sort(
          (a, b) => Number(a.left) - Number(b.left) || b.score - a.score,
        )"
        :key="p.id"
      >
        <b :style="{ color: colors[state.players.indexOf(p)] }"
          >{{ p.name }}{{ p.left ? '（退出）' : '' }}</b
        ><span>{{ p.hits }}</span
        ><span>{{ p.sinks }}</span
        ><strong>{{ p.score }}</strong>
      </div>
    </template>
  </Duel>
</template>
