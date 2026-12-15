// Client-safe: no server-only imports. Shared by lib/summary.ts and the Summary UI.
import type { ActivityEntry, ActivityMove, PriceNote } from "@/lib/activity-shared";
import { entryKind, type EntryKind } from "@/lib/activity-view";
import { formatUsd } from "@/lib/format";
import type { TokenKind } from "@/lib/mints";

/** How many months before the current UTC month can be summarised. */
export const MONTHS_BACK = 6;

export interface TokenSummary {
  mint: string;
  symbol: string;
  kind: TokenKind | "unknown";
  receivedAmount: number;
  sentAmount: number;
  /** receivedAmount - sentAmount */
  netAmount: number;
  receivedCount: number;
  sentCount: number;
  /** Sum of "worth then" for incoming moves. null if any incoming move has no price (never 0 for unknown). */
  receivedUsd: number | null;
  /** Sum of "worth then" for outgoing moves. null if any outgoing move has no price. */
  sentUsd: number | null;
}

export interface MonthSummary {
  address: string;
  /** YYYY-MM */
  month: string;
  /** e.g. "November" or "November 2025" (year shown when not the current year) */
  monthLabel: string;
  isCurrentMonth: boolean;
  /** false when the transfer page cap was hit before reaching the start of the month. */
  complete: boolean;
  /** Plain-English one-liner shown at the top. */
  sentence: string;
  /** Total USD received (priced moves only). null when there were incoming moves but none had a price. */
  receivedUsd: number | null;
  /** Total USD sent (priced moves only). null when there were outgoing moves but none had a price. */
  sentUsd: number | null;
  transactionCount: number;
  /** Clear in/out moves left out of the USD totals because their day has no price. */
  unpricedTransfers: number;
  /** Moves with unknown direction, amount or token; not counted in any total. */
  unclearTransfers: number;
  tokens: TokenSummary[];
  priceNotes: PriceNote[];
  fetchedAt: string;
  /** Network fees this wallet paid on the month's transactions. Missing when not looked up. */
  fees?: MonthFees;
  insights?: MonthInsights;
}

export interface MonthInsights {
  /** How many transactions of each kind (same rules as the Activity list). */
  kinds: Record<EntryKind, number>;
  /** Assets that appear in the most transactions, most first (max 3). */
  topAssets: { symbol: string; count: number }[];
  /** Apps recognised from program IDs, most used first. */
  apps: { name: string; count: number }[];
  /** Transactions whose programs could be read; app counts only cover these. */
  appsReadCount: number;
  /** Read transactions that used a program Vaulta doesn't recognise. */
  unrecognisedCount: number;
}

/** Light, evidence-only insights for a month's (already filtered) entries. */
export function monthInsights(entries: ActivityEntry[]): MonthInsights {
  const kinds: Record<EntryKind, number> = { received: 0, sent: 0, swap: 0, mixed: 0, unknown: 0 };
  const assets = new Map<string, { symbol: string; count: number }>();
  const apps = new Map<string, number>();
  let appsReadCount = 0;
  let unrecognisedCount = 0;
  for (const e of entries) {
    kinds[entryKind(e)]++;
    for (const key of new Set(e.moves.filter((m) => m.mint).map((m) => m.mint as string))) {
      const symbol = e.moves.find((m) => m.mint === key)!.symbol;
      const a = assets.get(key) ?? { symbol, count: 0 };
      a.count++;
      assets.set(key, a);
    }
    if (e.apps) {
      appsReadCount++;
      for (const name of e.apps) apps.set(name, (apps.get(name) ?? 0) + 1);
      if (e.apps.length === 0 && e.unrecognisedPrograms) unrecognisedCount++;
    }
  }
  const byCount = <T extends { count: number }>(a: T, b: T) => b.count - a.count;
  return {
    kinds,
    topAssets: [...assets.values()].sort((a, b) => byCount(a, b) || a.symbol.localeCompare(b.symbol)).slice(0, 3),
    apps: [...apps.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => byCount(a, b) || a.name.localeCompare(b.name)),
    appsReadCount,
    unrecognisedCount,
  };
}

export interface MonthFees {
  /** Total SOL this wallet paid in network fees, over the transactions whose fee could be read. */
  sol: number;
  /** Transactions where this wallet paid the fee. */
  paidCount: number;
  /** Transactions whose fee could be read / transactions in the month. Totals are partial when these differ. */
  readCount: number;
  totalCount: number;
}

/** Add up fees this wallet paid. Entries without a readable fee are counted as unread, never as 0. */
export function summarizeFees(entries: ActivityEntry[]): MonthFees {
  let sol = 0;
  let paidCount = 0;
  let readCount = 0;
  for (const e of entries) {
    if (!e.fee) continue;
    readCount++;
    if (e.fee.paidByWallet) {
      sol += e.fee.sol;
      paidCount++;
    }
  }
  return { sol, paidCount, readCount, totalCount: entries.length };
}

const MONTH_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;

