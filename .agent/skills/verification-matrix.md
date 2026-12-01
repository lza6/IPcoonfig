# 技能：验证矩阵与验收标准

## 适用
任何代码变更后的验证决策：跑什么、不跑什么、什么算过。

## 门槛数值（来自 policy.md，硬性）
| 项 | 阈值 |
|---|---|
| 构建 | `npm run build` exit 0 |
| E2E | `node .verify/verify-ui.mjs` 0 失败（52 项） |
| 线上 | `node .verify/online-check.mjs` 7/7 |
| 文本对比度 | ≥ 4.5:1（渲染级 8 组×2 主题 + token 级 3 组×2 主题） |
| 无横向滚动 | 390px 与 1440px |
| reduced-motion | transition/animation ≤ 0.05s |

## 按风险选择最小验证集
| 变更 | 必跑 |
|---|---|
| 仅文档（.md） | 无需重跑 |
| CSS 令牌/颜色 | build + E2E（对比度断言会自动红） |
| 组件模板/逻辑 | build + 全量 E2E |
| lib/ipQuery、geo | build + E2E（查询链路断言覆盖） |
| vite/部署配置 | build + push 后看 Actions + online-check |
| E2E 脚本自身 | 连跑两次（验证无 flaky） |

## 断言有效性规则（P0 事故教训）
1. 每条断言必须能回答：功能坏掉时它怎么失败；
2. 禁止用"上一次查询的旧值"当期望值——必须要求状态变化（before 值比对）；
3. 禁止依赖外部实例/残留 localStorage 的状态——验收实例必须自持（随机端口+全新 profile）；
4. `document.fonts.check()` 不会为未注册字体返回 false——用 FontFace 枚举 + status==='loaded'；
5. 表行断言排除空态行（查 `.tag` 单元格，不数 `tr`）。

## 证据
每次验证把命令+结果写入 `.agent/memory/tested-scope.md`；「通过」必须有当次运行的输出，不许复述旧结果。
