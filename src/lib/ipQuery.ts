import type { IpInfo, SecurityEntry } from "./types";

const ANTPING = "https://antping.com/geek/network-tools-service";
const TOKEN_KEY = "ipcoonfig:mtoken";

interface AntpingIpData {
  ip: string;
  address: string;
  asn: string;
  asnOwner: string;
  lng: string;
  lat: string;
  risk: string;
  ipSecurity: SecurityEntry[];
}

/** 解析 JWT payload（不校验签名，只读 exp） */
function jwtExp(token: string): number {
  try {
    const payload = JSON.parse(
      atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")),
    );
    return Number(payload.exp) || 0;
  } catch {
    return 0;
  }
}

let tokenInflight: Promise<string> | null = null;

/** antping 匿名 JWT：缓存到 localStorage，剩余 <300s 重取 */
async function getAntpingToken(force = false): Promise<string> {
  if (!force) {
    const cached = localStorage.getItem(TOKEN_KEY);
    if (cached && jwtExp(cached) - 300 > Date.now() / 1000) return cached;
  }
  if (!tokenInflight) {
    tokenInflight = (async () => {
      const res = await fetch(`${ANTPING}/auth/publicKey`, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) throw new Error(`token 签发失败 HTTP ${res.status}`);
      const body = await res.json();
      if (body?.code !== 200 || typeof body.data !== "string")
        throw new Error("token 签发响应异常");
      localStorage.setItem(TOKEN_KEY, body.data);
      return body.data as string;
    })().finally(() => {
      tokenInflight = null;
    });
  }
  return tokenInflight;
}

