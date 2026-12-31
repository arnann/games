<script setup lang="ts">
import type { State } from '../shared/rules'
defineProps<{
  index: number
  seat: State['seats'][number]
  active: boolean
  looking: number
  play: boolean
}>()
const coats = ['#386563', '#71323e', '#4b4363', '#294553']
const skins = ['#857c78', '#39313e', '#a3613d', '#333f54']
</script>
<template>
  <svg
    viewBox="0 0 260 244"
    class="portrait"
    aria-hidden="true"
    :style="{ '--coat': coats[index], '--fur': skins[index] }"
  >
    <defs>
      <linearGradient :id="'suit' + index" x2=".8" y2=".6">
        <stop stop-color="#dea86b" />
        <stop offset=".18" :stop-color="coats[index]" />
        <stop offset="1" stop-color="#15121f" />
      </linearGradient>
      <radialGradient :id="'fur' + index" cx=".34" cy=".18" r=".85">
        <stop stop-color="#ffd083" />
        <stop offset=".3" :stop-color="skins[index]" />
        <stop offset="1" stop-color="#19141e" />
      </radialGradient>
    </defs>
    <ellipse cx="130" cy="227" rx="126" ry="15" fill="#0a1116" opacity=".68" />
    <g class="body-art">
      <path
        d="M7 220Q10 176 44 154L98 128H162L216 154Q250 176 253 220Q130 250 7 220Z"
        :fill="'url(#suit' + index + ')'"
        stroke="#20121a"
        stroke-width="5"
      />
      <path
        d="M67 143L128 225 57 175 73 169 44 154Z M193 143L132 225 203 175 187 169 216 154Z"
        fill="var(--coat)"
        stroke="#d39b57"
        stroke-width="2"
      />
      <path d="M85 135L130 216 175 135Z" fill="#e2b67f" />
      <path
        d="M106 149L128 157 154 149 157 172 130 164 104 172Z"
        fill="#5e2030"
        stroke="#281327"
        stroke-width="3"
      />
      <circle cx="130" cy="161" r="6" fill="#f3c880" />
      <g class="head">
        <!-- 掌柜的尖耳和胡须 -->
        <g v-if="index === 1">
          <path
            d="M62 91L53 17 103 42Q130 36 157 42L207 17 198 91 209 117 193 114Q130 187 67 114L51 117Z"
            :fill="'url(#fur' + index + ')'"
            stroke="#1a111a"
            stroke-width="5"
          />
          <path d="M66 76L59 27 92 45 78 46Z M194 76L201 27 168 45 182 46Z" fill="#b76b55" />
          <path
            d="M89 110Q111 106 130 118Q149 106 171 110Q160 141 130 151Q100 141 89 110"
            fill="#74605a"
          />
          <path d="M119 113H141L130 123Z" fill="#faad7f" />
          <path
            d="M130 122L130 128Q137 134 150 125 M130 128Q118 134 110 125"
            fill="none"
            stroke="#190f18"
            stroke-width="3"
          />
          <path
            d="M101 116L36 104M105 124L44 131 M159 116L224 104M155 124L216 131"
            stroke="#f1c994"
            stroke-width="2"
          />
          <path d="M111 44L119 69 124 43 M135 43L141 69 147 43" fill="#231e2c" />
        </g>
        <!-- 金框眼镜的夜枭 -->
        <g v-else-if="index === 2">
          <path
            d="M60 79L44 28 96 48Q130 31 165 48L215 28 200 82Q217 138 130 159Q43 138 60 79Z"
            :fill="'url(#fur' + index + ')'"
            stroke="#271721"
            stroke-width="5"
          />
          <path
            d="M130 143Q56 139 68 71Q102 50 130 88Q158 50 192 71Q204 139 130 143"
            fill="#e6b478"
          />
          <path d="M55 49L123 75 130 95 137 75 205 49 182 71 130 105 78 71Z" fill="#ffd791" />
          <path
            d="M116 109L130 98 144 109 130 137Z"
            fill="#d88129"
            stroke="#4d2922"
            stroke-width="3"
          />
          <g v-for="x in [97, 163]" :key="x">
            <circle :cx="x" cy="94" r="30" fill="#32222a" stroke="#e4a44c" stroke-width="5" />
            <circle :cx="x" cy="94" r="27" fill="none" stroke="#ffdf91" stroke-width="2" />
          </g>
        </g>
        <!-- 戴铜扣便帽的乌鸦 -->
        <g v-else-if="index === 3">
          <path
            d="M61 91Q60 35 136 35Q190 32 199 96L212 136 185 126 177 145 131 160 72 127 48 138Z"
            :fill="'url(#fur' + index + ')'"
            stroke="#16121b"
            stroke-width="5"
          />
          <path
            d="M115 102L143 102 178 119 130 149 86 119Z"
            fill="#ba6827"
            stroke="#261723"
            stroke-width="4"
          />
          <path d="M130 93L172 117 130 129 88 117Z" fill="#f7ba57" />
          <path d="M130 93V129L88 117Z" fill="#ffde8a" />
          <path
            d="M61 71Q56 22 139 18Q201 16 204 64Q132 48 61 71"
            fill="#643332"
            stroke="#1d1018"
            stroke-width="5"
          />
          <path
            d="M50 73Q120 38 206 60Q204 70 183 76Q118 63 50 79Z"
            fill="#301e2c"
            stroke="#be844a"
            stroke-width="3"
          />
          <circle cx="140" cy="44" r="11" fill="#dfa555" stroke="#402123" stroke-width="4" />
        </g>
        <g v-else>
          <circle
            v-for="x in [77, 183]"
            :key="x"
            :cx="x"
            cy="53"
            r="29"
            fill="#493845"
            stroke="#ddaa75"
            stroke-width="6"
          />
          <path
            d="M49 105Q60 29 130 29Q200 29 211 105L197 102 204 126 130 161 56 126 63 102Z"
            :fill="'url(#fur' + index + ')'"
            stroke="#231721"
            stroke-width="5"
          />
          <path d="M57 76L109 78 130 117 151 78 203 76 165 122 131 132 95 122Z" fill="#1c1b23" />
          <path d="M118 34L142 34 136 94 162 122 130 148 98 122 124 94Z" fill="#dfbd91" />
          <ellipse cx="130" cy="119" rx="16" ry="10" fill="#251921" />
        </g>
        <g v-for="x in [97, 163]" :key="x" :transform="'translate(' + x + ' 93)'">
          <g class="eyes">
            <path
              :d="
                index === 2 ? 'M-20 0 Q0 -25 20 0 Q0 23 -20 0' : 'M-21 -6 Q-6 -9 20 0 Q-3 21 -21 -6'
              "
              :transform="x === 163 ? 'scale(-1 1)' : ''"
              :fill="active ? '#ffec86' : '#ebba75'"
            />
            <ellipse :cx="looking * 5" cy="1" :rx="index === 1 ? 3.5 : 6" ry="8" fill="#140e17" />
            <circle :cx="looking * 5 + 2" cy="-2" r="2" fill="white" />
          </g>
        </g>
      </g>
      <g class="paws" :class="{ toss: play }">
        <g
          v-for="n in seat.count"
          :key="n"
          :transform="'rotate(' + (n - (seat.count + 1) / 2) * 13 + ' 130 245)'"
        >
          <rect
            x="108"
            y="172"
            width="44"
            height="61"
            rx="4"
            fill="#562234"
            stroke="#f4d6a2"
            stroke-width="2"
          />
          <rect x="112" y="176" width="36" height="53" rx="2" stroke="#ca945d" fill="none" />
          <path d="M130 184L142 201 130 218 118 201Z" stroke="#cf995f" fill="#42192b" />
          <path d="M130 193L135 201 130 209 125 201Z" fill="#ecc785" />
        </g>
        <g
          v-for="side in [0, 1]"
          :key="side"
          :transform="side ? 'translate(260 0) scale(-1 1)' : ''"
        >
          <path d="M12 214L53 195 74 227 25 228Z" fill="var(--coat)" />
          <path
            d="M50 199Q47 183 65 187L91 202Q104 205 99 219Q101 236 71 232Q48 227 50 199Z"
            fill="var(--fur)"
            stroke="#170f19"
            stroke-width="4"
          />
          <path d="M54 197Q56 185 70 193L91 203" fill="none" stroke="#e3ac78" stroke-width="3" />
          <path d="M66 228L61 216 M78 231L75 217" fill="none" stroke="#170f19" stroke-width="3" />
        </g>
      </g>
    </g>
  </svg>
</template>
<style scoped>
.head,
.paws,
.eyes {
  transform-box: fill-box;
  transform-origin: center bottom;
}
.head {
  transition: transform 0.45s;
}
.acting .head {
  transform: translateY(5px) rotate(-4deg);
}
.eyes {
  transform-origin: center;
  animation: blink 5.3s var(--delay) infinite;
}
.paws {
  transition: transform 0.45s;
}
.acting .paws {
  transform: translateY(-11px);
}
.toss {
  animation: toss 0.52s ease-out;
}
@keyframes blink {
  0%,
  50%,
  54%,
  100% {
    transform: scaleY(1);
  }
  52% {
    transform: scaleY(0.06);
  }
}
@keyframes toss {
  35% {
    transform: translateY(11px) scale(1.08);
  }
}
</style>
