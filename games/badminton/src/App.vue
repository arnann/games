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
        <b>站位</b> 你始终在左半场。用 A、D
        或左右方向键跑动，向右上网，向左后撤。发球前双方站位固定，J 发高球，K 发短球，5
        秒后自动发高球。
      </p>
      <p>
        <b>回球</b> 对方击球后，黄色标记提示落点。让球落在身前，按 J 打高远球压后场，按 K
        轻吊网前。挥拍时按住 D 打远一些，按住 A 收短，贴地时强推高远球可能出界。
      </p>
      <p>
        <b>跳杀</b> 按 W 或 ↑ 起跳，在空中接近高球时按 L
        打出强力跳杀。站在地上也能扣杀，但低球容易挂网。每一拍都需要手动按键，过早挥拍会落空。
      </p>
      <p>
        <b>救球</b> 在地面按空格沿移动方向跨步，未按方向时向网前跨步，冷却 1.8
        秒。红色落点的球可以放掉。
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
          :class="['team', { away: p.id !== me, blue: i === 1 }]"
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
