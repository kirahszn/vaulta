"use client";

import { useEffect, useState } from "react";
import type { Portfolio, PortfolioToken } from "@/lib/portfolio";
import { Card, ErrorCard, LoadingSkeleton, Notice, fetchApi, isRetryable, formatAmount, formatPrice, formatUsd, shorten, usd, type ApiError } from "./ui";

type State = { status: "loading" } | { status: "error"; error: ApiError } | { status: "done"; data: Portfolio };

/** Current balances for `address`. Remount (change `key`) to refetch. */
export function HoldingsPanel({ address }: { address: string }) {
  const [state, setState] = useState<State>({ status: "loading" });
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

  if (state.status === "loading") return <LoadingSkeleton label="Loading balances…" />;
  if (state.status === "error") return <ErrorCard error={state.error} onRetry={isRetryable(state.error.code) ? retry : undefined} />;
  return <PortfolioView data={state.data} />;
}

function PortfolioView({ data }: { data: Portfolio }) {
  if (data.tokens.length === 0) {
    return (
      <Card className="px-6 py-12 text-center">
        <p className="font-medium text-zinc-200">This wallet is empty</p>
        <p className="mt-1 text-sm text-zinc-500">
          No SOL or tokens found for <span className="font-mono">{shorten(data.address)}</span>.
        </p>
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden">
      <div className="border-b border-white/10 p-6">
        <p className="text-sm text-zinc-400">
          Total value · <span className="font-mono">{shorten(data.address)}</span>
        </p>
        <p className="mt-1 text-4xl font-semibold tracking-tight tabular-nums text-zinc-50">{usd.format(data.totalUsd)}</p>
        <div className="mt-2 space-y-1">
          {data.unpricedCount > 0 && (
            <Notice>
              {data.unpricedCount} {data.unpricedCount === 1 ? "token" : "tokens"} without price (not included in total)
            </Notice>
          )}
          {data.priceError && <Notice>Prices unavailable: {data.priceError.message}</Notice>}
        </div>
      </div>

      {/* Desktop / tablet table */}
      <table className="hidden w-full text-sm sm:table">
        <thead>
          <tr className="text-left text-xs uppercase tracking-wider text-zinc-500">
            <th className="px-6 py-3 font-medium">Token</th>
            <th className="px-6 py-3 text-right font-medium">Amount</th>
            <th className="px-6 py-3 text-right font-medium">Price</th>
            <th className="px-6 py-3 text-right font-medium">Value</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/5">
          {data.tokens.map((t) => (
            <tr key={t.mint} className="transition hover:bg-white/[0.02]">
              <td className="px-6 py-4">
                <TokenLabel token={t} />
              </td>
              <td className="px-6 py-4 text-right tabular-nums text-zinc-200">{formatAmount(t.amount)}</td>
              <td className="px-6 py-4 text-right tabular-nums">
                <Price value={t.priceUsd} />
              </td>
              <td className="px-6 py-4 text-right tabular-nums font-medium text-zinc-50">
                {t.valueUsd === null ? <span className="text-zinc-600">—</span> : formatUsd(t.valueUsd)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Mobile list */}
      <ul className="divide-y divide-white/5 sm:hidden">
        {data.tokens.map((t) => (
          <li key={t.mint} className="flex items-center justify-between gap-3 px-5 py-4">
            <TokenLabel token={t} />
            <div className="text-right text-sm tabular-nums">
              <p className="font-medium text-zinc-50">
                {t.valueUsd === null ? <span className="text-zinc-600">—</span> : formatUsd(t.valueUsd)}
              </p>
              <p className="text-zinc-400">{formatAmount(t.amount)}</p>
              <p className="text-xs">
                <Price value={t.priceUsd} />
              </p>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Price({ value }: { value: number | null }) {
  return value === null ? (
    <span className="text-zinc-500">Price unavailable</span>
  ) : (
    <span className="text-zinc-300">{formatPrice(value)}</span>
  );
}

function TokenLabel({ token }: { token: PortfolioToken }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <TokenLogo token={token} />
      <div className="min-w-0">
        <p className="truncate font-medium text-zinc-100">{token.symbol}</p>
        <p className="truncate text-xs text-zinc-500">{token.name ?? shorten(token.mint)}</p>
      </div>
    </div>
  );
}

function TokenLogo({ token }: { token: PortfolioToken }) {
  const [failed, setFailed] = useState(false);
  if (!token.logoUrl || failed) {
    return (
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-500/30 to-teal-400/20 text-xs font-semibold text-zinc-200 ring-1 ring-white/10">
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
      width={36}
      height={36}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="h-9 w-9 shrink-0 rounded-full bg-white/5 object-cover ring-1 ring-white/10"
    />
  );
}
