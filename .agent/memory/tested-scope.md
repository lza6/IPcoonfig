# tested-scope.md — 测试范围与时间戳

> 避免重复跑同一个验证；代码相关变更后对应行需重跑。

| 时间 | 范围 | 命令 | 结果 |
|---|---|---|---|
| 2026-12-01 | 全量 E2E 54 断言（改进批后，含 Esc 清空 / 聚焦） | `node .verify/verify-ui.mjs` | 54/54，exit 0 |
| 2026-12-01 | 全量 E2E 52 断言（v2.0.0 发布版） | `node .verify/verify-ui.mjs` | 52/52 |
| 2026-12-01 | 线上 7 断言 | `node .verify/online-check.mjs` | 7/7（v2.0.0 部署后） |
| 2026-12-01 | 构建 | `npm run build` | 绿（最终版 911ms） |
| 2026-12-01 | 类型检查 | `npx vue-tsc -b --force` | exit 0（复验员独立执行） |
| 2026-12-01 | 压测 | `node .verify/load-probe.mjs` | 2584 / 532 QPS，0 错误（v2.0.0 基线） |
| 2026-12-01 | Actions 部署 | `gh run view <id>` | 每次 push 后 run success |

## 失效条件（重跑触发）

- 修改 src/ 任何文件 → 重跑 build + E2E
- 修改 .verify/*.mjs → 重跑对应脚本
- 修改 vite.config / workflow → 重跑 build，push 后看 run
- 仅改文档 → 无需重跑
