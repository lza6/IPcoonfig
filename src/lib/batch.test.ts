import { describe, expect, it } from "vitest";
import { batchCsv, parseBatchTargets } from "./batch";

describe("parseBatchTargets", () => {
  it("按换行/逗号/空格拆分并去重", () => {
    expect(parseBatchTargets("8.8.8.8\n1.1.1.1, 8.8.8.8")).toEqual([
      "8.8.8.8",
      "1.1.1.1",
    ]);
  });

  it("丢弃空白、超长与非法字符", () => {
    expect(parseBatchTargets("hello world\nhttps://x/y\na.com")).toEqual([
      "a.com",
    ]);
  });

  it("按 max 截断", () => {
    expect(parseBatchTargets("1.1.1.1\n2.2.2.2\n3.3.3.3", 2)).toEqual([
      "1.1.1.1",
      "2.2.2.2",
    ]);
  });
});

describe("batchCsv", () => {
  it("转义引号并带 BOM", () => {
    const csv = batchCsv([
      {
        target: "1.1.1.1",
        info: {
          ip: "1.1.1.1",
          source: "antping",
          country: "澳大利亚",
          asn: "AS13335",
          asnOwner: 'Cloud"flare',
          security: [],
          notes: ["a,b"],
        },
      },
      { target: "bad", error: '失败 "500"' },
    ]);
    expect(csv.startsWith("﻿")).toBe(true);
    expect(csv).toContain('"Cloud""flare"');
    expect(csv).toContain('"失败 ""500"""');
    expect(csv).toContain('"a,b"');
  });
});
