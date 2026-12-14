"use client";

import { useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import { ActivityPanel } from "./components/activity";
import { HoldingsPanel, usePortfolio, type PortfolioState } from "./components/holdings";
import { SummaryPanel } from "./components/summary";
import { CopyButton, ErrorCard, Logo, shorten, usd } from "./components/ui";

type Tab = "activity" | "holdings" | "summary";
const TAB_LABELS: Record<Tab, string> = { activity: "Activity", holdings: "Holdings", summary: "Monthly" };
/** Public test wallet used for the demo button. */
const DEMO_WALLET = "DJqDAuW1kAwU9gV6onVNGqh3fyVGoTdZJz8hHQ7XLEdG";

export default function Home() {
  const [input, setInput] = useState("");
  const [inputError, setInputError] = useState<string | null>(null);
  // Each submit gets a new id so panels remount and refetch, even for the same address.
  const [query, setQuery] = useState<{ address: string; id: number } | null>(null);
  
  function onSubmit(e: FormEvent) {
    e.preventDefault();
    load(input);
  }

  function tryDemo() {
    setInput(DEMO_WALLET);
    load(DEMO_WALLET);
  }

  function reset() {
    setQuery(null);
    setInput("");
    setInputError(null);
  }

  function load(raw: string) {
    const value = raw.trim();
    if (!value) {
      setInputError("Enter a Solana wallet address.");
      return;
    }
    setInputError(null);
    const id = (query?.id ?? 0) + 1;
    setQuery({ address: value, id });
  }

  return (
    <>
      <header className="sticky top-0 z-10 border-b border-line bg-paper/90 backdrop-blur-sm">
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
          <button type="button" onClick={reset} className="shrink-0 rounded-md" aria-label="Vaulta home">
            <Logo />
          </button>
          {query && (
            <AddressForm
              compact
              input={input}
              onInput={setInput}
              onSubmit={onSubmit}
            />
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-20 sm:px-6">
        {!query ? (
          <Landing input={input} onInput={setInput} onSubmit={onSubmit} onDemo={tryDemo} error={inputError} />
        ) : (
          <>
            {inputError && (
              <div className="pt-6">
                <ErrorCard error={{ code: "MISSING_ADDRESS", message: inputError }} />
              </div>
            )}
            <WalletView key={query.id} address={query.address} onReset={reset} />
          </>
        )}
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-1 px-4 py-6 text-xs text-ink-3 sm:flex-row sm:justify-between sm:px-6">
          <p>Read-only. Vaulta never asks you to connect or sign anything.</p>
          <p>Prices by CoinGecko · Wallet data by Helius</p>
        </div>
      </footer>
    </>
  );
}

function AddressForm({
  input,
  onInput,
  onSubmit,
  compact = false,
}: {
  input: string;
  onInput: (v: string) => void;
  onSubmit: (e: FormEvent) => void;
  compact?: boolean;
}) {
  const id = compact ? "address-compact" : "address";
  return (
    <form onSubmit={onSubmit} className={compact ? "hidden min-w-0 max-w-md flex-1 gap-2 sm:flex" : "flex flex-col gap-2 sm:flex-row"}>
      <label htmlFor={id} className="sr-only">
        Solana wallet address
      </label>
      <input
        id={id}
        value={input}
        onChange={(e) => onInput(e.target.value)}
        placeholder={compact ? "Another wallet address" : "Paste a Solana wallet address"}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        className={`min-w-0 flex-1 rounded-lg border border-line bg-surface font-mono text-ink outline-none transition placeholder:font-sans placeholder:text-ink-3 focus:border-brass ${
          compact ? "px-3 py-1.5 text-xs" : "px-4 py-3 text-sm"
        }`}
      />
      <button
        type="submit"
        className={`shrink-0 rounded-lg bg-ink font-medium text-paper transition hover:bg-ink/85 active:scale-[0.98] ${
          compact ? "px-3 py-1.5 text-xs" : "px-5 py-3 text-sm"
        }`}
      >
        {compact ? "View" : "View wallet"}
      </button>
    </form>
  );
}

const FEATURES = [
  { title: "Holdings", body: "Current SOL and token balances, priced by CoinGecko." },
  { title: "Activity", body: "Every transfer, valued on the day it happened and today." },
  { title: "Monthly", body: "A plain-English summary of what came in and went out." },
];

function Landing({
  input,
  onInput,
  onSubmit,
  onDemo,
  error,
}: {
  input: string;
  onInput: (v: string) => void;
  onSubmit: (e: FormEvent) => void;
  onDemo: () => void;
  error: string | null;
}) {
  return (
    <div className="mx-auto max-w-2xl pt-16 sm:pt-24">
      <p className="text-sm font-medium text-brass">Solana wallet statement</p>
      <h1 className="mt-3 font-serif text-4xl leading-[1.1] text-ink sm:text-5xl">See where your money moved.</h1>
      <p className="mt-4 max-w-xl text-ink-2">
        Paste any Solana address. Vaulta lists what it holds, values each transfer then and now, and sums up every month in plain
        English.
      </p>

      <div className="mt-8">
        <AddressForm input={input} onInput={onInput} onSubmit={onSubmit} />
        {error && (
          <p role="alert" className="mt-2 text-sm text-down">
            {error}
          </p>
        )}
        <p className="mt-3 text-sm text-ink-3">
          No address handy?{" "}
          <button type="button" onClick={onDemo} className="font-medium text-ink underline decoration-line-strong underline-offset-4 transition hover:decoration-ink">
            Try a demo wallet
          </button>
        </p>
      </div>

      <dl className="mt-16 grid gap-6 border-t border-line pt-8 sm:grid-cols-3">
        {FEATURES.map((f) => (
          <div key={f.title}>
            <dt className="text-sm font-medium text-ink">{f.title}</dt>
            <dd className="mt-1 text-sm text-ink-2">{f.body}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

const DESKTOP_QUERY = "(min-width: 1024px)";
function subscribeDesktop(cb: () => void) {
  const mq = window.matchMedia(DESKTOP_QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
/** True on wide screens, where all sections show at once. False during server rendering. */
function useIsDesktop(): boolean {
  return useSyncExternalStore(
    subscribeDesktop,
    () => window.matchMedia(DESKTOP_QUERY).matches,
    () => false,
  );
}

/**
 * One loaded wallet. Desktop: Activity as the main column, Holdings and Monthly beside it.
 * Phone: tabs, Activity first. On phones, Holdings and Monthly load only once opened.
 */
function WalletView({ address, onReset }: { address: string; onReset: () => void }) {
  const portfolio = usePortfolio(address);
  const isDesktop = useIsDesktop();
  const [tab, setTab] = useState<Tab>("activity");
  const [opened, setOpened] = useState<Set<Tab>>(() => new Set<Tab>(["activity"]));
  const shows = (t: Tab) => isDesktop || opened.has(t);

  function selectTab(t: Tab) {
    setTab(t);
    setOpened((prev) => new Set(prev).add(t));
  }

  // Phones show only the selected tab; desktops show every section.
  const visible = (t: Tab) => (tab === t ? "" : "hidden lg:block");

  // A bad address fails everywhere the same way: say it once.
  if (portfolio.state.status === "error" && portfolio.state.error.code === "INVALID_ADDRESS") {
    return (
      <div className="mx-auto max-w-lg pt-16">
        <ErrorCard
          error={portfolio.state.error}
          action={
            <button
              type="button"
              onClick={onReset}
              className="rounded-lg bg-ink px-3 py-1.5 text-sm font-medium text-paper transition hover:bg-ink/85 active:scale-[0.98]"
            >
              Try another address
            </button>
          }
        />
      </div>
    );
  }

  return (
    <>
      <WalletHeader address={address} portfolio={portfolio.state} />

      <div role="tablist" aria-label="Wallet views" className="mb-6 flex gap-6 border-b border-line lg:hidden">
        {(Object.keys(TAB_LABELS) as Tab[]).map((t) => (
          <button
            key={t}
            role="tab"
            id={`tab-${t}`}
            aria-selected={tab === t}
            aria-controls={`panel-${t}`}
            onClick={() => selectTab(t)}
            className={`-mb-px border-b-2 pb-3 text-sm font-medium transition-colors ${
              tab === t ? "border-brass text-ink" : "border-transparent text-ink-3 hover:text-ink-2"
            }`}
          >
            {TAB_LABELS[t]}
          </button>
        ))}
      </div>

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-12 lg:pt-2">
        <section id="panel-activity" role="tabpanel" aria-labelledby="tab-activity" className={visible("activity")}>
          <SectionTitle>Activity</SectionTitle>
          {shows("activity") && <ActivityPanel address={address} />}
        </section>

        <div className="space-y-10">
          <section id="panel-holdings" role="tabpanel" aria-labelledby="tab-holdings" className={visible("holdings")}>
            <SectionTitle>Holdings</SectionTitle>
            <HoldingsPanel state={portfolio.state} onRetry={portfolio.retry} />
          </section>
          <section id="panel-summary" role="tabpanel" aria-labelledby="tab-summary" className={visible("summary")}>
            <SectionTitle>Monthly</SectionTitle>
            {shows("summary") && <SummaryPanel address={address} />}
          </section>
        </div>
      </div>
    </>
  );
}

function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="mb-3 hidden text-sm font-semibold text-ink lg:block">{children}</h2>;
}

function Money({ value }: { value: number }) {
  const [whole, cents] = usd.format(value).split(".");
  return (
    <>
      {whole}
      {cents !== undefined && <span className="text-ink-3">.{cents}</span>}
    </>
  );
}

const updatedFmt = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });

function WalletHeader({ address, portfolio }: { address: string; portfolio: PortfolioState }) {
  return (
    <div className="flex flex-col gap-6 pb-8 pt-8 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <div className="flex items-center gap-2 text-sm text-ink-2">
          <span className="font-mono text-ink" title={address}>
            {shorten(address)}
          </span>
          <CopyButton value={address} label="Copy address" />
          <span aria-hidden="true" className="text-line-strong">
            |
          </span>
          <a
            href={`https://solscan.io/account/${encodeURIComponent(address)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-ink-3 transition hover:text-ink"
          >
            Solscan ↗
          </a>
        </div>
        <p className="mt-3 text-xs font-medium uppercase tracking-wider text-ink-3">Total value</p>
        {portfolio.status === "loading" && <div role="status" aria-label="Loading total" className="mt-2 h-12 w-44 animate-pulse rounded bg-sunken" />}
        {portfolio.status === "error" && <p className="mt-2 text-sm text-ink-2">Unavailable right now. See Holdings below.</p>}
        {portfolio.status === "done" && (
          <p className="tabular mt-1 font-serif text-5xl leading-none text-ink sm:text-6xl">
            <Money value={portfolio.data.totalUsd} />
          </p>
        )}
      </div>
      {portfolio.status === "done" && (
        <div className="space-y-1 text-xs text-ink-3 sm:text-right">
          <p>
            {portfolio.data.tokens.length} {portfolio.data.tokens.length === 1 ? "asset" : "assets"} · Updated{" "}
            {updatedFmt.format(new Date(portfolio.data.fetchedAt))}
          </p>
          {portfolio.data.unpricedCount > 0 && (
            <p className="text-caution">
              {portfolio.data.unpricedCount} {portfolio.data.unpricedCount === 1 ? "token has" : "tokens have"} no price and{" "}
              {portfolio.data.unpricedCount === 1 ? "isn't" : "aren't"} counted
            </p>
          )}
          {portfolio.data.priceError && <p className="text-caution">Prices unavailable: {portfolio.data.priceError.message}</p>}
        </div>
      )}
    </div>
  );
}
