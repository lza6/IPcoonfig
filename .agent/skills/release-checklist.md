# 技能：发布检查清单（v2.0.0 实战版）

## 适用
任何要上 main / 出 release 的变更。

## 顺序（不可跳步）
1. `git status` 确认无无关改动、无调试残留、无密钥；
2. `npm run build` 必须绿（vue-tsc -b 门禁；裸 tsc 报 .vue TS2307 是工具不兼容，忽略）；
3. dev server 在跑（`npm run dev`），`node .verify/verify-ui.mjs` 52/52；
4. `grep -rn "<<<<<<<" src/ .verify/` 确认无冲突标记残留；
5. commit（约定式提交，中文正文）+ push origin main；
6. 等 Actions：`gh run list --repo lza6/IPcoonfig --limit 1` → `gh run view <id>` 确认 build+deploy success；
7. 线上终验：`node .verify/online-check.mjs` 7/7；
8. `git tag -a vX.Y.Z -m "..." && git push origin vX.Y.Z`；
9. `gh release create vX.Y.Z --notes-file docs/release-notes-vX.Y.Z.md`；
10. 更新 CHANGELOG.md、test_ledger.md、workflow_status.md、`.agent/memory/tested-scope.md` 时间戳。

## 验收标准
- 线上 URL 真实打开可查（不是"应该可以"）；
- release 页面链接可访问；
- 版本号一致：package.json = tag = CHANGELOG 标题。

## 回滚
`git revert --no-edit <bad> && git push origin main` → Actions 自动重部署旧版，约 40s。静态站无状态，无数据风险。

## 常见坑
- 忘记 push tag（只 push main 不会创建 release）；
- CHANGELOG 数字与 test_ledger 实测不一致（发布前对齐）；
- 部署后忘记跑 online-check（Pages 首次发布可能受缓存影响）。
