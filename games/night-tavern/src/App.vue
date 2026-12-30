<script setup lang="ts">
import DuelRoom from '@shared/multiplayer/DuelRoom.vue'
import { practice } from './game'
import { settings } from '../shared/rules'
import game from '../game.json'
import NightBar from './NightBar.vue'
</script>
<template>
  <DuelRoom
    :game="game"
    :settings="settings"
    :names="['薄荷', '夜行客', '乌龙茶', '柠檬', '星冰']"
    :practice="practice"
  >
    <template #help>
      <p>
        <b>发牌</b> 2–4 人，每人 5 张。A、K、Q 各 6 张，大小王各 1 张。每轮随机指定 A、K 或
        Q，王可以当作任何点数。
      </p>
      <p>
        <b>暗出</b> 点选 1–3
        张，扣下并声称全是本轮点数。你可以说谎。下家继续出牌就表示接受上家的说法。
      </p>
      <p>
        <b>喊骗子</b>
        只翻最近一手。有一张假牌就算上家输，否则质疑者输。出完牌暂时跳过，只剩一家有牌时必须质疑。
      </p>
      <p>
        <b>抽签</b>
        输家自动抽一支签，抽到黑签淘汰，安全签不放回。每次质疑后重新发牌，最后留下的人获胜。超时电脑代打，P
        暂停。
      </p>
    </template>
    <template #default="props"><NightBar v-bind="props" /></template>
    <template #verdict="{ state, me }">{{
      state.winner === me
        ? '你赢了！'
        : state.seats.find((p) => p.id === state.winner)?.name + ' 获胜'
    }}</template>
    <template #result="{ state }">
      <b>第 {{ state.round }} 轮 · {{ state.seats[state.loser].name }} 抽到黑签</b>
      <div v-for="p in state.seats" class="tally" :key="p.id">
        <b>{{ p.name }}</b><span>揭穿 {{ p.calls }} 次</span
        ><strong>{{ p.out ? '已淘汰' : '留到最后' }}</strong>
      </div>
    </template>
  </DuelRoom>
</template>
