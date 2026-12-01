<script setup lang="ts">
import { ref, onMounted } from 'vue'

const props = defineProps<{ loading: boolean }>()
const emit = defineEmits<{ search: [target: string]; myip: [] }>()

const HISTORY_KEY = 'ipcoonfig:history'
const MAX_HISTORY = 8

const target = ref('')
const history = ref<string[]>([])

onMounted(() => {
  try {
    const raw = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]')
    history.value = Array.isArray(raw) ? raw.filter((h): h is string => typeof h === 'string') : []
  } catch {
    history.value = []
  }
})

function addHistory(value: string) {
  const v = value.trim()
  if (!v) return
  history.value = [v, ...history.value.filter((h) => h !== v)].slice(0, MAX_HISTORY)
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history.value))
  } catch {
    /* 存储不可用（隐私模式等）时仅内存保留，不影响查询 */
  }
}

function submit() {
  const v = target.value.trim()
  if (!v || props.loading) return
  emit('search', v)
}

function useHistory(value: string) {
  target.value = value
  submit()
}

function clearInput() {
  target.value = ''
}

defineExpose({ addHistory, setTarget: (v: string) => (target.value = v) })
</script>

<template>
  <section class="search-card" :class="{ 'is-loading': props.loading }">
    <p class="eyebrow">Position Report</p>
    <h1 class="search-title">IP 归属查询</h1>
    <p class="search-subtitle">输入 IP 或域名，查询归属地、ASN、运营商、风险评分与安全分析，并在地图上定位。</p>

    <form class="search-row" @submit.prevent="submit">
      <div class="search-input-wrap">
        <span class="search-icon" aria-hidden="true">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
        </span>
        <input
          v-model="target"
          class="search-input"
          type="text"
          placeholder="输入 IP 地址或域名，如 8.8.8.8、example.com"
          autocomplete="off"
          spellcheck="false"
          aria-label="IP 地址或域名"
        />
        <button v-if="target" type="button" class="clear-btn" aria-label="清空" @click="clearInput">✕</button>
      </div>
      <button type="submit" class="btn btn-primary" :disabled="props.loading || !target.trim()">
        {{ props.loading ? '查询中…' : '查询' }}
      </button>
      <button type="button" class="btn" :disabled="props.loading" @click="emit('myip')">我的 IP</button>
    </form>

    <div class="search-extras">
      <div class="quick-actions">
        <button v-for="ip in ['8.8.8.8', '1.1.1.1', '223.5.5.5', '27.152.22.69']" :key="ip" class="chip" type="button" @click="useHistory(ip)">
          {{ ip }}
        </button>
      </div>
      <div v-if="history.length" class="history">
        <span class="history-label">最近：</span>
        <button v-for="h in history" :key="h" class="chip" type="button" @click="useHistory(h)">{{ h }}</button>
      </div>
    </div>
  </section>
</template>
