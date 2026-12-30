<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { roles, type State } from '../shared/rules'
const props = defineProps<{
  state: State
  me: string
  locked: boolean
  act: (data: unknown) => void
}>()
const selected = ref('')
const self = computed(() => props.state.seats.find((p) => p.id === props.me)!)
const phase = computed(() => props.state.phase)
const prompt = computed(() =>
  phase.value === '夜幕'
    ? '选择今晚的行动目标'
    : phase.value === '讨论'
      ? props.me === 'local'
        ? '参考大家的发言，选择一人表态'
        : '右下角聊天讨论，或选择一人表态'
      : phase.value === '加赛'
        ? '最高票并列，请在亮起的席位中重投'
        : '找出狼人，投出你的匿名票',
)
watch(phase, () => (selected.value = ''))
function submit(action: string) {
  props.act({ action, target: selected.value, phase: phase.value })
}
</script>
<template>
  <div class="council">
    <div class="timeline">
      <span
        v-for="(stage, i) in ['夜幕', '讨论', phase === '加赛' ? '加赛' : '投票']"
        :key="stage"
        :class="{ lit: phase === stage }"
        >0{{ i + 1 }}&ensp;{{ stage }}</span
      >
      <strong>{{ Math.ceil(state.left / 1000) }} 秒</strong>
    </div>
    <div class="secret" v-if="state.role">
      <div class="moon">☾</div>
      <div>
        <small>我的身份 · 仅自己可见</small>
        <h2>{{ state.role }}</h2>
      </div>
      <p>
        {{ roles[state.role] }}<b v-if="state.report">夜报&ensp;{{ state.report }}</b>
      </p>
    </div>
    <div class="village" :style="{ '--count': state.seats.length }">
      <button
        v-for="(p, i) in state.seats"
        :key="p.id"
        :class="{ chosen: selected === p.id, mine: p.id === me }"
        :disabled="
          locked ||
          self.ready ||
          p.id === me ||
          (!!state.candidates.length && !state.candidates.includes(p.id))
        "
        @click="selected = p.id"
      >
        <span>{{ i + 1 }} 号 · {{ p.id === me ? '我' : p.bot ? '电脑' : '玩家' }}</span>
        <svg
          viewBox="0 0 88 82"
          :style="{ color: ['#b37a61', '#397d82', '#865c92', '#627aa3', '#9f8041', '#65876a'][i] }"
        >
          <path
            fill="currentColor"
            stroke="#ffe1a5"
            d="M4 77L12 44Q20 8 44 3Q68 8 76 44L84 77L44 68Z"
          />
          <path fill="#0f192a" d="M14 68Q22 24 44 15Q66 24 74 68L44 60Z" />
          <path
            fill="#e7bf7b"
            d="M25 36L39 40L37 44L29 42ZM63 36L49 40L51 44L59 42ZM44 1L49 9L44 17L39 9Z"
          />
          <path fill="currentColor" d="M6 75L27 55L44 64L61 55L82 75L44 81Z" />
          <path fill="#ffdf98" d="M44 58L50 66L44 74L38 66Z" />
        </svg>
        <b>{{ p.name }}</b>
        <small>{{ p.claim || '尚未表态' }}</small>
      </button>
    </div>
    <div class="decision">
      <div>
        <b>{{ self.ready ? '已确认，等待其他玩家…' : prompt }}</b><small
          >已确认 {{ state.seats.filter((p) => p.ready || p.bot).length }} /
          {{ state.seats.length }} · 超时代选</small
        >
      </div>
      <template v-if="phase === '讨论'">
        <button :disabled="!selected || locked || self.ready" @click="submit('suspect')">
          怀疑
        </button>
        <button :disabled="!selected || locked || self.ready" @click="submit('trust')">相信</button>
        <button class="strong" :disabled="locked || self.ready" @click="submit('ready')">
          讨论完毕
        </button>
      </template>
      <button
        v-else
        class="strong"
        :disabled="!selected || locked || self.ready"
        @click="submit('lock')"
      >
        {{ phase === '夜幕' ? '确认行动' : '确认投票' }}
      </button>
    </div>
  </div>
</template>
<style scoped>
.council {
  padding: clamp(12px, 3vw, 36px);
  display: grid;
  gap: clamp(15px, 4vh, 36px);
}
.timeline,
.secret,
.decision {
  display: flex;
  align-items: center;
  gap: clamp(8px, 2vw, 26px);
}
.timeline {
  font-weight: bold;
  color: #aab6cf;
  letter-spacing: 2px;
}
.timeline strong {
  font-size: 22px;
  margin-left: auto;
  font-variant-numeric: tabular-nums;
}
.lit,
.timeline strong,
h2,
.secret b {
  color: var(--accent);
}
.secret {
  background: linear-gradient(90deg, #0e1a2cf5, #192237bf);
  padding: 18px 24px;
  border: 1px solid #e0c38b69;
  border-radius: 14px;
}
.moon {
  font: 66px/1 Georgia;
  color: var(--accent);
  transform: rotate(-24deg);
}
small,
.village span {
  font-size: 13px;
  color: #bdccdb;
}
.secret div {
  flex: none;
}
.secret p {
  margin: 0;
  line-height: 1.8;
  border-left: 1px solid #ffdfa06b;
  padding-left: 22px;
}
.secret b,
.decision small {
  display: block;
}
.village {
  display: grid;
  grid-template-columns: repeat(var(--count), minmax(0, 1fr));
  gap: 12px;
}
.village button {
  padding: 14px 4px;
  border-radius: 44% 44% 12px 12px / 20% 20% 12px 12px;
  border: 1px solid #6c879f;
  background: linear-gradient(#294158cc, #111a30);
  display: grid;
  justify-items: center;
  gap: 8px;
}
.village button:disabled {
  opacity: 0.5;
}
.village button.mine {
  opacity: 1;
  border-color: #78cdbc;
}
.village .chosen {
  box-shadow:
    0 0 20px #ffdb7b40,
    inset 0 0 0 2px var(--accent);
  background: #534334;
}
.village b {
  max-width: 100%;
  overflow-wrap: anywhere;
}
.village svg {
  width: 65%;
  max-width: 92px;
}
.village small {
  color: #ffe3ad;
}
.decision {
  min-height: 64px;
  flex-wrap: wrap;
  gap: 10px;
}
.decision div {
  margin-right: auto;
  line-height: 1.8;
}
@media (max-width: 780px) {
  .village {
    grid-template-columns: repeat(3, 1fr);
  }
  .moon {
    display: none;
  }
  .secret {
    padding: 10px;
  }
  .timeline {
    letter-spacing: 0;
  }
  .village svg {
    max-width: 50px;
  }
}
</style>
