<script setup lang="ts">
import { computed, ref } from "vue";
import { detectWebRtcLeak, type WebRtcReport } from "../lib/webrtc";
import { getMyIp } from "../lib/myIp";

const running = ref(false);
const done = ref(false);
const report = ref<WebRtcReport | null>(null);
const pageIp = ref<string | null>(null);

async function run() {
  if (running.value) return;
  running.value = true;
  done.value = false;
  report.value = null;
  pageIp.value = null;
  try {
    const [r, ip] = await Promise.all([
      detectWebRtcLeak(),
      getMyIp()
        .then((x) => x.ip)
        .catch(() => null),
    ]);
    report.value = r;
    pageIp.value = ip;
  } finally {
    running.value = false;
    done.value = true;
  }
}

const verdict = computed<{ tone: string; text: string } | null>(() => {
  if (!done.value || !report.value) return null;
  const r = report.value;
  if (!r.supported)
    return {
      tone: "neutral",
      text: "浏览器未提供 WebRTC（隐私加固配置），不存在 WebRTC 泄漏面",
    };
  if (!r.publicIps.length)
    return {
      tone: "warn",
      text: "STUN 未返回出口 IP（UDP 被屏蔽或超时），无法判断泄漏状态",
    };
  const stunIps = r.publicIps.join(" / ");
  if (!pageIp.value)
    return {
      tone: "warn",
      text: `STUN 回显出口 ${stunIps}；页面出口获取失败，未做一致性对比`,
    };
  const mismatched = r.publicIps.filter((ip) => ip !== pageIp.value);
  if (mismatched.length)
    return {
      tone: "bad",
      text: `WebRTC 出口（${mismatched.join(" / ")}）与页面出口（${pageIp.value}）不一致：流量可能绕过代理直连`,
    };
  return {
    tone: "good",
    text: `WebRTC 出口与页面出口一致（${pageIp.value}），未检出泄漏`,
  };
});
</script>

<template>
  <section class="panel leak-panel" :data-settled="done ? 'true' : 'false'">
    <div class="panel-head">
      <div class="panel-head-text">
        <span class="eyebrow">Leak Test</span>
        <div class="panel-title">环境泄漏检测</div>
      </div>
      <button
        class="btn leak-run-btn"
        type="button"
        :disabled="running"
        @click="run"
      >
        {{ running ? "检测中…" : done ? "重新检测" : "开始检测" }}
      </button>
    </div>
    <div class="panel-body leak-body">
      <p class="leak-note">
        通过 STUN 探测 WebRTC
        的实际出口地址并与页面出口对比；检测在浏览器内完成，仅向 STUN 服务器发送
        UDP 探测，不请求第三方 HTTP 接口。
      </p>
      <template v-if="report">
        <div v-if="report.probes.length" class="leak-rows">
          <div v-for="p in report.probes" :key="p.url" class="leak-row">
            <span class="mono">{{ p.url.replace("stun:", "") }}</span>
            <span class="mono" :class="p.ip ? 'leak-ip' : 'leak-miss'">{{
              p.ip ?? "超时 / 不可达"
            }}</span>
          </div>
        </div>
        <div v-if="report.localAddresses.length" class="leak-row leak-local">
          <span>本地候选（host）</span>
          <span class="mono">{{
            report.localAddresses
              .map((a) => (a.endsWith(".local") ? `${a}（mDNS 遮蔽）` : a))
              .join(" / ")
          }}</span>
        </div>
        <div
          v-if="verdict"
          class="leak-verdict"
          :class="`leak-${verdict.tone}`"
        >
          {{ verdict.text }}
        </div>
      </template>
      <div class="leak-row leak-dns">
        <span>DNS 泄漏</span>
        <span class="leak-miss" data-state="unavailable"
          >不可用：需要自有权威 DNS 服务，纯静态站无法如实检测</span
        >
      </div>
    </div>
  </section>
</template>
