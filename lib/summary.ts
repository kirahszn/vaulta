import { InvalidAddressError } from "@/lib/errors";
import { applyDetails, enrichEntries, groupTransfers, mergeEntries, type ActivityEntry, type PriceNote } from "@/lib/activity";
import { isValidSolanaAddress } from "@/lib/portfolio";
import { fetchTransfers } from "@/lib/providers/helius";
import { fetchTxDetails } from "@/lib/providers/solana-rpc";
import { monthInsights, monthRange, summarizeFees, summarizeMonth, type MonthSummary } from "@/lib/summary-shared";

export * from "@/lib/summary-shared";

/** Transfer pages (20 transactions each) loaded at most per summary. */
export const MAX_SUMMARY_PAGES = 10;
/** Transactions per month whose fee and apps are looked up (one RPC call each). */
export const MAX_DETAIL_LOOKUPS = 60;

/**
 * Load transfers newest-first until we pass the start of the month (or run out),
 * then value only that month's entries with that day's close.
 */
export async function getMonthSummary(address: string, month: string): Promise<MonthSummary> {
  if (!isValidSolanaAddress(address)) throw new InvalidAddressError();
  const { startSec, endSec } = monthRange(month);

  let all: ActivityEntry[] = [];
  let cursor: string | null = null;
  let complete = false;
  for (let page = 0; page < MAX_SUMMARY_PAGES; page++) {
    const res = await fetchTransfers(address, cursor);
    all = mergeEntries(all, groupTransfers(res.rows));
    const stamps = res.rows.map((r) => r.timestamp).filter((t) => typeof t === "number" && Number.isFinite(t) && t > 0);
    const oldest = stamps.length > 0 ? Math.min(...stamps) : null;
    if (!res.hasMore || !res.nextCursor || (oldest !== null && oldest < startSec)) {
      complete = true;
      break;
    }
    cursor = res.nextCursor;
  }

  const inMonth = all.filter((e) => e.timestamp >= startSec && e.timestamp < endSec);
  const [{ entries: valued, priceNotes }, details] = await Promise.all([
    enrichEntries(inMonth, { current: false, tag: "summary" }),
    fetchTxDetails(inMonth.slice(0, MAX_DETAIL_LOOKUPS).map((e) => e.signature), "summary"),
  ]);
  const entries = applyDetails(valued, details, address);
  const notes = [priceNotes.historical, priceNotes.current].filter((n): n is PriceNote => n !== null);

  return { ...summarizeMonth(entries, { address, month, complete, priceNotes: notes }), fees: summarizeFees(entries), insights: monthInsights(entries) };
}
