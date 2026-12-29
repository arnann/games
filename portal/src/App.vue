<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { gameStorage } from '@shared/storage'

type Game = {
  id: string
  name: string
  category: string
  description: string
  tags: string[]
  entry: string
  cover: string
  status: string
  players: number
}
const prefs = gameStorage('_portal')
const dark = ref(prefs.read('dark', false))
const frame = ref<HTMLIFrameElement>()
function syncTheme() {
  frame.value?.contentWindow?.postMessage(
    { type: 'games:theme', dark: dark.value },
    location.origin,
  )
}
watch(dark, (value) => {
  prefs.write('dark', value)
  syncTheme()
})
const favorites = ref(prefs.read<string[]>('favorites', []))
const recent = ref(prefs.read<string[]>('recent', []))
const games = ref<Game[]>([])
const error = ref('')
const loading = ref(true)
const tabs = ['全部游戏', '我的收藏', '最近玩过'] as const
const tab = ref<(typeof tabs)[number]>(tabs[0])
const query = ref('')
const category = ref('')
const active = ref<Game>()
const player = ref<HTMLDialogElement>()
const dev = import.meta.env.DEV
const categoryNames: Record<string, string> = {
  casual: '休闲',
  arcade: '街机',
  puzzle: '益智',
  action: '动作',
  strategy: '策略',
  sports: '体育',
}
const categories = computed(() => [...new Set(games.value.map((game) => game.category))])
const filtered = computed(() => {
  const key = query.value.trim().toLowerCase()
  const result = games.value.filter(
    (game) =>
      (!category.value || game.category === category.value) &&
      [game.name, game.id, game.description, ...game.tags].some((text) =>
        text.toLowerCase().includes(key),
      ),
  )
  if (tab.value === '我的收藏') return result.filter((game) => favorites.value.includes(game.id))
  if (tab.value === '最近玩过') {
    const byId = new Map(result.map((game) => [game.id, game]))
    return recent.value.flatMap((id) => byId.get(id) ?? [])
  }
  return result
})
function clearFilters() {
  query.value = ''
  category.value = ''
}
function toggleFavorite(id: string) {
  favorites.value = favorites.value.includes(id)
    ? favorites.value.filter((v) => v !== id)
    : [...favorites.value, id]
  prefs.write('favorites', favorites.value)
}
function play(game: Game) {
  active.value = game
  player.value?.showModal()
  recent.value = [game.id, ...recent.value.filter((id) => id !== game.id)].slice(0, 30)
  prefs.write('recent', recent.value)
}
async function loadGames() {
  try {
    const response = await fetch('./catalog.json')
    const data = await response.json()
    if (!response.ok) throw new Error(data.error)
    games.value = data
  } catch (err) {
    error.value = dev && err instanceof Error ? err.message : '游戏列表加载失败，请刷新重试'
  } finally {
    loading.value = false
  }
}
void loadGames()
</script>

