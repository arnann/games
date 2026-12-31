<script setup lang="ts">
import { ref } from 'vue'
import DuelRoom from '@shared/multiplayer/DuelRoom.vue'
import { practice } from './game'
import { settings, keepHand } from '../shared/rules'
import game from '../game.json'
import NightBar from './NightBar.vue'
const size = ref(4)
</script>
<template>
  <DuelRoom
    :game="game"
    :settings="settings"
    :names="['薄荷', '夜行客', '乌龙茶', '柠檬', '星冰']"
    :practice="(name, mode) => practice(name, mode, size)"
  >
    <template #settings="{ setting, select, disabled, training }">
      <select
        aria-label="酒馆玩法"
        :value="setting"
        :disabled="disabled"
        @change="select(Number(($event.target as HTMLSelectElement).value))"
      >
        <option v-for="(name, i) in settings" :key="name" :value="i">{{ name }}</option>
      </select>
      <small class="mode-note"
        >{{
          keepHand(setting)
            ? '质疑后保留余牌，少于两家有牌才重发。'
            : '转轮判定后，幸存者各重发 5 张。'
        }}淘汰风险不会重置。</small
      >
      <label v-if="training" class="practice-size"
        >练习人数
        <select v-model="size" aria-label="练习人数">
          <option :value="4">四人桌 · 3 位电脑</option>
          <option :value="3">三人桌 · 2 位电脑</option>
          <option :value="2">双人桌 · 1 位电脑</option>
        </select>
      </label>
    </template>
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
        只翻最近一手。有一张假牌就算上家输，否则质疑者输。出完牌仍可能被下家质疑，若无人质疑，本轮跳过该席。只剩一家有牌时自动质疑。
      </p>
      <p>
        <b>转轮判定</b>
        输家扣扳机，超时自动执行。开局时每人的 6
        膛中随机固定一发实弹。实弹淘汰，空膛后下次风险升高，发牌不重置。最后留在桌上的人赢。
      </p>
      <p>
        <b>何时重发</b> 经典桌每次转轮判定后，仍在局的玩家重发 5 张。普通跟牌不会补牌。快局变体只有
        3 膛。续牌变体中，只要至少两家有牌，就沿用本轮点数和余牌。每手 20 秒，超时电脑代打，P 暂停。
      </p>
    </template>
    <template #default="props"><NightBar v-bind="props" /></template>
    <template #verdict="{ state, me }">{{
      state.winner === me
        ? '你赢了！'
        : state.seats.find((p) => p.id === state.winner)?.name + ' 获胜'
    }}</template>
    <template #result="{ state }">
      <b>第 {{ state.round }} 轮 · {{ state.seats[state.loser].name }} 触发实弹，淘汰</b>
      <div v-for="p in state.seats" class="tally" :key="p.id">
        <b>{{ p.name }}</b><span>揭穿 {{ p.calls }} 次</span
        ><strong>{{ p.out ? '已淘汰' : '留到最后' }}</strong>
      </div>
    </template>
  </DuelRoom>
</template>
