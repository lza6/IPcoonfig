<script setup lang="ts">
import { onMounted, ref } from 'vue'
import SearchBar from './components/SearchBar.vue'
import ResultPanel from './components/ResultPanel.vue'
import MapView from './components/MapView.vue'
import { getMyIp, queryIp, reverseGeocode } from './lib/ipQuery'
import type { IpInfo } from './lib/types'

const loading = ref(false)
const error = ref('')
const info = ref<IpInfo | null>(null)
const streetAddress = ref<string | null>(null)
const searchBar = ref<InstanceType<typeof SearchBar> | null>(null)

async function doSearch(target: string) {
  if (loading.value) return
  loading.value = true
  try {
    await runQuery(target)
  } finally {
    loading.value = false
  }
}

/** 执行查询主体：loading 守卫由入口函数负责，此处不再短路 */
let querySeq = 0
async function runQuery(target: string) {
  error.value = ''
  streetAddress.value = null
  const seq = ++querySeq
  try {
    const result = await queryIp(target)
    info.value = result
    // 查询成功后才改写 URL，失败不留下指向无效目标的深链
    syncUrl(target)
    searchBar.value?.addHistory(target)
    if (result.lat !== undefined && result.lng !== undefined) {
      const { lat, lng } = result
      reverseGeocode(lat, lng).then((addr) => {
        // 反向地理编码是异步的，只有仍是最后一次查询时才写入
        if (seq === querySeq) streetAddress.value = addr
      })
    }
  } catch (e) {
    info.value = null
    error.value = (e as Error).message || '查询失败，请稍后重试'
  }
}

async function queryMyIp() {
  if (loading.value) return
  loading.value = true
  error.value = ''
  try {
    const ip = await getMyIp()
    searchBar.value?.setTarget(ip)
    await runQuery(ip)
  } catch (e) {
    error.value = (e as Error).message || '无法获取本机 IP'
  } finally {
    loading.value = false
  }
}

function syncUrl(target: string) {
  try {
    const url = new URL(location.href)
    url.searchParams.set('ip', target)
    history.replaceState(null, '', url)
  } catch {
    /* URL 同步失败不影响查询 */
  }
}

onMounted(() => {
  const initial = new URLSearchParams(location.search).get('ip')?.trim()
  if (initial) {
    searchBar.value?.setTarget(initial)
    doSearch(initial)
  }
})
</script>

<template>
  <header class="topbar">
    <div class="brand">
      <svg class="brand-logo" viewBox="0 0 32 32" aria-hidden="true">
        <circle cx="16" cy="13" r="9" fill="var(--accent)" />
        <path d="M16 32C16 32 6 21.5 6 13a10 10 0 1 1 20 0c0 8.5-10 19-10 19z" fill="var(--accent)" opacity=".18" />
        <circle cx="16" cy="13" r="4" fill="#fff" />
      </svg>
      <span class="brand-name">IPcoonfig</span>
      <span class="brand-divider">|</span>
      <span class="brand-sub">IP 归属查询与地图定位</span>
    </div>
    <div class="topbar-sources">
      <span class="source-chip">主源 antping</span>
      <span class="source-chip">兜底 ipwho.is</span>
      <span class="source-chip">ip-api（仅 http）</span>
    </div>
  </header>

  <main class="main">
    <SearchBar ref="searchBar" :loading="loading" @search="doSearch" @myip="queryMyIp" />

    <div v-if="error" class="alert alert-error" role="alert">
      <span aria-hidden="true">⚠</span>
      <span>{{ error }}</span>
    </div>

    <div class="result-grid" aria-live="polite">
      <div v-if="loading && !info" class="panel">
        <div class="panel-body">
          <div class="skeleton sk-line" style="width: 45%; height: 26px"></div>
          <div class="skeleton sk-line" style="width: 70%"></div>
          <div class="skeleton sk-line" style="width: 60%"></div>
          <div class="skeleton sk-line" style="width: 65%"></div>
          <div class="skeleton sk-line" style="width: 50%"></div>
          <div class="skeleton sk-line" style="width: 80%; margin-top: 24px"></div>
          <div class="skeleton sk-line" style="width: 75%"></div>
          <div class="skeleton sk-line" style="width: 55%"></div>
        </div>
      </div>

      <ResultPanel v-else-if="info" :key="info.ip" :info="info" :street-address="streetAddress" />

      <div v-else class="panel">
        <div class="empty-state">
          <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round">
            <circle cx="12" cy="12" r="9" />
            <path d="M3.5 9h17M3.5 15h17M12 3c2.5 2.6 4 5.6 4 9s-1.5 6.4-4 9c-2.5-2.6-4-5.6-4-9s1.5-6.4 4-9Z" />
          </svg>
          <div>输入 IP 或域名开始查询</div>
          <div style="font-size: 12px">支持 IPv4 / IPv6 / 域名 · 数据来源 antping，失败自动切换兜底源</div>
        </div>
      </div>

      <MapView :lat="info?.lat" :lng="info?.lng" :ip="info?.ip" :address="info?.address" />
    </div>
  </main>

  <footer class="footer">
    <span>数据来源：<a href="https://antping.com" target="_blank" rel="noopener">antping</a>（主）· <a href="https://ipwho.is" target="_blank" rel="noopener">ipwho.is</a> · <a href="https://ip-api.com" target="_blank" rel="noopener">ip-api</a> · 地址增强 <a href="https://www.openstreetmap.org" target="_blank" rel="noopener">OpenStreetMap</a></span>
    <span>IP 定位为区县级精度，不代表设备真实位置 · 无后端；查询目标会发送至 antping / ipwho.is / OpenStreetMap，查询历史与匿名令牌仅保存在本机浏览器</span>
  </footer>
</template>
