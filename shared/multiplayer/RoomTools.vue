<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import type { Room } from './protocol'
import type { roomClient } from './client'
const props = defineProps<{
  leftInLobby?: boolean
  room: Room<unknown>
  me: string
  client: Pick<ReturnType<typeof roomClient>, 'chat' | 'send'>
}>()
const emit = defineEmits<{ renamed: [name: string] }>()
const dockLeft = ref(!!props.leftInLobby && props.room.phase === 'waiting')
watch(
  () => props.room.phase,
  (phase) => {
    if (phase === 'playing') open.value = false
    if (phase === 'waiting') dockLeft.value = !!props.leftInLobby
  },
)
const open = ref(false),
  editing = ref(false),
  pending = ref(false)
const draft = ref(''),
  nick = ref(''),
  error = ref(''),
  seen = ref(0)
const log = ref<HTMLElement>()
const name = computed(() => props.room.players.find((p) => p.id === props.me)?.name)
const lines = props.client.chat
const unread = computed(
  () => lines.value.filter((l) => l.seq > seen.value && l.id !== props.me).length,
)
watch(
  name,
  (n) => {
    if (n) emit('renamed', n)
  },
  { immediate: true },
)
watch(
  () => props.room.social?.canRename,
  () => {
    editing.value = false
    error.value = ''
  },
)
watch([open, lines], async () => {
  if (!open.value) return
  seen.value = lines.value.at(-1)?.seq ?? 0
  await nextTick()
  if (log.value) log.value.scrollTop = log.value.scrollHeight
})
function editName(enabled: boolean) {
  nick.value = name.value ?? ''
  editing.value = enabled
  error.value = ''
}
function submit(rename: boolean) {
  const field = rename ? nick : draft
  if (!field.value.trim() || pending.value) return
  pending.value = true
  error.value = ''
  props.client.send(rename ? 'rename' : 'chat', field.value, (message) => {
    pending.value = false
    if (message) error.value = message
    else if (rename) editing.value = false
    else draft.value = ''
  })
}
</script>
<template>
  <Teleport to="body">
    <aside
      class="room-tools"
      :class="{ left: open && dockLeft }"
      @keydown.stop
      @keydown.esc="open = false"
    >
      <section v-if="open" aria-label="房间聊天">
        <div class="line">
          <strong>房间聊天 · {{ room.code }}</strong
          ><button @click="dockLeft = !dockLeft">{{ dockLeft ? '移到右侧' : '移到左侧' }}</button
          ><button aria-label="关闭聊天" @click="open = false">✕</button>
        </div>
        <form v-if="editing" @submit.prevent="submit(true)">
          <input v-model="nick" aria-label="新昵称" maxlength="12" autocomplete="off" />
          <button :disabled="pending || !nick.trim()">保存</button
          ><button type="button" @click="editName(false)">取消</button>
        </form>
        <div class="line" v-else>
          <b>{{ name }}</b><button v-if="room.social?.canRename" @click="editName(true)">
            修改昵称</button
          ><small v-else>准备室可改名</small>
        </div>
        <div class="log" role="log" ref="log">
          <small v-if="!lines.length">仅本房间可见，最多保留最近 40 条。</small>
          <p v-for="line in lines" :key="line.seq">
            <small v-if="line.renamed">{{ line.name }} 改名为 {{ line.text }}</small>
            <template v-else
              ><b :class="{ self: line.id === me }">{{ line.name }}</b> {{ line.text }}</template
            >
          </p>
        </div>
        <small v-if="error" role="alert">{{ error }}</small>
        <small v-if="room.social?.chatLock">{{ room.social.chatLock }}</small>
        <form v-else @submit.prevent="submit(false)">
          <input
            v-model="draft"
            aria-label="消息"
            maxlength="160"
            placeholder="输入消息，回车发送"
            :readonly="pending"
            autocomplete="off"
          />
          <button :disabled="pending || !draft.trim()">发送</button>
        </form>
      </section>
      <button v-else class="toggle" @click="open = true" title="房间聊天与修改昵称">
        <svg
          width="17"
          height="17"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          stroke-width="1.6"
        >
          <path
            d="M3 2H17Q19 2 19 4V13Q19 15 17 15H9L4 18V15H3Q1 15 1 13V4Q1 2 3 2ZM5 7H15M5 10H12"
          />
        </svg>
        聊天<span v-if="room.phase === 'waiting'"> / 改名</span><i v-if="unread">{{ unread }}</i>
      </button>
    </aside>
  </Teleport>
</template>
<style scoped>
.room-tools {
  position: fixed;
  right: 12px;
  bottom: 12px;
  z-index: 1000;
  color: #f8fafc;
  font:
    14px/1.5 'Microsoft YaHei',
    sans-serif;
  text-align: left;
}
.room-tools.left {
  right: auto;
  left: 12px;
}
.room-tools * {
  box-sizing: border-box;
}
.room-tools section,
.room-tools .toggle {
  background: #132238f7;
  border: 1px solid #556b87;
  border-radius: 16px;
  box-shadow: 0 6px 24px #0004;
}
.room-tools section {
  display: grid;
  gap: 10px;
  width: min(320px, calc(100vw - 24px));
  padding: 14px;
  max-height: calc(100dvh - 24px);
  overflow: auto;
}
.room-tools button,
.room-tools input {
  margin: 0;
  border: 0;
  width: auto;
  min-height: 0;
  height: auto;
  box-shadow: none;
  background: #314867;
  font: inherit;
  color: inherit;
  cursor: pointer;
  border-radius: 8px;
  padding: 6px 10px;
  white-space: nowrap;
}
.room-tools .toggle {
  display: flex;
  align-items: center;
  padding: 8px 13px;
  gap: 4px;
  border-radius: 24px;
}
.room-tools button:hover:enabled {
  background: #40628d;
}
.room-tools button:disabled {
  opacity: 0.65;
}
.room-tools input {
  background: #09162a;
  min-width: 0;
  flex: 1;
  cursor: text;
}
.room-tools i {
  font: bold 12px/20px sans-serif;
  min-width: 20px;
  background: #df455b;
  border-radius: 12px;
}
.room-tools form,
.room-tools .line {
  display: flex;
  align-items: center;
  gap: 6px;
  justify-content: space-between;
}
.room-tools .log {
  height: min(225px, 38dvh);
  overflow: auto;
  background: #0b192c;
  border-radius: 10px;
  padding: 10px;
  overscroll-behavior: contain;
}
.room-tools p {
  margin: 0 0 8px;
  font: inherit;
  color: inherit;
}
.room-tools p,
.room-tools b {
  overflow-wrap: anywhere;
}
.room-tools b {
  color: #96ceff;
}
.room-tools small {
  font-size: 12px;
  color: #bfcee2;
}
.room-tools .self {
  color: #70ebcd;
}
.room-tools [role='alert'] {
  color: #ffb69e;
}
</style>
