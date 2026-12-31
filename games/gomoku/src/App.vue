<script setup lang="ts">
import { useStage } from '@shared/stage'
import MatchActions from '@shared/multiplayer/MatchActions.vue'
import RoomTools from '@shared/multiplayer/RoomTools.vue'
import { computed, ref, shallowRef, watch, onUnmounted } from 'vue'
import { gameStorage } from '@shared/storage'
import { roomClient } from '@shared/multiplayer/client'
import type { Room } from '@shared/multiplayer/protocol'
import { Gomoku, names, size, type Position, type Action, type Command } from '../shared/rules'
import { computerMove } from './game'
import Board from './StoneBoard.vue'
import game from '../game.json'

const store = gameStorage(game.id)
const saved = store.read('name', '')
const name = ref(
  typeof saved === 'string' && saved.trim()
    ? saved.slice(0, 12)
    : '棋友' + Math.floor(100 + Math.random() * 900),
)
const invite = new URLSearchParams(location.search).get('room') ?? ''
const code = ref(invite)
const joining = ref(!!invite)
const room = shallowRef<Room<Position>>()
const state = shallowRef<Position>()
const me = ref('')
const status = ref('')
const note = ref('')
const first = ref(0)
const confirmExit = ref(false)
const inviteField = ref<HTMLInputElement>()
const link = computed(() => location.origin + location.pathname + '?room=' + room.value?.code)
const host = computed(() => room.value?.host === me.value)
const ready = computed(() => room.value?.players.find((p) => p.id === me.value)?.ready)
const side = computed(() => (state.value?.moves.length ?? 0) % 2)
const mine = computed(() => state.value?.seats[side.value].id === me.value)
const active = computed(
  () => !!state.value && !state.value.reason && !room.value?.paused && !status.value,
)
const enabled = computed(
  () => active.value && mine.value && !state.value?.undo && !confirmExit.value,
)
const winner = computed(() => state.value?.seats.find((p) => p.id === state.value?.winner))
const last = computed(() => {
  const n = state.value?.moves.at(-1)
  return n === undefined
    ? '—'
    : String.fromCharCode(65 + (n % size)) + (size - Math.floor(n / size))
})
const verdict = computed(() => {
  const s = state.value
  if (!s) return ''
  if (s.reason === 'draw') return '棋盘已满 · 和棋'
  if (winner.value) return winner.value.id === me.value ? '你赢了！' : '对方获胜'
  if (room.value?.paused) return '已暂停'
  if (s.undo) return '请求悔棋'
  return mine.value ? '轮到你落子' : '等待对方落子'
})
const demo = [112, 97, 128, 113, 96, 111, 143, 129, 80, 127, 110, 98, 81, 142, 64, 114, 130]
let solo: Gomoku | undefined
let timer = 0,
  thinking = 0
