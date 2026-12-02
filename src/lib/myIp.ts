import { isIpLiteral } from "./ipQuery";

/** 「我的 IP」源表项：run 抛错 = 该源失败，链自动前进 */
export interface MyIpSource {
  id: string;
  label: string;
  run: (signal: AbortSignal) => Promise<string>;
}

export interface MyIpResult {
  ip: string;
  source: string;
  /** 有第二个源返回相同 IP（交叉验证通过） */
  verified: boolean;
}

export const MY_IP_SOURCES: MyIpSource[] = [
  {
    id: "antping",
    label: "antping",
    run: async (signal) => {
      const res = await fetch("https://ipv4.antping.com/", {
        headers: { Accept: "application/json" },
        signal,
      });
      const body = await res.json();
      if (body?.code !== 200 || !body.data?.ip)
        throw new Error("antping 响应异常");
      return String(body.data.ip);
    },
  },
  {
    id: "ipify",
    label: "ipify",
    run: async (signal) => {
      const res = await fetch("https://api.ipify.org?format=json", { signal });
      const body = await res.json();
      return String(body?.ip ?? "");
    },
  },
  {
    id: "ipapi.is",
    label: "ipapi.is",
    run: async (signal) => {
      const res = await fetch("https://api.ipapi.is/", { signal });
      const body = await res.json();
      return String(body?.ip ?? "");
    },
  },
  {
    id: "ipwho.is",
    label: "ipwho.is",
    run: async (signal) => {
      const res = await fetch("https://ipwho.is/?lang=zh-CN", { signal });
      const body = await res.json();
      if (!body?.success || !body.ip) throw new Error("ipwho.is 响应异常");
      return String(body.ip);
    },
  },
  {
    id: "ipapi.co",
    label: "ipapi.co",
    run: async (signal) => {
      const res = await fetch("https://ipapi.co/json/", { signal });
      const body = await res.json();
      // 限流时返回 { error: true, reason: "RateLimited" }，校验层会按无效拒收
      if (!body?.ip) throw new Error(`ipapi.co ${body?.reason || "响应异常"}`);
      return String(body.ip);
    },
  },
];

/**
 * 源表驱动取号链：逐源尝试 + IP 字面量校验 + 双源共识。
 * - 任一源抛错/返回非法格式 → 跳过继续；链本身不因单源失败中止
 * - 拿到首个候选后再试至多 2 个源做交叉验证（对抗代理分流导致的出口不一致）
 * - 全部失败才抛出（错误信息含各源失败原因）
 */
export async function getMyIp(
  sources: MyIpSource[] = MY_IP_SOURCES,
  opts: { timeoutMs?: number; budgetMs?: number } = {},
): Promise<MyIpResult> {
  const timeoutMs = opts.timeoutMs ?? 5000;
  const deadline = Date.now() + (opts.budgetMs ?? 12_000);
  const errors: string[] = [];
  let candidate: { ip: string; source: string } | null = null;
  let extraTries = 0;
  for (const src of sources) {
    if (candidate && (extraTries >= 2 || Date.now() >= deadline)) break;
    if (candidate) extraTries++;
    try {
      const ip = (await src.run(AbortSignal.timeout(timeoutMs))).trim();
      if (!isIpLiteral(ip))
        throw new Error(`返回无效 IP「${ip.slice(0, 40)}」`);
      if (!candidate) candidate = { ip, source: src.label };
      else if (ip === candidate.ip) return { ...candidate, verified: true };
      else errors.push(`${src.label} 返回不一致 IP（${ip}）`);
    } catch (e) {
      errors.push(`${src.label}: ${(e as Error)?.message || String(e)}`);
    }
  }
  if (candidate) return { ...candidate, verified: false };
  throw new Error(`无法获取本机 IP（${errors.join("；")}）`);
}
