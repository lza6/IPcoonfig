import { beforeEach, describe, expect, it, vi } from "vitest";
import { getMyIp, queryIp, reverseGeocode } from "./ipQuery";

vi.stubGlobal("localStorage", {
  getItem: () => null,
  setItem: () => {},
});

type FetchHandler = (url: string) => unknown;

function stubFetch(handler: FetchHandler) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL) => {
      const url = String(input);
      const body = handler(url);
      if (body instanceof Response) return body;
      if (body instanceof Error) throw body;
      if (body instanceof Uint8Array)
        return {
          ok: true,
          status: 200,
          arrayBuffer: async () => body.buffer,
        } as unknown as Response;
      return { ok: true, status: 200, json: async () => body } as Response;
    }),
  );
}

beforeEach(() => {
  vi.unstubAllGlobals();
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {} });
});

describe("queryIp", () => {
  it("antping 成功：拆分 address 为 prov/city，运营商名归入 isp", async () => {
    stubFetch((url) => {
      if (url.includes("/auth/publicKey")) return { code: 200, data: "tok" };
      if (url.includes("/ping/getIpAddress"))
        return {
          code: 200,
          data: {
            ip: "1.2.3.4",
            address: "上海市/上海市/浦东新区/电信",
            asn: "AS4812",
            asnOwner: "CHINANET-SH",
            lng: "121.47",
            lat: "31.23",
            risk: "低",
            ipSecurity: [],
          },
        };
      throw new Error(`unexpected url ${url}`);
    });

    const info = await queryIp("1.2.3.4");
    expect(info.source).toBe("antping");
    expect(info.prov).toBe("上海市");
    expect(info.city).toBe("上海市");
    expect(info.isp).toBe("电信");
    expect(info.district).toBe("浦东新区");
    expect(info.lat).toBeCloseTo(31.23);
  });

  it("address 第三段是运营商名时归入 isp，district 置空", async () => {
    stubFetch((url) => {
      if (url.includes("/auth/publicKey")) return { code: 200, data: "tok" };
      if (url.includes("/ping/getIpAddress"))
        return {
          code: 200,
          data: {
            ip: "1.2.3.4",
            address: "北京市/北京市/中国联通",
            lng: "116.4",
            lat: "39.9",
            ipSecurity: [],
          },
        };
      throw new Error(`unexpected url ${url}`);
    });

    const info = await queryIp("1.2.3.4");
    expect(info.isp).toBe("中国联通");
    expect(info.district).toBeUndefined();
  });

  it("antping 失败时兜底 ipwho.is 并合并结果", async () => {
    stubFetch((url) => {
      if (url.includes("antping.com"))
        return new Response("err", { status: 500 });
      if (url.includes("ipwho.is"))
        return {
          success: true,
          ip: "5.6.7.8",
          country: "德国",
          region: "黑森州",
          city: "法兰克福",
          latitude: 50.11,
          longitude: 8.68,
          connection: { isp: "Hetzner", org: "Hetzner Online", asn: 24940 },
        };
      throw new Error("ip-api unreachable");
    });

    const info = await queryIp("5.6.7.8");
    expect(info.source).toBe("ipwho.is");
    expect(info.country).toBe("德国");
    expect(info.isp).toBe("Hetzner");
    expect(info.notes[0]).toContain("antping 主接口不可用");
  });

  it("全部数据源失败时抛出含各源错误的异常", async () => {
    stubFetch((url) => {
      if (url.includes("antping.com"))
        return new Response("err", { status: 500 });
      if (url.includes("ipwho.is")) return { success: false, message: "限流" };
      throw new Error("ip-api unreachable");
    });

    await expect(queryIp("9.9.9.9")).rejects.toThrow(/全部数据源查询失败/);
  });

  it("有效 token 缓存命中时不重新签发 token", async () => {
    const jwt = `h.${btoa(JSON.stringify({ exp: 9_999_999_999 }))}.s`;
    vi.stubGlobal("localStorage", {
      getItem: () => jwt,
      setItem: () => {},
    });
    stubFetch((url) => {
      if (url.includes("/ping/getIpAddress"))
        return {
          code: 200,
          data: { ip: "1.2.3.4", address: "上海市/上海市/浦东新区/电信" },
        };
      throw new Error(`不应请求 ${url}`);
    });

    const info = await queryIp("1.2.3.4");
    expect(info.source).toBe("antping");
  });
});

describe("getMyIp", () => {
  it("antping 主接口成功", async () => {
    stubFetch((url) => {
      if (url.includes("ipv4.antping.com"))
        return { code: 200, data: { ip: "1.1.1.1" } };
      throw new Error(`unexpected url ${url}`);
    });
    await expect(getMyIp()).resolves.toBe("1.1.1.1");
  });

  it("antping 失败时兜底 ipwho.is", async () => {
    stubFetch((url) => {
      if (url.includes("ipv4.antping.com")) throw new Error("down");
      if (url.includes("ipwho.is")) return { success: true, ip: "2.2.2.2" };
      throw new Error(`unexpected url ${url}`);
    });
    await expect(getMyIp()).resolves.toBe("2.2.2.2");
  });

  it("全部失败时抛出异常", async () => {
    stubFetch((url) => {
      if (url.includes("ipv4.antping.com")) throw new Error("down");
      return { success: false };
    });
    await expect(getMyIp()).rejects.toThrow("无法获取本机 IP");
  });
});

describe("reverseGeocode", () => {
  it("成功时返回 display_name 并缓存，同坐标不重复请求", async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ display_name: "上海市黄浦区人民广场" }),
    }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(reverseGeocode(31.2333, 121.475)).resolves.toBe(
      "上海市黄浦区人民广场",
    );
    await expect(reverseGeocode(31.2333, 121.475)).resolves.toBe(
      "上海市黄浦区人民广场",
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("请求失败时静默返回 null", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("offline");
      }),
    );
    await expect(reverseGeocode(50.11, 8.68)).resolves.toBeNull();
  });
});
