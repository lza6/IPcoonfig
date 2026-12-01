# 技能：新增数据源 / API 接入

## 适用
为 IPcoonfig 增加或替换查询数据源（如新增 ipinfo.io、替换 antping 主源）。

## 前置
1. 读 `.agent/memory/decisions.md` 与 `known-issues.md`，确认不是已否决方案；
2. 读 `src/lib/types.ts`（IpInfo 契约）与 `src/lib/ipQuery.ts`（现有合并策略）；
3. 查 `docs/antping-api.md` 了解现有主源的鉴权与响应形状。

## 步骤
1. 浏览器 DevTools 抓目标源的真实请求/响应，记录 CORS（Access-Control-Allow-Origin 是否放行、预检头）；
2. 写 `fetch<Source>(target): Promise<IpInfo>`：所有 fetch 必须带 `AbortSignal.timeout(10_000)`；
3. 接入 `queryIp`：主源走 try/catch 链，兜底源并入 `Promise.allSettled` 合并逻辑；`source` 字段与 `notes` 降级说明必须准确；
4. 更新 `IpInfo['source']` 联合类型（types.ts）；
5. 安全字段（security 数组）沿用 SecurityEntry 形状，不要新造结构；
6. 在 E2E 错误态场景之后加一条真实查询断言（用真实可达 IP，验证该源单独可用）。

## 验收
- `npm run build` 绿；`node .verify/verify-ui.mjs` 全绿；
- 断网或源失败时页面显示兜底合并结果与 notes，不是白屏/永久 loading；
- README 数据源表同步更新。

## 回滚
数据源接入是加法：revert 对应提交即回滚，无需数据迁移。

## 常见坑
- ip-api.com 仅 http：https 页面必须跳过，静默降级不是 bug；
- 响应 body 是 any——字段拿不到的边界值要 `toNum`/兜底，不要直接断言；
- 匿名接口有频控：禁止在 E2E 里对第三方源做并发压测。
