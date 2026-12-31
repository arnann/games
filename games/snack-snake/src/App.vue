<script setup lang="ts">
import { useStage } from '@shared/stage'
import MatchActions from '@shared/multiplayer/MatchActions.vue'
import RoomTools from '@shared/multiplayer/RoomTools.vue'
import { ref, shallowRef, computed, onUnmounted, watch } from 'vue'
import { gameStorage } from '@shared/storage'
import { roomClient } from '@shared/multiplayer/client'
import type { Room } from '@shared/multiplayer/protocol'
import {
  cols,
  rows,
  colors,
  flavors,
  durations,
  chooseColor,
  cooldown,
  standings,
  type Board,
} from '../shared/snake'
import { drawArena, practice } from './game'
import meta from '../game.json'

const storage = gameStorage(meta.id)
const invite = new URLSearchParams(location.search).get('room') ?? ''
const code = ref(invite)
const joining = ref(!!invite)
const randomName = () =>
  flavors[Math.floor(Math.random() * colors.length)] + Math.floor(10 + Math.random() * 90)
const nickname = storage.read('name', '')
const name = ref(
  typeof nickname === 'string' && nickname.trim() ? nickname.slice(0, 12) : randomName(),
)
const saved = storage.read('color', 0)
const color = ref(Number.isInteger(saved) && colors[saved] ? saved : 0)
const setting = ref(0)
const help = ref(false)
const room = shallowRef<Room<Board>>()
const board = shallowRef<Board>()
const id = ref('')
const paused = ref(false)
const status = ref('')
const message = ref('')
const canvas = ref<HTMLCanvasElement>()
const inviteField = ref<HTMLInputElement>()
const link = computed(() => location.origin + location.pathname + '?room=' + room.value?.code)
const host = computed(() => room.value?.host === id.value)
const players = computed(() => {
  const taken: number[] = []
  return (
    room.value?.players.map((p) => {
      const index = chooseColor(p.avatar, taken)
      taken.push(index)
      return { ...p, index }
    }) ?? []
  )
})
const ready = computed(() => players.value.find((p) => p.id === id.value)?.ready)
const me = computed(() => board.value?.snakes.find((s) => s.id === id.value))
const results = computed(() => standings(board.value?.snakes ?? []))
const ranking = computed(() => results.value.ranking)
const winners = computed(() => results.value.winners)
const clock = computed(() => {
  const s = Math.ceil((board.value?.left ?? 0) / 1000)
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0')
})
let game: ReturnType<typeof practice> | undefined
let timer = 0,
  frame = 0