<template>
  <div class="page" :class="{ dark }">
    <header>
      <h1>
        <svg class="logo" viewBox="0 0 26 20" aria-hidden="true">
          <path
            fill="currentColor"
            d="M5 1h16v2h2v4h2v10h-2v2h-5v-2h-2v-2h-6v2H8v2H3v-2H1V7h2V3h2z"
          />
          <path fill="#8d71ff" d="M5 5h2V3h12v2h2v4h2v8h-4v-2h-2v-2H9v2H7v2H3V9h2z" />
          <path fill="white" d="M7 6h2v2h2v2H9v2H7v-2H5V8h2z" />
          <path fill="#ffe85e" d="M18 6h3v3h-3zM14 9h3v3h-3z" />
        </svg>
        像素游乐场
      </h1>
      <button
        class="theme"
        :aria-label="dark ? '切换到浅色模式' : '切换到深色模式'"
        @click="dark = !dark"
      >
        <svg v-if="!dark" viewBox="0 0 24 24">
          <path d="M21 13a9 9 0 0 1-10-10A9 9 0 1 0 21 13Z" />
        </svg>
        <svg v-else viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
        </svg>
      </button>
    </header>
    <main>
      <img class="banner" src="../assets/banner.webp" alt="Game Hub" />
      <div class="toolbar">
        <nav aria-label="游戏列表">
          <button v-for="item in tabs" :key="item" :aria-pressed="tab === item" @click="tab = item">
            <svg v-if="item === tabs[0]" viewBox="0 0 24 24">
              <path d="M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z" />
            </svg>
            <svg v-else-if="item === tabs[1]" viewBox="0 0 24 24">
              <path d="M12 21 3 12C-2 5 7 0 12 6c5-6 14-1 9 6Z" />
            </svg>
            <svg v-else viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 6v6l4 2" />
            </svg>
            {{ item }}
          </button>
        </nav>
        <div class="filters">
          <label>
            <svg viewBox="0 0 24 24">
              <circle cx="10" cy="10" r="7" />
              <path d="m15 15 6 6" />
            </svg>
            <input v-model="query" type="search" aria-label="搜索游戏" placeholder="搜索游戏" />
          </label>
          <select v-model="category" aria-label="游戏分类">
            <option value="">全部分类</option>
            <option v-for="item in categories" :key="item" :value="item">
              {{ categoryNames[item] ?? item }}
            </option>
          </select>
        </div>
      </div>
      <section v-if="filtered.length" class="grid">
        <article v-for="game in filtered" :key="game.id">
          <button class="card" @click="play(game)">
            <img :src="`./games/${game.id}/${game.cover}`" alt="" loading="lazy" />
            <strong>{{ game.name }}</strong>
            <span>{{ game.description }}</span>
            <small
              ><b>{{ categoryNames[game.category] ?? game.category }}</b>
              {{ game.players === 1 ? '单人' : '最多 ' + game.players + ' 人' }}
              <template v-if="game.tags.includes('局域网')"> · 局域网</template>
              <template v-if="dev && game.status !== 'released'">
                · {{ game.status }}</template
              ></small
            >
          </button>
          <button
            class="favorite"
            :aria-label="`收藏${game.name}`"
            :aria-pressed="favorites.includes(game.id)"
            @click="toggleFavorite(game.id)"
          >
            <svg viewBox="0 0 24 24"><path d="M12 21 3 12C-2 5 7 0 12 6c5-6 14-1 9 6Z" /></svg>
          </button>
        </article>
      </section>
      <section v-else class="empty" aria-live="polite">
        <img src="../assets/disk.png" alt="" width="92" height="88" />
        <h2 v-if="error || loading">{{ error || '正在加载游戏…' }}</h2>
        <template v-else-if="query || category">
          <h2>没找到匹配的游戏</h2>
          <button @click="clearFilters">清除筛选</button>
        </template>
        <template v-else-if="tab === tabs[1]"
          ><h2>还没有收藏</h2>
          <p>点击游戏封面上的爱心，就能在这里找到它。</p></template
        >
        <template v-else-if="tab === tabs[2]"
          ><h2>还没有游玩记录</h2>
          <p>玩过的游戏会按时间显示在这里。</p></template
        >
        <template v-else>
          <h2>等待第一款游戏</h2>
          <p v-if="dev">在项目根目录运行以下命令，创建后刷新大厅。</p>
          <code v-if="dev">pnpm create-game my-game</code>
          <p v-else>新游戏发布后会出现在这里。</p>
        </template>
      </section>
    </main>
    <dialog ref="player" aria-label="游戏窗口" @close="active = undefined">
      <template v-if="active">
        <div class="bar">
          <strong>{{ active.name }}</strong>
          <button class="switch" @mousedown.prevent @click="dark = !dark">
            {{ dark ? '浅色模式' : '深色模式' }}
          </button>
          <button @click="player?.close()">返回大厅 ×</button>
        </div>
        <iframe
          ref="frame"
          @load="syncTheme"
          :title="active.name"
          :src="`./games/${active.id}/${active.entry}`"
          allowfullscreen
        />
      </template>
    </dialog>
  </div>
</template>
