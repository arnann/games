<script setup lang="ts">
import { ref } from 'vue'
import Duel from '@shared/multiplayer/DuelRoom.vue'
import HookArena from './HookArena.vue'
import { Brawl, settings, goal } from '../shared/rules'
import Icon from '@shared/GameIcon.vue'
import { gameStorage } from '@shared/storage'
import { useSound } from './sound'
import { colors, preview } from './game'
import game from '../game.json'
const size = ref(4)
const maps = settings.map((label, i) => {
  const [name, motion] = label.split(' · ')
  return { name, motion, image: preview(i) }
})
const { mute, toggle, play, stop } = useSound(gameStorage(game.id))
function practice(name: string, i: number) {
  return new Brawl([{ id: 'local', name }], i, size.value)
}
</script>
<template>
  <Duel
    :game="game"
    :settings="settings"
    :practice="practice"
    :names="['浪花', '海盐', '泡泡', '水手', '船长']"
  >
    <template #settings="{ setting, select, disabled, training }">
      <div class="map-label">
        选择海图 <small>{{ maps[setting].motion }}漩涡</small>
      </div>
      <div class="charts" role="group" aria-label="选择海图">
        <button
          v-for="(map, i) in maps"
          :key="map.name"
          :disabled="disabled"
          :aria-pressed="setting === i"
          @click="select(i)"
        >
          <img :src="map.image" alt="" />{{ map.name }}
          <Icon v-if="setting === i" name="check" />
        </button>
      </div>
      <div v-if="training" class="crew" role="group" aria-label="练习人数">
        练习人数<button
          v-for="n in [2, 4, 8]"
          :key="n"
          :aria-pressed="size === n"
          @click="size = n"
        >
          {{ n }} 人
        </button>
      </div>
    </template>
    <template #score="{ state, me }">
      <div class="rank-strip">
        <div
          v-for="(p, i) in state.players"
          :key="p.id"
          :style="{ '--team': colors[i] }"
          :class="{ me: p.id === me, gone: p.left || p.respawn }"
          :title="p.name"
        >
          <svg class="pirate" viewBox="0 0 32 32" aria-hidden="true">
            <circle cx="16" cy="16" r="15" fill="#071321" />
            <ellipse cx="16" cy="19" rx="12" ry="10" fill="#fff0cc" />
            <path d="M2 14Q15 -10 29 13L30 17Q16 13 2 17ZM24 10l8-4-1 8z" fill="currentColor" />
            <path d="M14 23h6l-3 3z" fill="#ef792a" />
            <circle cx="21" cy="19" r="2" fill="#081c30" />
            <circle cx="11" cy="19" r="4" fill="#081c30" />
            <path d="m4 15 8 5 7-6" stroke="#081c30" stroke-width="2" fill="none" />
          </svg>
          <b>{{ p.id === me ? '我' : p.name }}</b>
          <strong :key="p.score">{{ p.left ? '—' : p.score }}</strong>
        </div>
      </div>
    </template>
    <template #tools="{ room }">
      <small v-if="room" class="crew-code">{{ room }}</small>
      <button
        class="audio"
        :aria-label="mute ? '音效关' : '音效开'"
        :title="mute ? '开启音效' : '关闭音效'"
        :aria-pressed="!mute"
        @click="toggle"
      >
        <Icon :name="mute ? 'mute' : 'sound'" />
      </button>
    </template>
    <template #help>
      <p>
        <b>金箭头指向你。</b> WASD 或方向键移动，鼠标瞄准，左键发射钩索，按住连续出钩。命中得 1
        分，还能拖走对方。
      </p>
      <p>
        <b>把漩涡放在你和对手之间。</b> 拖进漩涡再得 2 分。收绳时可以走动调整方向。自己落水扣 1
        分，最低 0 分。
      </p>
      <p>
        <b>空格或右键冲刺。</b>
        有移动输入时沿移动方向冲刺，否则朝鼠标冲刺。可以挣脱钩索、跨过漩涡，也会松开你钩住的人。小心落点！
      </p>
      <p>
        落水后自动复活，短暂保护在出钩时解除。90 秒内先拿
        {{ goal }} 分获胜，超时按最高分判胜，并列平局。单人或房主按 P 暂停。
      </p>
    </template>
    <template #default="props"><HookArena v-bind="props" @sound="play" @silence="stop" /></template>
    <template #verdict="{ state, me }">{{
      state.winner === 'draw'
        ? '平分秋色'
        : state.winner === me
          ? '你是码头钩王！'
          : state.players.find((p) => p.id === state.winner)?.name + ' 获胜'
    }}</template>
    <template #result="{ state, me }">
      <div class="board-row">
        <span>水手</span><span>命中</span><span>拖落</span><span>得分</span>
      </div>
      <div
        class="board-row"
        :class="{ personal: p.id === me }"
        v-for="p in [...state.players].sort(
          (a, b) => Number(a.left) - Number(b.left) || b.score - a.score,
        )"
        :key="p.id"
      >
        <b :style="{ color: colors[state.players.indexOf(p)] }"
          >{{ p.name }}{{ p.left ? '（退出）' : '' }}</b
        ><span>{{ p.hits }}</span
        ><span>{{ p.sinks }}</span
        ><strong>{{ p.score }}</strong>
      </div>
    </template>
  </Duel>
</template>
