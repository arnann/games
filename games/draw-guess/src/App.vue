<script setup lang="ts">
import { useStage } from '@shared/stage'
import MatchActions from '@shared/multiplayer/MatchActions.vue'
import RoomTools from '@shared/multiplayer/RoomTools.vue'
import { ref, shallowRef, computed, watch, onUnmounted } from 'vue'
import { gameStorage } from '@shared/storage'
import { roomClient } from '@shared/multiplayer/client'
import type { Room } from '@shared/multiplayer/protocol'
import {
  durations,
  settings,
  roundsFor,
  roundOptions,
  palette,
  widths,
  width,
  height,
  maxLines,
  type Action,
  type Round,
} from '../shared/types'
import { drawing } from './game'
import meta from '../game.json'

const prefs = gameStorage(meta.id)
const randomName = () =>
  ['蜡笔', '水彩', '小画家', '调色盘', '铅笔', '橡皮'][Math.floor(Math.random() * 6)] +
  Math.floor(Math.random() * 90 + 10)
const saved = prefs.read('name', '')
const name = ref(typeof saved === 'string' && saved.trim() ? saved.slice(0, 12) : randomName())
const invite = new URLSearchParams(location.search).get('room') ?? ''
const code = ref(invite)
const joining = ref(!!invite)
const help = ref(false)
const solo = ref(false)
const me = ref(''),
  status = ref(''),
  note = ref(''),
  guess = ref('')
const room = shallowRef<Room<Round>>()
const inviteField = ref<HTMLInputElement>(),
  guessField = ref<HTMLInputElement>(),
  log = ref<HTMLElement>()
const state = computed(() => room.value?.state)
const host = computed(() => room.value?.host === me.value)
const config = computed(() => settings[room.value?.settings ?? 0])
const rounds = computed(() => roundsFor(room.value?.settings ?? 0, room.value?.players.length ?? 0))
function configure(key: 'rounds' | 'seconds', event: Event) {
  const next = { ...config.value, [key]: Number((event.target as HTMLSelectElement).value) }
  send(
    'settings',
    settings.findIndex((s) => s.seconds === next.seconds && s.rounds === next.rounds),
  )
}
const ready = computed(() => room.value?.players.find((p) => p.id === me.value)?.ready)
const link = computed(() => location.origin + location.pathname + '?room=' + room.value?.code)
const painter = computed(() => state.value?.painter === me.value)
const artist = computed(() => state.value?.players.find((p) => p.id === state.value?.painter))
const solved = computed(() => state.value?.players.find((p) => p.id === me.value)?.solved)
const ranking = computed(() => [...(state.value?.players ?? [])].sort((a, b) => b.score - a.score))
const rankOf = (score: number) => ranking.value.findIndex((p) => p.score === score) + 1
const winners = computed(() => ranking.value.filter((p) => p.score === ranking.value[0]?.score))
const playing = computed(
  () => state.value?.phase === 'draw' && !room.value?.paused && !status.value,
)
const canDraw = computed(() => solo.value || (playing.value && painter.value))
const canGuess = computed(() => playing.value && !painter.value && !solved.value)
const remaining = computed(() => Math.ceil((state.value?.left ?? 0) / 1000))
const colorNames = [
  '黑色',
  '灰色',
  '红色',
  '橙色',
  '黄色',
  '绿色',
  '青色',
  '蓝色',
  '紫色',
  '粉色',
  '棕色',
  '橡皮',
]
const brush = drawing(act, () => canDraw.value)
const { canvas, color, size, count } = brush
let timer = 0,
  lastGuess = 0
