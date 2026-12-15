import { InvalidAddressError, ProviderError, formatProviderErrorForLog } from "@/lib/errors";
import {
  applyDetails,
  applySymbols,
  groupTransfers,
  needsSymbol,
  valueEntries,
  type ActivityEntry,
  type ActivityPage,
  type PriceNote,
} from "@/lib/activity-shared";
import { priceMintFor } from "@/lib/mints";
import { isValidSolanaAddress, parsePrice } from "@/lib/portfolio";
import { fetchDailyCloses, fetchTokenPrices, fetchTokenSymbols } from "@/lib/providers/coingecko";
import { fetchTransfers } from "@/lib/providers/helius";
import { fetchTxDetails } from "@/lib/providers/solana-rpc";

export * from "@/lib/activity-shared";

const PRICE_CONCURRENCY = 3;

async function inBatches<T>(items: T[], size: number, fn: (item: T) => Promise<void>) {
  for (let i = 0; i < items.length; i += size) await Promise.all(items.slice(i, i + size).map(fn));
}

export interface EnrichOptions {
  /** Also look up today's prices for "worth now". */
  current: boolean;
  /** Log prefix, e.g. "activity". */
  tag: string;
}

/**
 * Fill missing symbols and USD values for grouped entries.
 * Provider failures never throw: affected values stay null and a note is returned.
 */
export async function enrichEntries(
  input: ActivityEntry[],
  { current, tag }: EnrichOptions,
): Promise<{ entries: ActivityEntry[]; priceNotes: ActivityPage["priceNotes"] }> {
  let entries = input;

  // Helius sometimes sends symbol: null (seen for USDC); fill those from CoinGecko. Non-fatal.
  const unnamed = [...new Set(entries.flatMap((e) => e.moves.filter(needsSymbol).map((m) => m.mint)))];
  if (unnamed.length > 0) {
    const res = await fetchTokenSymbols(unnamed);
    if (res.error) console.error(`[${tag}] symbol lookup failed (continuing) ${formatProviderErrorForLog(res.error)}`);
    entries = applySymbols(entries, res.symbols);
  }

  // Which (priceMint, day) pairs do we need?
  const daysByMint = new Map<string, Set<string>>();
  for (const e of entries) {
    for (const m of e.moves) {
      if (!m.mint || m.amount === null) continue;
      const pm = priceMintFor(m.mint);
      if (!daysByMint.has(pm)) daysByMint.set(pm, new Set());
      daysByMint.get(pm)!.add(e.day);
    }
  }

  let historicalNote: PriceNote | null = null;
  let currentNote: PriceNote | null = null;

  const daily = new Map<string, Record<string, number | null>>();
  await inBatches([...daysByMint.entries()], PRICE_CONCURRENCY, async ([pm, days]) => {
    const res = await fetchDailyCloses(pm, [...days]);
    daily.set(pm, res.prices);
    if (res.error) {
      console.error(`[${tag}] historical price lookup failed (continuing) ${formatProviderErrorForLog(res.error)}`);
      historicalNote ??= { code: res.error.code, message: "Some past values are unavailable because the price provider returned an error." };
    }
  });

  let currentRaw: Record<string, unknown> = {};
  if (current && daysByMint.size > 0) {
    try {
      currentRaw = await fetchTokenPrices([...daysByMint.keys()]);
    } catch (err) {
      if (!(err instanceof ProviderError)) throw err;
      console.error(`[${tag}] current price lookup failed (continuing) ${formatProviderErrorForLog(err)}`);
      currentNote = { code: err.code, message: "Current values are unavailable because the price provider returned an error." };
    }
  }

  const valued = valueEntries(entries, {
    dailyClose: (pm, day) => daily.get(pm)?.[day] ?? null,
    current: (pm) => parsePrice(currentRaw[pm]),
  });

  return { entries: valued, priceNotes: { historical: historicalNote, current: currentNote } };
}

/**
 * One page of wallet activity with USD values then and now.
 * Price failures never fail the page: affected values are null and noted.
 */
export async function getActivity(address: string, cursor?: string | null): Promise<ActivityPage> {
  if (!isValidSolanaAddress(address)) throw new InvalidAddressError();

  const page = await fetchTransfers(address, cursor);
  const grouped = groupTransfers(page.rows);
  // Prices and per-transaction details (fee, apps) are independent: load both at once.
  const [{ entries: valued, priceNotes }, details] = await Promise.all([
    enrichEntries(grouped, { current: true, tag: "activity" }),
    fetchTxDetails(grouped.map((e) => e.signature), "activity"),
  ]);
  const entries = applyDetails(valued, details, address);

  return {
    address,
    entries,
    nextCursor: page.nextCursor,
    hasMore: page.hasMore,
    priceNotes,
    fetchedAt: new Date().toISOString(),
  };
}
