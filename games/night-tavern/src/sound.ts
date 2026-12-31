import { onUnmounted, ref, watch } from 'vue'
import { gameStorage } from '@shared/storage'
import game from '../game.json'

export function useTableSound() {
  const save = gameStorage(game.id)
  const muted = ref(save.read<boolean>('muted', false) === true)
  let context: AudioContext | undefined
  let noise: AudioBuffer | undefined
  function close() {
    void context?.close()
    context = undefined
    noise = undefined
  }
  function sound(effect: 'place' | 'deal' | 'select' | 'spin' | 'hit' | 'safe') {
    if (muted.value || !window.AudioContext || !navigator.userActivation?.hasBeenActive) return
    const ctx = (context ??= new AudioContext())
    if (ctx.state === 'suspended') void ctx.resume()
    if (!noise) {
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
      const data = noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    }
    // 短噪声经过滤波，分别模拟纸张摩擦、机械卡扣和低频冲击。
    function stroke(delay: number, hz: number, duration: number, volume: number) {
      const at = ctx.currentTime + delay
      const src = ctx.createBufferSource(),
        filter = ctx.createBiquadFilter(),
        gain = ctx.createGain()
      src.buffer = noise!
      filter.type = 'bandpass'
      filter.frequency.value = hz
      gain.gain.setValueAtTime(volume, at)
      gain.gain.exponentialRampToValueAtTime(0.0001, at + duration)
      src.connect(filter).connect(gain).connect(ctx.destination)
      src.start(at, 0, duration)
    }
    if (effect === 'spin')
      for (let i = 0; i < 7; i++) stroke(0.034 * i + 0.018 * i * i, 1800 - i * 125, 0.1, 0.21)
    if (effect === 'hit') {
      stroke(0, 1900, 0.18, 0.32)
      stroke(0, 140, 0.85, 1.25)
    }
    if (effect === 'safe') {
      stroke(0, 2120, 0.14, 0.32)
      stroke(0.082, 860, 0.11, 0.19)
    }
    if (effect === 'place') {
      stroke(0, 340, 0.23, 0.45)
      stroke(0.02, 3400, 0.15, 0.08)
    }
    if (effect === 'select') stroke(0, 2850, 0.14, 0.075)
    if (effect === 'deal') for (let i = 0; i < 5; i++) stroke(i * 0.09, 2600, 0.18, 0.093)
  }
  function toggleSound() {
    muted.value = !muted.value
    save.write('muted', muted.value)
    if (!muted.value) sound('select')
  }
  watch(muted, close, { flush: 'sync' })
  function hide(event: PageTransitionEvent) {
    if (!event.persisted) close()
  }
  window.addEventListener('pagehide', hide)
  onUnmounted(() => {
    window.removeEventListener('pagehide', hide)
    close()
  })
  return { muted, toggleSound, sound }
}
