// Client-safe helpers for the Holdings view.
import type { PortfolioToken } from "@/lib/portfolio";

export interface Slice {
  label: string;
  valueUsd: number;
  /** Share of the priced total, 0–100. */
  pct: number;
}

/**
 * How the priced part of a wallet splits by value, largest first.
 * Tokens beyond `maxSlices - 1` are grouped as "Other". Unpriced tokens are left out.
 */
export function allocation(tokens: PortfolioToken[], maxSlices = 4): Slice[] {
  const priced = tokens
    .filter((t): t is PortfolioToken & { valueUsd: number } => t.valueUsd !== null && t.valueUsd > 0)
    .sort((a, b) => b.valueUsd - a.valueUsd);
  const total = priced.reduce((n, t) => n + t.valueUsd, 0);
  if (total <= 0) return [];
  const keep = priced.length > maxSlices ? priced.slice(0, maxSlices - 1) : priced;
  const slices: Slice[] = keep.map((t) => ({ label: t.symbol, valueUsd: t.valueUsd, pct: (t.valueUsd / total) * 100 }));
  const rest = priced.slice(keep.length).reduce((n, t) => n + t.valueUsd, 0);
  if (rest > 0) slices.push({ label: "Other", valueUsd: rest, pct: (rest / total) * 100 });
  return slices;
}
