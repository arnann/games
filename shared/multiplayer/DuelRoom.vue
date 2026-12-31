<script setup lang="ts" generic="S extends { winner: string; forfeit: boolean }">
import Icon from '../GameIcon.vue'
import { useStage } from '../stage'
import MatchActions from './MatchActions.vue'
import RoomTools from '@shared/multiplayer/RoomTools.vue'
import { ref, watch, computed, shallowRef, onUnmounted, useSlots } from 'vue'
import { roomClient } from './client'
import { gameStorage } from '../storage'
import type { Room, Match, Profile } from './protocol'
import './duel.css'
const props = defineProps<{
  game: { id: string; name: string; players: number; description: string }
  settings: string[]
  names: string[]
  cooperative?: boolean
  practice: (name: string, setting: number) => Match<S>
}>()
const slots = useSlots()
const save = gameStorage(props.game.id)
const invite = new URLSearchParams(location.search).get('room') ?? ''
const saved = save.read('name', '')
const randomName = () =>
  props.names[Math.floor(Math.random() * props.names.length)] + Math.floor(Math.random() * 90 + 10)
const name = ref(typeof saved === 'string' && saved.trim() ? saved.slice(0, 12) : randomName())
const code = ref(invite),
  joining = ref(!!invite),
  training = ref(false),
  guide = ref<HTMLDialogElement>(),
  setting = ref(0)
const message = ref(''),
  status = ref(''),
  me = ref(''),
  paused = ref(false),
  session = ref(0)
const room = shallowRef<Room<S>>(),
  state = shallowRef<S>()
const host = computed(() => !room.value || room.value.host === me.value)
const ready = computed(() => room.value?.players.find((p) => p.id === me.value)?.ready)
const link = computed(() => location.origin + location.pathname + '?room=' + room.value?.code)
const field = ref<HTMLInputElement>()
let solo: Match<S> | undefined
let creationSetting = 0
function chooseSetting(index: number) {
  if (!room.value) setting.value = index
  else if (host.value) send('settings', index)
}
let frame = 0,
  toast = 0
