<script setup lang="ts">
import { ref, nextTick, computed, onMounted, onUnmounted, watch } from 'vue'
import Icon from '@shared/GameIcon.vue'
import type { Stage } from '@shared/stage'
const props = defineProps<{
  game: { id: string; name: string; entry: string; cover: string }
  dark: boolean
  favorite: boolean
}>()
const emit = defineEmits<{ close: []; theme: []; favorite: [] }>()
const player = ref<HTMLDialogElement>()
const foldButton = ref<HTMLButtonElement>()
const frame = ref<HTMLIFrameElement>()
const confirm = ref<HTMLDialogElement>()
const stage = ref<Stage>('home')
const opening = ref(true)
const expanded = ref(false)
const leaving = ref(false)
const fullscreen = ref(!!document.fullscreenElement)
const supported = document.fullscreenEnabled
const message = ref('')
const folded = computed(() => stage.value === 'playing' || stage.value === 'finished')
let timer = 0
function syncTheme() {
  frame.value?.contentWindow?.postMessage(
    { type: 'games:theme', dark: props.dark },
    location.origin,
  )
}
watch(() => props.dark, syncTheme)
function loaded() {
  opening.value = false
  syncTheme()
  frame.value?.focus()
}
function dismiss() {
  expanded.value = false
  frame.value?.focus()
}
function receive(e: MessageEvent) {
  if (e.origin !== location.origin || e.source !== frame.value?.contentWindow) return
  if (e.data?.type === 'games:tools' && folded.value) {
    expanded.value = true
    void nextTick(() => foldButton.value?.focus({ preventScroll: true }))
  }
  if (
    e.data?.type === 'games:stage' &&
    ['home', 'waiting', 'playing', 'finished'].includes(e.data.stage)
  ) {
    if (expanded.value) dismiss()
    stage.value = e.data.stage
    expanded.value = false
    if (leaving.value && stage.value === 'home') close()
  }
}
function close() {
  confirm.value?.close()
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
  player.value?.close()
  emit('close')
}
function back() {
  if (stage.value === 'home') return close()
  confirm.value?.showModal()
}
function leave() {
  leaving.value = true
  frame.value?.contentWindow?.postMessage({ type: 'games:leave' }, location.origin)
  timer = window.setTimeout(close, 4000)
}
function changed() {
  fullscreen.value = !!document.fullscreenElement
}
async function toggleScreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
    dismiss()
  } catch {
    message.value = '浏览器未允许全屏'
    clearTimeout(timer)
    timer = window.setTimeout(() => (message.value = ''), 2500)
  }
}
onMounted(() => {
  window.addEventListener('message', receive)
  document.addEventListener('fullscreenchange', changed)
  player.value?.showModal()
})
onUnmounted(() => {
  clearTimeout(timer)
  window.removeEventListener('message', receive)
  document.removeEventListener('fullscreenchange', changed)
})
</script>
<template>
  <dialog
    ref="player"
    class="player"
    :aria-label="game.name"
    @cancel.prevent="folded ? dismiss() : back()"
  >
    <iframe
      ref="frame"
      @load="loaded"
      :title="game.name"
      :src="'./games/' + game.id + '/' + game.entry"
      allowfullscreen
    />
    <div v-if="opening" class="opening">
      <img :src="'./games/' + game.id + '/' + game.cover" alt="" /><b>正在载入 {{ game.name }}</b>
    </div>
    <Transition name="reveal">
      <div
        v-if="!folded || expanded"
        :class="['tools', { expanded: folded }]"
        @click.self="dismiss"
        @mousedown.prevent
      >
        <button class="home" @click="back"><Icon name="back" />返回大厅</button>
        <div class="cluster">
          <button
            :aria-label="favorite ? '取消收藏' : '收藏游戏'"
            :aria-pressed="favorite"
            @click="emit('favorite')"
          >
            <Icon name="heart" />
          </button>
          <button :aria-label="dark ? '切换到浅色模式' : '切换到深色模式'" @click="emit('theme')">
            <Icon :name="dark ? 'sun' : 'moon'" />
          </button>
          <button
            v-if="supported"
            :aria-label="fullscreen ? '退出全屏' : '全屏游戏'"
            @click="toggleScreen"
          >
            <Icon :name="fullscreen ? 'shrink' : 'expand'" />
          </button>
          <button v-if="folded" ref="foldButton" aria-label="收起工具" @click="dismiss">
            <Icon name="close" />
          </button>
        </div>
      </div>
    </Transition>
    <p v-if="message" role="status">{{ message }}</p>
    <dialog ref="confirm" @cancel.prevent="!leaving && confirm?.close()" @close="dismiss">
      <Icon name="exit" />
      <h2>返回游戏大厅？</h2>
      <p>
        {{
          stage === 'playing'
            ? '将退出本局，未完成的进度不会保留。'
            : stage === 'waiting'
              ? '将退出当前房间，空出你的座位。'
              : '将关闭本局的结算页面。'
        }}
      </p>
      <div>
        <button :disabled="leaving" @click="confirm?.close()">取消</button
        ><button :disabled="leaving" @click="leave">
          {{ leaving ? '正在退出…' : '确认返回' }}
        </button>
      </div>
    </dialog>
  </dialog>
