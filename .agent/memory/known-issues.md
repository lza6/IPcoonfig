# known-issues.md — 已知问题与风险

> 更新：2026-12-01（v2.0.0 发布后）

## 产品行为（记录在案，非阻塞）

| 项 | 说明 |
|---|---|
| 上游响应 any | `ipQuery.ts` 各 fetch body 未校验形状，上游字段变化只会渲染空值不报错 |
| 历史仅内存级去重 | 跨标签页不同步（localStorage 无 storage 事件监听） |

> 2026-12-01 改进批已修复：clipboard 失败现在有「复制失败」可见反馈；syncUrl 改为查询成功后才改写 URL；Nominatim 反向地理编码按坐标缓存（4 位小数）+ 同 key 单飞（公共实例限速 1 req/s 合规）。

## Backlog（explorer 实践搜索结果，2026-12-01 评估）

| 项 | 结论 |
|---|---|
| GoatCounter 轻量统计 | 以后（先有第二版功能再谈数据） |
| Leaflet 懒加载 | 已在 v3.0.0 落地：MapView 异步 chunk + 同高占位，Lighthouse CLS 0 |
| PWA 离线壳 | 以后（核心功能依赖外部 API，离线收益低） |
| CSP meta | 以后，且必须与 E2E 同批上线（漏一个瓦片域=地图静默空白） |
| 分享按钮 + og:image 静态图 | v3.0.0 已加 1200×630 OG 图与 Twitter 卡；分享按钮仍未做 |
| Referrer-Policy / WCAG AAA / 自建监控 | 明确不做（收益≈0 / 与层次感冲突 / 需服务端） |

## v3.0.0 新增边界（2026-12-02）

| 项 | 说明 |
|---|---|
| 项目页 robots.txt | GitHub Pages 项目页无法控制域名根 robots；`/IPcoonfig/robots.txt` 仅供审计/子路径，真实索引依赖 `meta robots` 与 Search Console |
| 点阵地球 WebGL | ≥1100px 桌面指针设备且非 reduced-motion 才挂载；WebGL 失败回退静态 SVG；移动端不加载 |
| 动效包体 | motion-v + LazyMotion 仍使初始 JS gzip ≈96 kB（基线 92.17 kB）；MapView 拆包抵消并降低首屏阻塞 |
| 静态壳与页面 FAQ 双渲染路径 | 共用 `content/site.json` + E2E 防重复节点断言；改文案必须改该文件并重跑 seo-check |

## 环境限制

| 项 | 说明 |
|---|---|
| 高德瓦片防盗链 | 无浏览器 UA/Referer 的请求返回 179B 占位图；headless 验证走 OSM 路径 |
| ip-api.com 仅 http | 线上（https）自动跳过该兜底源，设计行为非缺陷 |
| Pages CDN 容量 | 压测数字为本地相对参考，不代表线上 CDN 能力 |

## 工程卫生

| 项 | 说明 |
|---|---|
| 验收截图直写 docs/screenshots | E2E 每次运行重写受版本控制文件，偶发非确定性 diff（下一步可改输出到 .verify/ 再择机拷贝） |
| 裸 `tsc --noEmit` 报错 | 项目类型门禁是 `vue-tsc -b`；某些 hook 用裸 tsc 会误报 .vue 模块 TS2307，属工具不兼容非代码缺陷 |
