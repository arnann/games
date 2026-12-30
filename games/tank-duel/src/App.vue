<script setup lang="ts">
import Duel from '@shared/multiplayer/DuelRoom.vue'
import Arena from './BattleArena.vue'
import game from '../game.json'
import { Battle, settings } from '../shared/rules'
function practice(name: string, i: number) {
  return new Battle(
    [
      { id: 'local', name },
      { id: 'cpu', name: '铁皮队长' },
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
    :names="['铁甲', '闪电', '猎鹰', '疾风']"
    :practice="practice"
  >
    <template #help
      ><p>WASD 或方向键移动，鼠标瞄准，按住左键或空格连续开火。</p>
      <p>
        钢墙反弹，砖墙可破坏。反弹弹也会打中自己。捡取补给可获得散弹、穿墙激光、追踪弹、地雷、电磁炮或护盾。
      </p>
      <p>
        每人 3 点生命，最后存活或 60
        秒后生命最高者胜。第一名并列不计分，出局可观战。房主可选目标胜局，按 P 暂停。
      </p></template
    >
    <template #default="{ state, me, locked, act }"
      ><Arena :state="state" :me="me" :locked="locked" :act="act"
    /></template>
    <template #result="{ state }"
      ><div class="result" v-for="t in state.tanks" :key="t.id">
        <b>{{ t.name }}</b><span>{{ t.left ? '已退出 · ' : '' }}{{ t.score }} 胜</span>
      </div></template
    >
  </Duel>
</template>
