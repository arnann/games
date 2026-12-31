<script setup lang="ts">
import { useStage } from '@shared/stage'
import MatchActions from '@shared/multiplayer/MatchActions.vue'
import RoomTools from '@shared/multiplayer/RoomTools.vue'
import { ref, shallowRef, computed, onUnmounted, watch, nextTick } from 'vue'
import { roomClient } from '@shared/multiplayer/client'
import { gameStorage } from '@shared/storage'
import type { Room } from '@shared/multiplayer/protocol'
import { maps, pets, powers, effects, type Battle, aimTime, moveTime } from '../shared/battle'
import { keyboardAim, practice } from './game'
import type { arena } from './arena'
import meta from '../game.json'

const storage = gameStorage(meta.id)
const names = ['摸鱼高手', '准点下班', '奶茶续命', '带薪发呆', '咖啡战士', '周五万岁']
const randomName = () =>
  names[Math.floor(Math.random() * names.length)] + Math.floor(10 + Math.random() * 90)
const name = ref(storage.read('nickname', randomName()))
const avatar = ref(storage.read('avatar', 0))
const invite = new URLSearchParams(location.search).get('room') ?? ''
const code = ref(invite)
const mode = ref<'home' | 'join' | 'practice'>(invite ? 'join' : 'home')
const helpOpen = ref(false)
const manualOpen = ref(window.innerWidth >= 900)
const status = ref(''),
  note = ref(''),
  id = ref(''),
  map = ref(0),
  paused = ref(false)
const room = shallowRef<Room<Battle>>()
const state = shallowRef<Battle>()
const stage = ref<HTMLElement>()
const aim = ref({ x: 0, z: 0 })
const pointer = ref<{
  x: number
  y: number
  id: number
  dragged: boolean
  badge: { left: string; top: string }
}>()
const pending = ref(false)
const matchNumber = ref(0)
const power = computed(() => Math.round(Math.hypot(aim.value.x, aim.value.z) * 100))
const host = computed(() => room.value?.host === id.value)
const player = computed(() => room.value?.players.find((p) => p.id === id.value))
const self = computed(() => state.value?.chairs.find((p) => p.id === id.value))
const ranking = computed(() =>
  [...(state.value?.chairs ?? [])].sort((a, b) => (b.out || 99) - (a.out || 99)),
)
const winner = computed(() => state.value?.chairs.find((p) => p.id === state.value?.winner))
const canAim = computed(
  () =>
    state.value?.turn === 'aim' &&
    self.value?.out === 0 &&
    !self.value.fired &&
    !pending.value &&
    !paused.value &&
    !status.value,
)
const hint = computed(() => {
  if (state.value?.turn === 'over') return '本局结束'
  if (self.value?.out) return '已淘汰 · 观战中'
  if (state.value?.turn === 'move') return '滑行中，下回合再瞄准'
  if (self.value?.fired || pending.value) return '本回合已发射，等待其他玩家'
  if (pointer.value?.dragged) return power.value ? '松开发射 · 拉回起点取消' : '松开取消'
  if (power.value) return '已瞄准 · 按 Enter 或点击发射'
  return '按住左键向前拖动，松开发射'
})
const link = computed(() => location.origin + location.pathname + '?room=' + room.value?.code)
let session: ReturnType<typeof practice> | undefined
let view: ReturnType<typeof arena> | undefined
let timeout = 0,
  frame = 0,
  previous = 0

function notify(message: string) {
  note.value = message
  clearTimeout(timeout)
  timeout = window.setTimeout(() => (note.value = ''), 3900)
}
const connection = roomClient<Battle>(meta.id, {
  room(data, me) {
    id.value = me
    room.value = data
    map.value = data.settings
    paused.value = data.paused
    if (data.paused) pending.value = false
    state.value = data.state ?? undefined
  },
  status(value) {
    if (value) pending.value = false
    status.value = value
  },
  error: notify,
  closed() {
    room.value = undefined
    state.value = undefined
    paused.value = false
    mode.value = 'home'
  },
})
const send = connection.send
connection.resume(invite)

