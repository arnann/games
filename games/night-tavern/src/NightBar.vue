<script setup lang="ts">
import { computed, ref, watch, onMounted, onUnmounted } from 'vue'
import { rank, faces, matches, mustCall, keepHand, settings, type State } from '../shared/rules'
import TavernCard from './TavernCard.vue'
import ChamberDial from './ChamberDial.vue'
import TavernGuest from './TavernGuest.vue'
import TavernScene from './TavernScene.vue'
import { useTableSound } from './sound'
const props = defineProps<{
  state: State
  me: string
  locked: boolean
  act: (data: unknown) => void
}>()
const chosen = ref<number[]>([])
const s = computed(() => props.state)
const { muted, toggleSound, sound } = useTableSound()
const myIndex = computed(() => s.value.seats.findIndex((p) => p.id === props.me))
const self = computed(() => s.value.seats[myIndex.value])
const playing = computed(() => s.value.stage === 'play')
const mine = computed(() => playing.value && myIndex.value === s.value.turn)
const forced = computed(() => mustCall(s.value))
const actor = computed(() => (playing.value ? s.value.turn : s.value.loser))
const loser = computed(() => s.value.seats[s.value.loser])
const firing = computed(() => !playing.value && s.value.stage !== 'reveal')
const resolved = computed(() => s.value.stage === 'result' || s.value.stage === 'end')
const risk = computed(() => (resolved.value ? s.value.previous!.risk : loser.value.remaining))
const verdict = computed(() =>
  s.value.loser === s.value.last ? '有假牌，出牌人输' : '全是真牌，质疑者输',
)
const survivors = computed(() => s.value.seats.filter((p) => !p.out).length)
const nextStep = computed(() => {
  if (survivors.value === 1) return '只剩一人在桌，即将结算'
  if (!s.value.previous?.redealt) return '至少两家有牌，保留余牌和点数'
  return (keepHand(s.value.mode) ? '不足两家有牌' : '本轮结束') + '，幸存者各重发 5 张'
})
const honest = computed(() => chosen.value.every((id) => matches(id, s.value.target)))
const who = (i: number) => (i === myIndex.value ? '你' : s.value.seats[i].name)
const cards = computed(() =>
  s.value.shown.length ? s.value.shown : Array<number>(s.value.count).fill(-1),
)
function position(i: number) {
  const n = s.value.seats.length
  const offset = (i - myIndex.value + n) % n
  if (!offset) return 'near'
  if (n === 2 || (n === 4 && offset === 2)) return 'far'
  return offset === 1 ? 'east' : 'west'
}
const guests = computed(() =>
  s.value.seats
    .map((seat, i) => ({ seat, i, place: position(i) }))
    .filter((g) => g.i !== myIndex.value),
)
function gaze(i: number) {
  const target = position(actor.value)
  if (i === actor.value || target === 'near') return 0
  if (target === 'east') return 1
  if (target === 'west') return -1
  return position(i) === 'east' ? -1 : 1
}
const announcement = computed(() => {
  const st = s.value
  if (resolved.value)
    return loser.value.out
      ? '实弹！' + who(st.loser) + '被淘汰'
      : '空膛！' + who(st.loser) + '安全过关'
  if (st.stage === 'spin') return who(st.loser) + '扣下了扳机'
  if (st.stage === 'trigger') return who(st.loser) + '接受转轮判定'
  if (st.stage === 'reveal') return who(st.turn) + '质疑' + who(st.last)
  if (st.last < 0) return who(st.turn) + '先出牌'
  return who(st.last) + '说「' + st.count + ' 张 ' + faces[st.target] + '」'
})
const detail = computed(() => {
  const st = s.value
  if (resolved.value) return nextStep.value
  if (firing.value)
    return (
      '中弹率 1/' +
      risk.value +
      '（' +
      Number((100 / risk.value).toFixed(1)) +
      '%） · 只装有 1 发实弹'
    )
  if (st.stage === 'reveal') return verdict.value + ' · ' + who(st.loser) + '扣扳机'
  if (st.last < 0)
    return !st.previous
      ? '暗出 1–3 张 · 大小王万能'
      : st.previous.redealt
        ? '新一轮已洗牌，幸存者各领 5 张'
        : '继续本轮，保留余牌和点数'
  if (forced.value) return '只剩' + who(st.turn) + '有牌，即将自动质疑最后一手'
  if (st.last === myIndex.value) return '只有你看得到牌面，等待' + who(st.turn) + '决定'
  return mine.value ? '跟牌表示接受，或喊骗子翻开这一手' : '等待' + who(st.turn) + '跟牌或质疑'
})
watch(
  () => s.value.revision,
  () => {
    chosen.value = []
    const st = s.value
    if (st.stage === 'play') {
      if (st.last >= 0) sound('place')
      else if (st.previous?.redealt) sound('deal')
    } else if (st.stage === 'reveal') sound('place')
    else if (st.stage === 'spin') sound('spin')
    else if (st.stage === 'result') sound(loser.value.out ? 'hit' : 'safe')
  },
)
function toggle(id: number) {
  if (!mine.value || forced.value || props.locked) return
  if (chosen.value.includes(id)) chosen.value = chosen.value.filter((c) => c !== id)
  else if (chosen.value.length < 3) chosen.value.push(id)
  else return
  sound('select')
}
function send(type: 'play' | 'call' | 'trigger') {
  props.act({ type, revision: s.value.revision, cards: [...chosen.value] })
}
function key(e: KeyboardEvent) {
  if (
    props.locked ||
    !mine.value ||
    e.ctrlKey ||
    e.metaKey ||
    e.altKey ||
    e.repeat ||
    (e.target instanceof HTMLElement && e.target.closest('input,textarea,select,[contenteditable]'))
  )
    return
  const id = s.value.hand[Number(e.key) - 1]
  if (id !== undefined) toggle(id)
  else if (e.code === 'KeyE' && chosen.value.length && !forced.value) send('play')
  else if (e.code === 'KeyX' && s.value.last >= 0) send('call')
}
onMounted(() => {
  window.addEventListener('keydown', key)
  if (playing.value && s.value.last < 0) sound('deal')
})
onUnmounted(() => window.removeEventListener('keydown', key))
</script>
<template>
  <div class="bar-table" :class="{ locked, settling: firing, trio: s.seats.length === 3 }">
    <TavernScene />
    <div class="table-bill">
      <div class="target">
        <b>{{ faces[s.target] }}</b><span
          >本轮点数<small>第 {{ s.round }} 轮 · {{ settings[s.mode].split(' · ')[0] }}</small></span
        >
      </div>
      <div class="clock">
        <button :aria-label="muted ? '开启音效' : '关闭音效'" @click="toggleSound">
          {{ muted ? '音效关' : '音效开' }}</button><b
          :class="{ urgent: s.left <= 5000 && playing }"
          >{{ Math.ceil(s.left / 1000) }}<small> 秒</small></b
        >
      </div>
    </div>
    <div
      v-for="{ seat, i, place } in guests"
      v-memo="[s.revision, seat.name, seat.count, seat.out, i, place]"
      :key="seat.id"
      class="guest"
      :class="[place, { acting: i === actor && !seat.out, out: seat.out, atRisk: i === s.loser }]"
      :style="{ '--delay': -i * 1.4 + 's' }"
    >
      <TavernGuest
        :index="i"
        :seat="seat"
        :looking="gaze(i)"
        :active="actor === i"
        :play="playing && i === s.last"
      />
      <div class="plaque">
        <b :title="seat.name">{{ seat.name }}</b><small v-if="seat.out">已淘汰</small>
        <small v-else>{{ seat.count }} 张 · 中弹率 1/{{ seat.remaining }}</small>
      </div>
    </div>
    <div
      v-if="firing"
      class="roulette"
      :class="{ hit: resolved && loser.out, safe: resolved && !loser.out }"
    >
      <ChamberDial :state="s" :risk="risk" />
      <div>
        <small>{{ verdict }} · {{ cards.map((id) => faces[rank(id)]).join(' / ') }}</small>
        <b>{{ announcement }}</b>
        <span v-if="resolved"
          >本次 1/{{ risk
          }}<template v-if="!loser.out"> · 下次 1/{{ loser.remaining }}</template></span
        >
        <span v-else>{{ detail }}</span>
      </div>
    </div>
    <div v-else-if="s.last < 0" class="seal"><i>◆</i> {{ faces[s.target] }} <i>◆</i></div>
    <div v-else class="spread" :key="s.revision" :class="[position(s.last), { reveal: !playing }]">
      <span
        v-for="(id, i) in cards"
        :key="i"
        class="slip"
        :style="{ '--i': i, '--offset': i - (s.count - 1) / 2 }"
        :class="{ falsehood: !playing && !matches(id, s.target) }"
      >
        <TavernCard :id="id" />
        <small v-if="!playing">{{ matches(id, s.target) ? '真' : '假' }}</small>
      </span>
    </div>
    <div class="dialogue" aria-live="polite">
      <h2 v-if="!firing">{{ announcement }}</h2>
      <h2 v-else-if="resolved">{{ nextStep }}</h2>
      <button
        v-else-if="s.stage === 'trigger' && loser.id === me"
        class="trigger"
        :disabled="locked"
        @click="send('trigger')"
      >
        扣动扳机
      </button>
      <h2 v-else>{{ s.stage === 'spin' ? '转轮判定中…' : '等待' + who(s.loser) + '扣动扳机' }}</h2>
      <p v-if="!firing">{{ detail }}</p>
      <p v-else-if="s.stage === 'trigger'">
        {{ loser.bot ? '电脑即将行动' : '超时自动扣动扳机' }} · 弹位开局固定
      </p>
    </div>
    <div class="personal" :class="{ acting: mine }">
      <b>{{ self.name }} · 我</b>
      <span>{{ self.out ? '已淘汰' : s.hand.length + ' 张手牌' }} · 揭穿 {{ self.calls }} 次</span>
      <div v-if="!self.out" class="risk">
        <i v-for="n in s.capacity" :key="n" :class="{ spent: n <= s.capacity - self.remaining }"></i
        >中弹率 1/{{ self.remaining }}
      </div>
    </div>
    <div class="hand" :key="s.round">
      <button
        v-for="(id, i) in s.hand"
        :key="id"
        :aria-label="faces[rank(id)]"
        :aria-pressed="chosen.includes(id)"
        :style="{
          '--i': i,
          '--offset': i - (s.hand.length - 1) / 2,
          '--lift': Math.pow(i - (s.hand.length - 1) / 2, 2),
        }"
        :disabled="!mine || forced || locked || (chosen.length >= 3 && !chosen.includes(id))"
        @click="toggle(id)"
      >
        <TavernCard :id="id" /><kbd>{{ i + 1 }}</kbd>
      </button>
      <span v-if="!s.hand.length">{{
        self.out
          ? '已淘汰 · 观战中'
          : playing && s.last === myIndex
            ? '已出完，等待下家决定是否质疑'
            : '本轮手牌已出完'
      }}</span>
    </div>
    <div class="commands" v-if="mine">
      <button
        v-if="!forced"
        class="action"
        :disabled="locked || !chosen.length"
        @click="send('play')"
      >
        暗出{{ chosen.length ? ' ' + chosen.length + ' 张' : '' }} <kbd>E</kbd>
      </button>
      <button :disabled="locked || s.last < 0" class="challenge" @click="send('call')">
        喊骗子 · 质疑 <kbd>X</kbd>
      </button>
      <small>{{
        forced
          ? '即将自动质疑'
          : !chosen.length
            ? '点选手牌，或按数字键'
            : (honest ? '实话' : '虚报') + ' · 声明 ' + chosen.length + ' 张 ' + faces[s.target]
      }}</small>
    </div>
    <div v-else class="commands waiting">
      <b>{{ self.out ? '观战中' : !playing ? '本轮判定' : !self.count ? '已出完' : '等待对手' }}</b>
      <small v-if="survivors > 1">{{
        keepHand(s.mode) ? '不足两家有牌才重发' : '转轮判定后重发 5 张'
      }}</small>
    </div>
    <div class="previous" v-if="s.previous && playing">
      上一枪 · {{ who(s.previous.loser)
      }}{{ s.seats[s.previous.loser].out ? '中弹淘汰' : '空膛过关' }} ·
      {{ s.previous.redealt ? '已重发 5 张' : '保留余牌' }}
    </div>
  </div>
</template>