function tell(text: string) {
  note.value = text
  clearTimeout(timer)
  timer = window.setTimeout(() => (note.value = ''), 2800)
}
function home() {
  room.value = undefined
  joining.value = false
  solo.value = false
  guess.value = ''
  note.value = ''
  brush.stop()
  brush.receive(true, [])
}
const connection = roomClient<Round>(meta.id, {
  room(next, id) {
    const patch = next.state?.patch
    me.value = id
    room.value = next
    if (patch) brush.receive(patch.reset, patch.lines, painter.value)
    if (!next.state && count.value) brush.receive(true, [])
  },
  status(text) {
    status.value = text
  },
  error: tell,
  closed: home,
})
const send = connection.send
connection.resume(invite)
function start(mode: 'create' | 'join' | 'solo') {
  if (status.value) return
  help.value = false
  note.value = ''
  if (mode === 'solo') {
    brush.receive(true, [])
    solo.value = true
    return
  }
  const profile = { name: name.value.trim(), avatar: 0 }
  if (!profile.name) return tell('请输入昵称')
  if (mode === 'join' && !/^\d{6}$/.test(code.value)) return tell('请输入 6 位房间号')
  prefs.write('name', profile.name)
  connection.enter({ profile, code: mode === 'join' ? code.value : undefined })
}
async function copy() {
  try {
    await navigator.clipboard.writeText(link.value)
    tell('邀请链接已复制')
  } catch {
    inviteField.value?.select()
    tell(document.execCommand('copy') ? '邀请链接已复制' : '链接已选中，请按 Ctrl+C 复制')
  }
}
function act(action: Action) {
  if (solo.value) {
    if (action.kind === 'ink' || action.kind === 'clear' || action.kind === 'undo')
      brush.offline(action)
  } else if (state.value && !status.value && !room.value?.paused) {
    send('input', { ...action, turn: state.value.turn })
  }
}
function submit() {
  const text = guess.value.trim()
  if (!text || !canGuess.value) return
  if (Date.now() - lastGuess < 400) return tell('稍等一下再猜')
  lastGuess = Date.now()
  act({ kind: 'guess', text })
  guess.value = ''
  guessField.value?.focus()
}
function pause() {
  if (host.value && state.value?.phase !== 'end') send('pause', !room.value?.paused)
}
function key(e: KeyboardEvent) {
  if (e.isComposing || e.target instanceof HTMLInputElement) return
  if (e.code === 'KeyP' && !e.repeat && state.value) pause()
  if (e.code === 'KeyZ' && (e.ctrlKey || e.metaKey) && canDraw.value) {
    e.preventDefault()
    if (count.value) act({ kind: 'undo' })
  }
}
watch(canDraw, (enabled) => {
  if (!enabled) brush.stop()
})
watch(
  canGuess,
  (enabled) => {
    if (enabled) guessField.value?.focus()
  },
  { flush: 'post' },
)
watch(
  () => state.value?.turn,
  () => {
    guess.value = ''
    lastGuess = 0
    color.value = 0
    size.value = 1
  },
)
watch(
  () => JSON.stringify(state.value?.messages.at(-1)),
  () => {
    if (log.value) log.value.scrollTop = log.value.scrollHeight
  },
  { flush: 'post' },
)
function cleanup() {
  brush.stop()
  connection.dispose()
  clearTimeout(timer)
}
function restore(e: PageTransitionEvent) {
  if (e.persisted) location.reload()
}
window.addEventListener('keydown', key)
window.addEventListener('blur', brush.stop)
window.addEventListener('pagehide', cleanup)
window.addEventListener('pageshow', restore)
onUnmounted(() => {
  cleanup()
  window.removeEventListener('keydown', key)
  window.removeEventListener('blur', brush.stop)
  window.removeEventListener('pagehide', cleanup)
  window.removeEventListener('pageshow', restore)
})
function saveNickname(value: string) {
  name.value = value
  prefs.write('name', value)
}
useStage(
  () =>
    state.value || solo.value
      ? state.value?.phase === 'end'
        ? 'finished'
        : 'playing'
      : room.value
        ? 'waiting'
        : 'home',
  () => (solo.value ? home() : connection.leave()),
)
</script>
<template>
  <main v-if="!state && !solo" class="lobby">
    <div class="poster">
      <div class="logo">
        <div class="english">✦ DRAW &amp; GUESS ✦</div>
        <h1>你<span>画</span>我<span>猜</span></h1>
      </div>
      <img src="../assets/artist.svg" alt="戴着贝雷帽、抱着大铅笔的小猫" />
      <button class="guide" @click="help = !help" :aria-expanded="help">？ 玩法说明</button>
      <aside v-if="help" class="paper help">
        <button class="close" @click="help = false" aria-label="关闭说明">×</button>
        <h2>怎么玩？</h2>
        <p>
          每轮每人画一题，双人默认玩 5 轮。画手有 12
          秒三选一，超时默认第一个。请用画面表达，不写答案或拼音。
        </p>
        <p>
          其他人根据分类和字数猜词，按回车发送。猜中得 10 分，剩余时间每满 10 秒再加 1
          分，画手每被猜中一次得 5 分。
        </p>
        <p>全员猜中或时间到就揭晓答案。所有轮次结束后，累计积分最高者获胜。</p>
      </aside>
    </div>
    <section v-if="!room" class="paper setup">
      <div class="tape"></div>
      <h2>{{ joining ? '加入房间' : '灵魂画手集合！' }}</h2>
      <p class="sub">局域网联机 · 2–8 人</p>
      <label
        >你的昵称
        <span class="field"
          ><input v-model="name" aria-label="你的昵称" placeholder="输入昵称" maxlength="12" />
          <button title="随机昵称" aria-label="随机昵称" @click="name = randomName()">
            ⚄
          </button></span
        >
      </label>
      <template v-if="joining">
        <label
          >房间号<input
            class="field number"
            v-model="code"
            inputmode="numeric"
            maxlength="6"
            placeholder="6 位房间号"
            @keyup.enter="start('join')"
        /></label>
        <button class="primary" @click="start('join')">进入房间</button>
        <button class="plain" @click="joining = false">← 返回</button>
      </template>
      <template v-else>
        <button class="primary" @click="start('create')">创建房间</button>
        <button class="primary pink" @click="joining = true">加入房间</button>
        <button class="plain" @click="start('solo')">自由画板 · 先练练手 →</button>
      </template>
    </section>
    <section v-else class="paper setup waiting">
      <div class="tape"></div>
      <h2>房间 {{ room.code }}</h2>
      <div class="field invite">
        <input ref="inviteField" aria-label="邀请链接" :value="link" readonly /><button
          @click="copy"
        >
          复制邀请
        </button>
      </div>
      <div class="between settings">
        <select
          aria-label="游戏轮数"
          :disabled="!host"
          :value="config.rounds"
          @change="configure('rounds', $event)"
        >
          <option v-for="n in roundOptions" :key="n" :value="n">
            {{ n ? '每人 ' + n + ' 题' : '自动 · ' + rounds + ' 轮' }}
          </option>
        </select>
        <select
          aria-label="每题时间"
          :disabled="!host"
          :value="config.seconds"
          @change="configure('seconds', $event)"
        >
          <option v-for="seconds in durations" :key="seconds" :value="seconds">
            每题 {{ seconds }} 秒
          </option>
        </select>
      </div>
      <div class="between">
        <strong>{{ room.players.length }} / 8 人</strong>
        <strong v-if="room.players.length >= 2"
          >每人 {{ rounds }} 题 · 共 {{ rounds * room.players.length }} 题</strong
        >
        <small v-else>双人共 {{ rounds * 2 }} 题</small>
      </div>
      <div class="people">
        <div class="row" v-for="(p, i) in room.players" :key="p.id">
          <i>{{ i + 1 }}</i><b>{{ p.name }}{{ p.id === me ? ' (你)' : '' }}</b
          ><span>{{
            !p.online ? '离线' : room.host === p.id ? '房主' : p.ready ? '已准备' : '未准备'
          }}</span>
        </div>
      </div>
      <p class="sub">
        {{
          room.players.length < 2
            ? '把邀请链接或房间号发给同事'
            : '按加入顺序轮流画，所有轮次累计计分'
        }}
      </p>
      <button v-if="host" class="primary" @click="send('start')">开始游戏</button>
      <button v-else class="primary" @click="send('ready', !ready)">
        {{ ready ? '取消准备' : '准备' }}
      </button>
      <button class="plain" @click="connection.leave">退出房间</button>
    </section>
  </main>
  <main v-else class="studio" :class="{ solo }">
    <header>
      <strong v-if="state" class="progress">
        第 {{ state.round }} / {{ state.rounds }} 轮
        <small>第 {{ state.turn }} / {{ state.total }} 题</small>
      </strong>
      <strong v-else>自由画板</strong>
      <div class="topic">
        <template v-if="solo">随手画一张，保存到本机</template>
        <template v-else-if="state?.phase === 'choose'">{{
          painter ? '轮到你选词' : artist?.name + ' 正在选词'
        }}</template>
        <template v-else-if="state?.phase === 'draw'">
          <span v-if="painter"
            >请画 <b>{{ state.answer }}</b></span
          >
          <span v-else>{{ state.category }} · {{ state.length }} 个字</span>
        </template>
        <template v-else
          >本题答案 <b>{{ state?.answer || '本题取消' }}</b></template
        >
      </div>
      <div class="buttons">
        <strong v-if="state" :class="{ urgent: remaining <= 10 }">{{ remaining }}s</strong>
        <MatchActions
          v-if="!room?.paused && state?.phase !== 'end'"
          :can-pause="host && !solo"
          :drawing="solo"
          @pause="pause"
          @leave="solo ? home() : connection.leave()"
        />
      </div>
    </header>
    <section class="workspace">
      <div class="sheet">
        <canvas
          ref="canvas"
          :width="width"
          :height="height"
          aria-label="绘画区域"
          :class="{ enabled: canDraw }"
          @pointerdown="brush.down"
          @pointermove="brush.move"
          @pointerup="brush.end"
          @pointercancel="brush.stop"
          @lostpointercapture="brush.stop"
        ></canvas>
        <div v-if="state?.phase === 'choose'" class="choice">
          <h2>{{ painter ? '挑一个词来画' : '等待画手选词…' }}</h2>
          <template v-if="painter">
            <div class="options">
              <button
                v-for="(word, i) in state.options"
                :key="word"
                @click="act({ kind: 'choose', index: i })"
              >
                {{ word }}
              </button>
            </div>
            <p>只有你能看到题目 · 超时默认选第一个</p>
          </template>
          <p v-else>{{ artist?.name }} 负责画，你负责猜！</p>
        </div>
        <div v-else-if="state?.phase === 'reveal'" class="reveal">
          答案是「{{ state.answer }}」 · {{ remaining }} 秒后{{
            state.turn === state.total ? '结算' : '换画手'
          }}
        </div>
      </div>
    </section>
    <div class="tools" v-if="canDraw">
      <div class="colors">
        <button
          v-for="(c, i) in palette"
          :key="c"
          :style="{ background: c }"
          :title="colorNames[i]"
          :aria-label="colorNames[i]"
          :aria-pressed="i === color"
          @click="color = i"
        >
          {{ i === palette.length - 1 ? '擦' : '' }}
        </button>
      </div>
      <div class="sizes">
        <button
          v-for="(w, i) in widths"
          :key="w"
          :title="'画笔 ' + w"
          :aria-label="'画笔 ' + w"
          :aria-pressed="i === size"
          @click="size = i"
        >
          <i :style="{ width: w * 0.59 + 2 + 'px' }"></i>
        </button>
      </div>
      <div class="buttons">
        <button @click="act({ kind: 'undo' })" :disabled="!count" title="Ctrl + Z">撤销</button>
        <button @click="act({ kind: 'clear' })" :disabled="!count">清空</button>
        <button @click="brush.save" :disabled="!count">保存</button>
      </div>
      <small v-if="count >= maxLines">画板已满，请撤销或清空</small>
    </div>
    <div v-else class="hint">
      {{
        state?.phase === 'reveal' || state?.phase === 'end'
          ? '本题结束'
          : solved
            ? '你猜对了！等其他人猜完'
            : state?.phase === 'choose'
              ? '猜得越快，得分越高'
              : '看图猜词，在右侧输入答案'
      }}<button v-if="count" @click="brush.save">保存画作</button>
    </div>
    <aside v-if="state" class="rail">
      <div class="between">
        <h3>积分榜</h3>
        <small>房间 {{ room?.code }}</small>
      </div>
      <div class="people">
        <div class="row" v-for="p in ranking" :key="p.id" :class="{ self: p.id === me }">
          <i>{{ rankOf(p.score) }}</i><b>{{ p.name }}{{ p.id === me ? ' (你)' : '' }}</b>
          <span>{{
            !room?.players.find((m) => m.id === p.id)?.online
              ? '离线'
              : p.id === state.painter
                ? '画手'
                : p.solved
                  ? '猜中'
                  : ''
          }}</span><strong>{{ p.score }}</strong>
        </div>
      </div>
      <h3>大家在猜</h3>
      <div class="log" role="log" ref="log">
        <p class="sub" v-if="!state.messages.length">
          {{ painter ? '用图画表达，别写答案哦' : '大胆猜！猜中后自动保密' }}
        </p>
        <p v-for="(m, i) in state.messages" :key="i" :class="{ correct: m.correct }">
          <b>{{ m.name }}</b> {{ m.text }}
        </p>
      </div>
      <form v-if="canGuess" @submit.prevent="submit" class="field">
        <input
          ref="guessField"
          aria-label="猜词"
          maxlength="32"
          autocomplete="off"
          placeholder="输入答案，回车发送"
          v-model="guess"
        /><button :disabled="!guess.trim()">发送</button>
      </form>
      <div v-else class="notice">
        {{
          painter
            ? '每有一人猜中，你得 5 分'
            : solved
              ? '已猜中 · 本题 +' + state.players.find((p) => p.id === me)?.gain + ' 分'
              : '等待下一题'
        }}
      </div>
    </aside>
    <div v-if="room?.paused || state?.phase === 'end'" class="overlay">
      <MatchActions tools-only corner />
      <section class="paper setup">
        <div class="tape"></div>
        <template v-if="room?.paused">
          <h2>已暂停</h2>
          <button v-if="host" class="primary" @click="pause">继续游戏</button>
          <p v-else>等待房主继续</p>
        </template>
        <template v-else>
          <h2>
            {{
              ranking.length < 2
                ? '对局提前结束'
                : winners.length > 1
                  ? '并列第一！'
                  : winners[0]?.name + ' 获胜！'
            }}
          </h2>
          <div class="people">
            <div v-for="p in ranking" :key="p.id" class="row">
              <i>{{ rankOf(p.score) }}</i><b>{{ p.name }}</b
              ><strong>{{ p.score }} 分</strong>
            </div>
          </div>
          <button v-if="host" class="primary" @click="send('reset')">返回准备室</button>
          <p v-else>等待房主返回准备室</p>
        </template>
        <button class="plain" @click="connection.leave">退出游戏</button>
      </section>
    </div>
  </main>
  <div class="toast" v-if="status || note" role="status">
    {{ status || note }} <button v-if="status" @click="connection.leave">取消</button>
  </div>
  <RoomTools v-if="room" :room="room" :me="me" :client="connection" @renamed="saveNickname" />
</template>
