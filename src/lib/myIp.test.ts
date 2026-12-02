import { beforeEach, describe, expect, it, vi } from "vitest";
import { getMyIp, MY_IP_SOURCES, type MyIpSource } from "./myIp";

beforeEach(() => {
  vi.unstubAllGlobals();
});

type FetchHandler = (url: string) => unknown;

function stubFetch(handler: FetchHandler) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL) => {
      const url = String(input);
      const body = handler(url);
      if (body instanceof Response) return body;
      return { ok: true, status: 200, json: async () => body } as Response;
    }),
  );
}

/** 注入式源表：按脚本返回 IP 或抛错，并记录调用顺序 */
function scriptedSources(script: Record<string, string | Error>): {
  sources: MyIpSource[];
  calls: string[];
} {
  const calls: string[] = [];
  const sources = Object.entries(script).map(([id, value]) => ({
    id,
    label: id,
    run: async () => {
      calls.push(id);
      if (value instanceof Error) throw value;
      return value;
    },
  }));
  return { sources, calls };
}

describe("getMyIp 源表链", () => {
  it("首源成功后由第二源交叉验证（verified）", async () => {
    const { sources, calls } = scriptedSources({
      a: "1.1.1.1",
      b: "1.1.1.1",
      c: "9.9.9.9",
    });
    const r = await getMyIp(sources);
    expect(r).toEqual({ ip: "1.1.1.1", source: "a", verified: true });
    expect(calls).toEqual(["a", "b"]); // 确认即停，不再试第三个源
  });

  it("单源失败不中止链：下一源接管并被后续源确认", async () => {
    const { sources, calls } = scriptedSources({
      a: new Error("down"),
      b: "2.2.2.2",
      c: "2.2.2.2",
    });
    const r = await getMyIp(sources);
    expect(r).toEqual({ ip: "2.2.2.2", source: "b", verified: true });
    expect(calls).toEqual(["a", "b", "c"]);
  });

  it("非法 IP 被校验拒收，链继续", async () => {
    const { sources, calls } = scriptedSources({
      a: "RateLimited",
      b: "not-an-ip",
      c: "3.3.3.3",
      d: "3.3.3.3",
    });
    const r = await getMyIp(sources);
    expect(r.ip).toBe("3.3.3.3");
    expect(r.verified).toBe(true);
    expect(calls).toEqual(["a", "b", "c", "d"]);
  });

  it("多源出口不一致：最多再试 2 源做确认，仍分歧则返回首候选（未验证）", async () => {
    const { sources, calls } = scriptedSources({
      a: "1.1.1.1",
      b: "2.2.2.2",
      c: "3.3.3.3",
      d: "4.4.4.4",
      e: "5.5.5.5",
    });
    const r = await getMyIp(sources);
    expect(r).toEqual({ ip: "1.1.1.1", source: "a", verified: false });
    expect(calls).toEqual(["a", "b", "c"]); // 候选后只额外试 2 个源
  });

  it("候选前的失败次数不计入确认预算", async () => {
    const { sources, calls } = scriptedSources({
      a: new Error("down"),
      b: "1.1.1.1",
      c: "2.2.2.2",
      d: "1.1.1.1",
    });
    // 预算只统计候选之后的尝试：c 用掉 1 次，d 用掉第 2 次并确认成功
    const r = await getMyIp(sources);
    expect(r).toEqual({ ip: "1.1.1.1", source: "b", verified: true });
    expect(calls).toEqual(["a", "b", "c", "d"]);
  });

  it("预算耗尽：拿到候选即停，不再尝试确认", async () => {
    const { sources, calls } = scriptedSources({
      a: "1.1.1.1",
      b: "1.1.1.1",
    });
    const r = await getMyIp(sources, { budgetMs: 0 });
    expect(r).toEqual({ ip: "1.1.1.1", source: "a", verified: false });
    expect(calls).toEqual(["a"]);
  });

  it("全部源失败时抛出含各源原因的聚合错误", async () => {
    const { sources } = scriptedSources({
      a: new Error("timeout"),
      b: "garbage",
    });
    await expect(getMyIp(sources)).rejects.toThrow(/无法获取本机 IP/);
    await expect(getMyIp(sources)).rejects.toThrow(/a: timeout/);
  });
});

describe("getMyIp 默认源表（真实 URL 映射）", () => {
  it("antping 成功 + ipify 确认", async () => {
    stubFetch((url) => {
      if (url.includes("ipv4.antping.com"))
        return { code: 200, data: { ip: "1.1.1.1" } };
      if (url.includes("api.ipify.org")) return { ip: "1.1.1.1" };
      throw new Error(`unexpected url ${url}`);
    });
    const r = await getMyIp();
    expect(r).toEqual({ ip: "1.1.1.1", source: "antping", verified: true });
  });

  it("antping 失败：ipify 出号、ipapi.is 确认", async () => {
    stubFetch((url) => {
      if (url.includes("ipv4.antping.com")) throw new Error("down");
      if (url.includes("api.ipify.org")) return { ip: "2.2.2.2" };
      if (url.includes("api.ipapi.is")) return { ip: "2.2.2.2" };
      throw new Error(`unexpected url ${url}`);
    });
    const r = await getMyIp();
    expect(r).toEqual({ ip: "2.2.2.2", source: "ipify", verified: true });
  });

  it("antping 业务码非 200 时按失败处理，链继续", async () => {
    stubFetch((url) => {
      if (url.includes("ipv4.antping.com")) return { code: 500 };
      if (url.includes("api.ipify.org")) return { ip: "1.1.1.1" };
      if (url.includes("api.ipapi.is")) return { ip: "1.1.1.1" };
      throw new Error(`unexpected url ${url}`);
    });
    const r = await getMyIp();
    expect(r).toEqual({ ip: "1.1.1.1", source: "ipify", verified: true });
  });

  it("ipwho.is 业务失败被跳过，ipapi.co 末端兜底出号（未交叉验证）", async () => {
    stubFetch((url) => {
      if (url.includes("ipv4.antping.com")) throw new Error("down");
      if (url.includes("api.ipify.org")) throw new Error("down");
      if (url.includes("api.ipapi.is")) throw new Error("down");
      if (url.includes("ipwho.is")) return { success: false };
      if (url.includes("ipapi.co")) return { ip: "3.3.3.3" };
      throw new Error(`unexpected url ${url}`);
    });
    const r = await getMyIp();
    expect(r).toEqual({ ip: "3.3.3.3", source: "ipapi.co", verified: false });
  });

  it("ipapi.co 限流响应按失败处理（error:true 不算有效 IP）", async () => {
    stubFetch((url) => {
      if (url.includes("ipv4.antping.com")) throw new Error("down");
      if (url.includes("api.ipify.org")) throw new Error("down");
      if (url.includes("api.ipapi.is")) throw new Error("down");
      if (url.includes("ipwho.is")) throw new Error("down");
      if (url.includes("ipapi.co"))
        return { error: true, reason: "RateLimited" };
      throw new Error(`unexpected url ${url}`);
    });
    await expect(getMyIp()).rejects.toThrow(/ipapi\.co RateLimited/);
  });

  it("源表按优先级排列（antping → ipify → ipapi.is → ipwho.is → ipapi.co）", () => {
    expect(MY_IP_SOURCES.map((s) => s.id)).toEqual([
      "antping",
      "ipify",
      "ipapi.is",
      "ipwho.is",
      "ipapi.co",
    ]);
  });
});
