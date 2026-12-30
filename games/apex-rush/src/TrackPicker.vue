<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { modes } from '../shared/race'
import { levels, tracks } from '../shared/track'
import { themes } from './themes'

const props = defineProps<{ setting: number; disabled: boolean }>()
const emit = defineEmits<{ choose: [index: number] }>()
const courses = tracks.map((track, map) => ({
  ...track,
  map,
  tint: themes[track.theme].shore,
  base: themes[track.theme].base,
  color: ['#67f7bc', '#79dbff', '#ffc168', '#ff938e'][track.level],
  route: track.path
    .filter((_, i) => i % 8 === 0)
    .map((p) => Math.round(p.x) + ',' + Math.round(p.y))
    .join(' '),
}))
const sorted = [...courses].sort((a, b) => a.level - b.level)
const current = computed(() => courses[modes[props.setting].map])
const dialog = ref<HTMLDialogElement>()
const selected = ref(0)
const laps = ref(2)
function open() {
  selected.value = current.value.map
  laps.value = modes[props.setting].laps
  dialog.value!.showModal()
}
function apply() {
  if (!props.disabled)
    emit(
      'choose',
      modes.findIndex((m) => m.map === selected.value && m.laps === laps.value),
    )
  dialog.value!.close()
}
watch(
  () => props.disabled,
  () => dialog.value?.close(),
)
</script>
<template>
  <button class="course" :disabled="disabled" @click="open">
    <svg viewBox="-1480 -1080 2960 2160" aria-hidden="true" :style="{ background: current.base }">
      <polygon :points="current.route" fill="none" stroke="white" stroke-width="115" />
    </svg>
    <span
      ><b>{{ current.name }}</b
      ><small :style="{ color: current.color }"
        >{{ levels[current.level] }} · {{ modes[setting].laps }} 圈</small
      ></span
    >
    <strong>{{ disabled ? '房主选图' : '选择赛道 ›' }}</strong>
  </button>
  <dialog ref="dialog" aria-label="选择赛道" class="track-picker">
    <div class="row">
      <h2>选择赛道</h2>
      <button aria-label="关闭选图" class="close" @click="dialog?.close()">×</button>
    </div>
    <div class="maps">
      <button
        v-for="item in sorted"
        :key="item.map"
        :aria-pressed="item.map === selected"
        class="map-tile"
        :style="{ '--tint': item.tint, '--base': item.base }"
        @click="selected = item.map"
      >
        <svg viewBox="-1500 -1110 3000 2220" aria-hidden="true">
          <polygon
            :points="item.route"
            fill="none"
            :stroke="item.tint"
            stroke-width="215"
            opacity=".55"
          />
          <polygon :points="item.route" fill="none" stroke="#0d1b32" stroke-width="156" />
          <polygon :points="item.route" fill="none" stroke="#fff" stroke-width="76" />
          <path
            :d="'M 0 ' + (item.path[0].y - 147) + ' v294'"
            stroke="#dbff54"
            stroke-width="105"
          />
        </svg>
        <span class="row"
          ><b>{{ item.name }}</b
          ><small :style="{ color: item.color }">{{ levels[item.level] }}</small></span
        >
      </button>
    </div>
    <div class="map-note">
      <strong>{{ courses[selected].name }}</strong>{{ courses[selected].hint
      }}<span>{{ courses[selected].pads.length }} 处加速带</span>
    </div>
    <div class="row picker-footer">
      <b>圈数</b>
      <button v-for="n in 3" :key="n" :aria-pressed="laps === n" @click="laps = n">
        {{ n }} 圈
      </button>
      <button class="apply" @click="apply">确认选择</button>
    </div>
  </dialog>
</template>
<style scoped>
.course {
  display: flex;
  gap: 12px;
  align-items: center;
  text-align: left;
  padding: 8px 12px 8px 8px;
  background: #11223c;
  color: white;
  border: 1px solid #405779;
}
.course:disabled {
  opacity: 1;
}
.course svg {
  width: 60px;
  border-radius: 6px;
}
.course small {
  display: block;
  font-size: 12px;
}
.course strong {
  margin-left: auto;
  color: #deff65;
  font-size: 14px;
}
.track-picker {
  border: 1px solid #3e587d;
  border-radius: 20px;
  padding: 20px 24px;
  background: linear-gradient(140deg, #142a49, #091429 72%);
  color: #fff;
  width: min(92vw, 960px);
  max-height: 96dvh;
  box-shadow: 0 20px 80px #040c1aaa;
}
.track-picker::backdrop {
  background: #061121bc;
  backdrop-filter: blur(7px);
}
.track-picker h2 {
  font-size: 24px;
  font-style: italic;
}
.track-picker button {
  background: #172d49;
  border-color: #324966;
  font-size: 15px;
}
.track-picker .close {
  border: 0;
  font-size: 23px;
  line-height: 1;
  padding: 6px 10px;
}
.maps {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  margin: 15px 0;
}
.track-picker .map-tile {
  position: relative;
  overflow: hidden;
  padding: 0;
  background: #102139;
}
.map-tile svg {
  width: 100%;
  height: clamp(80px, 19vh, 145px);
  display: block;
  background:
    repeating-linear-gradient(-48deg, transparent 0 13px, #fff1 13px 14px),
    linear-gradient(145deg, var(--base), #11182ad9), var(--tint);
}
.map-tile .row {
  padding: 8px 12px;
}
.map-tile small {
  font-size: 13px;
}
.track-picker button[aria-pressed='true'] {
  border-color: #dbff54;
  background: #304752;
}
.map-tile[aria-pressed='true']:after {
  content: '✓';
  position: absolute;
  top: 7px;
  right: 7px;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: #dbff54;
  color: #081b35;
}
.map-note {
  display: flex;
  gap: 12px;
  align-items: center;
  color: #bfd1e5;
  font-size: 14px;
  border-bottom: 1px solid #314462;
  padding: 2px 0 14px;
}
.map-note span {
  margin-left: auto;
}
.map-note strong {
  color: #fff;
}
.picker-footer {
  justify-content: flex-start;
  margin-top: 14px;
}
.picker-footer b {
  margin-right: 8px;
  font-size: 14px;
}
.picker-footer button {
  padding: 7px 16px;
}
.picker-footer .apply {
  margin-left: auto;
  color: #101d35;
  background: #dbff54;
  border-color: #dbff54;
  padding-inline: 28px;
}
@media (max-width: 760px) {
  .maps {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .track-picker {
    padding: 14px;
  }
  .map-note {
    flex-wrap: wrap;
  }
  .picker-footer {
    flex-wrap: wrap;
  }
}
</style>
