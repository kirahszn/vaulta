import { InvalidAddressError, ProviderError, formatProviderErrorForLog } from "@/lib/errors";
import { applySymbols, groupTransfers, needsSymbol, valueEntries, type ActivityPage, type PriceNote } from "@/lib/activity-shared";
import { priceMintFor } from "@/lib/mints";
import { isValidSolanaAddress, parsePrice } from "@/lib/portfolio";
import { fetchDailyCloses, fetchTokenPrices, fetchTokenSymbols } from "@/lib/providers/coingecko";
import { fetchTransfers } from "@/lib/providers/helius";

export * from "@/lib/activity-shared";

const PRICE_CONCURRENCY = 3;

async function inBatches<T>(items: T[], size: number, fn: (item: T) => Promise<void>) {
  for (let i = 0; i < items.length; i += size) await Promise.all(items.slice(i, i + size).map(fn));
}

/**
 * One page of wallet activity with USD values then and now.
 * Price failures never fail the page: affected values are null and noted.
 */
export async function getActivity(address: string, cursor?: string | null): Promise<ActivityPage> {
  if (!isValidSolanaAddress(address)) throw new InvalidAddressError();

  const page = await fetchTransfers(address, cursor);
  let entries = groupTransfers(page.rows);

  // Helius sometimes sends symbol: null (seen for USDC); fill those from CoinGecko. Non-fatal.
  const unnamed = [...new Set(entries.flatMap((e) => e.moves.filter(needsSymbol).map((m) => m.mint)))];
  if (unnamed.length > 0) {
    const res = await fetchTokenSymbols(unnamed);
    if (res.error) console.error(`[activity] symbol lookup failed (continuing) ${formatProviderErrorForLog(res.error)}`);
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
      console.error(`[activity] historical price lookup failed (continuing) ${formatProviderErrorForLog(res.error)}`);
      historicalNote ??= { code: res.error.code, message: "Some past values are unavailable because the price provider returned an error." };
    }
  });

  let currentRaw: Record<string, unknown> = {};
  if (daysByMint.size > 0) {
    try {
      currentRaw = await fetchTokenPrices([...daysByMint.keys()]);
    } catch (err) {
      if (!(err instanceof ProviderError)) throw err;
      console.error(`[activity] current price lookup failed (continuing) ${formatProviderErrorForLog(err)}`);
      currentNote = { code: err.code, message: "Current values are unavailable because the price provider returned an error." };
    }
  }

  const valued = valueEntries(entries, {
    dailyClose: (pm, day) => daily.get(pm)?.[day] ?? null,
    current: (pm) => parsePrice(currentRaw[pm]),
  });

  return {
    address,
    entries: valued,
    nextCursor: page.nextCursor,
    hasMore: page.hasMore,
    priceNotes: { historical: historicalNote, current: currentNote },
    fetchedAt: new Date().toISOString(),
  };
}