function notify(text: string) {
  message.value = text
  clearTimeout(toast)
  toast = window.setTimeout(() => (message.value = ''), 2800)
}
function clear() {
  creationSetting = 0
  cancelAnimationFrame(frame)
  solo = undefined
  room.value = undefined
  state.value = undefined
  paused.value = false
  joining.value = false
  guide.value?.close()
}
const client = roomClient<S>(props.game.id, {
  room(data, id) {
    room.value = data
    me.value = id
    state.value = data.state ?? undefined
    paused.value = data.paused
    // 只在新建房间的首个快照应用开局前的选择。加入或重连时以服务端为准。
    if (creationSetting && data.host === id && data.phase === 'waiting')
      send('settings', creationSetting)
    creationSetting = 0
    setting.value = data.settings
  },
  closed: clear,
  error: notify,
  status: (s) => (status.value = s),
})
const send = client.send
client.resume(invite)
function soloView(match: Match<S>) {
  return { ...(match.viewFor?.(me.value).state ?? match.state) }
}
function start(mode: 'solo' | 'create' | 'join') {
  if (status.value || room.value) return
  const profile: Profile = { name: name.value.trim(), avatar: 0 }
  if (!profile.name) return notify('请输入昵称')
  if (mode === 'join' && !/^\d{6}$/.test(code.value)) return notify('请输入六位房间号')
  save.write('name', profile.name)
  message.value = ''
  if (mode === 'create') creationSetting = setting.value
  if (mode !== 'solo')
    return client.enter({ profile, code: mode === 'join' ? code.value : undefined })
  clear()
  me.value = 'local'
  session.value++
  solo = props.practice(profile.name, setting.value)
  state.value = soloView(solo)
  let last = performance.now()
  function step(now: number) {
    if (!solo) return
    if (!paused.value) {
      if (!solo.finished()) solo.step(Math.min(100, Math.max(0, now - last)))
      state.value = soloView(solo)
    }
    if (solo.finished()) return
    last = now
    frame = requestAnimationFrame(step)
  }
  frame = requestAnimationFrame(step)
}
function act(data: unknown) {
  if (!state.value || state.value.winner || paused.value || status.value) return
  if (solo) solo.input(me.value, data)
  else send('input', data)
}
function pause() {
  if (!host.value || !state.value || state.value.winner) return
  if (solo) paused.value = !paused.value
  else send('pause', !paused.value)
}
async function copy() {
  try {
    await navigator.clipboard.writeText(link.value)
    notify('已复制邀请链接')
  } catch {
    field.value?.select()
    notify(document.execCommand('copy') ? '已复制邀请链接' : '按 Ctrl+C 复制链接')
  }
}
function blur() {
  if (solo && !solo.finished()) paused.value = true
}
function hide() {
  if (document.hidden) blur()
}
function key(e: KeyboardEvent) {
  if (!guide.value?.open && e.code === 'KeyP' && !e.repeat && !e.ctrlKey && !e.metaKey) pause()
}
function dispose(event?: PageTransitionEvent) {
  if (event?.persisted) return
  clear()
  clearTimeout(toast)
  client.dispose()
  window.removeEventListener('keydown', key)
  window.removeEventListener('blur', blur)
  document.removeEventListener('visibilitychange', hide)
  window.removeEventListener('pagehide', dispose)
}
window.addEventListener('keydown', key)
window.addEventListener('blur', blur)
document.addEventListener('visibilitychange', hide)
window.addEventListener('pagehide', dispose)
onUnmounted(() => dispose())
function saveNickname(value: string) {
  name.value = value
  save.write('name', value)
}
function leave() {
  if (room.value) client.leave()
  else clear()
}
useStage(
  () =>
    state.value ? (state.value.winner ? 'finished' : 'playing') : room.value ? 'waiting' : 'home',
  leave,
)
watch(
  () => !!state.value && !paused.value,
  (active) => {
    if (active) guide.value?.close()
  },
)
const waiting = computed(() => {
  const players = room.value?.players
  if (!players || players.length < 2) return '等待好友加入'
  if (players.some((p) => !p.online)) return '等待玩家重连'
  if (players.some((p) => p.id !== me.value && !p.ready)) return '等待玩家准备'
  return ''
})
</script>
<template>
  <main class="duel" :class="[game.id, { playing: state }]">
    <section v-if="!state" class="lobby">
      <div class="showcase">
        <div class="poster">
          <h1>{{ game.name }}</h1>
        </div>
        <div class="caption">
          <Icon :name="cooperative ? 'team' : 'pad'" /><span>{{ game.description }}</span>
        </div>
      </div>
      <div class="card setup">
        <template v-if="!room">
          <div class="row">
            <h2>{{ joining ? '加入房间' : game.name }}</h2>
            <button class="text" @click="guide?.showModal()"><Icon name="book" />玩法说明</button>
          </div>
          <div v-if="!joining" class="modes" role="group" aria-label="游戏模式">
            <button :aria-pressed="!training" @click="training = false">
              <Icon name="team" />好友联机
            </button>
            <button :aria-pressed="training" @click="training = true">
              <Icon name="user" />单人练习
            </button>
          </div>
          <label for="name">我的昵称</label>
          <div class="field">
            <input
              v-model="name"
              maxlength="12"
              id="name"
              placeholder="输入昵称"
              autocomplete="off"
              @keydown.enter="start(joining ? 'join' : training ? 'solo' : 'create')"
            />
            <button title="随机昵称" aria-label="随机昵称" @click="name = randomName()">
              <Icon name="dice" />
            </button>
          </div>
          <template v-if="joining">
            <label for="code">六位房间号</label>
            <input
              id="code"
              v-model.trim="code"
              maxlength="6"
              inputmode="numeric"
              autocomplete="off"
              placeholder="输入房间号"
              @keydown.enter="start('join')"
            />
            <button class="strong" :disabled="!!status" @click="start('join')">
              进入房间 <Icon name="next" />
            </button>
            <button class="text" @click="joining = false"><Icon name="back" />返回</button>
          </template>
          <template v-else>
            <slot
              name="settings"
              :setting="setting"
              :select="chooseSetting"
              :disabled="false"
              :training="training"
            >
              <label for="rules">对局规则</label>
              <select id="rules" v-model="setting">
                <option v-for="(opt, i) in settings" :key="opt" :value="i">{{ opt }}</option>
              </select>
            </slot>
            <button
              v-if="training"
              class="strong practice"
              :disabled="!!status"
              @click="start('solo')"
            >
              <Icon name="play" />开始练习
            </button>
            <template v-else>
              <button
                class="strong"
                aria-label="创建房间"
                :disabled="!!status"
                @click="start('create')"
              >
                <Icon name="add" />创建房间
                <small>2–{{ game.players }} 人{{ cooperative ? '合作' : '对战' }}</small>
              </button>
              <button class="secondary" :disabled="!!status" @click="joining = true">
                加入房间 <Icon name="next" />
              </button>
            </template>
          </template>
        </template>
        <template v-else>
          <div class="row">
            <h2>
              房间 <span>{{ room.code }}</span>
            </h2>
            <button class="text" @click="leave"><Icon name="exit" />退出</button>
          </div>
          <div class="field invitation">
            <input
              aria-label="邀请链接"
              ref="field"
              :value="link"
              readonly
              @focus="field?.select()"
            />
            <button @click="copy"><Icon name="copy" />复制邀请</button>
          </div>
          <small>已入座 {{ room.players.length }} / {{ game.players }} · 至少 2 人开局</small>
          <div class="seats" :class="{ packed: room.players.length > 4 }">
            <div
              v-for="(p, i) in room.players"
              :key="p.id"
              class="row player"
              :class="{ mine: p.id === me }"
            >
              <i>{{ i + 1 }}</i><b :title="p.name">{{ p.name }}{{ p.id === me ? ' · 我' : '' }}</b>
              <span
                :class="{ ready: p.online && (p.ready || p.id === room.host), offline: !p.online }"
                >{{
                  !p.online ? '离线' : p.id === room.host ? '房主' : p.ready ? '已准备' : '未准备'
                }}</span
              >
            </div>
          </div>
          <slot
            name="settings"
            :setting="setting"
            :select="chooseSetting"
            :disabled="!host"
            :training="false"
          >
            <select
              aria-label="对局规则"
              :disabled="!host"
              :value="setting"
              @change="send('settings', Number(($event.target as HTMLSelectElement).value))"
            >
              <option v-for="(opt, i) in settings" :key="opt" :value="i">{{ opt }}</option>
            </select>
          </slot>
          <button
            v-if="host"
            class="strong"
            :disabled="!!waiting || !!status"
            @click="send('start')"
          >
            {{ waiting || '开始游戏' }}
          </button>
          <button
            v-else
            :class="ready ? 'secondary' : 'strong'"
            :disabled="!!status"
            @click="send('ready', !ready)"
          >
            {{ ready ? '取消准备' : '准备' }}
          </button>
        </template>
      </div>
    </section>
    <section v-else class="match">
      <header class="match-head">
        <slot name="score" :state="state" :me="me"
          ><b>{{ game.name }}</b
          ><span
            ><Icon :name="room ? 'team' : 'user'" />{{
              room ? '房间 ' + room.code : '单人练习'
            }}</span
          ></slot
        >
        <small v-if="room?.players.some((p) => !p.online)">有玩家掉线，等待重连</small>
        <slot name="tools" :room="room?.code" />
        <MatchActions
          :tools-only="paused || !!state.winner"
          :can-pause="host && !paused && !state.winner"
          @pause="pause"
          @leave="leave"
        />
      </header>
      <div class="game-area" :key="session">
        <slot :state="state" :me="me" :act="act" :locked="paused || !!status || !!state.winner" />
        <div class="shade" v-if="state.winner || paused">
          <div class="card" role="dialog" aria-labelledby="verdict">
            <Icon class="emblem" :name="state.winner ? 'trophy' : 'pause'" />
            <h2 id="verdict">
              <slot
                v-if="state.winner && slots.verdict"
                name="verdict"
                :state="state"
                :me="me"
              /><template v-else>{{
                state.winner
                  ? state.winner === 'draw'
                    ? '平局'
                    : state.winner === me
                      ? '你赢了！'
                      : (room?.players.find((p) => p.id === state?.winner)?.name ?? '对手') +
                        ' 获胜'
                  : '已暂停'
              }}</template>
            </h2>
            <template v-if="state.winner">
              <span v-if="state.forfeit">其他对手已退出或出局，你获胜了</span
              ><slot v-else name="result" :state="state" :me="me" />
              <button class="strong" v-if="!room" @click="start('solo')">再来一局</button>
              <button class="strong" v-else-if="host" @click="send('reset')">返回准备室</button>
              <span v-else>等待房主返回准备室</span>
            </template>
            <button v-else-if="host" class="strong" @click="pause">继续游戏</button>
            <span v-else>等待房主继续</span>
            <button v-if="!state.winner" class="guide-button" @click="guide?.showModal()">
              <Icon name="book" />玩法说明
            </button>
            <button class="leave-game" @click="leave"><Icon name="exit" />退出对局</button>
          </div>
        </div>
      </div>
    </section>
    <dialog ref="guide" class="guide" aria-labelledby="guide-title" @keydown.stop>
      <h2 id="guide-title"><Icon name="book" />玩法说明</h2>
      <div class="instructions"><slot name="help" /></div>
      <button class="strong" @click="guide?.close()">知道了</button>
    </dialog>
    <p class="toast" role="status" v-if="message || status">{{ status || message }}</p>
  </main>
  <RoomTools
    v-if="room"
    left-in-lobby
    :room="room"
    :me="me"
    :client="client"
    @renamed="saveNickname"
  />
</template>
