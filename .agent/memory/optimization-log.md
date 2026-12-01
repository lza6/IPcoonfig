# optimization-log.md — 优化与压测记录

## 2026-12-01 · v2.0.0 基线

### 本地压测（vite preview，dist 产物，20 并发 × 8s）

| 目标 | 请求数 | QPS | P50 | P95 | P99 | 错误率 |
|---|---|---|---|---|---|---|
| index.html | 20,675 | 2,583.7 | 7.28ms | 10.97ms | 14.09ms | 0% |
| bundle.js (270KB) | 4,263 | 531.5 | 36.89ms | 47.37ms | 54.69ms | 0% |

命令：`node .verify/load-probe.mjs`（需先 `npx vite preview --port 4173`）。
边界：本地静态服务相对参考值；未压任何第三方接口（antping 等为匿名免费服务，policy.md 禁止）。

### 产物体积基线

| 资产 | v1.0.0 | v2.0.0 |
|---|---|---|
| CSS | 24.98 kB (gzip 8.98) | 36.44 kB (gzip 12.91) |
| JS | 269.78 kB (gzip 91.51) | 270.42 kB (gzip 91.75) |
| 字体（实际下载 latin） | 0 | 62.7 kB woff2 |

### 已实施的性能相关决策

- 字体 latin-only subset，`font-display: swap`，不阻塞首绘
- 动效仅 4 处高价值位置；`prefers-reduced-motion` 全关
- 无 JS 动画（全部 CSS transform/opacity）

### 未来优化候选（未实施，按需）

- 地图组件懒加载（当前 Leaflet 在首包内，~150KB 源码级；如需进一步压缩首屏可动态 import）
- grid 背景与 glow 合并为单层伪元素（微优化，收益 < 1ms）
