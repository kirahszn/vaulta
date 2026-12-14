import "server-only";
import { ProviderError } from "@/lib/errors";
import { fetchJson } from "@/lib/providers/http";
import { DailyPriceCache, closeFromOhlcv, closeFromRangeSeries, dayStartMs, pickTopPoolAddress, utcDay } from "@/lib/history";
import { WRAPPED_SOL_MINT } from "@/lib/mints";

const PRO = { base: "https://pro-api.coingecko.com/api/v3", header: "x-cg-pro-api-key" } as const;
const DEMO = { base: "https://api.coingecko.com/api/v3", header: "x-cg-demo-api-key" } as const;
// Prices are optional (balances still render without them), so keep this tighter than Helius.
const TIMEOUT_MS = 6_000;
const ATTEMPTS = 2;
const MAX_ADDRESSES_PER_CALL = 30;

function getConfig() {
  const pro = process.env.COINGECKO_PRO_API_KEY?.trim();
  if (pro) return { ...PRO, key: pro };
  const demo = process.env.COINGECKO_DEMO_API_KEY?.trim();
  if (demo) return { ...DEMO, key: demo };
  throw new ProviderError("coingecko", "CONFIG_ERROR", "Server is missing its price provider configuration.");
}

// ---------------------------------------------------------------------------
// Token symbols (fills gaps when Helius sends symbol: null, e.g. USDC transfers)
// ---------------------------------------------------------------------------

const MAX_SYMBOL_CACHE = 5_000;
const symbolCache = new Map<string, string | null>(); // mint -> symbol (null = CoinGecko has none)

export interface TokenSymbolsResult {
  /** mint -> symbol, or null when CoinGecko has no symbol for it. */
  symbols: Record<string, string | null>;
  /** Set when the provider failed; affected mints are left out and NOT cached. */
  error?: ProviderError;
}

/** Keep provider symbols short and printable. */
function cleanSymbol(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const s = v.replace(/[\u0000-\u001f\u007f]/g, "").trim();
  return s ? s.slice(0, 16) : null;
}

/** Look up token symbols from CoinGecko onchain token data, cached per mint in memory. */
export async function fetchTokenSymbols(mints: string[]): Promise<TokenSymbolsResult> {
  const symbols: Record<string, string | null> = {};
  const missing: string[] = [];
  for (const m of new Set(mints)) {
    if (symbolCache.has(m)) symbols[m] = symbolCache.get(m)!;
    else missing.push(m);
  }
  if (missing.length === 0) return { symbols };

  try {
    const { base, header, key } = getConfig();
    for (let i = 0; i < missing.length; i += MAX_ADDRESSES_PER_CALL) {
      const chunk = missing.slice(i, i + MAX_ADDRESSES_PER_CALL);
      const url = `${base}/onchain/networks/solana/tokens/multi/${chunk.map(encodeURIComponent).join(",")}`;
      const body = await fetchJson<{ data?: Array<{ attributes?: { address?: string; symbol?: unknown } }> }>("coingecko", url, {
        headers: { [header]: key },
        timeoutMs: TIMEOUT_MS,
        attempts: ATTEMPTS,
      });
      const found = new Map<string, string | null>();
      for (const t of Array.isArray(body?.data) ? body.data : []) {
        const addr = t?.attributes?.address;
        if (typeof addr === "string") found.set(addr, cleanSymbol(t?.attributes?.symbol));
      }
      for (const m of chunk) {
        const s = found.get(m) ?? null;
        symbols[m] = s;
        symbolCache.set(m, s);
        while (symbolCache.size > MAX_SYMBOL_CACHE) symbolCache.delete(symbolCache.keys().next().value as string);
      }
    }
    return { symbols };
  } catch (err) {
    if (!(err instanceof ProviderError)) throw err;
    return { symbols, error: err };
  }
}

// ---------------------------------------------------------------------------
// Historical daily prices
// ---------------------------------------------------------------------------

const DAY_MS = 86_400_000;
// Demo plan limits (checked 2026-12-10): market_chart/range ~365 days back,
// onchain OHLCV ~180 days back. Stay inside them so the call doesn't 401.
const RANGE_MAX_DAYS_BACK = 364;
// Ranges of 90 days or less come back hourly; ask for more so points are daily at 00:00 UTC.
const RANGE_MIN_SPAN_DAYS = 95;

const priceCache = new DailyPriceCache();
const poolCache = new Map<string, string | null>(); // mint -> top pool address (null = no pool)

export interface DailyPricesResult {
  /** day (YYYY-MM-DD) -> close in USD, or null when unavailable for that day. */
  prices: Record<string, number | null>;
  /** Set when the provider failed; affected days are null and NOT cached. */
  error?: ProviderError;
}

/**
 * Daily USD close for each requested UTC day of one token.
 * `priceMint` is the mint to price (native SOL must already be mapped to wrapped SOL).
 */
