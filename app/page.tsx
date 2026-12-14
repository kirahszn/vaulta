"use client";

import { useState, type FormEvent } from "react";
import { ActivityPanel } from "./components/activity";
import { HoldingsPanel } from "./components/holdings";
import { SummaryPanel } from "./components/summary";
import { ErrorCard } from "./components/ui";

type Tab = "holdings" | "activity" | "summary";
const TAB_LABELS: Record<Tab, string> = { holdings: "Holdings", activity: "Activity", summary: "Summary" };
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
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-16 pt-12 sm:px-6 sm:pt-20">
      <header className="mb-10">
        <div className="mb-3 flex items-center gap-2 text-sm text-zinc-400">
          <span className="inline-block h-2 w-2 rounded-full bg-violet-400 shadow-[0_0_12px_2px_rgba(167,139,250,0.6)]" />
          Vaulta
        </div>
        <h1 className="text-3xl font-semibold tracking-tight text-zinc-50 sm:text-4xl">Your wallet</h1>
        <p className="mt-2 text-zinc-400">Paste any Solana address to see what it holds, what moved, and what it&apos;s worth.</p>
      </header>

      <form onSubmit={onSubmit} className="flex flex-col gap-3 sm:flex-row">
        <label htmlFor="address" className="sr-only">
          Solana wallet address
        </label>
        <input
          id="address"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Solana wallet address"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          className="min-w-0 flex-1 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 font-mono text-sm text-zinc-100 placeholder:font-sans placeholder:text-zinc-500 outline-none transition focus:border-violet-400/60 focus:bg-white/[0.05] focus:ring-4 focus:ring-violet-500/10"
        />
        <button
          type="submit"
          className="rounded-xl bg-zinc-50 px-5 py-3 text-sm font-medium text-zinc-900 transition hover:bg-white active:scale-[0.98]"
        >
          View wallet
        </button>
      </form>
      <p className="mt-3 text-sm text-zinc-500">
        No address handy?{" "}
        <button
          type="button"
          onClick={tryDemo}
          className="font-medium text-violet-300 underline-offset-4 transition hover:text-violet-200 hover:underline"
        >
          Try a demo wallet
        </button>
      </p>

      <div role="tablist" aria-label="Wallet views" className="mt-8 inline-flex rounded-xl border border-white/10 bg-white/[0.02] p-1">
        {(Object.keys(TAB_LABELS) as Tab[]).map((t) => (
          <button
            key={t}
            role="tab"
            id={`tab-${t}`}
            aria-selected={tab === t}
            aria-controls={`panel-${t}`}
            onClick={() => selectTab(t)}
            className={`rounded-lg px-4 py-1.5 text-sm font-medium transition ${
              tab === t ? "bg-white/10 text-zinc-50" : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            {TAB_LABELS[t]}
          </button>
        ))}
      </div>

      <section className="mt-6" aria-live="polite">
        {inputError && <ErrorCard error={{ code: "MISSING_ADDRESS", message: inputError }} />}
        {!inputError && !query && <p className="text-sm text-zinc-500">Enter an address above to get started.</p>}
        {!inputError && query && (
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
    </main>
  );
}
