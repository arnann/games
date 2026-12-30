<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { rank, faces, matches, mustCall, type State } from '../shared/rules'
import TavernCard from './TavernCard.vue'
const props = defineProps<{
  state: State
  me: string
  locked: boolean
  act: (data: unknown) => void
}>()
const chosen = ref<number[]>([])
const s = computed(() => props.state)
const self = computed(() => s.value.seats.find((p) => p.id === props.me)!)
const mine = computed(() => s.value.stage === 'play' && s.value.seats[s.value.turn].id === props.me)
const forced = computed(() => mustCall(s.value))
const honest = computed(() => chosen.value.every((id) => matches(id, s.value.target)))
const who = (i: number) => (s.value.seats[i].id === props.me ? '你' : s.value.seats[i].name)
const cards = computed(() =>
  s.value.shown.length ? s.value.shown : (Array(s.value.count || 3).fill(-1) as number[]),
)
watch(
  () => s.value.revision,
  () => (chosen.value = []),
)
function toggle(id: number) {
  if (chosen.value.includes(id)) chosen.value = chosen.value.filter((v) => v !== id)
  else if (chosen.value.length < 3) chosen.value.push(id)
}
function send(type: string) {
  props.act({ type, revision: s.value.revision, cards: [...chosen.value] })
}
</script>
<template>
  <div class="bar-table">
    <div class="bill">
      <b>第 {{ s.round }} 轮 · {{ s.seats.filter((p) => !p.out).length }} 人在桌</b>
      <span :class="'tone-' + s.target"
        >本轮点数 <b>{{ faces[s.target] }}</b></span
      >
      <strong>{{ Math.ceil(s.left / 1000) }} 秒</strong>
    </div>
    <div class="guests">
      <div
        v-for="(p, i) in s.seats"
        :key="p.id"
        :class="{ active: s.turn === i && s.stage === 'play', out: p.out }"
      >
        <i>{{ i + 1 }}</i>
        <div>
          <b>{{ p.name }}{{ p.id === me ? ' · 我' : p.bot ? ' · 电脑' : '' }}</b>
          <small>{{ p.out ? '已淘汰' : '黑签概率 1 / ' + p.sticks }}</small>
        </div>
        <strong>{{ p.out ? '—' : p.count + ' 张' }}</strong>
      </div>
    </div>
    <section class="counter">
      <div class="spread">
        <span
          v-for="(id, i) in cards"
          :key="i"
          class="slip"
          :class="{ empty: s.last < 0, secret: id < 0 }"
        >
          <TavernCard :id="id" />
        </span>
      </div>
      <div class="dialogue">
        <template v-if="s.stage !== 'play'">
          <h2>{{ s.loser === s.last ? '抓到骗子！' : '全是真牌，质疑失败' }}</h2>
          <p>
            {{ who(s.turn) }}质疑{{ who(s.last) }} · {{ who(s.loser) }}抽到{{
              s.seats[s.loser].out ? '黑签，淘汰' : '安全签，留在桌上'
            }}
          </p>
        </template>
        <template v-else-if="s.last < 0">
          <h2>{{ who(s.turn) }}先出牌</h2>
          <p>暗出 1–3 张，都当作 {{ faces[s.target] }}。可以说谎，大小王万能。</p>
        </template>
        <template v-else>
          <h2>{{ who(s.last) }}说「{{ s.count }} 张 {{ faces[s.target] }}」</h2>
          <p v-if="forced">只剩{{ who(s.turn) }}有牌，必须质疑上一手。</p>
          <p v-else-if="s.shown.length">只有你能看到自己的暗牌，等待{{ who(s.turn) }}决定。</p>
          <p v-else>
            {{ mine ? '出牌继续，或喊骗子翻开这一手。' : '等待' + who(s.turn) + '出牌或质疑。' }}
          </p>
        </template>
      </div>
    </section>
    <div class="commands">
      <template v-if="mine">
        <div class="claim">
          <button :disabled="locked || s.last < 0" @click="send('call')">喊骗子 · 质疑</button>
          <button
            class="action"
            :disabled="locked || forced || !chosen.length"
            @click="send('play')"
          >
            暗出{{ chosen.length ? ' ' + chosen.length + ' 张' : '' }}
          </button>
        </div>
        <small>{{
          forced
            ? '最后一家必须喊骗子'
            : !chosen.length
              ? '点选下方手牌，再点一次取消'
              : (honest ? '实话' : '虚报') + ' · 声明 ' + chosen.length + ' 张 ' + faces[s.target]
        }}</small>
      </template>
      <template v-else
        ><b>{{
          s.stage !== 'play'
            ? '本轮结束'
            : self.out
              ? '已淘汰，正在观战'
              : !self.count
                ? '已出完，等待本轮结束'
                : '轮到' + who(s.turn) + '行动'
        }}</b>
        <small>{{
          s.stage !== 'play'
            ? s.seats.filter((p) => !p.out).length === 1
              ? '即将结算'
              : '即将重新发牌'
            : '每人一筒签，输家抽签，黑签淘汰'
        }}</small></template
      >
    </div>
    <div class="hand">
      <button
        v-for="id in s.hand"
        :key="id"
        :class="'tone-' + rank(id)"
        :aria-label="faces[rank(id)]"
        :aria-pressed="chosen.includes(id)"
        :disabled="!mine || forced || locked || (chosen.length >= 3 && !chosen.includes(id))"
        @click="toggle(id)"
      >
        <TavernCard :id="id" />
      </button>
      <span v-if="!s.hand.length">{{ self.out ? '下局再战' : '本轮手牌已出完' }}</span>
    </div>
    <div class="foot">
      <span>手牌 {{ s.hand.length }} 张 · 已揭穿 {{ self.calls }} 次</span>
      <span>A、K、Q 各 6 张 · 大小王各 1 张</span>
    </div>
  </div>
</template>
