"use client";

import type { ReactNode } from "react";

/**
 * Marketing landing shown before a wallet is loaded.
 * Everything here describes what the app really does; the product visual is labelled
 * as an illustration with sample numbers, never presented as live data.
 */
export function Landing({
  form,
  connect,
  error,
  onDemo,
}: {
  form: ReactNode;
  connect: ReactNode;
  error: string | null;
  onDemo: () => void;
}) {
  function focusAddress() {
    const el = document.getElementById("address");
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
    el?.focus({ preventScroll: true });
  }

  return (
    <div className="pb-8">
      {/* 1. Hero */}
      <section className="pt-14 sm:pt-20">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-brass">Vaulta · Solana wallet intelligence</p>
        <h1 className="mt-5 max-w-5xl text-[2.75rem] font-bold leading-[1.02] tracking-tight text-ink sm:text-6xl lg:text-7xl">
          Your Solana wallet, explained. <span className="text-brass">Every transfer, valued.</span>
        </h1>
        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-ink-2">
          Vaulta turns any Solana address into a clear statement: what you hold, every transfer valued on the day it happened and
          today, and a monthly summary in plain English.
        </p>
        <div className="mt-8 max-w-2xl">
          {form}
          {error && (
            <p role="alert" className="mt-2 text-sm text-down">
              {error}
            </p>
          )}
          <div className="my-4 flex items-center gap-3 text-xs font-medium uppercase tracking-wider text-ink-3">
            <span className="h-px flex-1 bg-line" />
            or connect a wallet
            <span className="h-px flex-1 bg-line" />
          </div>
          {connect}
          <p className="mt-3 text-sm text-ink-3">
            Read-only. Connecting only shares your public address. Vaulta never asks you to sign anything. No sign-up.
          </p>
        </div>
      </section>

      {/* 2. Product visual */}
      <section className="mt-14">
        <ProductVisual />
      </section>

      {/* 3. Two ways to start */}
      <section className="mt-6 grid gap-6 md:grid-cols-2">
        <StartCard
          eyebrow="Vaulta · Demo"
          title="See it with a real wallet."
          body="Open a public test wallet with real balances, a swap and transfers, priced live by CoinGecko."
        >
          <button
            type="button"
            onClick={onDemo}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-ink px-5 py-4 text-base font-semibold text-paper transition hover:bg-ink/85 active:scale-[0.99]"
          >
            Explore the demo wallet <span aria-hidden="true">→</span>
          </button>
        </StartCard>
        <StartCard
          eyebrow="Vaulta · Your wallet"
          title="Read your own statement."
          body="Connect Phantom or Solflare to load your own wallet, or paste any Solana address: yours, a project treasury, or a wallet you follow."
        >
          <button
            type="button"
            onClick={focusAddress}
            className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-ink px-5 py-3.5 text-base font-semibold text-ink transition hover:bg-ink hover:text-paper active:scale-[0.99]"
          >
            Paste an address <span aria-hidden="true">↑</span>
          </button>
        </StartCard>
      </section>

      {/* 4. The problem */}
      <section id="problem" className="mt-24 scroll-mt-24">
        <SectionHeading eyebrow="The problem" title="Your wallet history is a wall of hashes" />
        <p className="mt-4 max-w-2xl leading-relaxed text-ink-2">
          Solana moves fast and cheap, so wallets pile up dozens of transfers. The tools to read them were built for developers, not
          for people asking simple money questions.
        </p>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {PROBLEMS.map((p) => (
            <div key={p.title} className="rounded-2xl border border-line bg-surface p-6">
              <p className="text-sm font-semibold text-ink-3">&ldquo;{p.question}&rdquo;</p>
              <h3 className="mt-3 text-lg font-bold text-ink">{p.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-2">{p.body}</p>
            </div>
          ))}
        </div>
        <figure className="mt-4 grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-line bg-sunken p-6">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-ink-3">On a block explorer</p>
            <div aria-hidden="true" className="mt-4 space-y-1.5 break-all font-mono text-xs leading-relaxed text-ink-3">
              <p>Signature 4sGjMW1sUnHzSxGspuhpqLDx6wiyjNtZAMdL4VZHirAn…</p>
              <p>Program 11111111111111111111111111111111</p>
              <p>Instruction: Transfer · lamports: 40000000</p>
              <p>Source 9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin</p>
            </div>
          </div>
          <div className="rounded-2xl border border-line bg-surface p-6">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-brass">On Vaulta</p>
            <div aria-hidden="true" className="mt-4 flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-up/10 text-sm font-semibold text-up">↓</span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-ink">Received SOL</p>
                <p className="text-xs text-ink-3">From 9xQe…VFin · 10 Dec, 20:53</p>
              </div>
              <div className="tabular text-right">
                <p className="font-semibold text-up">+0.04 SOL</p>
                <p className="text-xs text-ink-3">
                  $2.31 → <span className="text-ink-2">$2.36</span> <span className="font-medium text-up">+2.2%</span>
                </p>
              </div>
            </div>
            <p className="mt-5 text-sm leading-relaxed text-ink-2">The same kind of transfer, in words and dollars you can act on.</p>
          </div>
          <figcaption className="text-xs text-ink-3 md:col-span-2">Illustration with sample values.</figcaption>
        </figure>
      </section>

      {/* 5. Features */}
      <section id="features" className="mt-24 scroll-mt-24">
        <SectionHeading eyebrow="What you get" title="Everything a wallet statement should tell you" />
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.title} className="rounded-2xl border border-line bg-surface p-6">
              <span className={`flex h-12 w-12 items-center justify-center rounded-xl ${f.tone}`}>{f.icon}</span>
              <h3 className="mt-5 text-lg font-bold text-ink">{f.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-2">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 6. How it works */}
      <section id="how" className="mt-24 scroll-mt-24">
        <SectionHeading eyebrow="How it works" title="From address to answers in three steps" />
        <ol className="mt-8 grid gap-4 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title} className="rounded-2xl border border-line bg-surface p-6">
              <span className="text-sm font-bold text-brass">Step {i + 1}</span>
              <h3 className="mt-2 text-lg font-bold text-ink">{s.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-2">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* 7. Honest data */}
      <section className="mt-24 grid gap-10 rounded-3xl border border-line bg-surface p-8 sm:p-12 lg:grid-cols-[1fr_1.2fr]">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brass">Honest data</p>
          <h2 className="mt-3 text-3xl font-bold leading-tight tracking-tight text-ink sm:text-4xl">Real numbers, or none at all.</h2>
          <p className="mt-4 leading-relaxed text-ink-2">
            Finance apps lose trust the moment a number is guessed. Vaulta shows a value only when it has a real price for that day.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-2 rounded-full border border-gecko/40 bg-gecko-soft px-3 py-1.5 text-sm font-semibold text-ink">
              <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-gecko" />
              Prices by CoinGecko
            </span>
            <span className="inline-flex items-center gap-2 rounded-full border border-line-strong bg-paper px-3 py-1.5 text-sm font-semibold text-ink">
              <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-ink" />
              Built on Solana
            </span>
          </div>
        </div>
        <ul className="space-y-5">
          {TRUST.map((t) => (
            <li key={t.title} className="flex gap-4">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-up/10 text-up">
                <CheckIcon />
              </span>
              <div>
                <p className="font-semibold text-ink">{t.title}</p>
                <p className="mt-0.5 text-sm leading-relaxed text-ink-2">{t.body}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* 8. FAQ */}
      <section id="faq" className="mt-24 scroll-mt-24 grid gap-10 lg:grid-cols-[1fr_1.6fr]">
        <div>
          <SectionHeading eyebrow="FAQ" title="Questions, answered" />
          <p className="mt-4 leading-relaxed text-ink-2">Short answers about safety, data and what Vaulta can and cannot tell you.</p>
        </div>
        <div className="divide-y divide-line border-y border-line">
          {FAQ.map((f) => (
            <details key={f.q} className="group py-1">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-base font-semibold text-ink [&::-webkit-details-marker]:hidden">
                {f.q}
                <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-line-strong text-ink-2 transition group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="pb-5 pr-10 text-sm leading-relaxed text-ink-2">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Final call to action */}
      <section className="mt-24 flex flex-col items-start gap-6 rounded-3xl bg-ink p-8 sm:p-12 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-paper sm:text-4xl">See where your money moved.</h2>
          <p className="mt-2 text-paper/70">It takes one click and no sign-up.</p>
        </div>
        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
          <button
            type="button"
            onClick={onDemo}
            className="rounded-xl bg-brass-bright px-6 py-3.5 font-semibold text-ink transition hover:brightness-105 active:scale-[0.99]"
          >
            Try the demo wallet
          </button>
          <button
            type="button"
            onClick={focusAddress}
            className="rounded-xl border-2 border-paper/30 px-6 py-3 font-semibold text-paper transition hover:border-paper active:scale-[0.99]"
          >
            Paste an address
          </button>
        </div>
      </section>
    </div>
  );
}

function SectionHeading({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <div>
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-brass">{eyebrow}</p>
      <h2 className="mt-3 max-w-2xl text-3xl font-bold leading-tight tracking-tight text-ink sm:text-4xl">{title}</h2>
    </div>
  );
}

function StartCard({ eyebrow, title, body, children }: { eyebrow: string; title: string; body: string; children: ReactNode }) {
  return (
    <div className="flex flex-col rounded-3xl border border-line bg-surface p-7 sm:p-8">
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-ink-3">{eyebrow}</p>
      <h2 className="mt-3 text-2xl font-bold tracking-tight text-ink sm:text-3xl">{title}</h2>
      <p className="mb-7 mt-3 flex-1 leading-relaxed text-ink-2">{body}</p>
      {children}
    </div>
  );
}

// ---------- product visual (illustration, sample numbers) ----------

function ProductVisual() {
  return (
    <figure className="relative overflow-hidden rounded-3xl border border-line bg-brass-soft p-5 sm:p-10 lg:p-14">
      <div aria-hidden="true" className="relative mx-auto grid max-w-5xl gap-5 lg:grid-cols-[1.35fr_1fr]">
        {/* Statement card */}
        <div className="rounded-2xl bg-surface p-5 shadow-[0_24px_60px_-28px_rgba(22,23,26,0.35)] sm:p-7">
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs text-ink-3">7xKq…92Fd</span>
            <span className="rounded-full bg-sunken px-2.5 py-1 text-[11px] font-medium text-ink-2">Sample data</span>
          </div>
          <p className="mt-4 text-xs font-medium uppercase tracking-wider text-ink-3">Total value</p>
          <p className="tabular mt-1 text-4xl font-bold tracking-tight text-ink sm:text-5xl">
            $1,284<span className="text-ink-3">.50</span>
          </p>
          <div className="mt-5 flex h-2 gap-0.5 overflow-hidden rounded-full">
            <div className="w-[58%] bg-ink" />
            <div className="w-[31%] bg-brass" />
            <div className="w-[11%] bg-ink-3" />
          </div>
          <p className="mt-6 text-xs font-medium uppercase tracking-wider text-ink-3">Today</p>
          <ul className="mt-1 divide-y divide-line">
            {SAMPLE_ROWS.map((r) => (
              <li key={r.title} className="flex items-center gap-3 py-3">
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${r.icon}`}>{r.glyph}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ink">{r.title}</p>
                  <p className="truncate text-xs text-ink-3">{r.sub}</p>
                </div>
                <div className="tabular shrink-0 text-right">
                  <p className={`text-sm font-semibold ${r.amountClass}`}>{r.amount}</p>
                  <p className="text-xs text-ink-3">
                    {r.then} → <span className="text-ink-2">{r.now}</span> <span className={r.pctClass}>{r.pct}</span>
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* Side cards */}
        <div className="flex flex-col gap-5">
          <div className="rounded-2xl bg-surface p-5 shadow-[0_24px_60px_-28px_rgba(22,23,26,0.35)] sm:p-6">
            <p className="text-xs font-medium uppercase tracking-wider text-ink-3">November · sample</p>
            <p className="mt-2 text-lg font-semibold leading-snug text-ink">
              In November you received <span className="text-up">$612.40</span> and sent $388.10 across 14 transactions.
            </p>
            <div className="tabular mt-4 grid grid-cols-2 gap-3 border-t border-line pt-4 text-sm">
              <div>
                <p className="text-xs text-ink-3">Money in</p>
                <p className="font-semibold text-up">$612.40</p>
              </div>
              <div>
                <p className="text-xs text-ink-3">Money out</p>
                <p className="font-semibold text-ink">$388.10</p>
              </div>
            </div>
          </div>
          <div className="rounded-2xl bg-ink p-5 text-paper sm:p-6">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brass-bright text-sm font-bold text-ink">⇄</span>
              <div>
                <p className="text-sm font-semibold">Swap detected <span className="ml-1 rounded-full bg-paper/15 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-paper/70">Sample</span></p>
                <p className="text-xs text-paper/60">1.75 SOL left, 250 USDC arrived</p>
              </div>
            </div>
            <p className="mt-4 text-xs leading-relaxed text-paper/60">
              Vaulta spots swaps when one token leaves and another arrives in the same transaction.
            </p>
          </div>
        </div>
      </div>
      <figcaption className="relative mt-5 text-center text-sm font-medium text-ink-2">Illustration with made-up sample numbers. Your own statement uses live data.</figcaption>
    </figure>
  );
}

const SAMPLE_ROWS = [
  {
    title: "Swapped SOL for USDC",
    sub: "Via 6Gq2…aZ1m · 14:02",
    glyph: "⇄",
    icon: "bg-brass-soft text-brass",
    amount: "+250.00 USDC",
    amountClass: "text-up",
    then: "$250.00",
    now: "$250.00",
    pct: "0.0%",
    pctClass: "text-ink-3",
  },
  {
    title: "Received SOL",
    sub: "From 4Nd1…kP3a · 09:41",
    glyph: "↓",
    icon: "bg-up/10 text-up",
    amount: "+1.2 SOL",
    amountClass: "text-up",
    then: "$171.30",
    now: "$180.12",
    pct: "+5.1%",
    pctClass: "font-medium text-up",
  },
  {
    title: "Sent JUP",
    sub: "To 9xQe…VFin · 08:15",
    glyph: "↑",
    icon: "bg-sunken text-ink-2",
    amount: "−400 JUP",
    amountClass: "text-ink",
    then: "$328.00",
    now: "$301.20",
    pct: "−8.2%",
    pctClass: "font-medium text-down",
  },
];

// ---------- content ----------

const FEATURES: { title: string; body: string; tone: string; icon: ReactNode }[] = [
  {
    title: "Holdings at a glance",
    body: "Every SOL and token balance with its CoinGecko price, the wallet total, and how the value is split.",
    tone: "bg-brass-soft text-brass",
    icon: <WalletIcon />,
  },
  {
    title: "Worth then vs now",
    body: "Each transfer is valued at the price on the day it happened and at today's price, with the change in %.",
    tone: "bg-up/10 text-up",
    icon: <TrendIcon />,
  },
  {
    title: "Swaps spotted for you",
    body: "Simple trades, where one token leaves and a different one arrives in the same transaction, show as one line such as “Swapped SOL for USDC”.",
    tone: "bg-sky-soft text-sky",
    icon: <SwapIcon />,
  },
  {
    title: "Monthly summary",
    body: "One sentence per month, for this month and the six before it: what came in, what went out, and across how many transactions. Network fees you paid are shown separately, in SOL.",
    tone: "bg-plum-soft text-plum",
    icon: <CalendarIcon />,
  },
  {
    title: "Plain English",
    body: "No hashes to decode. Transfers read “Received SOL” or “Sent USDC”, grouped by day.",
    tone: "bg-caution-soft text-caution",
    icon: <TextIcon />,
  },
  {
    title: "Read-only and safe",
    body: "Connect Phantom or Solflare read-only, or just paste an address. Vaulta never asks you to sign anything.",
    tone: "bg-sunken text-ink",
    icon: <ShieldIcon />,
  },
];

const STEPS = [
  { title: "Connect or paste", body: "Connect Phantom or Solflare, or paste any public Solana address. Or open the demo wallet in one click." },
  { title: "Vaulta reads the chain", body: "Balances and transfers come from Helius. Prices, past and present, come from CoinGecko." },
  { title: "Read your statement", body: "See holdings, every transfer valued then and now, and a plain-English monthly summary." },
];

const PROBLEMS = [
  {
    question: "What did I actually do last week?",
    title: "Explorers show raw data",
    body: "Explorers are built for developers: signatures, program IDs and raw amounts. Accurate, but slow to read for a simple money question.",
  },
  {
    question: "What was that worth at the time?",
    title: "Past values get lost",
    body: "Wallets usually show today's price. Finding what a transfer was worth on the day it happened takes manual digging.",
  },
  {
    question: "How much came in this month?",
    title: "No simple overview",
    body: "There's no quick answer to how much money came in, went out, or what you swapped over a month.",
  },
];

const FAQ = [
  {
    q: "Is Vaulta safe to use?",
    a: "Yes. Vaulta is read-only. Connecting a wallet only shares its public address, which anyone can already look up on Solana. Vaulta never asks you to sign a transaction or share a private key.",
  },
  {
    q: "Do I need to connect my wallet or sign up?",
    a: "No. Connecting Phantom or Solflare is optional. You can paste any Solana address, or open the demo wallet. There are no accounts and no sign-up. On a phone, Connect opens Vaulta inside the wallet app's own browser.",
  },
  {
    q: "Where do the prices come from?",
    a: "From CoinGecko: current prices for Solana tokens, daily price history for SOL, and daily pool price history for other tokens. Wallet balances and transfers come from Helius.",
  },
  {
    q: "Why do some values say \u201cValue unavailable\u201d?",
    a: "Vaulta only shows a value when it has a real price for that token on that day. Very new or rarely traded tokens, and transfers older than the available price history (about 6 months for most tokens, about a year for SOL), have no price, so Vaulta says so instead of guessing or showing $0.",
  },
  {
    q: "How does Vaulta know a transfer was a swap?",
    a: "The data source doesn't label swaps, so Vaulta detects them: if exactly one token leaves the wallet and a different token arrives in the same transaction, it's shown as a swap. Trades that move several tokens in one transaction show as “Sent and received” instead, with every amount listed.",
  },
  {
    q: "Does Vaulta store my address?",
    a: "Vaulta has no database and no accounts. The address you enter is only used to fetch that wallet's data for your request. Prices are kept in the server's memory to avoid repeat lookups.",
  },
];

const TRUST = [
  { title: "Prices from CoinGecko", body: "Current prices, daily history for SOL, and pool price history for Solana tokens." },
  { title: "Wallet data from Helius", body: "Balances and transfer history for any Solana address, from Helius's Solana API." },
  { title: "Missing is never $0", body: "If a token had no price that day, Vaulta says “Value unavailable” instead of guessing." },
  { title: "Unclear stays labelled", body: "Transfers with an unclear direction or token are marked “Unknown”, not hidden or guessed." },
];

// ---------- icons (24px line icons) ----------

function Svg({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}
function WalletIcon() {
  return (
    <Svg>
      <path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H18v4" />
      <rect x="3" y="7" width="18" height="12" rx="2.5" />
      <path d="M16.5 13h1.5" />
    </Svg>
  );
}
function TrendIcon() {
  return (
    <Svg>
      <path d="M3 17l6-6 4 4 8-8" />
      <path d="M15 7h6v6" />
    </Svg>
  );
}
function SwapIcon() {
  return (
    <Svg>
      <path d="M4 8h14l-3-3" />
      <path d="M20 16H6l3 3" />
    </Svg>
  );
}
function CalendarIcon() {
  return (
    <Svg>
      <rect x="3.5" y="5" width="17" height="15" rx="2.5" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </Svg>
  );
}
function TextIcon() {
  return (
    <Svg>
      <path d="M5 6h14M5 11h14M5 16h9" />
    </Svg>
  );
}
function ShieldIcon() {
  return (
    <Svg>
      <path d="M12 3l7.5 3v5.5c0 4.5-3.2 8-7.5 9.5-4.3-1.5-7.5-5-7.5-9.5V6L12 3z" />
      <path d="M9 12l2 2 4-4" />
    </Svg>
  );
}
function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}
