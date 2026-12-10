import { describe, expect, it } from "vitest";
import { DailyPriceCache, closeFromOhlcv, closeFromRangeSeries, pickTopPoolAddress, utcDay } from "@/lib/history";

const ms = (iso: string) => Date.parse(iso);
const sec = (iso: string) => ms(iso) / 1000;

describe("utcDay", () => {
  it("uses the UTC calendar day, not local time", () => {
    expect(utcDay(ms("2026-12-09T23:30:00Z"))).toBe("2026-12-09");
    expect(utcDay(ms("2026-12-10T00:00:00Z"))).toBe("2026-12-10");
  });
});

describe("closeFromOhlcv (token pools)", () => {
  // [unix_s, open, high, low, close, volume], newest first like CoinGecko
  const list = [
    [sec("2026-12-10T00:00:00Z"), 1, 1, 1, 0.2, 10],
    [sec("2026-12-08T00:00:00Z"), 1, 1, 1, 0.18, 10],
  ];

  it("uses the candle of the transfer's own UTC day", () => {
    expect(closeFromOhlcv(list, "2026-12-10")).toBe(0.2);
    expect(closeFromOhlcv(list, "2026-12-08")).toBe(0.18);
  });

  it("returns null for a missing day instead of carrying the previous day forward", () => {
    expect(closeFromOhlcv(list, "2026-12-09")).toBeNull();
    expect(closeFromOhlcv(list, "2026-12-07")).toBeNull();
  });

  it("returns null (not 0) for zero or missing closes", () => {
    expect(closeFromOhlcv([[sec("2026-12-01T00:00:00Z"), 1, 1, 1, 0, 0]], "2026-12-01")).toBeNull();
    expect(closeFromOhlcv([[sec("2026-12-01T00:00:00Z"), 1, 1, 1, null, 0]], "2026-12-01")).toBeNull();
  });
});

describe("closeFromRangeSeries (SOL)", () => {
  const now = ms("2026-12-10T16:30:00Z");
  // daily points at 00:00 UTC plus a final "now" point, like market_chart/range > 90 days
  const series: Array<[number, number | null]> = [
    [ms("2026-12-07T00:00:00Z"), 60],
    [ms("2026-12-08T00:00:00Z"), 62],
    // 2026-12-09 00:00 missing
    [ms("2026-12-10T00:00:00Z"), 64],
    [ms("2026-12-10T16:25:00Z"), 59],
  ];

  it("uses the next day's 00:00 point as a past day's close", () => {
    expect(closeFromRangeSeries(series, "2026-12-07", now)).toBe(62);
    expect(closeFromRangeSeries(series, "2026-12-09", now)).toBe(64);
  });

  it("returns null when the close point is missing (no carry-forward)", () => {
    expect(closeFromRangeSeries(series, "2026-12-08", now)).toBeNull();
    expect(closeFromRangeSeries(series, "2026-12-01", now)).toBeNull();
  });

  it("uses the latest point so far for today", () => {
    expect(closeFromRangeSeries(series, "2026-12-10", now)).toBe(59);
  });

  it("does not use yesterday's data for today when today has no points", () => {
    const s: Array<[number, number | null]> = [[ms("2026-12-09T00:00:00Z"), 70]];
    expect(closeFromRangeSeries(s, "2026-12-10", now)).toBeNull();
  });
});

describe("pickTopPoolAddress", () => {
  it("picks the pool with the most liquidity, not the first one", () => {
    const pools = [
      { attributes: { address: "A", reserve_in_usd: "100.5" } },
      { attributes: { address: "B", reserve_in_usd: "5000" } },
      { attributes: { address: "C", reserve_in_usd: null } },
    ];
    expect(pickTopPoolAddress(pools)).toBe("B");
  });
  it("returns null when there are no usable pools", () => {
    expect(pickTopPoolAddress([])).toBeNull();
    expect(pickTopPoolAddress(undefined)).toBeNull();
    expect(pickTopPoolAddress([{ attributes: {} }])).toBeNull();
  });
});

describe("DailyPriceCache", () => {
  it("distinguishes a miss (undefined) from a known-unavailable day (null)", () => {
    const c = new DailyPriceCache(() => ms("2026-12-10T12:00:00Z"));
    expect(c.get("m", "2026-12-01")).toBeUndefined();
    c.set("m", "2026-12-01", null);
    expect(c.get("m", "2026-12-01")).toBeNull();
  });

  it("keeps past days but expires today's price after 5 minutes", () => {
    let now = ms("2026-12-10T12:00:00Z");
    const c = new DailyPriceCache(() => now);
    c.set("m", "2026-12-09", 10);
    c.set("m", "2026-12-10", 11);
    now += 4 * 60_000;
    expect(c.get("m", "2026-12-10")).toBe(11);
    now += 2 * 60_000;
    expect(c.get("m", "2026-12-10")).toBeUndefined();
    expect(c.get("m", "2026-12-09")).toBe(10);
  });
});
