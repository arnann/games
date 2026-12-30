<script setup lang="ts">
import DuelRoom from '@shared/multiplayer/DuelRoom.vue'
import { practice } from './game'
import game from '../game.json'
import { settings } from '../shared/rules'
import Arena from './RuneArena.vue'
</script>
<template>
  <DuelRoom
    :game="game"
    :names="['星辰', '风铃', '流火', '琥珀']"
    :settings="settings"
    :practice="practice"
  >
    <template #help>
      <p>
        <b>同步揭牌</b
        >&ensp;选择目标和一张牌后锁定。所有人锁定或时间到，统一结算攻防和治疗。超时电脑代选。
      </p>
      <p>
        <b>能量</b>&ensp;每轮回复 1 点，最多 6 点。打出的牌随机换新，也可以蓄力，额外回复 2
        点能量并保留手牌。
      </p>
      <p><b>克制</b>&ensp;镜盾挡下普通攻击并反击每个来袭者。虚刃可穿盾。汲血被挡时无法吸血。</p>
      <p>
        <b>胜负</b>&ensp;存活到最后或回合结束时生命最高者获胜，同时倒下或最高生命并列则平局。P
        暂停。
      </p>
    </template>
    <template #default="props"><Arena v-bind="props" /></template>
    <template #verdict="{ state, me }">{{
      state.winner === 'draw'
        ? '平局'
        : state.winner === me
          ? '你赢了！'
          : state.seats.find((p) => p.id === state.winner)?.name + ' 获胜'
    }}</template>
    <template #result="{ state }">
      <b>第 {{ state.round }} 回合 · 最终战报</b>
      <div v-for="(p, i) in state.seats" :key="p.id" class="result">
        <span>{{ i + 1 }} · {{ p.name }}</span
        ><span>{{ p.left ? '退出' : p.last }}</span
        ><b>♥ {{ p.hp }}</b>
      </div>
    </template>
  </DuelRoom>
</template>
