<script setup lang="ts">
import Duel from '@shared/multiplayer/DuelRoom.vue'
import GameArena from './GameArena.vue'
import game from '../game.json'
import { Game, settings, colors } from '../shared/rules'
function practice(name: string, i: number) {
  return new Game(
    [
      { id: 'local', name },
      ...['桃子汽水', '爆米花', '紫薯球'].map((name, i) => ({ name, id: 'cpu' + i })),
    ],
    i,
    true,
  )
}
</script>
<template>
  <Duel
    :game="game"
    :settings="settings"
    :practice="practice"
    :names="['跳跳糖', '引线', '蹦豆', '火花']"
  >
    <template #settings="{ setting, select, disabled }">
      <select
        aria-label="选择战场"
        :value="setting"
        :disabled="disabled"
        @change="select(Number(($event.target as HTMLSelectElement).value))"
      >
        <option v-for="(s, i) in settings" :value="i" :key="s">{{ s }}</option>
      </select>
    </template>
    <template #help>
      <p>用 WASD 或方向键移动，空格放炸弹，立即拐弯避开十字火焰！炸弹会互相引爆，也能炸到自己。</p>
      <p>
        木箱挡一次火，钢墙无法炸开。拾取弹、火、速、盾可增加炸弹数量、射程、移速或抵挡一次爆炸。
      </p>
      <p>闪电场引信更短，火力场开局有 3 颗远程炸弹。最后 30 秒从外圈逐步封锁，护盾无法抵挡。</p>
      <p>
        最后存活者胜。超时比较存活者淘汰数，并列或全灭为平局。单人练习挑战三名电脑，出局即结算。P
        暂停。
      </p>
    </template>
    <template #default="props"><GameArena v-bind="props" /></template>
    <template #verdict="{ state, me }">{{
      state.winner === me
        ? '大获全胜！'
        : state.winner === 'draw'
          ? '平局'
          : state.winner === 'out'
            ? '你被淘汰了'
            : state.players.find((p) => p.id === state.winner)?.name + ' 获胜'
    }}</template>
    <template #result="{ state }"
      ><div class="result" v-for="(p, i) in state.players" :key="p.id">
        <b :style="{ color: colors[i] }">{{ p.name }}</b><span
          >{{ p.alive ? '存活' : '出局' }} · 淘汰 {{ p.kills }}</span
        >
      </div></template
    >
  </Duel>
</template>
