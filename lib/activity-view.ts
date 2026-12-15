// Client-safe helpers that turn activity entries into what the Activity list shows.
import type { ActivityEntry, ActivityMove } from "@/lib/activity-shared";

export type EntryKind = "received" | "sent" | "swap" | "mixed" | "unknown";

/**
 * Plain-English kind of a transaction.
 * "swap" is a heuristic (the provider does not label swaps): exactly one token left and a
 * different token arrived in the same transaction, with known amounts.
 */
export function entryKind(entry: ActivityEntry): EntryKind {
  const moves = entry.moves;
  if (moves.length === 0) return "unknown";
  const outs = moves.filter((m) => m.direction === "out");
  const ins = moves.filter((m) => m.direction === "in");
  const unknown = moves.length - outs.length - ins.length;
  if (unknown > 0) return moves.length === unknown ? "unknown" : "mixed";
  // Swap: everything that left is one token, everything that arrived is one different token.
  // The token that left may be split into several legs (e.g. SOL to the market maker plus a
  // small platform fee), which is how Phantom's swaps show up on-chain.
  const outMints = new Set(outs.map((m) => m.mint));
  const inMints = new Set(ins.map((m) => m.mint));
  if (
    outs.length > 0 &&
    ins.length > 0 &&
    outMints.size === 1 &&
    inMints.size === 1 &&
    !outMints.has(null) &&
    !inMints.has(null) &&
    [...outMints][0] !== [...inMints][0] &&
    moves.every((m) => m.amount !== null)
  ) {
    return "swap";
  }
  if (outs.length === 0) return "received";
  if (ins.length === 0) return "sent";
  return "mixed";
}

/**
 * Merge moves of the same token in the same direction into one, summing amounts and values.
 * A summed value is null if any part is null (never a partial total).
 */
export function combineMoves(moves: ActivityMove[]): ActivityMove[] {
  const out: ActivityMove[] = [];
  const sum = (a: number | null, b: number | null) => (a === null || b === null ? null : a + b);
  for (const m of moves) {
    const prev = out.find((o) => o.direction === m.direction && o.mint !== null && o.mint === m.mint);
    if (!prev) {
      out.push({ ...m });
      continue;
    }
    prev.amount = sum(prev.amount, m.amount);
    prev.valueThenUsd = sum(prev.valueThenUsd, m.valueThenUsd);
    prev.valueNowUsd = sum(prev.valueNowUsd, m.valueNowUsd);
    if (prev.counterparty !== m.counterparty) {
      prev.counterparty = null;
      prev.counterpartyShort = null;
    }
  }
  return out;
}

function uniqueSymbols(moves: ActivityMove[]): string {
  return [...new Set(moves.map((m) => m.symbol))].join(", ");
}

export function entryTitle(entry: ActivityEntry, kind: EntryKind = entryKind(entry)): string {
  const outs = entry.moves.filter((m) => m.direction === "out");
  const ins = entry.moves.filter((m) => m.direction === "in");
  switch (kind) {
    case "swap":
      return `Swapped ${outs[0].symbol} for ${ins[0].symbol}`;
    case "received":
      return `Received ${uniqueSymbols(ins)}`;
    case "sent":
      return `Sent ${uniqueSymbols(outs)}`;
    case "mixed":
      return "Sent and received";
    default:
      return "Unknown transfer";
  }
}

/** Percent change from then to now, or null when either value is missing or then is 0. */
export function changePct(then: number | null, now: number | null): number | null {
  if (then === null || now === null || !(then > 0)) return null;
  return ((now - then) / then) * 100;
}

/** "Today", "Yesterday" or "14 Dec 2025" for a UTC day (YYYY-MM-DD), relative to `todayUtc`. */
export function dayLabel(day: string, todayUtc: string): string {
  if (day === todayUtc) return "Today";
  const y = new Date(Date.parse(`${todayUtc}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
  if (day === y) return "Yesterday";
  const d = new Date(`${day}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return "Unknown date";
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(d);
}

/** Group entries (already newest first) into consecutive UTC days. */
export function groupByDay(entries: ActivityEntry[]): { day: string; entries: ActivityEntry[] }[] {
  const groups: { day: string; entries: ActivityEntry[] }[] = [];
  for (const e of entries) {
    const day = e.timestamp ? e.day : "unknown";
    const last = groups[groups.length - 1];
    if (last && last.day === day) last.entries.push(e);
    else groups.push({ day, entries: [e] });
  }
  return groups;
}
