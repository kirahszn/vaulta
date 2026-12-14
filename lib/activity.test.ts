import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ProviderError } from "@/lib/errors";
import type { HeliusTransfer } from "@/lib/providers/helius";

// Network layer is mocked: no real requests, no keys.
vi.mock("@/lib/providers/http", () => ({ fetchJson: vi.fn() }));

import { fetchJson } from "@/lib/providers/http";
import { applySymbols, groupTransfers, isValidCursor, mergeEntries, needsSymbol, valueEntries, type PriceLookups } from "@/lib/activity-shared";
import { fetchDailyCloses, fetchTokenSymbols } from "@/lib/providers/coingecko";
import { NATIVE_SOL_MINT, WRAPPED_SOL_MINT } from "@/lib/mints";

const SIG_A = "5XzGqrs3BaAiuzt6aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
const SIG_B = "2ovtL7BDeKjm3nJ5bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";
const SIG_C = "gLfQwodeng4NjMzHcccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const ts = (iso: string) => Date.parse(iso) / 1000;

const row = (over: Partial<HeliusTransfer>): HeliusTransfer => ({
  signature: SIG_A,
  timestamp: ts("2026-12-10T15:50:00Z"),
  direction: "in",
  counterparty: "iGdFcQoyR2MwbXMHQskhmNsqddZ6rinsipHc4TNSdwu",
  mint: NATIVE_SOL_MINT,
  symbol: "SOL",
  amount: 0.0393596,
  decimals: 9,
  ...over,
});

describe("groupTransfers", () => {
  it("groups rows with the same signature into one entry, keeping order", () => {
    const entries = groupTransfers([
      row({ signature: SIG_A }),
      row({ signature: SIG_B, timestamp: ts("2026-10-11T08:54:00Z"), amount: 0.00148844, counterparty: "2FpKrL3B81seZnSyWiEstVYdb8YHgXHwqv68DCzAvbWV" }),
      row({ signature: SIG_B, timestamp: ts("2026-10-11T08:54:00Z"), amount: 0.00148844, counterparty: "FEYuwvzjSUCzRP4k3XM8fs1VWokWE4tfyXGDTYDExgAt" }),
      row({ signature: SIG_C, timestamp: ts("2026-04-13T12:03:00Z") }),
    ]);
    expect(entries.map((e) => e.signature)).toEqual([SIG_A, SIG_B, SIG_C]);
    expect(entries[1].moves).toHaveLength(2);
    expect(entries[1].moves.map((m) => m.counterpartyShort)).toEqual(["2FpK…vbWV", "FEYu…xgAt"]);
    expect(entries[1].day).toBe("2026-10-11");
  });

  it("labels unclear data as Unknown instead of guessing", () => {
    const [e] = groupTransfers([row({ direction: "self", mint: null, symbol: null, counterparty: "", amount: null, amountRaw: null })]);
    const m = e.moves[0];
    expect(m.direction).toBe("unknown");
    expect(m.symbol).toBe("Unknown");
    expect(m.kind).toBe("unknown");
    expect(m.counterparty).toBeNull();
    expect(m.counterpartyShort).toBeNull();
    expect(m.amount).toBeNull();
  });

  it("names native SOL and wrapped SOL distinctly", () => {
    const [e] = groupTransfers([row({ mint: NATIVE_SOL_MINT, symbol: "SOL" }), row({ mint: WRAPPED_SOL_MINT, symbol: "SOL" })]);
    expect(e.moves.map((m) => [m.kind, m.symbol])).toEqual([
      ["native-sol", "SOL"],
      ["wrapped-sol", "wSOL"],
    ]);
  });

  it("uses the UTC day of the transaction", () => {
    const [e] = groupTransfers([row({ timestamp: ts("2026-12-09T23:30:00Z") })]);
    expect(e.day).toBe("2026-12-09");
  });
});

