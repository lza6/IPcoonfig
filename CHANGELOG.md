# Changelog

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
