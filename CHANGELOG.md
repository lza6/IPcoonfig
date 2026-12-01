# Changelog

## [2.1.0] - 2026-12-01

### 实践改进批

- 键盘快捷键：`/` 聚焦搜索框、`Esc` 清空输入（isComposing 防打断中文输入法），输入框占位文案提示
- 复制反馈：clipboard 不可用（非安全上下文/权限被拒）时显示「复制失败」，不再静默
- 深链时机：URL 改为查询成功后才改写，失败不再留下指向无效目标的深链
- Nominatim 合规：反向地理编码按坐标缓存（4 位小数）+ 同 key 单飞，符合公共实例 1 req/s 限速政策
- 分享与索引：index.html 增加 OG 标签（title/description/type/url）
- 隐私披露：页脚明确查询目标会发送至 antping / ipwho.is / OpenStreetMap，历史与令牌仅存本机；顶栏 ip-api chip 修正为「仅 http」

### 验证

- E2E 扩展至 54 项断言（新增 Esc / `/` 两条），本地 54/54，线上 7/7
- 压测（本地 preview，20 并发 ×8s）：index.html 2,402 QPS / P95 13.16ms；bundle 594 QPS / P95 47.39ms；0 错误

## [2.0.0] - 2026-12-01

### 界面重构：航位报告 / 制图台

- 双主题设计体系重写：亮色「纸面」（暖纸 `#f2eee3` + 墨黑 + 信号橙 `#c2410c`）与暗色「夜航」（深绿黑 `#0d1210` + 发光橙 `#ff8a3d`），弃用通用蓝 `#2563eb`
- 字体：Space Grotesk（标题）与 JetBrains Mono（IP/坐标/ASN/评分等全部读数），`@fontsource` 自托管 latin subset，无外部字体请求
- 新增设备标签式 eyebrow（POSITION REPORT / TARGET / COORDINATES / SECURITY MATRIX）、面板四角角标、坐标网格背景、查询扫描线、声呐双环 pin、结果行 stagger 入场
- WCAG AA 对比度全量达标：实测 22 组组合，亮色最低 4.71:1，暗色最低 4.82:1
- `prefers-reduced-motion` 下全部动效关闭
- 修复：`.map-wrap.leaflet-container` 选择器导致地图高度被覆盖；暗色主题下地图容器底色

### 工程与部署

- 验收脚本 `.verify/verify-ui.mjs`：零依赖 Node CDP headless，52 项断言（功能 / 真实交互 / a11y / 对比度 / reduced-motion / 移动端）
- GitHub Pages 部署链：`deploy.yml` Actions 工作流 + `base` 子路径适配，push main 自动构建部署
- 工程门禁文档：`policy.md` / `workflow_status.md` / `test_ledger.md` / `evidence/`
- 本地压测：index.html 2,584 QPS（P95 10.97ms）、bundle 532 QPS（P95 47.37ms），0 错误

## [1.0.0] - 2026-12-01

### 初始版本

- IP / 域名归属查询：antping 主源（匿名 JWT），失败自动兜底 ipwho.is / ip-api 多源合并
- 三源安全分析表 + Scamalytics 风险分档
- Leaflet 双底图（高德 GCJ-02 自动坐标转换 / OSM WGS-84）
- OSM 反向地理编码地址增强、本机 IP 查询、`?ip=` 深链、localStorage 历史（8 条）
- 深浅色跟随系统、桌面/移动响应式
