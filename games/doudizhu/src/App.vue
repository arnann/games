<script setup lang="ts">
import DuelRoom from '@shared/multiplayer/DuelRoom.vue'
import { settings } from '../shared/rules'
import { label } from '../shared/cards'
import game from '../game.json'
import { practice } from './game'
import CardTable from './CardTable.vue'
</script>
<template>
  <DuelRoom
    :game="game"
    :settings="settings"
    :names="['小满', '胖橘', '桃酥', '福宝', '春卷']"
    :practice="practice"
  >
    <template #help>
      <p>
        <b>三人一桌</b>&ensp;两人联机补一名电脑，单人补两名。每人 17 张，依次叫 1–3
        分或不叫。最高分拿底牌先出，叫 3 分立即定地主。全不叫重发。
      </p>
      <p>
        <b>出牌</b
        >&ensp;点牌选中，再点取消。提示可循环选牌。跟牌须同型、同长度且更大，另两家都不出则重新领出。3
        最小，大王最大。
      </p>
      <p>
        <b>牌型</b
        >&ensp;单、对、三张、三带单或对、顺子、连对、飞机及带翅膀、四带二或两对。顺子至少五张，连对至少三对，飞机至少两组三张。连续牌不含
        2 和王。
      </p>
      <p>
        <b>胜负</b
        >&ensp;地主先出完则地主胜，任一农民先出完则农民胜。炸弹、王炸、春天或反春各翻倍。可托管，P
        暂停。
      </p>
    </template>
    <template #default="props"><CardTable v-bind="props" /></template>
    <template #verdict="{ state, me }"
      >{{ state.winner }}获胜 ·
      {{ state.seats.find((p) => p.id === me)!.score > 0 ? '你赢了' : '你输了' }}</template
    >
    <template #result="{ state }">
      <div class="summary">{{ state.spring }} 底分 {{ state.bid }} × {{ state.multiplier }} 倍</div>
      <div class="final-hand">
        最后一手 · {{ state.previous?.kind }}&ensp;{{ state.previous?.cards.map(label).join(' ') }}
      </div>
      <div v-for="(p, i) in state.seats" :key="p.id" class="settled">
        <div>
          <b>{{ i === state.landlord ? '地主' : '农民' }} · {{ p.name }}</b
          ><strong :class="{ positive: p.score > 0 }"
            >{{ p.score > 0 ? '+' : '' }}{{ p.score }}</strong
          >
        </div>
        <small>{{
          p.count ? '余牌&ensp;' + state.remaining[i].map(label).join(' ') : '已出完'
        }}</small>
      </div>
    </template>
  </DuelRoom>
</template>
