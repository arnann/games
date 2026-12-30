<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { cards, rune, type State } from '../shared/rules'
const props = defineProps<{
  state: State
  me: string
  locked: boolean
  act: (data: unknown) => void
}>()
const self = computed(() => props.state.seats.find((o) => o.id === props.me)!)
const targets = computed(() => props.state.seats.filter((o) => o.id !== props.me && o.hp))
const target = ref(''),
  selected = ref(-1)
const card = computed(() => cards[selected.value])
const disabled = computed(() => props.locked || self.value.locked || !self.value.hp)
watch(
  () => props.state.round,
  () => (selected.value = -1),
)
watch(
  targets,
  (opponents) => {
    if (!opponents.some((o) => o.id === target.value)) target.value = opponents[0]?.id ?? ''
  },
  { immediate: true },
)
function confirm() {
  props.act({ round: props.state.round, card: selected.value, target: target.value })
}
</script>
<template>
  <div class="arena">
    <div class="strip">
      <b>✦&ensp;回合 {{ state.round }} / {{ state.limit }}</b
      ><span>同时揭牌 · 超时代选</span><strong>{{ Math.ceil(state.left / 1000) }} 秒</strong>
    </div>
    <div class="mages">
      <button
        v-for="(p, i) in state.seats"
        :key="p.id"
        :disabled="disabled || !p.hp || p.id === me"
        :class="{ enemy: p.id === target && !p.left && (!card || card.power), out: !p.hp }"
        @click="target = p.id"
      >
        <div class="strip">
          <b>{{ i + 1 }} · {{ p.name }}</b
          ><small>{{
            p.id === me ? '我' : p.id === target && (!card || card.power) ? '目标' : '对手'
          }}</small>
        </div>
        <div class="bar"><div :style="{ width: p.hp * 5 + '%' }"></div></div>
        <div class="strip">
          <b
            >♥ {{ p.hp }} <em v-if="p.delta">{{ p.delta > 0 ? '+' : '' }}{{ p.delta }}</em></b
          ><span>◆ {{ p.energy }}</span>
        </div>
        <small
          >{{ p.left ? '已退出' : !p.hp ? '出局' : p.locked ? '已锁定' : p.last ? '上轮' : '选择中'
          }}{{ p.last ? ' · ' + p.last : '' }}</small
        >
      </button>
    </div>
    <div class="strip energy">
      <b>我的手牌</b>
      <div><i v-for="n in 6" :key="n" :class="{ full: n <= self.energy }"></i></div>
      能量 {{ self.energy }} / 6
    </div>
    <div class="hand">
      <button
        v-for="i in state.hand"
        :key="i"
        class="rune"
        :style="{ '--tint': cards[i].color }"
        :class="{ picked: selected === i }"
        :disabled="disabled || cards[i].cost > self.energy"
        @click="selected = i"
      >
        <span>◆ {{ cards[i].cost }}</span>
        <div>
          <b>{{ cards[i].symbol }}</b>
        </div>
        <strong>{{ cards[i].name }}</strong>
        <small>{{ cards[i].desc }}</small>
      </button>
    </div>
    <div class="actions">
      <div>
        <b v-if="!self.hp">已出局，正在观战</b><b v-else-if="self.locked">已锁定，等待揭牌…</b>
        <b v-else>{{
          !card
            ? '点击对手选目标，再选择一张牌'
            : card.name +
              (card.power ? ' → ' + targets.find((o) => o.id === target)?.name : ' · ' + card.desc)
        }}</b>
        <small>每轮能量 +1 · 蓄力额外 +2 并保留手牌</small>
      </div>
      <button
        :class="{ picked: selected === rune.charge }"
        :disabled="disabled"
        @click="selected = rune.charge"
      >
        蓄力
      </button>
      <button
        class="strong"
        :disabled="disabled || !card || (!!card.power && !target)"
        @click="confirm"
      >
        锁定出牌
      </button>
    </div>
  </div>
</template>
<style scoped>
.arena {
  display: grid;
  gap: clamp(12px, 3vh, 28px);
  padding: clamp(12px, 2.5vw, 32px);
}
.strip,
.mages,
.hand,
.actions,
.energy div {
  display: flex;
  align-items: center;
  gap: 12px;
  justify-content: space-between;
}
.strip strong,
.strip > b {
  font-size: 19px;
  color: var(--accent);
}
.strip strong {
  font-variant-numeric: tabular-nums;
}
.strip span,
.actions small,
small {
  font-size: 14px;
  font-weight: 400;
  color: #cdcde5;
}
.mages button {
  flex: 1;
  text-align: left;
  background: #10192ce8;
  padding: 14px;
  border: 1px solid #8278ad;
  opacity: 1;
}
.mages .strip b {
  font-size: 16px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  color: #fff;
}
.mages .strip span,
.energy {
  color: #8ddcff;
}
.mages .enemy {
  border-color: #ffc775;
  box-shadow: inset 0 0 0 1px #ffc775;
}
.enemy .strip small {
  color: #ffc775;
}
.mages .out {
  opacity: 0.55;
}
.mages small {
  font-size: 13px;
  white-space: nowrap;
}
.bar {
  background: #492a4a;
  margin: 10px 0 6px;
  border-radius: 6px;
  overflow: hidden;
}
.bar div {
  height: 7px;
  background: linear-gradient(90deg, #ff6878, #ffba7d);
  transition: width 0.4s;
}
em {
  font-size: 14px;
  color: #ffb389;
}
.energy {
  justify-content: start;
  margin-top: 6px;
}
.energy b {
  margin-right: auto;
}
i {
  width: 11px;
  height: 11px;
  background: #2f3b62;
  transform: rotate(45deg);
}
.full {
  background: #86e2ff;
  box-shadow: 0 0 8px #80dfff;
}
.hand {
  align-items: stretch;
}
.rune {
  color: var(--tint);
  flex: 1;
  background: radial-gradient(
    ellipse at 50% 36%,
    color-mix(in srgb, var(--tint) 20%, #111831),
    #12152c 70%
  );
  border: 1px solid var(--tint);
  outline: 1px solid #ffeac934;
  outline-offset: -6px;
  border-radius: 14px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 14px 12px 20px;
}
.rune span {
  align-self: flex-start;
  font-size: 14px;
  color: #a4e7ff;
}
.rune div {
  width: clamp(44px, 6vw, 80px);
  aspect-ratio: 1;
  display: grid;
  place-items: center;
  border: 1px solid;
  border-radius: 50%;
  position: relative;
  margin: 6px 0;
}
.rune div:before {
  content: '';
  position: absolute;
  inset: 3px;
  border: 1px solid;
  transform: rotate(45deg);
}
.rune b {
  font: clamp(28px, 4vw, 52px)/1 Georgia;
  text-shadow: 0 0 12px;
}
.rune strong {
  font-size: 20px;
  letter-spacing: 3px;
}
.rune small {
  color: white;
}
.rune:disabled {
  opacity: 0.46;
}
button.picked {
  box-shadow: 0 0 18px #ffdb838c;
  outline: 2px solid var(--accent);
  transform: translateY(-5px);
}
.actions div {
  margin-right: auto;
  overflow-wrap: anywhere;
}
.actions small {
  display: block;
  margin-top: 6px;
}
.actions button {
  white-space: nowrap;
}
@media (max-width: 800px) {
  .mages {
    display: grid;
    grid-template-columns: 1fr 1fr;
  }
  .hand {
    gap: 5px;
  }
  .rune {
    padding: 9px 5px;
  }
  .rune small {
    font-size: 12px;
  }
  .strip span {
    font-size: 12px;
  }
}
</style>