function notify(text: string) {
  message.value = text
  clearTimeout(timer)
  timer = window.setTimeout(() => (message.value = ''), 3200)
}
function clear() {
  game = undefined
  room.value = undefined
  board.value = undefined
  paused.value = false
  joining.value = false
  message.value = ''
}
const connection = roomClient<Board>(meta.id, {
  room(data, who) {
    room.value = data
    id.value = who
    setting.value = data.settings
    paused.value = data.paused
    board.value = data.state ?? undefined
  },
  status(text) {
    status.value = text
  },
  error: notify,
  closed: clear,
})
const send = connection.send
connection.resume(invite)
function start(mode: 'create' | 'join' | 'solo') {
  if (status.value) return
  const profile = { name: name.value.trim(), avatar: color.value }
  if (!profile.name) return notify('先填个昵称吧')
  if (mode === 'join' && !/^\d{6}$/.test(code.value)) return notify('请输入 6 位房间号')
  storage.write('name', profile.name)
  storage.write('color', profile.avatar)
  message.value = ''
  help.value = false
  if (mode === 'solo') {
    game = practice(profile, setting.value)
    restart.value++
    id.value = '0'
    board.value = { ...game.state }
    paused.value = false
    return
  }
  connection.enter({ profile, code: mode === 'join' ? code.value : undefined })
}
function exit() {
  if (game) clear()
  else connection.leave()
}
async function copy() {
  try {
    await navigator.clipboard.writeText(link.value)
    notify('邀请链接已复制')
  } catch {
    inviteField.value?.select()
    notify(document.execCommand('copy') ? '邀请链接已复制' : '已选中链接，按 Ctrl+C 复制')
  }
}
function pause() {
  if (!board.value?.left) return
  if (game) paused.value = !paused.value
  else if (host.value) send('pause', !paused.value)
}
const keys: Record<string, number | 'boost'> = {
  ArrowRight: 0,
  KeyD: 0,
  ArrowDown: 1,
  KeyS: 1,
  ArrowLeft: 2,
  KeyA: 2,
  ArrowUp: 3,
  KeyW: 3,
  Space: 'boost',
}
function control(action: number | 'boost') {
  if (!board.value?.left || paused.value || status.value || me.value?.wait) return
  if (game) game.input(id.value, action)
  else send('input', action)
}
function key(e: KeyboardEvent) {
  if (!board.value?.left || e.ctrlKey || e.altKey || e.metaKey || e.isComposing) return
  if (e.code === 'KeyP' && !e.repeat) return pause()
  const action = keys[e.code]
  if (action === undefined || paused.value) return
  e.preventDefault()
  if (!e.repeat) control(action)
}
function steer(e: MouseEvent) {
  const rect = canvas.value?.getBoundingClientRect(),
    head = me.value?.body[0]
  if (!rect || head === undefined) return
  const dx = e.clientX - rect.left - (rect.width * ((head % cols) + 0.5)) / cols
  const dy = e.clientY - rect.top - (rect.height * (Math.floor(head / cols) + 0.5)) / rows
  if (Math.hypot(dx, dy) > 4)
    control(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 2) : dy > 0 ? 1 : 3)
}
function blur() {
  if (game && board.value?.left) paused.value = true
}
function hidden() {
  if (document.hidden) blur()
}
const restart = ref(0)
watch(
  [canvas, restart],
  ([element]) => {
    cancelAnimationFrame(frame)
    if (!element) return
    element.focus({ preventScroll: true })
    const draw = drawArena(element)
    let previous = performance.now(),
      time = 0
    function loop(now: number) {
      if (!board.value) return
      const elapsed = Math.max(0, Math.min(120, now - previous))
      previous = now
      if (!paused.value) {
        time += elapsed
        if (game && !game.finished()) {
          game.step(elapsed)
          board.value = { ...game.state }
        }
      }
      draw(board.value, id.value, time)
      if (board.value.left) frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
  },
  { flush: 'post' },
)
function clean() {
  cancelAnimationFrame(frame)
  clearTimeout(timer)
  connection.dispose()
}
function restore(e: PageTransitionEvent) {
  if (e.persisted) location.reload()
}
window.addEventListener('keydown', key)
window.addEventListener('blur', blur)
window.addEventListener('pagehide', clean)
window.addEventListener('pageshow', restore)
document.addEventListener('visibilitychange', hidden)
onUnmounted(() => {
  clean()
  window.removeEventListener('keydown', key)
  window.removeEventListener('blur', blur)
  window.removeEventListener('pagehide', clean)
  window.removeEventListener('pageshow', restore)
  document.removeEventListener('visibilitychange', hidden)
})
function saveNickname(value: string) {
  name.value = value
  storage.write('name', value)
}
useStage(
  () =>
    board.value ? (!board.value.left ? 'finished' : 'playing') : room.value ? 'waiting' : 'home',
  exit,
)
</script>

<template>
  <main v-if="!board" class="lobby">
    <div class="hero">
      <div class="title">
        <span class="badge">★ SNACK SNAKE ★</span>
        <h1><span>零食</span>贪吃蛇</h1>
      </div>
      <img src="../assets/snake.svg" alt="追着甜甜圈的小绿蛇" />
      <button class="guide" @click="help = !help" :aria-expanded="help">？ 玩法说明</button>
      <aside v-if="help" class="paper help">
        <button aria-label="收起说明" class="close" @click="help = false">×</button>
        <h2>抢到最高分！</h2>
        <p>
          蛇会一直前进。用方向键、WASD 或点击目标方向转弯，不能直接掉头。空格冲刺，5 秒后可再用。
        </p>
        <p>零食 +1 分，限时出现的金甜甜圈 +5 分。吃到零食会变长，可以用身体挡住对手。</p>
        <p>
          撞墙、撞身体或迎头相撞会散落零食，2 秒后复活，保留分数。时间到先比积分，同分比当前长度。
        </p>
      </aside>
    </div>
    <section v-if="!room" class="paper panel">
      <div class="ticket">2–8 人 · 局域网</div>
      <h2>{{ joining ? '加入房间' : '准备开饭！' }}</h2>
      <label for="nick">你的昵称</label>
      <div class="field">
        <input v-model="name" id="nick" maxlength="12" placeholder="输入昵称" />
        <button title="随机昵称" aria-label="随机昵称" @click="name = randomName()">⚄</button>
      </div>
      <div v-if="!joining" class="pick">
        <strong>选择蛇色</strong><span>{{ flavors[color] }}</span>
      </div>
      <div v-if="!joining" class="swatches">
        <button
          v-for="(c, i) in colors"
          :key="c"
          :aria-label="flavors[i]"
          :title="flavors[i]"
          :style="{ '--c': c }"
          :aria-pressed="i === color"
          @click="color = i"
        >
          {{ i === color ? '✓' : '' }}
        </button>
      </div>
      <template v-if="joining">
        <label for="code">房间号</label>
        <input
          class="field code"
          id="code"
          v-model="code"
          inputmode="numeric"
          maxlength="6"
          placeholder="6 位房间号"
          @keyup.enter="start('join')"
        />
        <button class="action green" @click="start('join')">进入房间</button>
        <button class="plain" @click="joining = false">← 返回</button>
      </template>
      <template v-else>
        <button class="action green" @click="start('create')">＋ 创建房间</button>
        <button class="action yellow" @click="joining = true">加入房间 →</button>
        <button class="plain" @click="start('solo')">单人练习 · 挑战电脑</button>
      </template>
    </section>
    <section v-else class="paper panel waiting">
      <div class="ticket">{{ players.length }} / 8 人</div>
      <h2>房间 {{ room.code }}</h2>
      <div class="field invite">
        <input ref="inviteField" readonly aria-label="邀请链接" :value="link" /><button
          @click="copy"
        >
          复制邀请
        </button>
      </div>
      <div class="pick">
        <strong>对局时长</strong>
        <select
          :disabled="!host"
          aria-label="对局时长"
          :value="room.settings"
          @change="send('settings', Number(($event.target as HTMLSelectElement).value))"
        >
          <option v-for="(s, i) in durations" :key="s" :value="i">{{ s }} 秒</option>
        </select>
      </div>
      <div class="roster">
        <div v-for="p in players" :key="p.id" class="row">
          <i :style="{ background: colors[p.index] }"></i
          ><strong>{{ p.name }}{{ p.id === id ? ' (你)' : '' }}</strong>
          <small>{{
            !p.online ? '离线' : p.id === room.host ? '房主' : p.ready ? '已准备' : '未准备'
          }}</small>
        </div>
      </div>
      <p class="note">
        {{
          players.length < 2
            ? '把链接或房间号发给同事，至少 2 人开局'
            : '全员准备后由房主开始，重复颜色自动分配'
        }}
      </p>
      <button v-if="host" class="action green" @click="send('start')">开始游戏</button>
      <button v-else class="action green" @click="send('ready', !ready)">
        {{ ready ? '取消准备' : '准备' }}
      </button>
      <button class="plain" @click="exit">退出房间</button>
    </section>
  </main>
  <main v-else class="match">
    <header>
      <b>零食贪吃蛇</b>
      <strong :class="{ urgent: board.left <= 10000 }">{{ clock }}</strong>
      <div>
        <MatchActions
          v-if="!paused && board.left"
          :can-pause="!room || host"
          @pause="pause"
          @leave="exit"
        />
      </div>
    </header>
    <div class="floor">
      <section class="arena">
        <canvas
          ref="canvas"
          tabindex="-1"
          aria-label="贪吃蛇场地，方向键或点击转向，空格冲刺"
          @click="steer"
        ></canvas>
        <div class="count" v-if="board.ready">
          {{ Math.ceil(board.ready / 1000) }}<small>白圈是你 · 方向键转弯</small>
        </div>
        <div v-else-if="me?.wait" class="respawn">
          撞散啦！{{ Math.ceil(me.wait / 1000) }} 秒后复活
        </div>
      </section>
    </div>
    <aside class="stats">
      <div class="score" :style="{ background: colors[me?.color ?? 0] }">
        <span
          >我的得分<small>当前长度 {{ me?.body.length }} 格</small></span
        ><b>{{ me?.score ?? 0 }}</b>
      </div>
      <button
        class="dash"
        @click="control('boost')"
        :disabled="!!me?.cool || !!me?.wait || !!board.ready"
      >
        <i :style="{ width: (1 - (me?.cool ?? 0) / cooldown) * 100 + '%' }"></i>
        <span>{{
          me?.boost
            ? '冲刺中！'
            : me?.cool
              ? '冷却 ' + (me.cool / 1000).toFixed(1) + ' 秒'
              : '⚡ 冲刺 · 空格'
        }}</span>
      </button>
      <h3>实时排名</h3>
      <div class="ranking">
        <div class="row" v-for="s in ranking" :key="s.id" :class="{ mine: s.id === id }">
          <i :style="{ background: colors[s.color] }"></i>
          <strong>{{ s.id === id ? '你' : s.name }}</strong><small>{{ s.body.length }} 格</small
          ><b>{{ s.score }} 分</b>
        </div>
      </div>
      <div class="manual">
        <h3>操作手册</h3>
        <p>方向键 / WASD / 点击转弯<br />空格冲刺 · 不能直接掉头</p>
        <p>撞墙或撞蛇，2 秒后复活<br />保留分数，长度重置</p>
        <div>🍪 零食 +1 · 🍩 金圈 +5</div>
      </div>
    </aside>
    <footer>
      <b v-if="board.gold">金甜甜圈出现！还剩 {{ Math.ceil(board.gold / 1000) }} 秒</b>
      <span v-else>积分最高者获胜，同分比当前长度</span>
      <span
        >{{ room ? '房间 ' + room.code : '单人练习' }}{{ host || !room ? ' · P 暂停' : '' }}</span
      >
    </footer>
    <div v-if="paused || !board.left" class="shade">
      <MatchActions tools-only corner />
      <section class="paper results">
        <template v-if="paused">
          <h2>暂停一下</h2>
          <button v-if="!room || host" class="action green" @click="pause">继续游戏</button>
          <p v-else>等待房主继续</p>
          <button v-if="!room" class="action yellow" @click="start('solo')">重新开始</button>
        </template>
        <template v-else>
          <div class="ticket">比赛结束</div>
          <h2>
            {{
              winners.length > 1
                ? '并列第一！'
                : winners[0]?.id === id
                  ? '你赢了！'
                  : winners[0]?.name + ' 获胜！'
            }}
          </h2>
          <p class="note">同分比结束时的长度，两项都相同才并列</p>
          <div class="roster totals">
            <div v-for="s in ranking" :key="s.id" class="row" :class="{ mine: s.id === id }">
              <i :style="{ background: colors[s.color] }"></i
              ><strong
                >{{ s.name }}{{ s.id === id ? ' (你)' : '' }}
                <small
                  >零食 {{ s.score - 5 * s.goldCount }} × 1 + 金圈 {{ s.goldCount }} × 5</small
                > </strong
              ><span>{{ s.body.length }} 格</span><b>{{ s.score }} 分</b>
            </div>
          </div>
          <button v-if="!room" class="action green" @click="start('solo')">再来一局</button>
          <button v-else-if="host" class="action green" @click="send('reset')">返回准备室</button>
          <p v-else>等待房主返回准备室</p>
        </template>
        <button class="plain" @click="exit">退出游戏</button>
      </section>
    </div>
  </main>
  <div v-if="message || status" role="status" class="toast">
    {{ status || message }} <button v-if="status" @click="connection.leave">取消</button>
  </div>
  <RoomTools v-if="room" :room="room" :me="id" :client="connection" @renamed="saveNickname" />
</template>
