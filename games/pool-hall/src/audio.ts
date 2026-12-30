import { onUnmounted, ref } from 'vue'
import { gameStorage } from '@shared/storage'
import game from '../game.json'

export function tableAudio() {
  const save = gameStorage(game.id)
  const muted = ref(save.read<boolean>('muted', false) === true)
  let ctx: AudioContext | undefined
  function enable() {
    if (muted.value || !window.AudioContext) return
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
  }
  function toggle() {
    muted.value = !muted.value
    save.write('muted', muted.value)
    if (muted.value) void ctx?.suspend()
    else enable()
  }
  function play(kind: string, level: number) {
    if (!ctx || muted.value || ctx.state !== 'running') return
    const now = ctx.currentTime
    const bass = kind === 'pocket'
    const pitch = bass ? 195 : kind === 'cue' ? 760 : 1340
    for (const harmonic of [1, 1.61, 2.37]) {
      const wave = ctx.createOscillator(),
        gain = ctx.createGain()
      const time = (bass ? 0.16 : 0.055) / harmonic
      wave.frequency.setValueAtTime(pitch * harmonic, now)
      wave.frequency.exponentialRampToValueAtTime(pitch * harmonic * 0.52, now + time)
      gain.gain.setValueAtTime((0.018 + level * 0.067) / harmonic, now)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + time)
      wave.connect(gain)
      gain.connect(ctx.destination)
      wave.start(now)
      wave.stop(now + time)
    }
  }
  function close() {
    window.removeEventListener('pagehide', close)
    void ctx?.close()
    ctx = undefined
  }
  window.addEventListener('pagehide', close)
  onUnmounted(close)
  return { muted, toggle, enable, play }
}