async function fetchAntping(target: string): Promise<IpInfo> {
  const run = async (token: string) => {
    const res = await fetch(
      `${ANTPING}/ping/getIpAddress?target=${encodeURIComponent(target)}`,
      {
        headers: {
          Accept: "application/json",
          "M-Token": token,
          "app-id": "2",
        },
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (!res.ok) throw new Error(`antping HTTP ${res.status}`);
    const body = await res.json();
    if (body?.code !== 200 || !body.data)
      throw new Error(`antping code ${body?.code ?? "?"}`);
    return body.data as AntpingIpData;
  };
  let data: AntpingIpData;
  try {
    data = await run(await getAntpingToken());
  } catch (err) {
    // 超时/网络错误直接降级到兜底源；仅服务端拒答（token 失效等）才强刷 token 重试一次
    if ((err as Error)?.name === "TimeoutError") throw err;
    data = await run(await getAntpingToken(true));
  }
  const [prov, city, district, ...rest] = String(data.address || "").split("/");
  return {
    ip: data.ip || target,
    source: "antping",
    address: data.address,
    country: "中国",
    prov: prov || undefined,
    city: city || undefined,
    isp: rest.length
      ? rest.join("/")
      : district && isMainlandIsp(district)
        ? district
        : undefined,
    district: district && !isMainlandIsp(district) ? district : undefined,
    asn: data.asn,
    asnOwner: data.asnOwner,
    lat: toNum(data.lat),
    lng: toNum(data.lng),
    riskScore: data.risk,
    security: Array.isArray(data.ipSecurity) ? data.ipSecurity : [],
    notes: [],
  };
}

function isMainlandIsp(s: string): boolean {
  return /电信|联通|移动|广电网|铁通|教育网/.test(s);
}

function toNum(v: unknown): number | undefined {
  const n = typeof v === "string" ? parseFloat(v) : (v as number);
  return Number.isFinite(n) ? n : undefined;
}

async function fetchIpwho(target: string): Promise<IpInfo> {
  const res = await fetch(
    `https://ipwho.is/${encodeURIComponent(target)}?lang=zh-CN`,
    { signal: AbortSignal.timeout(10_000) },
  );
  const body = await res.json();
  if (!body?.success)
    throw new Error(`ipwho.is ${body?.message || "查询失败"}`);
  return {
    ip: body.ip || target,
    source: "ipwho.is",
    country: body.country,
    prov: body.region,
    city: body.city,
    isp: body.connection?.isp || body.connection?.org,
    asn: body.connection?.asn ? `AS${body.connection.asn}` : undefined,
    asnOwner: body.connection?.org,
    lat: toNum(body.latitude),
    lng: toNum(body.longitude),
    security: [],
    notes: [],
  };
}

/** ip-api.com 仅 http 可用（免费版不支持 https）；https 页面自动跳过 */
async function fetchIpApiCom(target: string): Promise<IpInfo> {
  if (location.protocol !== "http:")
    throw new Error("https 环境无法直连 ip-api.com");
  const res = await fetch(
    `http://ip-api.com/json/${encodeURIComponent(target)}?lang=zh-CN&fields=status,message,country,regionName,city,district,lat,lon,isp,org,as,asname,proxy,hosting,mobile,query`,
    { signal: AbortSignal.timeout(10_000) },
  );
  const body = await res.json();
  if (body?.status !== "success")
    throw new Error(`ip-api ${body?.message || "查询失败"}`);
  return {
    ip: body.query || target,
    source: "ip-api",
    country: body.country,
    prov: body.regionName,
    city: body.city,
    isp: body.isp,
    asn: body.as,
    asnOwner: body.org || body.asname,
    lat: toNum(body.lat),
    lng: toNum(body.lon),
    security: [
      {
        source: "ip-api",
        isProxy: !!body.proxy,
        isServer: !!body.hosting,
        ipType: body.hosting ? "托管IP" : body.mobile ? "移动网络" : "商业IP",
      },
    ],
    notes: [],
  };
}

/** 主查询：antping 优先，失败自动兜底 ipwho.is / ip-api.com 并合并有效字段 */
export async function queryIp(target: string): Promise<IpInfo> {
  try {
    return await fetchAntping(target);
  } catch (primaryErr) {
    const errors: string[] = [`antping: ${(primaryErr as Error).message}`];
    const results = await Promise.allSettled([
      fetchIpwho(target),
      fetchIpApiCom(target),
    ]);
    const ok = results
      .filter(
        (r): r is PromiseFulfilledResult<IpInfo> => r.status === "fulfilled",
      )
      .map((r) => r.value);
    results.forEach((r) => {
      if (r.status === "rejected")
        errors.push((r.reason as Error)?.message || String(r.reason));
    });
    if (!ok.length)
      throw new Error(`全部数据源查询失败（${errors.join("；")}）`);
    const [first, second] = ok;
    const merged: IpInfo = {
      ...first,
      source: ok.length > 1 ? "mixed" : first.source,
      security: ok.flatMap((r) => r.security),
      notes: [`antping 主接口不可用，已切换兜底数据源（${errors[0]}）`],
    };
    if (second) {
      merged.prov ||= second.prov;
      merged.city ||= second.city;
      merged.isp ||= second.isp;
      merged.asn ||= second.asn;
      merged.asnOwner ||= second.asnOwner;
      merged.lat ??= second.lat;
      merged.lng ??= second.lng;
    }
    return merged;
  }
}

/** 本机出口 IP */
export async function getMyIp(): Promise<string> {
  try {
    const res = await fetch("https://ipv4.antping.com/", {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(10_000),
    });
    const body = await res.json();
    if (body?.code === 200 && body.data?.ip) return body.data.ip;
    throw new Error("格式异常");
  } catch {
    const res = await fetch("https://ipwho.is/?lang=zh-CN", {
      signal: AbortSignal.timeout(10_000),
    });
    const body = await res.json();
    if (body?.success && body.ip) return body.ip;
    throw new Error("无法获取本机 IP");
  }
}

/** OSM 街道/村庄级地址增强（尽力而为，失败静默）。
 * Nominatim 公共实例限速 1 req/s：按坐标(4 位小数)缓存 + 同 key 单飞，避免重复查询触发滥用封禁。 */
const geocodeCache = new Map<string, string | null>();
const geocodeInflight = new Map<string, Promise<string | null>>();

export async function reverseGeocode(
  lat: number,
  lng: number,
): Promise<string | null> {
  const key = `${lat.toFixed(4)},${lng.toFixed(4)}`;
  if (geocodeCache.has(key)) return geocodeCache.get(key)!;
  const running = geocodeInflight.get(key);
  if (running) return running;
  const task = (async () => {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=16&accept-language=zh-CN`,
        { signal: AbortSignal.timeout(10_000) },
      );
      if (!res.ok) return null;
      const body = await res.json();
      const addr: string | null = body?.display_name || null;
      if (geocodeCache.size >= 50) {
        const oldest = geocodeCache.keys().next().value;
        if (oldest !== undefined) geocodeCache.delete(oldest);
      }
      geocodeCache.set(key, addr);
      return addr;
    } catch {
      return null;
    } finally {
      geocodeInflight.delete(key);
    }
  })();
  geocodeInflight.set(key, task);
  return task;
}
