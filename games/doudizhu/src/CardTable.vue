<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { beats, choices, identify, label } from '../shared/cards'
import type { State } from '../shared/rules'
import orange from '../assets/images/orange.webp'
import gray from '../assets/images/gray.webp'
import cream from '../assets/images/cream.webp'
import PlayingCard from './PlayingCard.vue'
const portraits = [orange, gray, cream]
const props = defineProps<{
  state: State
  me: string
  locked: boolean
  act: (data: unknown) => void
}>()
const index = computed(() => props.state.seats.findIndex((p) => p.id === props.me))
const self = computed(() => props.state.seats[index.value])
const opponents = computed(() => [2, 1].map((offset) => (index.value + offset) % 3))
const mine = computed(() => props.state.turn === index.value)
const bidding = computed(() => props.state.stage === 'bid')
const canAct = computed(() => mine.value && !self.value.auto && !props.locked)
const selected = ref<number[]>([])
const hint = ref(0)
const count = computed(() => Math.ceil(props.state.left / 1000))
const move = computed(() => identify(selected.value))
const valid = computed(() => move.value && beats(move.value, props.state.previous))
const message = ref('')
const explanation = computed(() => {
  if (message.value) return message.value
  if (!selected.value.length)
    return props.state.previous ? '选择比桌面大的同型牌，或不出' : '自由出牌 · 点选手牌或使用提示'
  if (!move.value) return '选中的牌无法组成牌型'
  if (!valid.value) return move.value.kind + ' · 压不过桌面牌'
  return move.value.kind + ' · 已选 ' + selected.value.length + ' 张'
})
const role = (i: number) => (bidding.value ? '待定' : props.state.landlord === i ? '地主' : '农民')
function clear() {
  selected.value = []
  hint.value = 0
  message.value = ''
}
watch(
  () => props.state.revision,
  () => {
    hint.value = 0
    message.value = ''
    if (
      selected.value.some((c) => !props.state.hand.includes(c)) ||
      bidding.value ||
      self.value.auto
    )
      clear()
  },
)
function toggle(id: number) {
  hint.value = 0
  message.value = ''
  if (selected.value.includes(id)) selected.value = selected.value.filter((c) => c !== id)
  else selected.value.push(id)
}
function suggest() {
  const list = choices(props.state.hand, props.state.previous)
  if (!list.length) {
    message.value = '没有能压过的牌，请选不出'
    selected.value = []
    return
  }
  selected.value = list[hint.value++ % list.length].cards
  message.value = ''
}
function send(type: string, bid?: number) {
  props.act({
    type,
    bid,
    cards: [...selected.value],
    active: !self.value.auto,
    revision: props.state.revision,
  })
  clear()
}
</script>
<template>
  <div class="felt">
    <div class="topline">
      <div class="stake">
        <span
          >底分 <b>{{ state.bid || '—' }}</b></span
        ><span
          >倍数 <b>×{{ state.multiplier }}</b></span
        >
      </div>
      <div class="bottom-cards">
        <PlayingCard
          v-for="(id, i) in state.bottom.length ? state.bottom : [-1, -1, -1]"
          :key="i"
          :id="id"
        />
      </div>
      <button class="auto" :disabled="locked" @click="send('auto')">
        {{ self.auto ? '取消托管' : '自动托管' }}
      </button>
    </div>
    <div class="rivals">
      <div class="opponent" v-for="i in opponents" :key="i" :class="{ active: state.turn === i }">
        <img :src="portraits[i]" alt="" />
        <div class="details">
          <b>{{ state.seats[i].name }}</b>
          <small
            >{{ role(i)
            }}{{ state.seats[i].bot ? ' · 电脑' : state.seats[i].auto ? ' · 托管' : '' }}</small
          >
          <strong v-if="bidding">{{
            state.seats[i].bid < 0
              ? '待叫分'
              : state.seats[i].bid
                ? state.seats[i].bid + ' 分'
                : '不叫'
          }}</strong>
          <strong v-else
            >{{ state.seats[i].passed ? '不出 · ' : '' }}余 {{ state.seats[i].count }} 张</strong
          >
        </div>
      </div>
    </div>
    <div class="trick">
      <template v-if="state.previous">
        <b class="move-label">{{ state.seats[state.leader].name }} · {{ state.previous.kind }}</b>
        <div class="played" :style="{ '--n': state.previous.cards.length }">
          <PlayingCard v-for="id in state.previous.cards" :key="id" :id="id" />
        </div>
      </template>
      <template v-else>
        <strong>{{
          bidding ? (state.bid ? '当前最高 ' + state.bid + ' 分' : '叫地主') : '自由出牌'
        }}</strong>
        <span>{{
          bidding
            ? state.deal > 1
              ? '全员不叫，已重新发牌'
              : '最高分成为地主，收下三张底牌'
            : state.leader < 0
              ? '地主先出，可任选一种牌型'
              : '两家不出，重新领牌'
        }}</span>
      </template>
    </div>
    <div class="clockline" :class="{ mine }">
      <span class="timer" :class="{ urgent: count <= 5 }">{{ count }}</span>
      <b>{{ mine ? '轮到你' : state.seats[state.turn].name }}{{ bidding ? '叫分' : '出牌' }}</b>
      <span v-if="self.auto">电脑托管中</span>
      <span v-else-if="!bidding && mine">{{ explanation }}</span>
      <span v-else-if="!mine">请等待</span>
    </div>
    <div class="actions">
      <template v-if="bidding">
        <button :disabled="!canAct" @click="send('bid', 0)">不叫</button>
        <button
          v-for="value in 3"
          :key="value"
          class="gold"
          :disabled="!canAct || value <= state.bid"
          @click="send('bid', value)"
        >
          {{ value }} 分
        </button>
      </template>
      <template v-else>
        <button :disabled="!canAct || !state.previous" @click="send('pass')">不出</button>
        <button :disabled="!selected.length || locked" @click="clear">撤选</button>
        <button :disabled="!canAct" @click="suggest">提示</button>
        <button class="gold" :disabled="!canAct || !valid" @click="send('play')">出牌</button>
      </template>
    </div>
    <div class="hand">
      <button
        v-for="id in state.hand"
        :key="id"
        :aria-label="label(id)"
        :aria-pressed="selected.includes(id)"
        :disabled="locked || bidding || self.auto"
        @click="toggle(id)"
      >
        <PlayingCard :id="id" />
      </button>
    </div>
    <div class="identity">
      <b>{{ self.name }}</b><span>{{ role(index) }}</span
      ><small>手牌 {{ self.count }} 张</small>
      <small v-if="bidding && self.bid >= 0">{{
        self.bid ? '已叫 ' + self.bid + ' 分' : '已不叫'
      }}</small><small v-else-if="self.passed">本轮不出</small>
    </div>
  </div>
</template>
