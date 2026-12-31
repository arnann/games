import { ref, onUnmounted } from 'vue'
import type { gameStorage } from '@shared/storage'
import type { Event } from '../shared/rules'
export function useSound(save: ReturnType<typeof gameStorage>) {
  const mute = ref(save.read<boolean>('muted', false) === true)
  let ctx: AudioContext | undefined
  function stop() {
    void ctx?.close()
    ctx = undefined
  }
  function play(kind: Event['kind']) {
    if (mute.value || !navigator.userActivation?.hasBeenActive || !window.AudioContext) return
    const ac = (ctx ??= new AudioContext())
    const [a, b, d] = {
      cast: [490, 125, 0.13],
      hook: [120, 790, 0.13],
      dash: [150, 590, 0.16],
      escape: [390, 1100, 0.21],
      sink: [330, 48, 0.4],
    }[kind]
    const tone = ac.createOscillator(),
      gain = ac.createGain(),
      t = ac.currentTime
    tone.type = kind === 'hook' ? 'triangle' : 'sine'
    tone.frequency.setValueAtTime(a, t)
    tone.frequency.exponentialRampToValueAtTime(b, t + d)
    gain.gain.setValueAtTime(0.075, t)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + d)
    tone.connect(gain).connect(ac.destination)
    tone.start(t)
    tone.stop(t + d)
  }
  function toggle() {
    mute.value = !mute.value
    save.write('muted', mute.value)
    if (mute.value) stop()
    else play('hook')
  }
  window.addEventListener('pagehide', stop)
  onUnmounted(() => {
    window.removeEventListener('pagehide', stop)
    stop()
  })
  return { mute, play, toggle, stop }
}