function tell(text: string) {
  note.value = text
  clearTimeout(timer)
  timer = window.setTimeout(() => (note.value = ''), 3200)
}
function home() {
  clearTimeout(thinking)
  solo = undefined
  room.value = undefined
  state.value = undefined
  joining.value = false
  confirmExit.value = false
  note.value = ''
}
const connection = roomClient<Position>(game.id, {
  room(data, id) {
    room.value = data
    me.value = id
    first.value = data.settings
    if (
      data.state?.revision !== state.value?.revision ||
      data.state?.reason !== state.value?.reason
    )
      state.value = data.state ?? undefined
    if (!data.state || data.state.reason) confirmExit.value = false
  },
  status(value) {
    status.value = value
  },
  error: tell,
  closed: home,
})
const send = connection.send
connection.resume(invite)
function update() {
  if (!solo) return
  state.value = { ...solo.state, moves: [...solo.state.moves] }
  clearTimeout(thinking)
  if (!solo.finished() && !mine.value) {
    thinking = window.setTimeout(() => {
      if (!solo) return
      const s = solo.state
      solo.input('cpu', { action: 'play', revision: s.revision, cell: computerMove(s.moves) })
      update()
    }, 430)
  }
}
function enter(mode: 'create' | 'join' | 'solo') {
  if (status.value) return
  const profile = { name: name.value.trim(), avatar: 0 }
  if (!profile.name) return tell('请输入昵称')
  if (mode === 'join' && !/^\d{6}$/.test(code.value)) return tell('请输入 6 位房间号')
  store.write('name', profile.name)
  note.value = ''
  if (mode === 'solo') {
    me.value = 'local'
    first.value = 0
    solo = new Gomoku([
      { id: 'local', name: profile.name },
      { id: 'cpu', name: '松风 · 电脑' },
    ])
    confirmExit.value = false
    update()
  } else connection.enter({ profile, code: mode === 'join' ? code.value : undefined })
}
function act(action: Action, cell?: number) {
  const s = state.value
  if (!s || !active.value) return
  confirmExit.value = false
  const cmd: Command = { action, cell, revision: s.revision }
  if (!solo) {
    send('input', cmd)
    return
  }
  if (action === 'undo') {
    // 练习时一并撤回电脑的应手。
    clearTimeout(thinking)
    for (let i = 0; i < (mine.value ? 2 : 1); i++) {
      const last = solo.state.seats[(solo.state.moves.length - 1) % 2]
      if (!last) break
      solo.input(last.id, { action: 'undo', revision: solo.state.revision })
      solo.input(last.id === 'cpu' ? 'local' : 'cpu', {
        action: 'accept',
        revision: solo.state.revision,
      })
    }
  } else solo.input(me.value, cmd)
  update()
}
function leave() {
  if (solo) home()
  else connection.leave()
}
async function copy() {
  try {
    await navigator.clipboard.writeText(link.value)
    tell('已复制邀请链接')
  } catch {
    inviteField.value?.select()
    tell(document.execCommand('copy') ? '已复制邀请链接' : '链接已选中，请按 Ctrl+C 复制')
  }
}
watch(
  () => state.value?.undo,
  (value, old) => {
    if (value) confirmExit.value = false
    if (old === me.value && !value && state.value && !state.value.reason && !mine.value)
      tell('悔棋请求已结束，保留原局面')
  },
)
function cleanup() {
  clearTimeout(timer)
  clearTimeout(thinking)
  connection.dispose()
}
function restore(e: PageTransitionEvent) {
  if (e.persisted) location.reload()
}
window.addEventListener('pagehide', cleanup)
window.addEventListener('pageshow', restore)
onUnmounted(() => {
  cleanup()
  window.removeEventListener('pagehide', cleanup)
  window.removeEventListener('pageshow', restore)
})
function saveNickname(value: string) {
  name.value = value
  store.write('name', value)
}
useStage(
  () =>
    state.value ? (state.value.reason ? 'finished' : 'playing') : room.value ? 'waiting' : 'home',
  leave,
)
</script>

