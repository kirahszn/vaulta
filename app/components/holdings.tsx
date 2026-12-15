"use client";

import { useEffect, useState } from "react";
import type { Portfolio, PortfolioToken } from "@/lib/portfolio";
import { useProgress } from "./motion";
import { allocation, type Slice } from "@/lib/portfolio-view";
import { ErrorCard, ListSkeleton, fetchApi, isRetryable, formatAmount, formatPrice, formatUsd, shorten, type ApiError } from "./ui";

export type PortfolioState = { status: "loading" } | { status: "error"; error: ApiError } | { status: "done"; data: Portfolio };

/** Current balances for `address`. The caller remounts (changes `key`) to refetch for a new search. */
export function usePortfolio(address: string): { state: PortfolioState; retry: () => void } {
  const [state, setState] = useState<PortfolioState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const ac = new AbortController();
    fetchApi<Portfolio>(`/api/portfolio?address=${encodeURIComponent(address)}`, ac.signal)
      .then((r) => setState("data" in r ? { status: "done", data: r.data } : { status: "error", error: r.error }))
      .catch(() => {}); // aborted
    return () => ac.abort();
  }, [address, attempt]);

  function retry() {
    setState({ status: "loading" });
    setAttempt((a) => a + 1);
  }

  return { state, retry };
}

/** Holdings list for a loaded portfolio. */
export function HoldingsPanel({ state, onRetry }: { state: PortfolioState; onRetry: () => void }) {
  if (state.status === "loading") return <ListSkeleton rows={3} label="Loading balances…" />;
  if (state.status === "error") return <ErrorCard error={state.error} onRetry={isRetryable(state.error.code) ? onRetry : undefined} />;

  const data = state.data;
  if (data.tokens.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-line-strong px-6 py-10 text-center">
        <p className="font-medium text-ink">This wallet is empty</p>
        <p className="mt-1 text-sm text-ink-2">
          No SOL or tokens found for <span className="font-mono">{shorten(data.address)}</span>.
        </p>
      </div>
    );
  }

  const priced = data.tokens.filter((t) => t.valueUsd !== null);
  const unpriced = data.tokens.filter((t) => t.valueUsd === null);

  const slices = allocation(data.tokens);

  return (
    <div>
      {slices.length > 1 && <AllocationBar slices={slices} />}
      <ul className="divide-y divide-line border-y border-line">
        {priced.map((t) => (
          <TokenRow key={t.mint} token={t} />
        ))}
      </ul>
      {unpriced.length > 0 && (
        <>
          <h3 className="label mb-1 mt-5">No price available</h3>
          <ul className="divide-y divide-line border-y border-line">
            {unpriced.map((t) => (
              <TokenRow key={t.mint} token={t} />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

// Gold first, then soft grey and green.
const SLICE_COLORS = ["bg-brass", "bg-ink-2", "bg-up", "bg-line-strong"];

function AllocationBar({ slices }: { slices: Slice[] }) {
  // The split fills in from the left when holdings first load.
  const p = useProgress(true, 2500);
  return (
    <figure className="mb-4">
      <div className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full" role="img" aria-label={slices.map((s) => `${s.label} ${s.pct.toFixed(0)}%`).join(", ")}>
        {slices.map((s, i) => (
          <div key={s.label} className={SLICE_COLORS[i % SLICE_COLORS.length]} style={{ width: `${s.pct * p}%` }} />
        ))}
      </div>
      <figcaption className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-2">
        {slices.map((s, i) => (
          <span key={s.label} className="flex items-center gap-1.5">
            <span aria-hidden="true" className={`h-2 w-2 rounded-full ${SLICE_COLORS[i % SLICE_COLORS.length]}`} />
            {s.label} <span className="tabular text-ink-3">{s.pct < 1 ? "<1" : s.pct.toFixed(0)}%</span>
          </span>
        ))}
      </figcaption>
    </figure>
  );
}

function TokenRow({ token: t }: { token: PortfolioToken }) {
  return (
    <li className="flex items-center gap-3 py-3">
      <TokenLogo token={t} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-medium text-ink" title={t.name ?? t.mint}>
          {t.symbol}
        </p>
        <p className="tabular truncate font-mono text-[11px] text-ink-3">{formatAmount(t.amount)}</p>
      </div>
      <div className="tabular shrink-0 text-right">
        <p className="font-mono text-[13px] text-ink">{t.valueUsd === null ? "—" : formatUsd(t.valueUsd)}</p>
        <p className="font-mono text-[11px] text-ink-3">{t.priceUsd === null ? "No price" : `@ ${formatPrice(t.priceUsd)}`}</p>
      </div>
    </li>
  );
}

function TokenLogo({ token }: { token: PortfolioToken }) {
  const [failed, setFailed] = useState(false);
  if (!token.logoUrl || failed) {
    return (
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sunken font-mono text-[10px] font-medium text-ink-2 ring-1 ring-line">
        {token.symbol.slice(0, 2).toUpperCase()}
      </div>
    );
  }
  return (
    // Token logos come from arbitrary hosts (IPFS, Arweave, …), so next/image remote patterns don't fit here.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={token.logoUrl}
      alt=""
      width={32}
      height={32}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="h-8 w-8 shrink-0 rounded-full bg-sunken object-cover ring-1 ring-line"
    />
  );
}
