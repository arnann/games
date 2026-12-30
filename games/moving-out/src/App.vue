<script setup lang="ts">
import Duel from '@shared/multiplayer/DuelRoom.vue'
import GameArena from './GameArena.vue'
import game from '../game.json'
import { Game, settings, health } from '../shared/rules'
function practice(name: string, i: number) {
  return new Game([{ id: 'local', name }], i)
}
</script>
<template>
  <Duel
    cooperative
    :game="game"
    :settings="settings"
    :practice="practice"
    :names="['小推车', '打包王', '准点走', '搬砖猫']"
  >
    <template #settings="{ setting, select, disabled }">
      <select
        aria-label="选择办公室"
        :value="setting"
        :disabled="disabled"
        @change="select(Number(($event.target as HTMLSelectElement).value))"
      >
        <option v-for="(s, i) in settings" :value="i" :key="s">{{ s }}</option>
      </select>
    </template>
    <template #help>
      <p>
        把所有带标签的家具送入右侧绿色车厢，自动装车。WASD
        或方向键移动，靠近后按空格搬起，再按放下。P 暂停。
      </p>
      <p>
        多人局的大件要两人都按空格合抬。方向相反会僵住，可以让一人掌舵。按 E
        连人带货旋转。单人有手推车辅助。
      </p>
      <p>
        按 F
        朝面向抛出小件，能穿过蓝窗。队友可按空格接住。投掷撞墙会损坏家具。小心打蜡的地板、停电和老板巡查！
      </p>
      <p>搬完得一星，剩余至少 30 秒、完好度至少 90% 各加一星。</p>
    </template>
    <template #default="props"><GameArena v-bind="props" /></template>
    <template #verdict="{ state }">{{
      state.winner === 'clear' ? '准点下班！' : '时间到，今天加班'
    }}</template>
    <template #result="{ state }">
      <strong style="color: #ffd158; font-size: 30px">{{
        '★'.repeat(state.stars) + '☆'.repeat(3 - state.stars)
      }}</strong>
      <span
        >装车 {{ state.items.filter((o) => o.done).length }} / {{ state.items.length }} · 完好度
        {{ health(state) }}%</span
      >
      <span>剩余 {{ Math.ceil(state.time / 1000) }} 秒</span>
    </template>
  </Duel>
</template>
