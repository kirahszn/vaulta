"use client";

import { useState, type FormEvent } from "react";
import { ActivityPanel } from "./components/activity";
import { HoldingsPanel } from "./components/holdings";
import { SummaryPanel } from "./components/summary";
import { CopyButton, ErrorCard, Logo, shorten } from "./components/ui";

type Tab = "holdings" | "activity" | "summary";
const TAB_LABELS: Record<Tab, string> = { holdings: "Holdings", activity: "Activity", summary: "Monthly" };
/** Public test wallet used for the demo button. */
const DEMO_WALLET = "DJqDAuW1kAwU9gV6onVNGqh3fyVGoTdZJz8hHQ7XLEdG";

export default function Home() {
  const [input, setInput] = useState("");
  const [inputError, setInputError] = useState<string | null>(null);
  // Each submit gets a new id so panels remount and refetch, even for the same address.
  const [query, setQuery] = useState<{ address: string; id: number } | null>(null);
  const [tab, setTab] = useState<Tab>("holdings");
  // Activity and Summary load only once their tab has been opened for the current query.
  const [openedFor, setOpenedFor] = useState<Partial<Record<Tab, number>>>({});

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
    setOpenedFor({ [tab]: id });
  }

  function selectTab(t: Tab) {
    setTab(t);
    if (query) setOpenedFor((prev) => ({ ...prev, [t]: query.id }));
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
            <WalletHeader address={query.address} />

            <div role="tablist" aria-label="Wallet views" className="flex gap-6 border-b border-line">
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

            <section className="mt-6" aria-live="polite">
              {inputError && <ErrorCard error={{ code: "MISSING_ADDRESS", message: inputError }} />}
              {!inputError && (
                <>
                  <div role="tabpanel" id="panel-holdings" aria-labelledby="tab-holdings" hidden={tab !== "holdings"}>
                    <HoldingsPanel key={query.id} address={query.address} />
                  </div>
                  <div role="tabpanel" id="panel-activity" aria-labelledby="tab-activity" hidden={tab !== "activity"}>
                    {openedFor.activity === query.id && <ActivityPanel key={query.id} address={query.address} />}
                  </div>
                  <div role="tabpanel" id="panel-summary" aria-labelledby="tab-summary" hidden={tab !== "summary"}>
                    {openedFor.summary === query.id && <SummaryPanel key={query.id} address={query.address} />}
                  </div>
                </>
              )}
            </section>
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

function WalletHeader({ address }: { address: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pb-6 pt-8">
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wider text-ink-3">Wallet</p>
        <div className="mt-1 flex items-center gap-2">
          <p className="truncate font-mono text-sm text-ink" title={address}>
            <span className="sm:hidden">{shorten(address)}</span>
            <span className="hidden sm:inline">{address}</span>
          </p>
          <CopyButton value={address} label="Copy address" />
        </div>
      </div>
      <a
        href={`https://solscan.io/account/${encodeURIComponent(address)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="text-sm text-ink-2 underline decoration-line-strong underline-offset-4 transition hover:text-ink hover:decoration-ink"
      >
        View on Solscan ↗
      </a>
    </div>
  );
}
