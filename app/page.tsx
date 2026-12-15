"use client";

import { useEffect, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import { ActivityPanel } from "./components/activity";
import { HoldingsPanel, usePortfolio, type PortfolioState } from "./components/holdings";
import { ConnectButtons, useWalletConnection, WalletIcon, type Connection } from "./components/connect";
import { Landing } from "./components/landing";
import { ScrollProgress, useProgress } from "./components/motion";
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
  // Read-only wallet connection: a connected (or switched) account loads like a pasted address.
  const wallet = useWalletConnection((c) => {
    if (c) {
      setInput(c.address);
      load(c.address);
    } else {
      reset();
    }
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    load(input);
  }

  function tryDemo() {
    setInput(DEMO_WALLET);
    load(DEMO_WALLET);
  }

  async function disconnect() {
    await wallet.disconnect();
    reset();
  }

  // Browser Back from a wallet returns to the home page.
  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      if (!(e.state as { vaulta?: string } | null)?.vaulta) showHome();
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  /** Back to the home page. Uses browser history when a wallet view was pushed, so Back and this stay in sync. */
  function reset() {
    if ((window.history.state as { vaulta?: string } | null)?.vaulta) {
      window.history.back();
      return;
    }
    showHome();
  }

  function showHome() {
    window.scrollTo({ top: 0 });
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
    if (!(window.history.state as { vaulta?: string } | null)?.vaulta) window.history.pushState({ vaulta: "wallet" }, "");
    window.scrollTo({ top: 0 });
    const id = (query?.id ?? 0) + 1;
    setQuery({ address: value, id });
  }

  return (
    <>
      <header className="sticky top-0 z-10 border-b border-line bg-paper/75 backdrop-blur-md">
        <ScrollProgress />
        <div className={`mx-auto flex h-14 w-full items-center justify-between gap-4 px-4 sm:px-6 ${query ? "max-w-5xl" : "max-w-6xl"}`}>
          <button type="button" onClick={reset} className="shrink-0 rounded-md" aria-label="Vaulta home">
            <Logo />
          </button>
          {query ? (
            <AddressForm compact input={input} onInput={setInput} onSubmit={onSubmit} />
          ) : (
            <nav aria-label="Main" className="flex items-center gap-6 text-sm font-medium text-ink-2">
              {[
                ["#statement", "Statement"],
                ["#limits", "Scope"],
                ["#faq", "FAQ"],
              ].map(([href, label]) => (
                <a key={href} href={href} className="hidden transition hover:text-ink md:inline">
                  {label}
                </a>
              ))}
              <button
                type="button"
                onClick={tryDemo}
                className="btn-glow px-4 py-2 text-sm font-semibold"
              >
                Try the demo
              </button>
            </nav>
          )}
        </div>
      </header>

      <main className={`mx-auto w-full flex-1 px-4 pb-20 sm:px-6 ${query ? "max-w-5xl" : "max-w-6xl"}`}>
        {!query ? (
          <Landing
            form={<AddressForm input={input} onInput={setInput} onSubmit={onSubmit} />}
            connect={<ConnectButtons onConnect={wallet.connect} connecting={wallet.connecting} />}
            onDemo={tryDemo}
            error={inputError}
          />
        ) : (
          <>
            {inputError && (
              <div className="pt-6">
                <ErrorCard error={{ code: "MISSING_ADDRESS", message: inputError }} />
              </div>
            )}
            <WalletView
              key={query.id}
              address={query.address}
              onReset={reset}
              connection={wallet.connection?.address === query.address ? wallet.connection : null}
              onDisconnect={disconnect}
            />
          </>
        )}
      </main>

      <footer className="border-t border-line">
        <div className={`mx-auto flex w-full flex-col gap-1 px-4 py-6 text-xs text-ink-3 sm:flex-row sm:justify-between sm:px-6 ${query ? "max-w-5xl" : "max-w-6xl"}`}>
          <p>Read-only. Vaulta never asks you to sign anything.</p>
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
        className={`min-w-0 flex-1 rounded-full border border-line-strong bg-surface/80 font-mono text-ink outline-none transition placeholder:font-sans placeholder:text-ink-3 focus:border-brass focus:shadow-[0_0_0_4px_rgba(230,185,86,0.12)] ${
          compact ? "px-4 py-1.5 text-xs" : "px-5 py-3.5 text-sm"
        }`}
      />
      <button
        type="submit"
        className={`btn-glow shrink-0 font-semibold ${
          compact ? "px-4 py-1.5 text-xs" : "px-6 py-3.5 text-sm"
        }`}
      >
        {compact ? "View" : "View wallet"}
      </button>
    </form>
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
function WalletView({
  address,
  onReset,
  connection,
  onDisconnect,
}: {
  address: string;
  onReset: () => void;
  connection: Connection | null;
  onDisconnect: () => void;
}) {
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
              className="btn-glow px-4 py-1.5 text-sm font-semibold"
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
      <div className="pt-6">
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-2 rounded-full border border-line-strong bg-surface/70 px-4 py-2 text-sm font-medium text-ink transition hover:border-brass/70 hover:text-brass"
        >
          <span aria-hidden="true">←</span> Back to home
        </button>
      </div>
      <WalletHeader address={address} portfolio={portfolio.state} connection={connection} onDisconnect={onDisconnect} />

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

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-14 lg:pt-2">
        <section id="panel-activity" role="tabpanel" aria-labelledby="tab-activity" className={visible("activity")}>
          <SectionTitle n="01">Activity</SectionTitle>
          {shows("activity") && <ActivityPanel address={address} />}
        </section>

        <div className="space-y-12">
          <section id="panel-holdings" role="tabpanel" aria-labelledby="tab-holdings" className={visible("holdings")}>
            <SectionTitle n="02">Holdings</SectionTitle>
            <HoldingsPanel state={portfolio.state} onRetry={portfolio.retry} />
          </section>
          <section id="panel-summary" role="tabpanel" aria-labelledby="tab-summary" className={visible("summary")}>
            <SectionTitle n="03">Monthly</SectionTitle>
            {shows("summary") && <SummaryPanel address={address} />}
          </section>
        </div>
      </div>
    </>
  );
}

function SectionTitle({ n, children }: { n: string; children: ReactNode }) {
  return (
    <h2 className="mb-4 hidden items-center gap-3 border-t border-line pt-4 lg:flex">
      <span className="font-serif text-3xl italic leading-none text-brass [text-shadow:0_0_20px_rgba(230,185,86,0.4)]">{Number(n)}</span>
      <span aria-hidden="true" className="h-px w-8 bg-gradient-to-r from-brass/70 to-transparent" />
      <span className="font-serif text-2xl leading-none text-ink">{children}</span>
    </h2>
  );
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

/** Total counts up from $0 over ~1.6 s when it first loads. */
function AnimatedMoney({ value }: { value: number }) {
  const p = useProgress(true, 1600);
  return (
    <span aria-label={usd.format(value)}>
      <span aria-hidden="true">
        <Money value={value * p} />
      </span>
    </span>
  );
}

const updatedFmt = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });

function WalletHeader({
  address,
  portfolio,
  connection,
  onDisconnect,
}: {
  address: string;
  portfolio: PortfolioState;
  connection: Connection | null;
  onDisconnect: () => void;
}) {
  return (
    <div className="flex flex-col gap-6 pb-10 pt-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {connection && (
          <div className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface py-1 pl-1 pr-2.5 font-medium text-ink">
              <WalletIcon name={connection.wallet} className="h-4 w-4" />
              Connected with {connection.wallet}
            </span>
            <button type="button" onClick={onDisconnect} className="font-medium text-ink-3 underline-offset-2 transition hover:text-ink hover:underline">
              Disconnect
            </button>
            <span className="w-full text-ink-3">To switch account, change it in {connection.wallet}. Vaulta follows.</span>
          </div>
        )}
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
        <p className="label mt-4">Total value</p>
        {portfolio.status === "loading" && <div role="status" aria-label="Loading total" className="mt-2 h-14 w-48 animate-pulse rounded bg-sunken" />}
        {portfolio.status === "error" && <p className="mt-2 text-sm text-ink-2">Unavailable right now. See Holdings below.</p>}
        {portfolio.status === "done" && (
          <p className="tabular mt-3 font-serif text-6xl leading-none text-ink [text-shadow:0_0_40px_rgba(230,185,86,0.18)] sm:text-7xl">
            <AnimatedMoney value={portfolio.data.totalUsd} />
          </p>
        )}
      </div>
      {portfolio.status === "done" && (
        <div className="space-y-1 font-mono text-[11px] text-ink-3 sm:text-right">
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