describe("mergeEntries (Load more)", () => {
  it("merges a transaction split across pages without duplicating moves", () => {
    const page1 = groupTransfers([row({ signature: SIG_A }), row({ signature: SIG_B, counterparty: "X1111111111111111111111111111111", timestamp: ts("2026-10-11T08:54:00Z") })]);
    const page2 = groupTransfers([
      row({ signature: SIG_B, counterparty: "X1111111111111111111111111111111", timestamp: ts("2026-10-11T08:54:00Z") }), // duplicate
      row({ signature: SIG_B, counterparty: "Y1111111111111111111111111111111", timestamp: ts("2026-10-11T08:54:00Z") }), // new move
      row({ signature: SIG_C, timestamp: ts("2026-04-13T12:03:00Z") }),
    ]);
    const merged = mergeEntries(page1, page2);
    expect(merged.map((e) => e.signature)).toEqual([SIG_A, SIG_B, SIG_C]);
    expect(merged[1].moves.map((m) => m.counterparty)).toEqual(["X1111111111111111111111111111111", "Y1111111111111111111111111111111"]);
    expect(page1[1].moves).toHaveLength(1); // inputs not mutated
  });
});

describe("valueEntries", () => {
  const lookups = (daily: Record<string, number | null>, current: Record<string, number | null>): PriceLookups => ({
    dailyClose: (pm, day) => daily[`${pm}|${day}`] ?? null,
    current: (pm) => current[pm] ?? null,
  });

  it("values native SOL with the wrapped SOL price on the transfer's day", () => {
    const [e] = valueEntries(groupTransfers([row({ amount: 2 })]), lookups({ [`${WRAPPED_SOL_MINT}|2026-12-10`]: 60 }, { [WRAPPED_SOL_MINT]: 59 }));
    expect(e.moves[0].valueThenUsd).toBe(120);
    expect(e.moves[0].valueNowUsd).toBe(118);
  });

  it("keeps null (never 0) when a past price or current price is missing", () => {
    const [e] = valueEntries(groupTransfers([row({ mint: USDC, symbol: "USDC", amount: 5 })]), lookups({}, {}));
    expect(e.moves[0].valueThenUsd).toBeNull();
    expect(e.moves[0].valueNowUsd).toBeNull();
  });

  it("values then and now independently", () => {
    const [e] = valueEntries(groupTransfers([row({ mint: USDC, symbol: "USDC", amount: 5 })]), lookups({}, { [USDC]: 1 }));
    expect(e.moves[0].valueThenUsd).toBeNull();
    expect(e.moves[0].valueNowUsd).toBe(5);
  });

  it("returns null values when the amount or token is unknown", () => {
    const [e] = valueEntries(
      groupTransfers([row({ amount: null, amountRaw: null }), row({ mint: null })]),
      lookups({ [`${WRAPPED_SOL_MINT}|2026-12-10`]: 60 }, { [WRAPPED_SOL_MINT]: 59 }),
    );
    for (const m of e.moves) {
      expect(m.valueThenUsd).toBeNull();
      expect(m.valueNowUsd).toBeNull();
    }
  });
});

describe("isValidCursor", () => {
  it("accepts base58 signatures and rejects anything else", () => {
    expect(isValidCursor(SIG_A)).toBe(true);
    for (const bad of ["", "short", "0OIl" + "1".repeat(40), SIG_A + "&x=1", "../etc", "a".repeat(129), null]) {
      expect(isValidCursor(bad)).toBe(false);
    }
  });
});

