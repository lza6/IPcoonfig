import type { IpInfo } from "./types";

export const BATCH_MAX = 50;

export interface BatchResult {
  target: string;
  info?: IpInfo;
  error?: string;
}

/** 多行/逗号/空格分隔，去重、截断到上限；明显非法项直接丢弃 */
export function parseBatchTargets(input: string, max = BATCH_MAX): string[] {
  const out: string[] = [];
  for (const raw of input.split(/[\n,;]+/)) {
    const v = raw.trim();
    if (!v || v.length > 253) continue;
    if (!/^[\p{L}\p{N}._:-]+$/u.test(v)) continue;
    if (!out.includes(v)) out.push(v);
    if (out.length >= max) break;
  }
  return out;
}

/** CSV 导出（带 BOM，Excel 直接识别 UTF-8） */
export function batchCsv(rows: BatchResult[]): string {
  const header = [
    "IP/域名",
    "归属",
    "ASN",
    "运营商",
    "风险",
    "来源",
    "备注",
    "错误",
  ];
  const lines = rows.map((r) => {
    const i = r.info;
    const region = i
      ? i.address?.replaceAll("/", " / ") ||
        [i.country, i.prov, i.city].filter(Boolean).join(" / ")
      : "";
    return [
      r.target,
      region,
      i?.asn ?? "",
      i?.asnOwner || i?.isp || "",
      i?.riskScore ?? "",
      i?.source ?? "",
      i?.notes.join(" | ") ?? "",
      r.error ?? "",
    ];
  });
  return (
    "﻿" +
    [header, ...lines]
      .map((row) =>
        row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(","),
      )
      .join("\r\n")
  );
}
