# test_ledger.md — 验证台账

> 2026-12-01。全部断言由 `.verify/verify-ui.mjs`（零依赖 Node CDP headless）真实执行；未实际运行的不登记。

## Seam Registry（接缝登记）

| 接缝 | 模块 A | 模块 B | 契约描述 | 最后验证 | 状态 | 关联证据 |
|---|---|---|---|---|---|---|
| 查询入口 → 数据层 | App.vue（doSearch/queryMyIp/runQuery） | lib/ipQuery.queryIp | IpInfo v1（types.ts）；loading 守卫在入口、主体无守卫 | 2026-12-01 | locked | verify-ui-result.json（我的 IP 新值比对断言） |
| 坐标 → 地图 | App.vue | MapView + lib/geo | WGS84 输入；高德层用 GCJ-02 转换；watch(lat,lng,ip,address)；fit 仅坐标变化 | 2026-12-01 | locked | verify-ui（底图切换 attribution + marker 断言） |
| 历史存储 | SearchBar | localStorage | JSON string[]；损坏/禁用容错；MAX 8 | 2026-12-01 | locked | verify-ui（chips 断言） |
| 状态 → URL | App.vue | history API | ?ip= 深链可恢复查询 | 2026-12-01 | locked | verify-ui（深链断言） |
| 站点 → 第三方源 | lib/ipQuery | antping / ipwho.is / ip-api / Nominatim | HTTP JSON；10s 超时；主源失败合并兜底 + notes | 2026-12-01 | locked | 本地 E2E + 线上 online-check ×3 |
| 仓库 → CDN | GitHub Actions | GitHub Pages | base=/IPcoonfig/ 子路径；push main 自动构建部署 | 2026-12-01 | locked | gh run success ×6；online-check 资产 200 |

规则：任何改动触达上述模块 → 接缝标记待复测，重跑对应断言后才恢复 locked；单元级（若未来引入）通过不能替代接缝验证。

## 功能断言（E2E-UI）

| # | 断言 | 类型 | 状态（最近一次） |
|---|---|---|---|
| 1 | 深链 `?ip=8.8.8.8` 出结果 | E2E | pass |
| 2 | 信息行数量 ≥ 3 | E2E | pass |
| 3 | 安全表有数据行 | E2E | pass |
| 4 | 地图 marker 渲染 | E2E | pass |
| 5 | 地图瓦片加载（tile-loaded ≥ 4） | E2E | pass |
| 6 | Space Grotesk / JetBrains Mono 实际加载 | E2E | pass |
| 7 | h1 / IP 读数使用目标字体 | E2E | pass |
| 8 | 亮色 accent 令牌 = #c2410c | 契约 | pass |
| 9 | 暗色 accent 令牌 = #ff8a3d | 契约 | pass |
| 10 | 暗色背景令牌 = #0d1210 | 契约 | pass |
| 11 | 网格背景渲染 | 视觉 | pass |
| 12 | 面板角标伪元素渲染 | 视觉 | pass |
| 13 | eyebrow 设备标签存在 | 视觉 | pass |
| 14 | 底图切换至 OSM（attribution 硬断言） | E2E | pass |
| 15 | OSM 瓦片加载 | E2E | pass |
| 16 | 切换底图后 marker 存续 | E2E | pass |
| 17 | 地图容器高度 ≥ 400px | 布局 | pass |
| 18 | 暗色瓦片滤镜生效 | 视觉 | pass |
| 19 | 390px 无横向滚动 | 布局 | pass |
| 20 | 错误态展示 alert | E2E | pass |
| 21 | 截图产出（桌面亮/暗、移动亮/暗、错误态） | 证据 | pass |

## 本轮新增（T2，2026-12-01 实测）

| # | 断言 | 类型 | 状态 |
|---|---|---|---|
| 22 | 键盘 Tab 到输入框（页面初始）+ 键盘键入 + 真实鼠标点击按钮完成查询（1.1.1.1） | E2E 交互 | pass |
| 23 | 「我的 IP」按钮真实点击出结果 | E2E 交互 | pass |
| 24 | 历史 chips 出现且数量 ≥ 2（实测 3） | E2E 交互 | pass |
| 25 | 连续 Tab（≤28 次）可从键盘路径到达输入框；焦点样式可见 | a11y | pass |
| 26 | 亮色主题 8 组文本对比度 ≥ 4.5:1（最低 4.64） | a11y | pass |
| 27 | 暗色主题 8 组文本对比度 ≥ 4.5:1（最低 5.01） | a11y | pass |
| 28 | prefers-reduced-motion 下过渡 0.00001s、运行中动画 0 个 | a11y | pass |
| 29 | 移动端（390px）真实点击查询 223.5.5.5 成功且无横向滚动 | E2E | pass |
| 30 | Esc 快捷键清空输入（isComposing 防护） | 交互 | pass |
| 31 | `/` 快捷键从非输入焦点聚焦输入框 | 交互 | pass |

套件当前共 54 项断言（上表 31 条为主干清单，其余为双主题对比度渲染/token 分组计数）。

## 对比度实测明细（最终值）

| 组合 | 亮色 | 暗色 |
|---|---|---|
| 正文 | 15.69 | 13.62 |
| 次要文本 | 7.27 | 7.76 |
| muted 标签 / eyebrow / 表头 / 页脚 | 5.53 | 5.36 |
| 主按钮文字 | 4.92 | 7.89 |
| 风险徽章 | 6.00 | 7.07 |
| placeholder (muted on bg) | 5.11 | 5.78 |
| 风险未知徽章 (muted on bg-subtle) | 4.71 | 4.82 |
| chip 悬停 (accent-hover on accent-soft) | 5.71 | 7.20 |

修复历程：亮色风险绿 #15803d→#166534（4.22→6.00）；暗色 muted #75837a→#7d8d83→#82928a（4.41→5.01→5.36，risk-none 4.82）；亮色 muted #6b7268→#5f665d（三底 5.11/4.71/5.53）；chip hover #c2410c→#9a3412（4.05→5.71）。全部由脚本实测，非估算。

## 压测记录（本地 vite preview，2026-12-01）

| 目标 | 并发 | 时长 | 请求数 | QPS | P50 | P95 | P99 | 错误率 |
|---|---|---|---|---|---|---|---|---|
| index.html | 20 | 8s | 20,675 | 2,583.7 | 7.28ms | 10.97ms | 14.09ms | 0% |
| bundle.js (270KB) | 20 | 8.02s | 4,263 | 531.5 | 36.89ms | 47.37ms | 54.69ms | 0% |

边界：本地静态服务数值仅作相对参考，不代表 GitHub Pages CDN 能力；未压测任何第三方接口（policy.md）。

## 已知不覆盖（边界）

| 项 | 原因 |
|---|---|
| antping 真实浏览器 CORS 全链路 | headless 已验证查询链路；CORS 为服务端行为，稳定后无回归风险 |
| 高德瓦片内容渲染 | headless 下防盗链占位图；真实浏览器不受影响 |
| 单元测试覆盖率 | 项目无测试框架；纯函数（geo.ts）由 E2E 间接覆盖 + 构建类型检查 |
| 压测 QPS 绝对值 | 静态本地环境数值仅作相对参考，不代表生产 CDN 能力 |
