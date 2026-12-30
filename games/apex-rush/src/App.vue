<script setup lang="ts">
import DuelRoom from '@shared/multiplayer/DuelRoom.vue'
import game from '../game.json'
import { Race, settings, order, clock } from '../shared/race'
import TrackPicker from './TrackPicker.vue'
import RaceTrack from './RaceTrack.vue'
function practice(name: string, setting: number) {
  return new Race(
    [
      { id: 'local', name },
      { id: 'cpu1', name: '蓝鲸' },
      { id: 'cpu2', name: '小柠檬' },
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
    :practice="practice"
    :names="['风行者', '追光', '小涡轮', '回旋镖', '海鸥']"
  >
    <template #settings="{ setting, select, disabled }">
      <TrackPicker :setting="setting" :disabled="disabled" @choose="select" />
    </template>
    <template #help>
      <p>
        <b>选图</b>&ensp; 点击「选择赛道」预览 8
        张地图，选择难度和圈数。联机由房主选图，新手推荐珊瑚环岛。
      </p>
      <p>
        <b>起步</b>&ensp; 倒计时结束自动巡航。按住 W 或 ↑ 加速，S 或 ↓ 刹车。A / D 或 ← / →
        控制左右走线，车头自动跟随赛道。
      </p>
      <p>
        <b>过弯</b>&ensp; 提前切向弯道内侧，高速入弯会外滑，撞护栏会减速。看右上角小地图预判下一弯。
      </p>
      <p><b>氮气</b>&ensp; 经过青色箭头加速带即可提速并充能。满一格后按空格冲刺，直道效果最好。</p>
      <p><b>冲线</b>&ensp; 最先跑完规定圈数获胜，其余车手还有 9 秒冲线。单人或房主可按 P 暂停。</p>
    </template>
    <template #default="{ state, me, locked, act }">
      <RaceTrack :state="state" :me="me" :locked="locked" :act="act" />
    </template>
    <template #result="{ state }">
      <b>{{ state.name }} · {{ state.laps }} 圈</b>
      <div v-for="(car, i) in order(state)" :key="car.id" class="result">
        <b>{{ i + 1 }}. {{ car.name }}</b>
        <span>{{ car.left ? '退出' : car.finish ? clock(car.finish) : '未完赛' }}</span>
      </div>
    </template>
  </DuelRoom>
</template>
