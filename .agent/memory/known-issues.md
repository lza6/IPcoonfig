# known-issues.md — 已知问题与风险

> 更新：2026-12-01（v2.0.0 发布后）

## 产品行为（记录在案，非阻塞）

| 项 | 说明 |
|---|---|
| clipboard 静默失败 | 非安全上下文（http 且非 localhost）下 `navigator.clipboard` 不可用，复制按钮无反馈 |
| syncUrl 时机 | URL 在查询成功前改写；查询失败后刷新会复现同一坏输入 |
| 上游响应 any | `ipQuery.ts` 各 fetch body 未校验形状，上游字段变化只会渲染空值不报错 |
| 历史仅内存级去重 | 跨标签页不同步（localStorage 无 storage 事件监听） |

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