<template>
  <main :class="{ playing: state }">
    <div class="side">
      <div class="brand">
        <h1>五子棋</h1>
        <span>对弈</span>
      </div>
      <p v-if="!state" class="intro">黑先白后 · 横竖斜连五子即胜</p>
      <section v-if="state" class="panel">
        <div class="spread">
          <b>{{ room ? '房间 ' + room.code : '单人练习' }}</b><span
            >已下 {{ state.moves.length }} 手</span
          ><MatchActions tools-only />
        </div>
        <h2 aria-live="polite">{{ verdict }}</h2>
        <p v-if="state.reason">
          {{
            state.reason === 'left'
              ? '对方离开了对局'
              : state.reason === 'resign'
                ? winner?.id === me
                  ? '对方认输'
                  : '你已认输'
                : state.reason === 'five'
                  ? '五子连珠'
                  : '没有空位了'
          }}
        </p>
        <div
          v-for="(p, i) in state.seats"
          :key="p.id"
          class="player"
          :class="{ turn: !state.reason && side === i }"
        >
          <i :class="{ white: i }"></i><strong>{{ p.name }}{{ p.id === me ? ' (你)' : '' }}</strong
          ><span>{{
            room?.players.find((o) => o.id === p.id)?.online === false ? '离线' : names[i]
          }}</span>
        </div>
        <div class="spread detail">
          <span>最近落子</span><b>{{ last }}</b>
        </div>
        <template v-if="state.reason">
          <button class="primary" v-if="!room" @click="enter('solo')">再来一局</button>
          <button class="primary" v-else-if="host" @click="send('reset')">返回准备室</button>
          <p v-else>等待房主返回准备室</p>
          <button class="plain" @click="leave">退出游戏</button>
        </template>
        <template v-else-if="room?.paused">
          <button v-if="host" class="primary" @click="send('pause', false)">继续游戏</button>
          <p v-else>等待房主继续</p>
        </template>
        <template v-else-if="state.undo">
          <button v-if="state.undo === me" @click="act('cancel')">撤销悔棋请求</button>
          <div v-else class="actions">
            <button @click="act('decline')">拒绝</button
            ><button class="primary" @click="act('accept')">同意悔棋</button>
          </div>
        </template>
        <template v-else-if="confirmExit">
          <p>确定认输并结束本局？</p>
          <div class="actions">
            <button @click="confirmExit = false">继续对局</button
            ><button class="danger" @click="act('resign')">确认认输</button>
          </div>
        </template>
        <div v-else class="actions">
          <button
            :disabled="!state.moves.length || (!!room && mine)"
            :title="room ? '仅最后落子方可请求悔棋' : '撤回一轮'"
            @click="act('undo')"
          >
            {{ room ? '请求悔棋' : '悔棋' }}
          </button>
          <button @click="confirmExit = true">认输</button>
        </div>
      </section>
      <section v-else-if="room" class="panel waiting">
        <div class="spread">
          <b>双人对局</b><span>{{ room.players.length }} / 2 人</span>
        </div>
        <h2>房间 {{ room.code }}</h2>
        <div class="invite">
          <input ref="inviteField" readonly aria-label="邀请链接" :value="link" /><button
            @click="copy"
          >
            复制邀请
          </button>
        </div>
        <div class="spread detail">
          先手
          <select
            aria-label="先手"
            :disabled="!host"
            :value="first"
            @change="send('settings', Number(($event.target as HTMLSelectElement).value))"
          >
            <option value="0">{{ room.players[0].id === room.host ? '房主' : '客人' }}执黑</option>
            <option value="1">{{ room.players[0].id === room.host ? '客人' : '房主' }}执黑</option>
          </select>
        </div>
        <div v-for="(p, i) in room.players" :key="p.id" class="player">
          <i :class="{ white: i !== first }"></i
          ><strong>{{ p.name }}{{ p.id === me ? ' (你)' : '' }}</strong>
          <span>{{
            !p.online ? '离线' : p.id === room.host ? '房主' : p.ready ? '已准备' : '未准备'
          }}</span>
        </div>
        <p v-if="room.players.length < 2">把链接或房间号发给同事</p>
        <button v-if="host" class="primary" @click="send('start')">开始对局</button>
        <button v-else class="primary" @click="send('ready', !ready)">
          {{ ready ? '取消准备' : '准备' }}
        </button>
        <button class="plain" @click="leave">退出房间</button>
      </section>
      <section v-else class="panel">
        <label>你的昵称<input maxlength="12" v-model="name" placeholder="请输入昵称" /></label>
        <template v-if="joining">
          <label
            >房间号<input
              v-model="code"
              maxlength="6"
              inputmode="numeric"
              placeholder="6 位房间号"
              @keyup.enter="enter('join')"
          /></label>
          <button class="primary" @click="enter('join')">进入房间</button>
          <button class="plain" @click="joining = false">返回</button>
        </template>
        <template v-else>
          <button class="primary" @click="enter('create')">创建房间</button>
          <button @click="joining = true">加入房间</button>
          <button class="plain" @click="enter('solo')">单人练习 · 对战电脑</button>
        </template>
      </section>
      <p v-if="state" class="tip">点击交叉点落子 · 红点标记最后一手</p>
    </div>
    <div class="board" :class="{ demo: !state }">
      <Board
        :moves="state?.moves ?? demo"
        :line="state?.line ?? []"
        :enabled="enabled"
        :demo="!state"
        @place="act('play', $event)"
      />
    </div>
    <div v-if="status || note" class="toast" role="status">
      {{ status || note }}<button v-if="status" @click="connection.leave">取消</button>
    </div>
  </main>
  <RoomTools v-if="room" :room="room" :me="me" :client="connection" @renamed="saveNickname" />
</template>
