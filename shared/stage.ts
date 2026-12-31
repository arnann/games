import { watch, onUnmounted } from 'vue'

export type Stage = 'home' | 'waiting' | 'playing' | 'finished'
export const embedded = window.parent !== window
export function openTools() {
  if (embedded) window.parent.postMessage({ type: 'games:tools' }, location.origin)
}

// 只通知大厅当前界面阶段，保留玩家和房间数据在游戏内。
export function useStage(stage: () => Stage, leave: () => void) {
  if (!embedded) return
  watch(
    stage,
    (value) => {
      window.parent.postMessage({ type: 'games:stage', stage: value }, location.origin)
    },
    { immediate: true },
  )
  function receive(e: MessageEvent) {
    if (
      e.source === window.parent &&
      e.origin === location.origin &&
      e.data?.type === 'games:leave'
    ) {
      if (stage() === 'home')
        window.parent.postMessage({ type: 'games:stage', stage: 'home' }, location.origin)
      else leave()
    }
  }
  window.addEventListener('message', receive)
  onUnmounted(() => window.removeEventListener('message', receive))
}