export async function fetchDailyCloses(priceMint: string, days: string[]): Promise<DailyPricesResult> {
  const prices: Record<string, number | null> = {};
  const missing: string[] = [];
  for (const d of new Set(days)) {
    const cached = priceCache.get(priceMint, d);
    if (cached === undefined) missing.push(d);
    else prices[d] = cached;
  }
  if (missing.length === 0) return { prices };

  try {
    const fetched = priceMint === WRAPPED_SOL_MINT ? await solDailyCloses(missing) : await tokenDailyCloses(priceMint, missing);
    for (const d of missing) {
      prices[d] = fetched[d] ?? null;
      priceCache.set(priceMint, d, prices[d]);
    }
    return { prices };
  } catch (err) {
    if (!(err instanceof ProviderError)) throw err;
    for (const d of missing) prices[d] = null;
    return { prices, error: err };
  }
}

async function solRange(fromMs: number, toMs: number): Promise<Array<[number, number | null]>> {
  const { base, header, key } = getConfig();
  const url = `${base}/coins/solana/market_chart/range?vs_currency=usd&from=${Math.floor(fromMs / 1000)}&to=${Math.floor(toMs / 1000)}`;
  const body = await fetchJson<{ prices?: Array<[number, number | null]> }>("coingecko", url, {
    headers: { [header]: key },
    timeoutMs: TIMEOUT_MS,
    attempts: ATTEMPTS,
  });
  return Array.isArray(body?.prices) ? body.prices : [];
}

async function solDailyCloses(days: string[]): Promise<Record<string, number | null>> {
  const now = Date.now();
  const today = utcDay(now);
  const earliestAllowed = now - RANGE_MAX_DAYS_BACK * DAY_MS;
  const out: Record<string, number | null> = Object.fromEntries(days.map((d) => [d, null]));

  // Past days: one daily-granularity call; a day's close is the next day's 00:00 point.
  const past = days.filter((d) => d < today && dayStartMs(d) >= earliestAllowed);
  if (past.length) {
    const oldest = Math.min(...past.map(dayStartMs));
    const fromMs = Math.max(earliestAllowed, Math.min(oldest, now - RANGE_MIN_SPAN_DAYS * DAY_MS));
    const series = await solRange(fromMs, now);
    for (const d of past) out[d] = closeFromRangeSeries(series, d, now);
  }

  // Today: the daily series stops at today's 00:00 point (= yesterday's close),
  // so fetch today's intraday points and use the latest one.
  if (days.includes(today)) {
    const series = await solRange(dayStartMs(today), now);
    out[today] = closeFromRangeSeries(series, today, now);
  }
  return out;
}

async function topPoolFor(mint: string): Promise<string | null> {
  if (poolCache.has(mint)) return poolCache.get(mint)!;
  const { base, header, key } = getConfig();
  const body = await fetchJson<{ data?: unknown }>("coingecko", `${base}/onchain/networks/solana/tokens/${encodeURIComponent(mint)}/pools`, {
    headers: { [header]: key },
    timeoutMs: TIMEOUT_MS,
    attempts: ATTEMPTS,
  });
  const pool = pickTopPoolAddress(body?.data);
  poolCache.set(mint, pool);
  return pool;
}

async function tokenDailyCloses(mint: string, days: string[]): Promise<Record<string, number | null>> {
  const out: Record<string, number | null> = Object.fromEntries(days.map((d) => [d, null]));
  const pool = await topPoolFor(mint);
  if (!pool) return out;

  const { base, header, key } = getConfig();
  // limit=1000 returns everything the plan allows (~180 days on Demo) in one call.
  const url = `${base}/onchain/networks/solana/pools/${encodeURIComponent(pool)}/ohlcv/day?token=${encodeURIComponent(mint)}&limit=1000`;
  const body = await fetchJson<{ data?: { attributes?: { ohlcv_list?: Array<Array<number | null>> } } }>("coingecko", url, {
    headers: { [header]: key },
    timeoutMs: TIMEOUT_MS,
    attempts: ATTEMPTS,
  });
  const list = body?.data?.attributes?.ohlcv_list ?? [];
  for (const d of days) out[d] = closeFromOhlcv(list, d);
  return out;
}

/**
 * Fetch USD prices for Solana token mints from CoinGecko's onchain
 * simple token_price endpoint. Returns the raw values as CoinGecko sent them
 * (usually decimal strings, sometimes null); parsing happens in lib/portfolio.
 */
export async function fetchTokenPrices(mints: string[]): Promise<Record<string, unknown>> {
  const unique = [...new Set(mints)];
  if (unique.length === 0) return {};
  const { base, header, key } = getConfig();

  const out: Record<string, unknown> = {};
  for (let i = 0; i < unique.length; i += MAX_ADDRESSES_PER_CALL) {
    const chunk = unique.slice(i, i + MAX_ADDRESSES_PER_CALL);
    const url = `${base}/onchain/simple/networks/solana/token_price/${chunk.map(encodeURIComponent).join(",")}`;
    const body = await fetchJson<{ data?: { attributes?: { token_prices?: Record<string, unknown> } } }>("coingecko", url, {
      headers: { [header]: key },
      timeoutMs: TIMEOUT_MS,
      attempts: ATTEMPTS,
    });
    const prices = body?.data?.attributes?.token_prices;
    if (prices && typeof prices === "object") Object.assign(out, prices);
  }
  return out;
}
