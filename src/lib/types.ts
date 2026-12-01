export type DataSource =
  "antping" | "ip.net.coffee" | "ipwho.is" | "ip-api" | "qqwry";

export interface SecurityEntry {
  source: string;
  isProxy?: boolean | null;
  isServer?: boolean | null;
  isAbuser?: boolean | null;
  ipType?: string;
  score?: string;
}

export interface IpInfo {
  ip: string;
  source: DataSource | "mixed";
  /** antping 原始归属串：省/市/区/运营商 */
  address?: string;
  country?: string;
  prov?: string;
  city?: string;
  district?: string;
  isp?: string;
  asn?: string;
  asnOwner?: string;
  lat?: number;
  lng?: number;
  /** Scamalytics 0-100，越高风险越大 */
  riskScore?: string;
  security: SecurityEntry[];
  /** 降级、兜底或精度说明 */
  notes: string[];
}