function play(kind: 'create' | 'join' | 'practice') {
  helpOpen.value = false
  if (status.value) return
  const profile = { name: name.value.trim(), avatar: avatar.value }
  if (!profile.name) return notify('请先输入昵称')
  storage.write('nickname', profile.name)
  storage.write('avatar', profile.avatar)
  if (kind === 'practice') {
    id.value = '0'
    session = practice(profile, map.value)
    matchNumber.value++
    paused.value = false
    state.value = { ...session.match.state }
    return
  }
  if (kind === 'join' && !/^\d{6}$/.test(code.value)) return notify('请输入 6 位房间号')
  connection.enter({ profile, code: kind === 'create' ? undefined : code.value })
}
function exit() {
  if (session) {
    session = undefined
    paused.value = false
    state.value = undefined
    mode.value = 'home'
  } else connection.leave()
}
async function copy() {
  try {
    if (!navigator.clipboard) throw Error()
    await navigator.clipboard.writeText(link.value)
    notify('已复制邀请链接')
  } catch {
    const input = document.querySelector<HTMLInputElement>('#invite')!
    input.select()
    notify(document.execCommand('copy') ? '已复制邀请链接' : '链接已选中，请手动复制')
  }
}
function toggleManual() {
  manualOpen.value = !manualOpen.value
  stage.value?.focus()
}
function pause() {
  cancelDrag()
  if (session) paused.value = !paused.value
  else if (host.value) send('pause', !paused.value)
}
function fire() {
  if (!canAim.value || !power.value || pointer.value) return
  const shot = { ...aim.value, round: state.value!.round }
  if (session) {
    session.fire(shot)
    state.value = { ...session.match.state }
  } else {
    pending.value = true
    send('input', shot)
  }
  aim.value = { x: 0, z: 0 }
  stage.value?.focus()
}
function preview(x: number, z: number) {
  if (!canAim.value) return
  const strength = Math.hypot(x, z)
  const k = Math.max(1, strength)
  aim.value = strength < 0.01 ? { x: 0, z: 0 } : { x: x / k, z: z / k }
}
function down(e: PointerEvent) {
  if (!canAim.value || !stage.value || e.button !== 0 || !e.isPrimary) return
  stage.value.focus({ preventScroll: true })
  stage.value.setPointerCapture(e.pointerId)
  pointer.value = {
    x: e.clientX,
    y: e.clientY,
    id: e.pointerId,
    dragged: false,
    badge: { left: `clamp(40px, ${e.offsetX}px, 100% - 40px)`, top: `max(50px, ${e.offsetY}px)` },
  }
}
function point(e: PointerEvent) {
  const start = pointer.value
  if (!start || start.id !== e.pointerId || !stage.value || !self.value || !view) return
  const dx = e.clientX - start.x,
    dy = e.clientY - start.y
  const drag = view.dragAim(dx, dy)
  if (drag.x || drag.z) start.dragged = true
  if (start.dragged) preview(drag.x, drag.z)
  if (e.type !== 'pointerup') return
  pointer.value = undefined
  if (start.dragged) return fire()
  const rect = stage.value.getBoundingClientRect()
  const v = view.clickAim(self.value, e.clientX - rect.left, e.clientY - rect.top)
  if (v) preview(v.x, v.z)
}
function cancelDrag() {
  if (pointer.value) aim.value = { x: 0, z: 0 }
  pointer.value = undefined
}
function key(e: KeyboardEvent) {
  if (!state.value || e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return
  if (e.code === 'KeyP' && !e.repeat && state.value.turn !== 'over') return pause()
  if (!canAim.value) return
  if (pointer.value) {
    if (e.code === 'Space') {
      e.preventDefault()
      cancelDrag()
    }
    return
  }
  if (e.code === 'Enter' && !e.repeat && !(e.target instanceof HTMLButtonElement)) {
    fire()
    return
  }
  const v = keyboardAim(aim.value, e.code)
  if (!v) return
  e.preventDefault()
  preview(v.x, v.z)
}
function blur() {
  cancelDrag()
  if (session && !session.match.finished()) paused.value = true
}
function hidden() {
  if (document.hidden) blur()
}
function stop() {
  cancelAnimationFrame(frame)
  view?.dispose()
  view = undefined
}
function draw(now: number) {
  if (!view || !state.value) return
  const dt = Math.min(85, now - previous)
  previous = now
  if (session && !session.waiting && !paused.value && !session.match.finished()) {
    session.tick(dt)
    state.value = { ...session.match.state }
  }
  view.draw(state.value, id.value, aim.value, paused.value ? 0 : dt)
  frame = requestAnimationFrame(draw)
}
watch([() => state.value?.round, matchNumber], () => {
  aim.value = { x: 0, z: 0 }
  pending.value = false
  cancelDrag()
})
watch(canAim, (active) => {
  if (!active) cancelDrag()
  else nextTick(() => stage.value?.focus({ preventScroll: true }))
})
watch([() => Boolean(state.value), matchNumber], async ([active]) => {
  stop()
  if (!active) return
  await nextTick()
  if (!stage.value) return
  try {
    const { arena } = await import('./arena')
    if (!stage.value || view) return
    view = arena(stage.value, map.value)
    view.draw(state.value!, id.value, aim.value, 0)
    previous = performance.now()
    frame = requestAnimationFrame(draw)
  } catch (error) {
    console.error(error)
    notify('无法开启 3D 场地，请检查 WebGL 2 或浏览器硬件加速')
    exit()
  }
})
function clean() {
  stop()
  connection.dispose()
  clearTimeout(timeout)
}
function restore(event: PageTransitionEvent) {
  if (event.persisted) location.reload()
}
window.addEventListener('keydown', key)
window.addEventListener('blur', blur)
document.addEventListener('visibilitychange', hidden)
window.addEventListener('pagehide', clean)
window.addEventListener('pageshow', restore)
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
  storage.write('nickname', value)
}
useStage(
  () =>
    state.value
      ? state.value.turn === 'over'
        ? 'finished'
        : 'playing'
      : room.value
        ? 'waiting'
        : 'home',
  exit,
)
</script>