</template>
<style scoped>
.player {
  width: 100%;
  height: 100dvh;
  max-width: none;
  max-height: none;
  overflow: hidden;
  border: 0;
  background: #081326;
  padding: 0;
  margin: 0;
  color: white;
}
.player::backdrop {
  background: #081326;
}
iframe {
  border: 0;
  display: block;
  width: 100%;
  height: 100%;
  color-scheme: inherit;
}
.opening {
  position: absolute;
  inset: 0;
  background: #0c162c;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 20px;
  animation: appear 0.25s 0.15s both;
}
.opening img {
  width: min(300px, 68vw);
  border-radius: 18px;
}
@keyframes appear {
  from {
    opacity: 0;
  }
}
.tools {
  position: absolute;
  inset: 0 0 auto;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding: clamp(10px, 2vh, 24px) clamp(14px, 2.5vw, 40px);
  pointer-events: none;
}
.home,
.cluster {
  display: flex;
  pointer-events: auto;
  align-items: center;
  border-radius: 30px;
  border: 1px solid #ffffff38;
  background: #08162dcc;
  backdrop-filter: blur(20px);
  box-shadow:
    0 5px 18px #02091d24,
    inset 0 1px 0 #ffffff0e;
  height: 42px;
  color: white;
}
.home {
  font-size: 14px;
  padding: 0 18px 0 14px;
}
.cluster {
  padding: 0 3px;
}
.cluster button {
  border-radius: 50%;
  width: 36px;
  height: 36px;
  position: relative;
}
.cluster button + button {
  margin-left: 4px;
}
.cluster button::after {
  content: attr(aria-label);
  position: absolute;
  top: calc(100% + 12px);
  white-space: nowrap;
  right: 0;
  padding: 6px 10px;
  font-size: 12px;
  background: #0a152a;
  border-radius: 8px;
  pointer-events: none;
  color: white;
  opacity: 0;
}
.cluster button:is(:hover, :focus-visible)::after {
  opacity: 1;
  transition: 0.12s 0.35s;
}
.cluster button[aria-pressed='true'] svg {
  color: #ff7693;
  fill: currentColor;
}
.tools button {
  transition:
    background 0.18s,
    transform 0.18s;
}
.tools button:hover {
  background: #40506d;
  color: #fff;
}
.tools button:active {
  transform: scale(0.94);
}
.tools.expanded {
  bottom: 0;
  pointer-events: auto;
  justify-content: center;
  gap: 10px;
  background: linear-gradient(#03091de8, transparent 140px);
}
.reveal-enter-active {
  transition:
    opacity 0.16s,
    transform 0.16s;
}
.reveal-enter-from {
  opacity: 0;
  transform: translateY(-10px);
}
.player dialog {
  border-radius: 24px;
  background: #142039;
  border: 1px solid #98bafb40;
  color: white;
  padding: 28px;
  width: min(91vw, 360px);
  text-align: center;
  box-shadow: 0 18px 75px #02081a88;
}
.player dialog::backdrop {
  background: #0009198c;
  backdrop-filter: blur(6px);
}
.player dialog > svg {
  width: 28px;
  height: 28px;
  color: #ffcb80;
}
.player h2 {
  font-size: 21px;
  margin: 10px 0;
}
.player dialog p {
  font-size: 14px;
  color: #c6d2e6;
}
.player dialog div {
  display: flex;
  gap: 10px;
  margin-top: 24px;
}
.player dialog button {
  flex: 1;
  background: #304059;
  border-radius: 12px;
  height: 44px;
}
.player dialog button + button {
  background: #ffd072;
  color: #251616;
}
.player dialog button:hover {
  filter: brightness(1.14);
  color: inherit;
}
.player dialog button + button:hover {
  color: #251616;
}
.player > p {
  position: absolute;
  bottom: 10%;
  left: 50%;
  transform: translateX(-50%);
  background: #142039;
  padding: 12px;
  border-radius: 12px;
}
@media (prefers-reduced-motion: reduce) {
  .reveal-enter-active,
  .opening {
    transition: none;
    animation: none;
  }
}
</style>