describe("fetchDailyCloses (cache + missing days)", () => {
  const mocked = vi.mocked(fetchJson);
  // URLs of real calls. (Vitest 5 may also invoke the mock once with no arguments; ignore those.)
  const urls = () => mocked.mock.calls.map((c) => c[1]).filter((u): u is string => typeof u === "string");
  // Route a URL to a canned response; tolerate a missing URL.
  const respond = (handler: (url: string) => unknown) =>
    mocked.mockImplementation((async (_p: unknown, url?: string) => (typeof url === "string" ? handler(url) : {})) as typeof fetchJson);

  beforeAll(() => vi.stubEnv("COINGECKO_DEMO_API_KEY", "test-demo-key-123"));
  afterAll(() => vi.unstubAllEnvs());
  beforeEach(() => mocked.mockReset());

  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
  const twoDaysAgo = new Date(Date.now() - 2 * 86_400_000).toISOString().slice(0, 10);
  const startSec = (d: string) => Date.parse(`${d}T00:00:00Z`) / 1000;

  it("prices a token from its top pool's daily candle, caches it, and leaves missing days null", async () => {
    const mint = "TokenAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
    respond((url) =>
      url.endsWith("/pools")
        ? { data: [{ attributes: { address: "SmallPool", reserve_in_usd: "10" } }, { attributes: { address: "BigPool", reserve_in_usd: "9999" } }] }
        : // yesterday has a candle; twoDaysAgo does not
          { data: { attributes: { ohlcv_list: [[startSec(yesterday), 1, 1, 1, 0.5, 100]] } } },
    );

    const first = await fetchDailyCloses(mint, [yesterday, twoDaysAgo]);
    expect(first.prices).toEqual({ [yesterday]: 0.5, [twoDaysAgo]: null });
    expect(urls()).toHaveLength(2); // pools + ohlcv
    expect(urls()[1]).toContain("/pools/BigPool/ohlcv/day");
    expect(urls()[1]).toContain(`token=${mint}`);

    const second = await fetchDailyCloses(mint, [yesterday, twoDaysAgo]);
    expect(second.prices).toEqual(first.prices);
    expect(urls()).toHaveLength(2); // served from cache, incl. the known-missing day
  });

  it("does not cache failures, so the next request retries", async () => {
    const mint = "TokenBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB";
    respond(() => {
      throw new ProviderError("coingecko", "RATE_LIMITED", "slow down", 429);
    });
    const failed = await fetchDailyCloses(mint, [yesterday]);
    expect(failed.prices[yesterday]).toBeNull();
    expect(failed.error?.code).toBe("RATE_LIMITED");

    mocked.mockReset();
    respond((url) =>
      url.includes("/ohlcv/") ? { data: { attributes: { ohlcv_list: [[startSec(yesterday), 1, 1, 1, 2, 1]] } } } : { data: [{ attributes: { address: "P", reserve_in_usd: "1" } }] },
    );
    const retried = await fetchDailyCloses(mint, [yesterday]);
    expect(retried.prices[yesterday]).toBe(2);
    expect(retried.error).toBeUndefined();
  });

  const fromParam = (url: string) => Number(new URL(url).searchParams.get("from")) * 1000;
  const todayStart = Date.parse(`${today}T00:00:00Z`);

  it("prices SOL from market_chart/range: past day uses next day's 00:00 point, today uses today's latest intraday point", async () => {
    respond((url) =>
      fromParam(url) >= todayStart
        ? { prices: [[todayStart + 5 * 60_000, 62.5], [Date.now() - 60_000, 63]] } // intraday call
        : { prices: [[Date.parse(`${yesterday}T00:00:00Z`), 61], [todayStart, 62]] }, // daily call (no intraday points)
    );
    const r = await fetchDailyCloses(WRAPPED_SOL_MINT, [yesterday, today, twoDaysAgo]);
    expect(r.prices[twoDaysAgo]).toBe(61);
    expect(r.prices[yesterday]).toBe(62);
    expect(r.prices[today]).toBe(63);
    expect(urls()).toHaveLength(2);
    expect(urls().every((u) => u.includes("/coins/solana/market_chart/range"))).toBe(true);
  });

  it("never values today with yesterday's close when today has no intraday data", async () => {
    // Regression: the daily series' last point is today 00:00 (= yesterday's close).
    // Move the clock 10 minutes ahead so the previous test's cached "today" price (5-min TTL) has expired.
    vi.useFakeTimers({ now: Date.now() + 10 * 60_000, toFake: ["Date"] });
    try {
      const day = new Date().toISOString().slice(0, 10);
      const start = Date.parse(`${day}T00:00:00Z`);
      respond((url) => (fromParam(url) >= start ? { prices: [] } : { prices: [[start, 62]] }));
      const r = await fetchDailyCloses(WRAPPED_SOL_MINT, [day]);
      expect(r.prices[day]).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("applySymbols (missing provider symbols)", () => {
  it("fills only the shortened-mint fallback and never overrides a provider symbol", () => {
    const OTHER = "TokenCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC";
    const entries = groupTransfers([
      row({ mint: USDC, symbol: null }),
      row({ mint: OTHER, symbol: "REAL" }),
      row({ mint: NATIVE_SOL_MINT, symbol: "SOL" }),
    ]);
    expect(entries[0].moves[0].symbol).toBe("EPjF…Dt1v");
    expect(entries[0].moves.filter(needsSymbol).map((m) => m.mint)).toEqual([USDC]);

    const [e] = applySymbols(entries, { [USDC]: "USDC", [OTHER]: "WRONG", [NATIVE_SOL_MINT]: "WRONG" });
    expect(e.moves.map((m) => m.symbol)).toEqual(["USDC", "REAL", "SOL"]);
  });

  it("keeps the shortened mint when the lookup found nothing", () => {
    const entries = groupTransfers([row({ mint: USDC, symbol: null })]);
    const [e] = applySymbols(entries, { [USDC]: null });
    expect(e.moves[0].symbol).toBe("EPjF…Dt1v");
  });
});

describe("fetchTokenSymbols (cache)", () => {
  const mocked = vi.mocked(fetchJson);
  const urls = () => mocked.mock.calls.map((c) => c[1]).filter((u): u is string => typeof u === "string");
  const respond = (handler: (url: string) => unknown) =>
    mocked.mockImplementation((async (_p: unknown, url?: string) => (typeof url === "string" ? handler(url) : {})) as typeof fetchJson);

  beforeAll(() => vi.stubEnv("COINGECKO_DEMO_API_KEY", "test-demo-key-123"));
  afterAll(() => vi.unstubAllEnvs());
  beforeEach(() => mocked.mockReset());

  it("looks symbols up once, caches found and missing ones", async () => {
    const NONE = "TokenDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD";
    respond(() => ({ data: [{ attributes: { address: USDC, symbol: "  USDC " } }] }));
    const first = await fetchTokenSymbols([USDC, NONE, USDC]);
    expect(first).toEqual({ symbols: { [USDC]: "USDC", [NONE]: null } });
    expect(urls()).toHaveLength(1);
    expect(urls()[0]).toContain("/onchain/networks/solana/tokens/multi/");

    const second = await fetchTokenSymbols([USDC, NONE]);
    expect(second.symbols).toEqual(first.symbols);
    expect(urls()).toHaveLength(1); // served from cache
  });

  it("splits large lookups into chunks of 30", async () => {
    const mints = Array.from({ length: 31 }, (_, i) => `Chunk${String(i).padStart(2, "0")}${"E".repeat(36)}`);
    respond(() => ({ data: [] }));
    await fetchTokenSymbols(mints);
    expect(urls()).toHaveLength(2);
  });

  it("does not cache failures, so the next request retries", async () => {
    const mint = "TokenFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF";
    respond(() => {
      throw new ProviderError("coingecko", "TIMEOUT", "slow");
    });
    const failed = await fetchTokenSymbols([mint]);
    expect(failed.symbols[mint]).toBeUndefined();
    expect(failed.error?.code).toBe("TIMEOUT");

    mocked.mockReset();
    respond(() => ({ data: [{ attributes: { address: mint, symbol: "FFF" } }] }));
    const retried = await fetchTokenSymbols([mint]);
    expect(retried).toEqual({ symbols: { [mint]: "FFF" } });
  });
});
