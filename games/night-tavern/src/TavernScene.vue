<script setup lang="ts">
const glass = ['#82783d', '#4a6865', '#974c32', '#515e4c', '#874639', '#627763']
</script>
<template>
  <svg v-once class="room-art" viewBox="0 0 1200 720" aria-hidden="true">
    <defs>
      <linearGradient id="panel" x2="0" y2="1">
        <stop stop-color="#100d18" />
        <stop offset=".55" stop-color="#4a2220" />
        <stop offset="1" stop-color="#180e1a" />
      </linearGradient>
      <linearGradient id="alcove" x2="0" y2="1">
        <stop stop-color="#1c1116" />
        <stop offset="1" stop-color="#a64c21" />
      </linearGradient>
      <linearGradient id="beam" x2="0" y2="1">
        <stop stop-color="#ffe297" stop-opacity=".22" />
        <stop offset="1" stop-color="#e58f38" stop-opacity="0" />
      </linearGradient>
      <radialGradient id="warm">
        <stop stop-color="#fff4b5" />
        <stop offset=".14" stop-color="#ffa03a" stop-opacity=".8" />
        <stop offset=".52" stop-color="#f56825" stop-opacity=".23" />
        <stop offset="1" stop-color="#f33b24" stop-opacity="0" />
      </radialGradient>
      <radialGradient id="rim" cx=".5" cy="0" r=".87">
        <stop stop-color="#f5ac58" />
        <stop offset=".56" stop-color="#7b351d" />
        <stop offset="1" stop-color="#351a18" />
      </radialGradient>
      <radialGradient id="felt" cx=".5" cy=".25" r=".64">
        <stop stop-color="#507b59" />
        <stop offset=".36" stop-color="#265b4a" />
        <stop offset=".77" stop-color="#143c34" />
        <stop offset="1" stop-color="#071f22" />
      </radialGradient>
      <pattern id="velvet" width="5" height="5" patternUnits="userSpaceOnUse">
        <path d="M0 0L5 5 M0 5L5 0" stroke="#ffecaa" stroke-width=".6" opacity=".15" />
        <path d="M0 2L4 2" stroke="#030817" opacity=".22" />
      </pattern>
      <pattern id="wallpaper" width="52" height="72" patternUnits="userSpaceOnUse">
        <path
          d="M0 36L26 0 52 36 26 72Z M26 22L34 36 26 50 18 36Z"
          fill="none"
          stroke="#cb8348"
          opacity=".22"
          stroke-width="1.4"
        />
      </pattern>
      <radialGradient id="vignette">
        <stop offset=".48" stop-color="#090617" stop-opacity="0" />
        <stop offset="1" stop-color="#090613" stop-opacity=".79" />
      </radialGradient>
      <g id="tumbler">
        <ellipse cy="7" rx="45" ry="11" fill="#0b1212" opacity=".52" />
        <path
          d="M-25 -58 L-19 0 Q0 10 19 0 L25 -58 Z"
          fill="#afcebb"
          fill-opacity=".18"
          stroke="#ffe6ae"
          stroke-opacity=".62"
          stroke-width="2"
        />
        <path d="M-21 -36 L-17 -5 Q0 2 17 -5 L21 -36Z" fill="#a54f13" />
        <ellipse cy="-36" rx="21" ry="6" fill="#fea83a" />
        <path
          d="M-17 -29L-8 -45 7 -37 -2 -21Z M-3 -26L3 -13 17 -20 13 -34Z"
          fill="#ffdea3"
          opacity=".55"
        />
        <ellipse cy="-58" rx="25" ry="7" fill="none" stroke="#ffefbd" stroke-width="2" />
        <path
          d="M-19 -50L-15 -12 M19 -51L17 -30 M-11 -3L9 -3"
          stroke="#fffcca"
          stroke-width="3"
          opacity=".7"
        />
      </g>
    </defs>
    <rect width="1200" height="720" fill="url(#panel)" />
    <rect width="1200" height="400" fill="url(#wallpaper)" />
    <g v-for="side in [0, 1]" :key="side" :transform="side ? 'translate(1200 0) scale(-1 1)' : ''">
      <rect
        x="52"
        y="-30"
        width="368"
        height="336"
        fill="#2b1214"
        stroke="#100e12"
        stroke-width="19"
      />
      <g v-for="row in 3" :key="row" :transform="'translate(62 ' + (row * 90 - 10) + ')'">
        <rect y="-82" width="348" height="82" fill="url(#alcove)" />
        <g
          v-for="i in 13"
          :key="i"
          :transform="
            'translate(' +
            (i * 26 - 10) +
            ' 0) scale(1 ' +
            (0.66 + ((row * 17 + i * i) % 7) * 0.06) +
            ')'
          "
        >
          <path
            d="M-9 0V-36Q-9 -42 -4 -46V-65H4V-46Q10 -42 10 -36V0Z"
            :fill="glass[(i * i + row * 3 + side + i) % 6]"
            stroke="#32191d"
            stroke-width="2"
          />
          <rect x="-8" y="-29" width="17" height="16" rx="2" fill="#f9c475" opacity=".54" />
          <path d="M-6 -10V-34 M-3 -49V-60" stroke="#ffd28a" stroke-width="2" opacity=".48" />
          <rect x="-5" y="-69" width="10" height="7" fill="#bd874d" />
        </g>
        <path d="M-6 0H354" stroke="#271414" stroke-width="13" />
        <path d="M-6 -6H354" stroke="#ac6334" stroke-width="3" />
      </g>
      <path d="M452 0V312 M473 0V312" stroke="#28131b" stroke-width="17" />
      <path d="M451 0V320 M470 0V320" stroke="#a36132" stroke-width="3" />
      <g transform="translate(339 0)">
        <path d="M0 0V98" stroke="#17111a" stroke-width="5" />
        <path d="M0 0V98" stroke="#976336" stroke-width="1" />
        <circle class="lamplight" cy="123" r="114" fill="url(#warm)" />
        <path
          d="M-14 101H14L21 140 0 153 -21 140Z"
          fill="#ffb849"
          stroke="#41241e"
          stroke-width="4"
        />
        <path d="M-6 101H6L9 139 0 147 -9 139Z" fill="#fff2ac" />
        <path
          d="M-26 104H26L6 85H-6Z M-19 141H19L0 160Z"
          fill="#311e21"
          stroke="#c1874e"
          stroke-width="2"
        />
        <path d="M-18 108L-130 285H130L18 108Z" fill="url(#beam)" />
      </g>
    </g>
    <path
      d="M480 271V119a120 120 0 0 1 240 0V271Z"
      fill="#351920"
      stroke="#8f482c"
      stroke-width="6"
    />
    <circle cx="600" cy="140" r="155" fill="url(#warm)" />
    <g class="clock-face" transform="translate(600 115)">
      <circle r="72" fill="#24151b" stroke="#b06b30" stroke-width="5" />
      <circle r="62" fill="#e7ae62" stroke="#ffda8d" stroke-width="3" />
      <path
        v-for="n in 12"
        :key="n"
        d="M0 -48 V-57"
        stroke="#532b20"
        stroke-width="4"
        :transform="'rotate(' + n * 30 + ')'"
      />
      <path d="M-22 -24L0 0 22 -40" fill="none" stroke="#3c1b13" stroke-width="6" />
      <circle r="6" fill="#923618" />
    </g>
    <rect width="1200" height="450" fill="url(#vignette)" opacity=".65" />
    <ellipse cx="600" cy="549" rx="720" ry="335" fill="#291212" stroke="#110d13" stroke-width="9" />
    <ellipse
      cx="600"
      cy="532"
      rx="711"
      ry="318"
      fill="url(#rim)"
      stroke="#6d3922"
      stroke-width="4"
    />
    <ellipse
      v-for="n in 6"
      :key="n"
      cx="600"
      cy="532"
      :rx="716 - n * 9"
      :ry="318 - n * 4.5"
      fill="none"
      stroke="#381214"
      stroke-opacity=".33"
      :stroke-width="(n % 3) + 1"
    />
    <ellipse
      cx="600"
      cy="532"
      rx="668"
      ry="292"
      fill="url(#felt)"
      stroke="#1d120f"
      stroke-width="9"
    />
    <ellipse
      cx="600"
      cy="532"
      rx="668"
      ry="292"
      fill="url(#velvet)"
      stroke="#c1934f"
      stroke-width="2"
    />
    <g fill="none" stroke="#ccad65" opacity=".53">
      <ellipse cx="600" cy="532" rx="638" ry="274" stroke-width="2" />
      <ellipse cx="600" cy="532" rx="627" ry="269" stroke-dasharray="4 6" />
      <ellipse cx="600" cy="425" rx="286" ry="123" stroke-width="1.7" />
      <ellipse cx="600" cy="425" rx="276" ry="118" />
      <path d="M270 425l20 -9 15 9 -15 9Z M930 425l-20 -9 -15 9 15 9Z" fill="#e7bc64" />
    </g>
    <use href="#tumbler" transform="translate(259 429) scale(.78)" />
    <use href="#tumbler" transform="translate(1010 452) rotate(6)" />
    <g
      v-for="(stack, i) in [
        [149, 462, 6],
        [199, 482, 3],
        [1083, 427, 4],
        [1047, 460, 2],
      ]"
      :key="i"
      :transform="'translate(' + stack[0] + ' ' + stack[1] + ')'"
    >
      <ellipse cy="5" rx="32" ry="11" fill="#071113" opacity=".6" />
      <g v-for="n in stack[2]" :key="n" :transform="'translate(0 ' + -5 * n + ')'">
        <ellipse
          rx="22"
          ry="10"
          :fill="i % 2 ? '#a44631' : '#302331'"
          stroke="#191122"
          stroke-width="2"
        />
        <ellipse
          rx="20"
          ry="8"
          fill="none"
          stroke="#dfbf84"
          stroke-width="3"
          stroke-dasharray="7 8"
        />
        <ellipse rx="12" ry="5" fill="none" stroke="#d3aa64" />
      </g>
    </g>
    <rect width="1200" height="720" fill="url(#vignette)" opacity=".64" />
  </svg>
</template>
