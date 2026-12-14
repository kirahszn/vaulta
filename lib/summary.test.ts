import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ActivityEntry, ActivityMove } from "@/lib/activity-shared";
import type { HeliusTransfer } from "@/lib/providers/helius";

// Providers are mocked: no real requests, no keys.
vi.mock("@/lib/providers/helius", () => ({ fetchTransfers: vi.fn() }));
vi.mock("@/lib/providers/coingecko", () => ({
  fetchDailyCloses: vi.fn(async (_mint?: string, days?: string[]) => ({ prices: Object.fromEntries((days ?? []).map((d) => [d, 100])) })),
  fetchTokenPrices: vi.fn(async () => ({})),
  fetchTokenSymbols: vi.fn(async () => ({ symbols: {} })),
}));

import { fetchTransfers } from "@/lib/providers/helius";
import { fetchTokenPrices } from "@/lib/providers/coingecko";
import { NATIVE_SOL_MINT } from "@/lib/mints";
import {
  MAX_SUMMARY_PAGES,
  availableMonths,
  getMonthSummary,
  isAllowedMonth,
  monthLabel,
  monthRange,
  summarizeMonth,
} from "@/lib/summary";

const NOW = Date.parse("2026-12-14T07:00:00Z");
const WALLET = "DJqDAuW1kAwU9gV6onVNGqh3fyVGoTdZJz8hHQ7XLEdG";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const ts = (iso: string) => Date.parse(iso) / 1000;
const sig = (n: number) => `Sig${String(n).padStart(4, "0")}${"z".repeat(60)}`;

const move = (over: Partial<ActivityMove>): ActivityMove => ({
  direction: "in",
  mint: NATIVE_SOL_MINT,
  kind: "native-sol",
  symbol: "SOL",
  amount: 1,
  counterparty: null,
  counterpartyShort: null,
  valueThenUsd: 100,
  valueNowUsd: null,
  ...over,
});
const entry = (n: number, iso: string, moves: ActivityMove[]): ActivityEntry => ({ signature: sig(n), timestamp: ts(iso), day: iso.slice(0, 10), moves });

describe("months", () => {
  it("offers the current UTC month and the 6 before it", () => {
    expect(availableMonths(NOW)).toEqual(["2026-12", "2026-11", "2026-10", "2026-09", "2026-08", "2026-07", "2026-06"]);
  });

  it("crosses year boundaries", () => {
    expect(availableMonths(Date.parse("2027-02-01T00:00:00Z")).slice(-2)).toEqual(["2026-09", "2026-08"]);
  });

  it("rejects malformed, future and too-old months", () => {
    for (const bad of ["2026-13", "2026-1", "26-11", "2027-01", "2026-05", "", null, "2026-11; drop"]) {
      expect(isAllowedMonth(bad, NOW)).toBe(false);
    }
    expect(isAllowedMonth("2026-06", NOW)).toBe(true);
  });

  it("uses UTC month bounds, end exclusive", () => {
    expect(monthRange("2026-11")).toEqual({ startSec: ts("2026-11-01T00:00:00Z"), endSec: ts("2026-12-01T00:00:00Z") });
    expect(monthRange("2026-12").endSec).toBe(ts("2027-01-01T00:00:00Z"));
  });

  it("shows the year only when it differs from now", () => {
    expect(monthLabel("2026-11", NOW)).toBe("November");
    expect(monthLabel("2026-11", Date.parse("2027-01-05T00:00:00Z"))).toBe("November 2026");
  });
});

