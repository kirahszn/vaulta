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
  if (
    outs.length === 1 &&
    ins.length === 1 &&
    outs[0].amount !== null &&
    ins[0].amount !== null &&
    outs[0].mint !== null &&
    ins[0].mint !== null &&
    outs[0].mint !== ins[0].mint
  ) {
    return "swap";
  }
  if (outs.length === 0) return "received";
  if (ins.length === 0) return "sent";
  return "mixed";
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
