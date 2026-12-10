"use client";

import { useRef, useState, type FormEvent } from "react";
import type { Portfolio, PortfolioToken } from "@/lib/portfolio";

type ApiError = { code: string; message: string };
type State =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; error: ApiError }
  | { status: "done"; data: Portfolio };

// ---------- formatting ----------
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

function formatUsd(n: number): string {
  if (n > 0 && n < 0.01) return "< $0.01";
  return usd.format(n);
}

function formatPrice(n: number): string {
  if (n >= 1) return usd.format(n);
  // Small prices: keep 4 significant digits so 0.00001234 doesn't become $0.00.
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumSignificantDigits: 4 }).format(n);
}

function formatAmount(n: number): string {
  if (n >= 1_000_000) return new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(n);
  if (n >= 1) return new Intl.NumberFormat("en-US", { maximumFractionDigits: 4 }).format(n);
  return new Intl.NumberFormat("en-US", { maximumSignificantDigits: 6 }).format(n);
}

function shorten(addr: string): string {
  return `${addr.slice(0, 4)}…${addr.slice(-4)}`;
}

// ---------- page ----------
export default function Home() {
  const [address, setAddress] = useState("");
  const [state, setState] = useState<State>({ status: "idle" });
  const controller = useRef<AbortController | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const value = address.trim();
    if (!value) {
      setState({ status: "error", error: { code: "MISSING_ADDRESS", message: "Enter a Solana wallet address." } });
      return;
    }

    controller.current?.abort();
    const ac = new AbortController();
    controller.current = ac;
    setState({ status: "loading" });

    try {
      const res = await fetch(`/api/portfolio?address=${encodeURIComponent(value)}`, { signal: ac.signal });
      const body = await res.json().catch(() => null);
      if (ac.signal.aborted) return;
      if (!res.ok || !body) {
        setState({
          status: "error",
          error: body?.error ?? { code: "SERVER_ERROR", message: "Something went wrong. Please try again." },
        });
        return;
      }
      setState({ status: "done", data: body as Portfolio });
    } catch (err) {
      if ((err as Error).name === "AbortError") return;
      setState({ status: "error", error: { code: "NETWORK", message: "Couldn't reach the server. Check your connection." } });
    }
  }

  const loading = state.status === "loading";

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-16 pt-12 sm:px-6 sm:pt-20">
      <header className="mb-10">
        <div className="mb-3 flex items-center gap-2 text-sm text-zinc-400">
          <span className="inline-block h-2 w-2 rounded-full bg-violet-400 shadow-[0_0_12px_2px_rgba(167,139,250,0.6)]" />
          Vaulta
        </div>
        <h1 className="text-3xl font-semibold tracking-tight text-zinc-50 sm:text-4xl">Wallet balances</h1>
        <p className="mt-2 text-zinc-400">Paste any Solana address to see what it holds and what it&apos;s worth.</p>
      </header>

      <form onSubmit={onSubmit} className="flex flex-col gap-3 sm:flex-row">
        <label htmlFor="address" className="sr-only">
          Solana wallet address
        </label>
        <input
          id="address"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="Solana wallet address"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          className="min-w-0 flex-1 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 font-mono text-sm text-zinc-100 placeholder:font-sans placeholder:text-zinc-500 outline-none transition focus:border-violet-400/60 focus:bg-white/[0.05] focus:ring-4 focus:ring-violet-500/10"
        />
        <button
          type="submit"
          disabled={loading}
          className="rounded-xl bg-zinc-50 px-5 py-3 text-sm font-medium text-zinc-900 transition hover:bg-white active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? "Loading…" : "View balances"}
        </button>
      </form>

      <section className="mt-10" aria-live="polite">
        {state.status === "loading" && <LoadingSkeleton />}
        {state.status === "error" && <ErrorCard error={state.error} />}
        {state.status === "done" && <PortfolioView data={state.data} />}
      </section>
    </main>
  );
}

// ---------- states ----------
function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-white/10 bg-white/[0.02] backdrop-blur ${className}`}>{children}</div>;
}

function LoadingSkeleton() {
  return (
    <Card className="p-6" aria-busy="true">
      <span className="sr-only">Loading balances…</span>
      <div className="h-4 w-24 animate-pulse rounded bg-white/10" />
      <div className="mt-3 h-9 w-48 animate-pulse rounded bg-white/10" />
      <div className="mt-8 space-y-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex items-center gap-3">
            <div className="h-9 w-9 animate-pulse rounded-full bg-white/10" />
            <div className="h-4 flex-1 animate-pulse rounded bg-white/10" />
            <div className="h-4 w-20 animate-pulse rounded bg-white/10" />
          </div>
        ))}
      </div>
    </Card>
  );
}

function ErrorCard({ error }: { error: ApiError }) {
  const title =
    error.code === "INVALID_ADDRESS" || error.code === "MISSING_ADDRESS"
      ? "Invalid address"
      : error.code === "RATE_LIMITED"
        ? "Too many requests"
        : error.code === "PROVIDER_TIMEOUT"
          ? "Provider is slow"
          : error.code === "PROVIDER_DOWN"
          ? "Provider unavailable"
          : "Something went wrong";
  return (
    <div role="alert" className="rounded-2xl border border-red-500/20 bg-red-500/[0.06] p-5">
      <p className="font-medium text-red-300">{title}</p>
      <p className="mt-1 text-sm text-red-200/80">{error.message}</p>
    </div>
  );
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
        <div className="mt-2 space-y-1 text-sm">
          {data.unpricedCount > 0 && (
            <p className="text-amber-300/80">
              {data.unpricedCount} {data.unpricedCount === 1 ? "token" : "tokens"} without price (not included in total)
            </p>
          )}
          {data.priceError && <p className="text-amber-300/80">Prices unavailable: {data.priceError.message}</p>}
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
