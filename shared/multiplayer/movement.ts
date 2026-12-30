import { onUnmounted, watch } from 'vue'

// 对局只传方向和一次性操作。定期刷新方向，断线时由规则层自动松键。
export function useMovement(
  props: { locked: boolean; act: (data: unknown) => void },
  actions: Record<string, string>,
) {
  const codes: Record<string, number> = {
    KeyW: 1,
    ArrowUp: 1,
    KeyD: 2,
    ArrowRight: 2,
    KeyS: 3,
    ArrowDown: 3,
    KeyA: 4,
    ArrowLeft: 4,
  }
  const held = new Set<string>()
  let timer = 0
  function send(action = '') {
    const dir = codes[[...held].at(-1) ?? ''] ?? 0
    props.act({ dir, action })
  }
  function reset() {
    clearInterval(timer)
    held.clear()
    if (!props.locked) send()
  }
  function keys(e: KeyboardEvent) {
    const move = codes[e.code],
      action = actions[e.code]
    if (!move && !action) return
    if (e.type === 'keyup') {
      if (held.delete(e.code)) {
        if (!held.size) clearInterval(timer)
        send()
      }
      return
    }
    if (
      props.locked ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      (e.target instanceof HTMLElement &&
        e.target.closest('input,textarea,select,[contenteditable]'))
    )
      return
    e.preventDefault()
    if (e.repeat) return
    if (move) {
      if (!held.size) timer = window.setInterval(() => send(), 140)
      held.add(e.code)
    }
    send(action)
  }
  watch(() => props.locked, reset)
  onUnmounted(() => clearInterval(timer))
  return { keys, reset }
}
