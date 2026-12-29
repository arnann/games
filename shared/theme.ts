import { gameStorage } from './storage'

const prefs = gameStorage('_portal')
function apply(dark: boolean) {
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light'
}
function receive(event: MessageEvent) {
  if (event.origin !== location.origin || event.source !== window.parent) return
  if (event.data?.type === 'games:theme' && typeof event.data.dark === 'boolean')
    apply(event.data.dark)
}
function sync() {
  apply(prefs.read('dark', false))
}
sync()
if (window.parent === window) window.addEventListener('storage', sync)
else window.addEventListener('message', receive)
function dispose() {
  window.removeEventListener('message', receive)
  window.removeEventListener('storage', sync)
}
window.addEventListener('pagehide', (event) => {
  if (!event.persisted) dispose()
})
if (import.meta.hot) import.meta.hot.dispose(dispose)
