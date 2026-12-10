/**
 * Pure helpers for daily historical prices (unit tested). All days are UTC
 * calendar days written as "YYYY-MM-DD".
 *
 * Rule: a transfer is valued with the close of its own UTC day. If that day
 * has no data, the value is unavailable — an older day's price is never used.
 */

const DAY_MS = 86_400_000;

export function utcDay(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function dayStartMs(day: string): number {
  return Date.parse(`${day}T00:00:00Z`);
}

/**
 * Daily close for `day` from a CoinGecko market_chart/range series of
 * [unix_ms, price] points at daily granularity (one point at ~00:00 UTC per day).
 *
 * - Past days: the point at the start of the next UTC day (that day's close),
 *   allowing up to 2h of drift.
 * - Today (no next-day point yet): the latest point within today. Pass an
 *   intraday series for today: a daily series only has today's 00:00 point,
 *   which is yesterday's close and must not be used.
 * Returns null if neither exists.
 */
export function closeFromRangeSeries(points: Array<[number, number | null]>, day: string, nowMs: number): number | null {
  const start = dayStartMs(day);
  const next = start + DAY_MS;

  const closePoint = points.find(([t]) => t >= next && t < next + 2 * 3_600_000);
  if (closePoint) return positive(closePoint[1]);

  if (utcDay(nowMs) === day) {
    const inDay = points.filter(([t]) => t >= start && t < next);
    if (inDay.length) return positive(inDay[inDay.length - 1][1]);
  }
  return null;
}

/**
 * Daily close for `day` from a CoinGecko onchain OHLCV list of
 * [unix_seconds, open, high, low, close, volume]. Candles are stamped at the
 * start of their UTC day. Missing day => null (no carry-forward).
 */
export function closeFromOhlcv(list: Array<Array<number | null>>, day: string): number | null {
  const start = dayStartMs(day) / 1000;
  const candle = list.find((c) => c[0] === start);
  return candle ? positive(candle[4]) : null;
}

/** Pick the pool with the most liquidity (reserve_in_usd) from an onchain pools list. */
export function pickTopPoolAddress(pools: unknown): string | null {
  if (!Array.isArray(pools)) return null;
  let best: { address: string; reserve: number } | null = null;
  for (const p of pools) {
    const address = p?.attributes?.address;
    const reserve = Number(p?.attributes?.reserve_in_usd ?? 0);
    if (typeof address !== "string" || !address) continue;
    const r = Number.isFinite(reserve) ? reserve : 0;
    if (!best || r > best.reserve) best = { address, reserve: r };
  }
  return best?.address ?? null;
}

function positive(v: unknown): number | null {
  const n = typeof v === "string" ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) && n > 0 ? n : null;
}

// ---------------------------------------------------------------------------
// In-memory price cache: per token (price mint) per UTC day.
// ---------------------------------------------------------------------------

const TODAY_TTL_MS = 5 * 60_000;
const MAX_ENTRIES = 5_000;

interface CacheEntry {
  value: number | null;
  /** undefined = never expires (closed past days). */
  expiresAt?: number;
}

export class DailyPriceCache {
  private map = new Map<string, CacheEntry>();

  constructor(private now: () => number = () => Date.now()) {}

  private key(mint: string, day: string) {
    return `${mint}|${day}`;
  }

  /** Returns undefined on a miss, otherwise the cached value (which may be null = known unavailable). */
  get(mint: string, day: string): number | null | undefined {
    const k = this.key(mint, day);
    const e = this.map.get(k);
    if (!e) return undefined;
    if (e.expiresAt !== undefined && e.expiresAt <= this.now()) {
      this.map.delete(k);
      return undefined;
    }
    return e.value;
  }

  /** Today's value expires quickly (still moving); past days are final. */
  set(mint: string, day: string, value: number | null) {
    const isToday = day >= utcDay(this.now());
    const k = this.key(mint, day);
    this.map.delete(k);
    this.map.set(k, { value, expiresAt: isToday ? this.now() + TODAY_TTL_MS : undefined });
    while (this.map.size > MAX_ENTRIES) this.map.delete(this.map.keys().next().value as string);
  }

  get size() {
    return this.map.size;
  }
}
