<script setup lang="ts">
import DuelRoom from '@shared/multiplayer/DuelRoom.vue'
import game from '../game.json'
import { settings } from '../shared/rules'
import { practice } from './game'
import Council from './VillageCouncil.vue'
</script>
<template>
  <DuelRoom
    :game="game"
    :names="['渡鸦', '山茶', '雪松', '银狐']"
    :settings="settings"
    :practice="practice"
  >
    <template #help>
      <p>
        <b>一夜定胜负</b>&ensp;2–6 人，不足 4
        人由电脑补位。每局有狼人、预言家、巡夜人各一名，其余是村民。
      </p>
      <p>
        <b>夜幕</b
        >&ensp;狼人嫁祸一人，预言家查身份，巡夜人查狼迹，村民守望一户。狼人和被嫁祸者都有狼迹。
      </p>
      <p>
        <b>讨论</b
        >&ensp;看自己的报告，点击头像表态，或用右下角聊天。可以撒谎。全体真人就绪后提前投票。
      </p>
      <p>
        <b>匿名投票</b
        >&ensp;票出狼人则好人赢。最高票并列时再投一次，仍平票或投错人则狼人赢。超时由电脑代选，P
        暂停。
      </p>
    </template>
    <template #default="props"><Council v-bind="props" /></template>
    <template #verdict="{ state }"
      >{{ state.winner }}阵营获胜 ·
      {{ (state.winner === '狼人') === (state.role === '狼人') ? '你赢了' : '你输了' }}</template
    >
    <template #result="{ state }">
      <b>{{ state.reason }}</b>
      <div class="result" v-for="(r, i) in state.reveal" :key="i">
        <span>{{ i + 1 }} · {{ state.seats[i].name }}</span
        ><b :style="{ color: r.role === '狼人' ? '#ff9985' : '#a3e6db' }">{{ r.role }}</b
        ><span>投给 {{ r.vote }} 号</span>
      </div>
    </template>
  </DuelRoom>
</template>
