<script setup lang="ts">
import { ref } from 'vue'
import Icon from '../GameIcon.vue'
import { embedded, openTools } from '../stage'
defineProps<{ canPause?: boolean; toolsOnly?: boolean; drawing?: boolean; corner?: boolean }>()
defineEmits<{ pause: []; leave: [] }>()
const dialog = ref<HTMLDialogElement>()
</script>
<template>
  <button
    v-if="canPause"
    class="match-action"
    aria-label="暂停"
    title="暂停游戏"
    @click="$emit('pause')"
  >
    <Icon name="pause" />暂停<kbd>P</kbd>
  </button>
  <button v-else-if="!toolsOnly" class="match-action" @click="dialog?.showModal()">
    <Icon name="exit" />退出
  </button>
  <button
    v-if="embedded"
    class="match-action menu"
    :class="{ corner }"
    title="大厅工具"
    aria-label="大厅工具"
    @click="openTools"
  >
    <Icon name="more" />
  </button>
  <Teleport v-if="!toolsOnly && !canPause" to="body">
    <dialog ref="dialog" class="leave-match" @keydown.stop>
      <h2>{{ drawing ? '关闭画板？' : '退出对局？' }}</h2>
      <p>{{ drawing ? '请先保存需要保留的画作。' : '退出将放弃本局，其他玩家可以继续游戏。' }}</p>
      <button @click="dialog?.close()">取消</button
      ><button @click="$emit('leave')">确认退出</button>
    </dialog>
  </Teleport>
</template>
<style scoped>
button.match-action {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border-radius: 18px;
  height: 34px;
  width: auto;
  margin: 0;
  padding: 0 13px 0 10px;
  border: 1px solid color-mix(in srgb, currentColor 18%, transparent);
  background: color-mix(in srgb, currentColor 8%, transparent);
  font:
    700 14px/1 system-ui,
    'Microsoft YaHei',
    sans-serif;
  box-shadow: inset 0 1px #ffffff0f;
  color: inherit;
  cursor: pointer;
  transition:
    background 0.16s,
    transform 0.16s;
}
button.match-action:hover {
  background: color-mix(in srgb, currentColor 18%, transparent);
}
button.match-action:active {
  transform: scale(0.94);
}
button.menu {
  width: 34px;
  padding: 0;
}
.match-action svg {
  width: 16px;
  height: 16px;
}
button.menu.corner {
  position: absolute;
  right: 18px;
  top: 14px;
  background: #08162dcc;
  color: #fff;
  border-color: #ffffff38;
}
.menu svg {
  width: 20px;
  height: 20px;
}
kbd {
  font: 600 11px/16px system-ui;
  border-radius: 4px;
  box-shadow: 0 0 0 1px currentColor;
  opacity: 0.65;
  width: 16px;
  margin-left: 3px;
}
.leave-match {
  width: min(340px, 92vw);
  background: #122137;
  color: #fff;
  border: 1px solid #ffffff33;
  box-shadow: 0 24px 80px #0006;
  border-radius: 24px;
  padding: 26px;
  text-align: center;
}
.leave-match::backdrop {
  background: #021024aa;
  backdrop-filter: blur(5px);
}
.leave-match h2 {
  margin: 0;
  font-size: 21px;
}
.leave-match p {
  color: #c2d4ea;
  font-size: 14px;
  margin: 14px 0 22px;
}
.leave-match button {
  display: inline-block;
  width: 45%;
  font: bold 15px system-ui;
  padding: 10px 0;
  border: none;
  background: #30405c;
  color: white;
  cursor: pointer;
  border-radius: 10px;
}
.leave-match button + button {
  margin-left: 4%;
  background: #ffc95e;
  color: #261a16;
}
@media (max-width: 950px) {
  kbd {
    display: none;
  }
}
</style>
