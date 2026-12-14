import { describe, expect, it } from "vitest";
import type { PortfolioToken } from "./portfolio";
import { allocation } from "./portfolio-view";

const tok = (symbol: string, valueUsd: number | null): PortfolioToken => ({
  mint: symbol,
  kind: "token",
  symbol,
  name: null,
  logoUrl: null,
  decimals: 6,
  amount: 1,
  priceUsd: valueUsd,
  valueUsd,
});

describe("allocation", () => {
  it("splits priced value largest first and skips unpriced tokens", () => {
    const s = allocation([tok("A", 1), tok("B", 3), tok("C", null)]);
    expect(s.map((x) => [x.label, x.pct])).toEqual([
      ["B", 75],
      ["A", 25],
    ]);
  });
  it("groups the tail as Other", () => {
    const s = allocation([tok("A", 50), tok("B", 20), tok("C", 10), tok("D", 10), tok("E", 10)], 4);
    expect(s.map((x) => x.label)).toEqual(["A", "B", "C", "Other"]);
    expect(s[3].valueUsd).toBe(20);
  });
  it("returns nothing when no value is priced", () => {
    expect(allocation([tok("A", null), tok("B", 0)])).toEqual([]);
  });
});