<template>
  <main v-if="!state" class="lobby">
    <div class="poster" aria-hidden="true"></div>
    <h1><span>工位</span>保卫战</h1>
    <button class="help" :aria-expanded="helpOpen" @click="helpOpen = !helpOpen">
      <i>?</i> 操作手册
    </button>
    <section v-if="!room" class="panel home">
      <div class="stripe"></div>
      <h2>{{ mode === 'home' ? '准备上班！' : mode === 'join' ? '加入房间' : '单人练习' }}</h2>
      <div class="sub">
        {{ mode === 'practice' ? '和 4 位电脑同事切磋一下' : '2–12 人 · 局域网联机' }}
      </div>
      <div class="identity">
        <button
          class="portrait"
          title="切换头像"
          aria-label="切换头像"
          @click="avatar = (avatar + 1) % pets.length"
        >
          {{ pets[avatar] }}<b>↻</b>
        </button>
        <label
          >你的昵称
          <span class="nickname"
            ><input v-model="name" maxlength="12" aria-label="你的昵称" placeholder="输入昵称" />
            <button aria-label="随机昵称" @click="name = randomName()">
              <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor">
                <g transform="rotate(14 12 12)">
                  <rect x="3" y="3" width="18" height="18" rx="4" />
                  <g fill="white">
                    <circle
                      v-for="p in [
                        [8, 8],
                        [16, 8],
                        [12, 12],
                        [8, 16],
                        [16, 16],
                      ]"
                      :key="p[0] + ',' + p[1]"
                      :cx="p[0]"
                      :cy="p[1]"
                      r="1.6"
                    />
                  </g>
                </g>
              </svg></button
          ></span>
        </label>
      </div>
      <template v-if="mode === 'home'">
        <button class="action yellow" @click="play('create')"><b>＋</b> 创建房间</button>
        <button class="action blue" @click="mode = 'join'">
          <svg
            width="23"
            height="23"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.8"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M12 3h8v18h-8M3 12h12m-5-5 5 5-5 5" />
          </svg>
          加入房间
        </button>
        <button class="minor" @click="mode = 'practice'">单人练习 <span>→</span></button>
      </template>
      <template v-else>
        <input
          v-if="mode === 'join'"
          v-model="code"
          class="code"
          aria-label="房间号"
          inputmode="numeric"
          placeholder="输入 6 位房间号"
          maxlength="6"
          @keyup.enter="play('join')"
        />
        <select v-else v-model="map" aria-label="练习地图">
          <option v-for="(m, i) in maps" :key="m.name" :value="i">{{ m.name }}</option>
        </select>
        <button class="action yellow" @click="play(mode)">
          {{ mode === 'join' ? '进入房间' : '开始练习' }}
        </button>
        <button class="minor" @click="mode = 'home'">返回</button>
      </template>
    </section>
    <section v-else class="panel waiting">
      <div class="stripe"></div>
      <div class="split">
        <h2>房间 {{ room.code }}</h2>
        <button class="plain" @click="exit">退出</button>
      </div>
      <div class="invite">
        <input
          id="invite"
          :value="link"
          aria-label="邀请链接"
          readonly
          @focus="($event.target as HTMLInputElement).select()"
        /><button @click="copy">复制邀请</button>
      </div>
      <div class="split">
        <b>同事 {{ room.players.length }} / 12</b>
        <select
          :value="room.settings"
          :disabled="!host"
          aria-label="选择地图"
          @change="send('settings', Number(($event.target as HTMLSelectElement).value))"
        >
          <option v-for="(m, i) in maps" :key="m.name" :value="i">{{ m.name }}</option>
        </select>
      </div>
      <div class="players">
        <div v-for="p in room.players" :key="p.id" class="row">
          <span>{{ pets[p.avatar] }}</span><b>{{ p.name }}{{ p.id === id ? ' (你)' : '' }}</b
          ><em>{{
            !p.online ? '离线' : room.host === p.id ? '房主' : p.ready ? '已准备' : '未准备'
          }}</em>
        </div>
      </div>
      <p class="sub">
        {{
          room.players.length === 1
            ? '把链接或房间号发给同一局域网的同事'
            : '所有同事准备好后，房主就能开始'
        }}
      </p>
      <button v-if="host" class="action yellow" @click="send('start')">开始游戏</button>
      <button v-else class="action yellow" @click="send('ready', !player?.ready)">
        {{ player?.ready ? '取消准备' : '准备' }}
      </button>
    </section>
  </main>
  <main v-else class="play" :class="{ 'with-manual': manualOpen }">
    <header>
      <strong>{{ maps[map].name }}</strong>
      <div class="round">
        第 {{ state.round }} 回合
        <span>{{
          state.turn === 'aim'
            ? self?.fired || pending
              ? '已发射'
              : '瞄准'
            : state.turn === 'move'
              ? '碰撞中'
              : '已结束'
        }}</span>
      </div>
      <div class="controls">
        <button :aria-expanded="manualOpen" @click="toggleManual">
          {{ manualOpen ? '收起手册' : '操作手册' }}
        </button>
        <MatchActions
          v-if="!paused && state.turn !== 'over'"
          :can-pause="!room || host"
          @pause="pause"
          @leave="exit"
        />
      </div>
    </header>
    <div class="clock">
      <div
        :style="{ width: (state.left / (state.turn === 'aim' ? aimTime : moveTime)) * 100 + '%' }"
      ></div>
    </div>
    <section
      ref="stage"
      class="stage"
      :class="{ aiming: canAim }"
      tabindex="-1"
      aria-label="按住鼠标左键拖动调整方向和力度，松开发射"
      @pointerdown="down"
      @pointermove="point"
      @pointerup="point"
      @pointercancel="cancelDrag()"
      @lostpointercapture="cancelDrag()"
    >
      <div class="counter">
        {{ state.chairs.filter((c) => !c.out).length }} / {{ state.chairs.length }} 在场
      </div>
      <div v-if="pointer?.dragged" class="drag-power" :style="pointer.badge">{{ power }}%</div>
      <div v-if="!room && session?.waiting" class="seconds ready">自由瞄准</div>
      <div v-else-if="state.turn === 'aim'" class="seconds">
        {{ Math.ceil(state.left / 1000) }}<small>s</small>
      </div>
    </section>
    <aside v-if="manualOpen" class="manual" aria-label="操作手册">
      <h2>操作手册</h2>
      <p>黄色名牌是你。把同事撞出平台，留到最后就赢了。</p>
      <dl>
        <dt>左键拖动，松开发射</dt>
        <dd>朝想去的方向拖，越远越用力。拉回起点取消。</dd>
        <dt>单击场地</dt>
        <dd>预览方向，再按 Enter 发射。</dd>
        <dt>WASD / 方向键</dt>
        <dd>微调方向和力度，空格清零。</dd>
      </dl>
      <p class="tip">
        {{
          room
            ? '每回合限发一次。请在 5 秒内松手，超时跳过。'
            : '练习不限瞄准时间。松手后，电脑和你一起出发。'
        }}
      </p>
      <p>
        每回合结束，平台缩到红色虚线内。{{
          !room || host ? '按 P 暂停或继续。' : '只有房主可以暂停。'
        }}
      </p>
      <h3>道具速查</h3>
      <div v-for="(v, i) of effects" :key="v" class="power-item">{{ powers[i] }} {{ v }}</div>
    </aside>
    <footer>
      <strong v-if="canAim" class="meter"
        >力度 {{ power }}%<i><i :style="{ width: power + '%' }"></i></i
      ></strong>
      <strong v-else>{{
        self?.out ? '观战中' : self?.fired || pending ? '已发射' : '碰撞中'
      }}</strong>
      <span>{{ hint }}</span>
      <button v-if="canAim" class="fire" :disabled="!power || !!pointer" @click="fire">
        立即发射 ↵
      </button>
      <b v-else>{{
        self && self.power >= 0
          ? effects[self.power]
          : state.round === 15
            ? '最终回合'
            : '红线内安全'
      }}</b>
    </footer>
    <div v-if="paused || state.turn === 'over'" class="overlay">
      <MatchActions tools-only corner />
      <section class="panel results">
        <template v-if="paused">
          <h2>游戏已暂停</h2>
          <button v-if="host || !room" class="action yellow" @click="pause">继续游戏</button>
          <p v-else>等待房主继续</p>
          <button v-if="!room" class="minor" @click="play('practice')">重新开始</button>
        </template>
        <template v-else>
          <h2>{{ winner ? winner.name + ' 守住了工位！' : '全员下班，平局！' }}</h2>
          <div class="players">
            <div v-for="(c, i) of ranking" :key="c.id" class="row">
              <span>{{ !c.out ? '🏆' : i + 1 }}</span><b>{{ pets[c.avatar] }} {{ c.name }}</b
              ><em>{{ c.out ? '第 ' + c.out + ' 回合出局' : '获胜' }}</em>
            </div>
          </div>
          <button v-if="!room" class="action yellow" @click="play('practice')">再来一局</button>
          <button v-else-if="host" class="action yellow" @click="send('reset')">返回准备室</button>
          <p v-else>等待房主返回准备室</p>
        </template>
        <button class="minor" @click="exit">退出游戏</button>
      </section>
    </div>
  </main>
  <aside v-if="!state && helpOpen" class="panel guide">
    <div class="split">
      <h2>操作手册</h2>
      <button aria-label="关闭手册" @click="helpOpen = false">×</button>
    </div>
    <p>把同事撞下平台，最后留下的人获胜。全员同时出局则平局。</p>
    <p>按住左键朝前进方向拖动，拖得越远力度越大，松开发射。拉回起点或按空格取消。</p>
    <p>
      也可以单击目标，用 WASD 或方向键微调，按 Enter 发射。练习不限时，联机每回合有 5
      秒出手，每人一次。
    </p>
    <p>每回合平台缩到红线内，最多 15 回合。路过道具自动拾取，新道具替换旧道具。</p>
    <p>练习时切走会暂停，联机时由房主统一暂停。出局后可以继续观战。</p>
  </aside>
  <div v-if="note || status" class="toast" role="status">
    {{ note || status }} <button v-if="status" @click="connection.leave()">取消</button>
  </div>
  <RoomTools v-if="room" :room="room" :me="id" :client="connection" @renamed="saveNickname" />
</template>
