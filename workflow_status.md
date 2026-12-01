# workflow_status.md — IPcoonfig 交付看板

> 更新：2026-12-01 · 任务：界面重构 v2 全流程闭环（E2E 验收 + 审查 + 发布部署）

## 任务契约

| 项 | 内容 |
|---|---|
| 目标 | 完成 v2 界面重构的全部闭环：真实 E2E 验收、独立审查、构建、提交推送 main、GitHub Pages 部署、发行版、压测、文档同步 |
| 显式需求 | 界面重构（已完成并 commit ad7ce89）；本轮补：E2E 真实交互验证、对比度审计、独立审查、推送、部署、发行版、压测、结构化汇总 |
| 隐式需求 | 数据层零回归、构建绿、文档真实、无伪验收、可回滚 |
| 非功能 | 静态站零后端约束不变；部署子路径适配；大陆网络下字体自托管 |

## 技能检查记录

| 检查项 | 结果 |
|---|---|
| .agents/skills/ | accessibility、frontend-design、vue、vue-best-practices、vite、nodejs 系列已安装，本任务直接适用，无需联网安装 |
| Spec Kit / agent-skills | 未安装，评估后不需要：任务为小型静态站交付，已有 vite/vue/accessibility 技能覆盖 |
| Desktop/编码规则/ | 存在（提示词库），与本任务无直接可复用规范 |
| .agent/memory、evidence/ | 首次建立（本文件 + evidence/） |

## 子任务表

| ID | 目标 | 角色 | 状态 | 证据 |
|---|---|---|---|---|
| T1 | 工程骨架（policy/workflow/test_ledger/evidence） | 主控 | Done | 本文件、policy.md、test_ledger.md |
| T2 | E2E 扩展：真实输入点击、键盘焦点、对比度、reduced-motion | 主控(worker) | Done | .verify/verify-ui.mjs，47/47 断言通过 |
| T3 | 独立代码审查 | reviewer 子代理（只读） | Doing | 审查报告（待返回，本文件追加） |
| T4 | P0/P1 修复与复验 | 主控 | Doing | 对比度 5 项失败已修（good #166534 / muted #7d8d83），复验通过 |
| T5 | 构建 + E2E 全绿（最终） | 主控 | Done | 构建绿 1.15s；E2E 47/47 |
| T6 | 合并 main + 推送 + Pages 部署 | 主控(deployer) | Doing | 部署链就绪（base + Actions workflow），待审查通过后推送 |
| T7 | 线上 E2E 验证 | 主控(verifier) | Todo | 线上 URL 断言 |
| T8 | 压测（本地 preview 静态资源） | 主控 | Done | index.html 2584 QPS/P95 11ms/0 err；bundle.js 532 QPS/P95 47ms/0 err（并发 20×8s） |
| T9 | tag + release | 主控 | Todo | tag、release URL |
| T10 | 结构化汇总报告 | 主控 | Todo | 最终回复 |
| T11 | 四层沉淀（ICM/memoir/文档） | 主控 | Todo | 存储确认 |

## 验证日志

| 时间 | 命令/动作 | 结果 |
|---|---|---|
| 2026-12-01 早 | npm run build（基线） | 绿，JS 269.78kB / CSS 24.98kB |
| 2026-12-01 午 | node .verify/verify-ui.mjs（v1 脚本） | 21/21 pass |
| 2026-12-01 午 | git commit ad7ce89（feat/ui-rework） | 13 files, +778/−126 |
| 2026-12-01 晚 | 基线：gh auth / repo / pages | 认证有效；repo PUBLIC；Pages 未启用（404） |
| （追加中） | | |

## 审查发现

（待 reviewer 返回后追加）

## 阻塞与待决

| 项 | 状态 |
|---|---|
| 无部署目标 | 已定路径：启用 GitHub Pages + Actions 工作流（用户已授权部署） |
| 高德瓦片 headless 防盗链 | 已绕行 OSM 验证路径；真实浏览器不受影响（记录为环境限制） |
