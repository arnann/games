<script setup lang="ts">
import Duel from '@shared/multiplayer/DuelRoom.vue'
import Arena from './BattleArena.vue'
import game from '../game.json'
import { Battle, settings } from '../shared/rules'
function practice(name: string, i: number) {
  return new Battle(
    [
      { id: 'local', name },
      { id: 'cpu', name: '火箭博士' },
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
    :names="['流星', '彗星', '火花', '星云']"
    :practice="practice"
  >
    <template #help
      ><p>
        按住鼠标，从任意位置朝发射方向拖动，越远越有力，松开发射。也可用下方滑块微调，按空格发射。
      </p>
      <p>
        方向键左右移动，W
        跳跃，多人时朝瞄准方向跳。手榴弹弹跳后爆炸，香蕉弹在最高点分裂。选空袭后点击目标。
      </p>
      <p>
        注意风向和脚下地形。生命耗尽或落水后观战，最后存活者胜。房主可设置回合时限，按 P 暂停。
      </p></template
    >
    <template #default="{ state, me, locked, act }"
      ><Arena :state="state" :me="me" :locked="locked" :act="act"
    /></template>
    <template #result="{ state }"
      ><div class="result" v-for="p in state.pilots" :key="p.id">
        <b>{{ p.name }}</b><span>{{ p.left ? '已退出' : p.hp ? '♥ ' + p.hp : '已出局' }}</span>
      </div></template
    >
  </Duel>
</template>