describe("summarizeMonth", () => {
  const opts = { address: WALLET, month: "2026-11", complete: true, nowMs: NOW };

  it("totals received and sent USD and builds the plain-English sentence", () => {
    const s = summarizeMonth(
      [
        entry(1, "2026-11-20T10:00:00Z", [move({ amount: 2, valueThenUsd: 250.5 })]),
        entry(2, "2026-11-05T10:00:00Z", [
          move({ direction: "out", amount: 0.5, valueThenUsd: 60 }),
          move({ direction: "in", mint: USDC, kind: "token", symbol: "USDC", amount: 59.9, valueThenUsd: 59.9 }),
        ]),
      ],
      opts,
    );
    expect(s.receivedUsd).toBeCloseTo(310.4);
    expect(s.sentUsd).toBe(60);
    expect(s.transactionCount).toBe(2);
    expect(s.sentence).toBe("In November you received $310.40 and sent $60.00 across 2 transactions.");
    const sol = s.tokens.find((t) => t.symbol === "SOL")!;
    expect(sol).toMatchObject({ receivedAmount: 2, sentAmount: 0.5, netAmount: 1.5, receivedUsd: 250.5, sentUsd: 60 });
  });

  it("only counts the month, using UTC boundaries", () => {
    const s = summarizeMonth(
      [
        entry(1, "2026-12-01T00:00:00Z", [move({})]), // next month
        entry(2, "2026-11-30T23:59:59Z", [move({ valueThenUsd: 7 })]),
        entry(3, "2026-11-01T00:00:00Z", [move({ valueThenUsd: 3 })]),
        entry(4, "2026-10-31T23:59:59Z", [move({})]), // previous month
      ],
      opts,
    );
    expect(s.transactionCount).toBe(2);
    expect(s.receivedUsd).toBe(10);
  });

  it("leaves unpriced transfers out of totals, says so, and shows the token value as unavailable (not $0)", () => {
    const s = summarizeMonth(
      [entry(1, "2026-11-20T10:00:00Z", [move({ valueThenUsd: 40 }), move({ mint: USDC, kind: "token", symbol: "USDC", valueThenUsd: null })])],
      opts,
    );
    expect(s.receivedUsd).toBe(40);
    expect(s.unpricedTransfers).toBe(1);
    expect(s.tokens.find((t) => t.symbol === "USDC")!.receivedUsd).toBeNull();
    expect(s.sentence).toBe("In November you received $40.00 and sent nothing across 1 transaction, not counting 1 transfer without a price.");
  });

  it("reports an unknown total when nothing in that direction has a price", () => {
    const s = summarizeMonth([entry(1, "2026-11-20T10:00:00Z", [move({ direction: "out", valueThenUsd: null })])], opts);
    expect(s.sentUsd).toBeNull();
    expect(s.sentence).toContain("sent tokens of unknown value");
  });

  it("counts unclear moves separately and never in totals", () => {
    const s = summarizeMonth(
      [entry(1, "2026-11-20T10:00:00Z", [move({ direction: "unknown" }), move({ amount: null }), move({ mint: null, kind: "unknown" })])],
      opts,
    );
    expect(s.unclearTransfers).toBe(3);
    expect(s.receivedUsd).toBe(0);
    expect(s.tokens).toEqual([]);
  });

  it("handles an empty month, the current month, and incomplete loads", () => {
    expect(summarizeMonth([], opts).sentence).toBe("In November this wallet had no transfers.");
    expect(summarizeMonth([entry(1, "2026-12-10T00:00:00Z", [move({})])], { ...opts, month: "2026-12" }).sentence).toMatch(/^So far in December you received/);
    const partial = summarizeMonth([], { ...opts, complete: false });
    expect(partial.complete).toBe(false);
    expect(partial.sentence).toContain("incomplete");
  });
});

describe("getMonthSummary (paging)", () => {
  const mocked = vi.mocked(fetchTransfers);
  beforeEach(() => mocked.mockReset());

  const row = (n: number, iso: string): HeliusTransfer => ({
    signature: sig(n),
    timestamp: ts(iso),
    direction: "in",
    counterparty: "iGdFcQoyR2MwbXMHQskhmNsqddZ6rinsipHc4TNSdwu",
    mint: NATIVE_SOL_MINT,
    symbol: "SOL",
    amount: 1,
    decimals: 9,
  });

  it("stops paging once it passes the start of the month and values only that month", async () => {
    vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
    try {
      mocked
        .mockResolvedValueOnce({ rows: [row(1, "2026-12-02T00:00:00Z"), row(2, "2026-11-25T00:00:00Z")], nextCursor: sig(2), hasMore: true })
        .mockResolvedValueOnce({ rows: [row(3, "2026-11-10T00:00:00Z"), row(4, "2026-10-30T00:00:00Z")], nextCursor: sig(4), hasMore: true });
      const s = await getMonthSummary(WALLET, "2026-11");
      expect(mocked).toHaveBeenCalledTimes(2);
      expect(mocked.mock.calls[1][1]).toBe(sig(2)); // pages with the previous cursor
      expect(s.complete).toBe(true);
      expect(s.transactionCount).toBe(2);
      expect(s.receivedUsd).toBe(200); // 2 × 1 SOL × $100 mocked close
      expect(vi.mocked(fetchTokenPrices)).not.toHaveBeenCalled(); // summary needs no "worth now"
    } finally {
      vi.useRealTimers();
    }
  });

  it("marks the summary incomplete when the page cap is hit before the month starts", async () => {
    let n = 0;
    mocked.mockImplementation(async () => {
      n++;
      return { rows: [row(n, "2026-12-10T00:00:00Z")], nextCursor: sig(n), hasMore: true };
    });
    const s = await getMonthSummary(WALLET, "2026-11");
    expect(mocked).toHaveBeenCalledTimes(MAX_SUMMARY_PAGES);
    expect(s.complete).toBe(false);
  });

  it("is complete when the wallet runs out of history", async () => {
    mocked.mockResolvedValueOnce({ rows: [row(1, "2026-11-15T00:00:00Z")], nextCursor: null, hasMore: false });
    const s = await getMonthSummary(WALLET, "2026-11");
    expect(s.complete).toBe(true);
    expect(mocked).toHaveBeenCalledTimes(1);
  });
});
