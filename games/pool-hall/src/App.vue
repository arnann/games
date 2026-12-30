<script setup lang="ts">
import DuelRoom from '@shared/multiplayer/DuelRoom.vue'
import game from '../game.json'
import PoolTable from './PoolTable.vue'
import { PoolMatch, settings } from '../shared/rules'
function practice(name: string, setting: number) {
  return new PoolMatch(
    [
      { id: 'local', name },
      { id: 'cpu', name: '阿杆教练' },
    ],
    setting,
    true,
  )
}
</script>
<template>
  <DuelRoom
    :game="game"
    :settings="settings"
    :names="['巧克粉', '清台手', '金左手', '小旋风', '幸运星']"
    :practice="practice"
  >
    <template #help>
      <p>
        <b>瞄准与出杆</b> &ensp;
        鼠标指向目标，按住左键向后拉，松开击球。也可单击锁定方向，调力度后按空格。Esc 取消。
      </p>
      <p>
        <b>双人黑八</b> &ensp; 首次合法进球分全色、花色。先打完自己的球，再单独打进 8
        号。提前进黑八或进黑八时犯规判负。
      </p>
      <p><b>积分赛</b> &ensp; 每颗彩球 1 分，进球连杆，清台后比总分。三四人自动采用积分赛。</p>
      <p>
        <b>犯规</b> &ensp;
        白球落袋、首碰错误、没碰球、碰球后未进球也未碰库，积分赛本杆不得分。下家点击桌面摆白球。联机每杆
        45 秒，房主或单人练习时可按 P 暂停。
      </p>
    </template>
    <template #default="{ state, me, locked, act }">
      <PoolTable :state="state" :me="me" :locked="locked" :act="act" />
    </template>
    <template #result="{ state }">
      <b>{{ state.notice }}</b>
      <div class="result" v-for="p in state.players" :key="p.id">
        <span>{{ p.name }}</span><span>{{
          p.left ? '已退出' : p.score + (state.eight ? ' 颗' : ' 分')
        }}</span>
      </div>
    </template>
  </DuelRoom>
</template>
