<script setup lang="ts">
import { computed, ref } from 'vue'
import type { IpInfo } from '../lib/types'
import SecurityTable from './SecurityTable.vue'

const props = defineProps<{ info: IpInfo; streetAddress: string | null }>()

const copied = ref('')

const risk = computed(() => {
  const raw = props.info.riskScore
  if (raw === undefined || raw === null || raw === '') return { cls: 'risk-none', text: '风险未知' }
  const n = Number(raw)
  if (!Number.isFinite(n)) return { cls: 'risk-none', text: `风险 ${raw}` }
  if (n < 25) return { cls: 'risk-low', text: `风险 ${n} 分 · 低风险` }
  if (n < 60) return { cls: 'risk-mid', text: `风险 ${n} 分 · 中风险` }
  return { cls: 'risk-high', text: `风险 ${n} 分 · 高风险` }
})

const region = computed(() => {
  const i = props.info
  if (i.address) return i.address.replaceAll('/', ' / ')
  return [i.country, i.prov, i.city].filter(Boolean).join(' / ') || '未知'
})

const coords = computed(() => {
  const { lat, lng } = props.info
  if (lat === undefined || lng === undefined) return null
  return `${lng}, ${lat}`
})

const sourceLabel = computed(() => {
  switch (props.info.source) {
    case 'antping':
      return 'antping'
    case 'mixed':
      return '多源合并'
    default:
      return props.info.source
  }
})

async function copy(text: string, tag: string) {
  try {
    await navigator.clipboard.writeText(text)
    copied.value = tag
    setTimeout(() => (copied.value = ''), 1500)
  } catch {
    // 非安全上下文/权限被拒时 clipboard 不可用，给出可见反馈而不是静默失败
    copied.value = 'fail:' + tag
    setTimeout(() => (copied.value = ''), 2500)
  }
}

function copyAll() {
  const i = props.info
  const lines = [
    `IP: ${i.ip}`,
    `归属: ${region.value}`,
    i.asn ? `ASN: ${i.asn}` : '',
    i.asnOwner ? `运营商: ${i.asnOwner}` : '',
    coords.value ? `坐标: ${coords.value}` : '',
    i.riskScore ? `Scamalytics 风险: ${i.riskScore}` : '',
    props.streetAddress ? `参考地址(OSM): ${props.streetAddress}` : '',
    `数据来源: ${sourceLabel.value}`,
  ].filter(Boolean)
  copy(lines.join('\n'), 'all')
}
</script>

<template>
  <div class="panel">
    <div class="panel-head">
      <div class="panel-head-text">
        <span class="eyebrow">Target</span>
        <div class="panel-title">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <path d="M12 21s-7-5.1-7-11a7 7 0 1 1 14 0c0 5.9-7 11-7 11Z" />
            <circle cx="12" cy="10" r="2.6" />
          </svg>
          归属信息
        </div>
      </div>
      <span class="source-chip">数据来源：{{ sourceLabel }}</span>
    </div>

    <div class="panel-body">
      <div class="ip-headline">
        <div class="ip-address">{{ info.ip }}</div>
        <span class="risk-badge" :class="risk.cls">{{ risk.text }}</span>
      </div>

      <div class="info-list">
        <div class="info-row">
          <span class="info-label">归属地</span>
          <span class="info-value">{{ region }}</span>
        </div>
        <div v-if="info.asn" class="info-row">
          <span class="info-label">ASN</span>
          <span class="info-value mono">{{ info.asn }}</span>
        </div>
        <div v-if="info.asnOwner || info.isp" class="info-row">
          <span class="info-label">运营商</span>
          <span class="info-value">{{ info.asnOwner || info.isp }}</span>
        </div>
        <div v-if="coords" class="info-row">
          <span class="info-label">经纬度</span>
          <span class="info-value mono">{{ coords }}</span>
          <button class="copy-btn" type="button" @click="copy(coords!, 'coords')">
            {{ copied === 'coords' ? '已复制' : copied === 'fail:coords' ? '复制失败' : '复制' }}
          </button>
        </div>
        <div v-if="streetAddress" class="info-row">
          <span class="info-label">参考地址</span>
          <span class="info-value value-subtle">{{ streetAddress }}<span class="value-dim">（OSM 反向地理编码）</span></span>
        </div>
      </div>

      <div class="notes">
        <div v-for="(n, idx) in info.notes" :key="idx" class="note">{{ n }}</div>
      </div>

      <div class="security-block">
        <div class="security-head">
          <span class="eyebrow">Security Matrix</span>
          <button class="copy-btn" type="button" @click="copyAll">{{ copied === 'all' ? '已复制' : copied === 'fail:all' ? '复制失败' : '复制全部' }}</button>
        </div>
        <div class="sec-scroll">
          <SecurityTable :entries="info.security" />
        </div>
      </div>
    </div>
  </div>
</template>
