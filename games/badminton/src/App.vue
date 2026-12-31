<script setup lang="ts">
import { ref } from 'vue'
import DuelRoom from '@shared/multiplayer/DuelRoom.vue'
import Icon from '@shared/GameIcon.vue'
import { gameStorage } from '@shared/storage'
import { Singles, levels, settings } from '../shared/rules'
import Court from './ShuttleCourt.vue'
import game from '../game.json'
const save = gameStorage(game.id)
const difficulty = ref(0)
const muted = ref(save.read('muted', false))
const best = ref(save.read('rally', 0))
function toggle() {
  muted.value = !muted.value
  save.write('muted', muted.value)
}
function record(n: number) {
  if (n > best.value) {
    best.value = n
    save.write('rally', n)
  }
}
function practice(name: string, setting: number) {
  return new Singles([{ id: 'local', name }], setting, difficulty.value)
}
</script>
<template>
  <DuelRoom
    :game="game"
    :settings="settings"
    :practice="practice"
    :names="['海盐', '小羽', '浪花', '晴天', '追风']"
  >
    <template #settings="{ setting, select, disabled, training }">
      <div class="choice-title">
        单打赛制 <small>{{ setting === 2 ? '净胜 2 分，30 分封顶' : '先到目标分获胜' }}</small>
      </div>
      <div class="choices" role="group" aria-label="单打赛制">
        <button
          v-for="(name, i) in settings"
          :key="name"
          :disabled="disabled"
          :aria-pressed="i === setting"
          @click="select(i)"
        >
          {{ name }}
        </button>
      </div>
      <template v-if="training">
        <div class="choice-title">
          陪练难度 <small>最长回合 {{ best }} 拍</small>
        </div>
        <div class="choices" role="group" aria-label="陪练难度">
          <button
            v-for="(name, i) in levels"
            :key="name"
            :aria-pressed="difficulty === i"
            @click="difficulty = i"
          >
            {{ name }}
          </button>
        </div>
      </template>
    </template>
    <template #help>
      <p>
        <b>发球</b> 你始终在近端。按 J 发高远球，K 发短球，5
        秒后自动发高球。发球按得分奇偶左右换区，必须斜线发球，发球前双方站位固定。
      </p>
      <p>
        <b>跑位</b> WASD 或方向键移动，W 上网，S
        后撤。黄色圆圈是来球落点。朝移动方向按空格跨步救球，没有方向时向网前跨步。
      </p>
      <p>
        <b>挥拍</b> 靠近球后脚下亮黄圈，J 高远压后场，K 轻吊网前，L
        高点扣杀。挥拍时按住左右方向可以打向边线，松开则打中路。每拍都要重新按键。
      </p>
      <p>
        <b>判断</b>
        低位强杀容易挂网，球贴地时打边线容易出界。红色落点的球可以放掉。击球后主动回中，留出追球空间。
      </p>
      <p>
        每球得分，得分方下一球发球。抢 7、抢 11 先到即胜。21 分制在 20 平后须领先 2 分，29
        平后一球定胜负。单人或房主可按 P 暂停。
      </p>
    </template>
    <template #score="{ state, me }">
      <div class="scoreboard">
        <div
          v-for="(p, i) in state.players"
          :key="p.id"
          :class="['team', { away: i === 1 }]"
          :title="p.name"
        >
          <i v-if="i === state.server" title="发球权"></i
          ><b>{{ p.id === me ? '我 · ' : '' }}{{ p.name }}</b
          ><strong :key="p.score">{{ p.score }}</strong>
        </div>
        <div class="target">{{ state.goal === 21 ? '21 分制' : '抢 ' + state.goal + ' 分' }}</div>
      </div>
    </template>
    <template #tools="{ room }">
      <span class="mode">{{ room ? '房间 ' + room : '练习 · ' + levels[difficulty] }}</span>
      <button
        class="audio"
        :aria-label="muted ? '开启音效' : '关闭音效'"
        :title="muted ? '开启音效' : '关闭音效'"
        @click="toggle"
      >
        <Icon :name="muted ? 'mute' : 'sound'" />
      </button>
    </template>
    <template #default="props"><Court v-bind="props" :muted="muted" @record="record" /></template>
    <template #verdict="{ state, me }">{{
      state.winner === me ? '赢下比赛！' : '对手获胜'
    }}</template>
    <template #result="{ state, me }">
      <div class="final-score">
        {{ state.players.find((p) => p.id === me)?.score }} :
        {{ state.players.find((p) => p.id !== me)?.score }}
      </div>
      <div class="stats"><b>球员</b><span>得胜球</span><span>扣杀</span><span>失误</span></div>
      <div class="stats" v-for="p in state.players" :key="p.id">
        <b>{{ p.name }}</b><span>{{ p.winners }}</span
        ><span>{{ p.smashes }}</span
        ><span>{{ p.faults }}</span>
      </div>
      <small>本局最长回合 {{ state.record }} 拍</small>
    </template>
  </DuelRoom>
</template>
