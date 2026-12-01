# verified-scope.md — 已验证范围（附命令与结果）

> 时间戳：2026-12-01。重复验证前先读此文件；代码变更后相关行失效需重跑。

| 验证项 | 命令 | 结果 |
|---|---|---|
| 类型检查 + 构建 | `npm run build`（vue-tsc -b && vite build） | 绿，1.18s，CSS 36.44kB / JS 270.42kB |
| 全量 E2E（52 断言） | `node .verify/verify-ui.mjs` | 52/52，exit 0（干净自持 Chrome 实例） |
| 线上 E2E（7 断言） | `node .verify/online-check.mjs` | 7/7（https://lza6.github.io/IPcoonfig/） |
| 依据 | 本文件仅记录真实运行过的命令 | 未运行项不得写入 |

## E2E 覆盖分组（52 项）

- 功能 21：深链查询、信息行、安全表（.tag 单元格）、marker、瓦片、双底图切换（attribution 硬断言）、错误态、移动端
- 交互 7：键盘 Tab 聚焦（页面初始一次）、键入、鼠标点击查询、「我的 IP」新值比对、历史 chips、焦点样式、移动端点击
- 对比度 22：渲染级 8×2 主题 + token 级 3×2 主题（placeholder / risk-none / chip hover）
- 动效 2：reduced-motion 过渡与动画时长

## 已验证但不纳入常规回归

- antping 匿名 JWT 签发/续签：线上与本地均实测（查询主链路可用即覆盖）
- Actions 部署链：push main → build → deploy-pages → 线上 200，当日 5 次全部 success
- 压测：见 optimization-log.md（本地 vite preview）

## 明确未验证（边界）

- 真实移动设备触摸（仅 390px 视口模拟）
- 高德瓦片在真实浏览器中的渲染（headless 防盗链占位图；v1 时代截图可证真实浏览器正常）
- Nominatim 限流行为
