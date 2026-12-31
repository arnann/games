<script setup lang="ts">
const paths = {
  back: 'M20 12H4m7-7-7 7 7 7',
  next: 'M4 12h16m-7-7 7 7-7 7',
  sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  moon: 'M21 13a9 9 0 1 1-10-10 8 8 0 0 0 10 10Z',
  heart: 'M12 21 3 12C-2 5 7 0 12 6c5-6 14-1 9 6Z',
  expand: 'M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5',
  shrink: 'M9 4v5H4m16 0h-5V4M4 15h5v5m6 0v-5h5',
  more: 'M4 12a1 1 0 1 1 2 0 1 1 0 1 1-2 0m7 0a1 1 0 1 1 2 0 1 1 0 1 1-2 0m7 0a1 1 0 1 1 2 0 1 1 0 1 1-2 0',
  pause: 'M6 5h3v14H6zm9 0h3v14h-3z',
  play: 'M6 4v16l14-8z',
  exit: 'M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5',
  close: 'M5 5l14 14M5 19 19 5',
  check: 'M4 12l5 5L20 6',
  user: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21v-2c0-6 16-6 16 0v2',
  team: 'M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M2 20v-1c0-6 14-6 14 0v1M17 4a3.5 3.5 0 0 1 0 7m1 4q4 1 4 5',
  copy: 'M9 9h12v12H9zM4 15H3V3h12v1',
  dice: 'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2ZM8 8v.3m4 3.7v.3m4 3.7v.3',
  book: 'M12 6q-4-3-10-1v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
  add: 'M5 12h14M12 5v14',
  trophy: 'M6 3h12v5c0 9-12 9-12 0zM6 5H2q0 7 6 7m10-7h4q0 7-6 7m-4 3v5m-5 1h10',
  sound: 'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q6 7 0 14',
  mute: 'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6',
  anchor:
    'M15 5a3 3 0 1 1-6 0 3 3 0 0 1 6 0m-3 3v13M8 11h8M3 14q1 6 9 7 8-1 9-7M2 17l1-4 4 2m10 0 4-2 1 4',
  bolt: 'M14 2 4 14h7l-1 8 10-13h-7z',
  pad: 'M7 5h10c4 0 5 8 5 12 0 4-4 2-7-1H9c-3 3-7 5-7 1 0-4 1-12 5-12zM6 10h4m-2-2v4m7-1v.2m3-2.2v.2',
}
defineProps<{ name: keyof typeof paths }>()
</script>
<template>
  <svg
    class="game-icon"
    width="20"
    height="20"
    viewBox="0 0 24 24"
    aria-hidden="true"
    stroke="currentColor"
    :fill="name === 'pause' || name === 'play' ? 'currentColor' : 'none'"
    stroke-width="1.9"
    stroke-linejoin="round"
    stroke-linecap="round"
  >
    <path :d="paths[name]" />
  </svg>
</template>
