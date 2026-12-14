// Client-safe: no server-only imports. Shared by lib/activity.ts and the Activity UI.
import type { ProviderErrorCode } from "@/lib/errors";
import { utcDay } from "@/lib/history";
import { classifyMint, priceMintFor, type TokenKind } from "@/lib/mints";
import type { HeliusTransfer } from "@/lib/providers/helius";

export type MoveDirection = "in" | "out" | "unknown";

export interface ActivityMove {
  direction: MoveDirection;
  mint: string | null;
  kind: TokenKind | "unknown";
  /** "Unknown" when the provider gave no usable symbol or mint. */
  symbol: string;
  /** null when the amount could not be read. */
  amount: number | null;
  counterparty: string | null;
  counterpartyShort: string | null;
  /** USD value on the transfer's UTC day (that day's close). null = unavailable, never 0. */
  valueThenUsd: number | null;
  /** USD value at today's price. null = unavailable, never 0. */
  valueNowUsd: number | null;
}

export interface ActivityEntry {
  signature: string;
  /** unix seconds */
  timestamp: number;
  /** UTC day of the transaction, YYYY-MM-DD */
  day: string;
  moves: ActivityMove[];
}

export interface PriceNote {
  code: ProviderErrorCode;
  message: string;
}

export interface ActivityPage {
  address: string;
  entries: ActivityEntry[];
  nextCursor: string | null;
  hasMore: boolean;
  /** Set when historical or current prices could not be fetched; affected values are null. */
  priceNotes: { historical: PriceNote | null; current: PriceNote | null };
  fetchedAt: string;
}

const CURSOR_RE = /^[1-9A-HJ-NP-Za-km-z]{32,128}$/;

export function isValidCursor(cursor: unknown): cursor is string {
  return typeof cursor === "string" && CURSOR_RE.test(cursor);
}

export function shortenAddress(addr: string | null | undefined): string | null {
  if (typeof addr !== "string" || addr.trim() === "") return null;
  const a = addr.trim();
  return a.length <= 10 ? a : `${a.slice(0, 4)}…${a.slice(-4)}`;
}

function directionOf(v: unknown): MoveDirection {
  const d = typeof v === "string" ? v.trim().toLowerCase() : "";
  return d === "in" || d === "out" ? d : "unknown";
}

function amountOf(r: HeliusTransfer): number | null {
  if (typeof r.amount === "number" && Number.isFinite(r.amount) && r.amount >= 0) return r.amount;
  if (typeof r.amountRaw === "string" && /^\d+$/.test(r.amountRaw) && typeof r.decimals === "number") {
    return Number(r.amountRaw) / 10 ** r.decimals;
  }
  return null;
}

function symbolOf(r: HeliusTransfer, kind: TokenKind | "unknown"): string {
  if (kind === "native-sol") return "SOL";
  if (kind === "wrapped-sol") return "wSOL";
  const s = typeof r.symbol === "string" ? r.symbol.trim() : "";
  if (s) return s;
  return shortenAddress(r.mint) ?? "Unknown";
}

function toMove(r: HeliusTransfer): ActivityMove {
  const mint = typeof r.mint === "string" && r.mint.trim() ? r.mint.trim() : null;
  const kind = mint ? classifyMint(mint) : "unknown";
  const counterparty = typeof r.counterparty === "string" && r.counterparty.trim() ? r.counterparty.trim() : null;
  return {
    direction: directionOf(r.direction),
    mint,
    kind,
    symbol: symbolOf(r, kind),
    amount: amountOf(r),
    counterparty,
    counterpartyShort: shortenAddress(counterparty),
    valueThenUsd: null,
    valueNowUsd: null,
  };
}

/**
 * Group transfer rows (one per token movement) into one entry per transaction
 * signature, keeping the provider's newest-first order.
 */
export function groupTransfers(rows: HeliusTransfer[]): ActivityEntry[] {
  const bySig = new Map<string, ActivityEntry>();
  for (const r of rows) {
    if (!r || typeof r.signature !== "string" || !r.signature) continue;
    let entry = bySig.get(r.signature);
    if (!entry) {
      const ts = typeof r.timestamp === "number" && Number.isFinite(r.timestamp) ? r.timestamp : 0;
      entry = { signature: r.signature, timestamp: ts, day: utcDay(ts * 1000), moves: [] };
      bySig.set(r.signature, entry);
    }
    entry.moves.push(toMove(r));
  }
  return [...bySig.values()];
}

const moveKey = (m: ActivityMove) => [m.direction, m.mint, m.amount, m.counterparty].join("|");

/**
 * Append a newly loaded page to already loaded entries. A transaction split
 * across two pages becomes one entry; identical moves are not duplicated.
 */
export function mergeEntries(existing: ActivityEntry[], incoming: ActivityEntry[]): ActivityEntry[] {
  const out = existing.map((e) => ({ ...e, moves: [...e.moves] }));
  const index = new Map(out.map((e, i) => [e.signature, i]));
  for (const e of incoming) {
    const i = index.get(e.signature);
    if (i === undefined) {
      index.set(e.signature, out.length);
      out.push({ ...e, moves: [...e.moves] });
      continue;
    }
    const seen = new Set(out[i].moves.map(moveKey));
    for (const m of e.moves) if (!seen.has(moveKey(m))) out[i].moves.push(m);
  }
  return out.sort((a, b) => b.timestamp - a.timestamp);
}

/** True when a token move is showing the shortened-mint fallback because the provider sent no symbol. */
export function needsSymbol(m: ActivityMove): m is ActivityMove & { mint: string } {
  return m.kind === "token" && m.mint !== null && m.symbol === shortenAddress(m.mint);
}

/** Replace fallback symbols with looked-up ones. Provider symbols are never overridden; unknown lookups keep the fallback. */
export function applySymbols(entries: ActivityEntry[], symbols: Record<string, string | null>): ActivityEntry[] {
  return entries.map((e) => ({
    ...e,
    moves: e.moves.map((m) => (needsSymbol(m) && symbols[m.mint] ? { ...m, symbol: symbols[m.mint] as string } : m)),
  }));
}

/** Price lookups used to value moves. Each returns null when no price is available. */
export interface PriceLookups {
  /** USD close of `priceMint` on UTC `day`. */
  dailyClose(priceMint: string, day: string): number | null;
  /** Current USD price of `priceMint`. */
  current(priceMint: string): number | null;
}

/** Fill valueThenUsd / valueNowUsd. Missing price or amount => null (never 0, never another day's price). */
export function valueEntries(entries: ActivityEntry[], prices: PriceLookups): ActivityEntry[] {
  return entries.map((e) => ({
    ...e,
    moves: e.moves.map((m) => {
      if (!m.mint || m.amount === null) return { ...m, valueThenUsd: null, valueNowUsd: null };
      const pm = priceMintFor(m.mint);
      const then = prices.dailyClose(pm, e.day);
      const now = prices.current(pm);
      return {
        ...m,
        valueThenUsd: then === null ? null : m.amount * then,
        valueNowUsd: now === null ? null : m.amount * now,
      };
    }),
  }));
}