function monthKey(year: number, monthIndex: number): string {
  const d = new Date(Date.UTC(year, monthIndex, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** The current UTC month and the MONTHS_BACK months before it, newest first. */
export function availableMonths(nowMs: number = Date.now()): string[] {
  const now = new Date(nowMs);
  return Array.from({ length: MONTHS_BACK + 1 }, (_, i) => monthKey(now.getUTCFullYear(), now.getUTCMonth() - i));
}

export function isAllowedMonth(month: unknown, nowMs: number = Date.now()): month is string {
  return typeof month === "string" && MONTH_RE.test(month) && availableMonths(nowMs).includes(month);
}

/** UTC bounds of a YYYY-MM month in unix seconds: [startSec, endSec). */
export function monthRange(month: string): { startSec: number; endSec: number } {
  const m = MONTH_RE.exec(month);
  if (!m) throw new Error("invalid month");
  const y = Number(m[1]);
  const i = Number(m[2]) - 1;
  return { startSec: Date.UTC(y, i, 1) / 1000, endSec: Date.UTC(y, i + 1, 1) / 1000 };
}

export function monthLabel(month: string, nowMs: number = Date.now()): string {
  const { startSec } = monthRange(month);
  const d = new Date(startSec * 1000);
  const name = d.toLocaleString("en-US", { month: "long", timeZone: "UTC" });
  return d.getUTCFullYear() === new Date(nowMs).getUTCFullYear() ? name : `${name} ${d.getUTCFullYear()}`;
}

function isClear(m: ActivityMove): m is ActivityMove & { direction: "in" | "out"; mint: string; amount: number } {
  return (m.direction === "in" || m.direction === "out") && m.mint !== null && m.amount !== null;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function usdPhrase(value: number | null, count: number): string {
  if (count === 0) return "nothing";
  return value === null ? "tokens of unknown value" : formatUsd(value);
}

export function summarySentence(s: Omit<MonthSummary, "sentence" | "tokens" | "priceNotes" | "fetchedAt" | "address"> & { receivedCount: number; sentCount: number }): string {
  if (!s.complete) {
    return `This wallet has too many recent transfers for Vaulta to load all of ${s.monthLabel}, so the totals below are incomplete.`;
  }
  const lead = s.isCurrentMonth ? `So far in ${s.monthLabel}` : `In ${s.monthLabel}`;
  if (s.transactionCount === 0) return `${lead} this wallet had no transfers.`;
  let text = `${lead} you received ${usdPhrase(s.receivedUsd, s.receivedCount)} and sent ${usdPhrase(s.sentUsd, s.sentCount)} across ${plural(s.transactionCount, "transaction")}`;
  if (s.unpricedTransfers > 0) text += `, not counting ${plural(s.unpricedTransfers, "transfer")} without a price`;
  return `${text}.`;
}

/**
 * Summarise valued entries for one month. Entries outside the month are ignored.
 * USD totals only include moves with a price; unpriced and unclear moves are counted, never treated as $0.
 */
export function summarizeMonth(
  entries: ActivityEntry[],
  opts: { address: string; month: string; complete: boolean; priceNotes?: PriceNote[]; nowMs?: number },
): MonthSummary {
  const nowMs = opts.nowMs ?? Date.now();
  const { startSec, endSec } = monthRange(opts.month);
  const inMonth = entries.filter((e) => e.timestamp >= startSec && e.timestamp < endSec);

  const tokens = new Map<string, TokenSummary & { receivedMissing: boolean; sentMissing: boolean }>();
  let receivedUsd = 0;
  let sentUsd = 0;
  let receivedCount = 0;
  let sentCount = 0;
  let receivedPriced = 0;
  let sentPriced = 0;
  let unpriced = 0;
  let unclear = 0;

  for (const e of inMonth) {
    for (const m of e.moves) {
      if (!isClear(m)) {
        unclear++;
        continue;
      }
      let t = tokens.get(m.mint);
      if (!t) {
        t = {
          mint: m.mint, symbol: m.symbol, kind: m.kind,
          receivedAmount: 0, sentAmount: 0, netAmount: 0, receivedCount: 0, sentCount: 0,
          receivedUsd: 0, sentUsd: 0, receivedMissing: false, sentMissing: false,
        };
        tokens.set(m.mint, t);
      }
      const v = m.valueThenUsd;
      if (v === null) unpriced++;
      if (m.direction === "in") {
        receivedCount++;
        t.receivedAmount += m.amount;
        t.receivedCount++;
        if (v === null) t.receivedMissing = true;
        else {
          t.receivedUsd! += v;
          receivedUsd += v;
          receivedPriced++;
        }
      } else {
        sentCount++;
        t.sentAmount += m.amount;
        t.sentCount++;
        if (v === null) t.sentMissing = true;
        else {
          t.sentUsd! += v;
          sentUsd += v;
          sentPriced++;
        }
      }
    }
  }

  const tokenList: TokenSummary[] = [...tokens.values()].map(({ receivedMissing, sentMissing, ...t }) => ({
    ...t,
    netAmount: t.receivedAmount - t.sentAmount,
    receivedUsd: receivedMissing ? null : t.receivedUsd,
    sentUsd: sentMissing ? null : t.sentUsd,
  }));
  const weight = (t: TokenSummary) => Math.max(t.receivedUsd ?? -1, t.sentUsd ?? -1);
  tokenList.sort((a, b) => weight(b) - weight(a) || a.symbol.localeCompare(b.symbol));

  const label = monthLabel(opts.month, nowMs);
  const isCurrentMonth = availableMonths(nowMs)[0] === opts.month;
  const base = {
    month: opts.month,
    monthLabel: label,
    isCurrentMonth,
    complete: opts.complete,
    receivedUsd: receivedCount > 0 && receivedPriced === 0 ? null : receivedUsd,
    sentUsd: sentCount > 0 && sentPriced === 0 ? null : sentUsd,
    transactionCount: inMonth.length,
    unpricedTransfers: unpriced,
    unclearTransfers: unclear,
  };

  return {
    address: opts.address,
    ...base,
    sentence: summarySentence({ ...base, receivedCount, sentCount }),
    tokens: tokenList,
    priceNotes: opts.priceNotes ?? [],
    fetchedAt: new Date(nowMs).toISOString(),
  };
}
