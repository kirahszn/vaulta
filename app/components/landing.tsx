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
      {/* Hero: the pitch on the left, a sample statement on the right. */}
      <section className="grid gap-12 pt-12 sm:pt-16 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
        <div>
          <p className="label">Solana wallet statements · read-only</p>
          <h1 className="mt-5 text-[2.5rem] font-semibold leading-[1.05] tracking-[-0.03em] text-ink sm:text-[3.25rem]">
            A plain statement for any Solana wallet.
          </h1>
          <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-ink-2">
            What it holds. Every transfer, valued on the day it happened and today. One sentence per month. Prices from CoinGecko,
            nothing to sign.
          </p>
          <div className="mt-8 max-w-xl">
            {form}
            {error && (
              <p role="alert" className="mt-2 text-sm text-down">
                {error}
              </p>
            )}
            <p className="label mb-2 mt-5">Or connect, read-only</p>
            {connect}
            <p className="mt-4 text-sm text-ink-2">
              No wallet handy?{" "}
              <button type="button" onClick={onDemo} className="font-medium text-ink underline decoration-line-strong underline-offset-4 transition hover:decoration-ink">
                Open the demo wallet
              </button>{" "}
              <span aria-hidden="true">→</span>
            </p>
          </div>
        </div>
        <SampleStatement />
      </section>

      {/* Fact strip */}
      <dl className="mt-16 grid grid-cols-2 border-y border-ink sm:grid-cols-4">
        {FACTS.map((f, i) => (
          <div key={f.label} className={`py-5 pr-4 ${i > 0 ? "sm:border-l sm:border-line sm:pl-5" : ""} ${i % 2 === 1 ? "border-l border-line pl-5" : ""} ${i > 1 ? "border-t border-line sm:border-t-0" : ""}`}>
            <dd className="tabular font-mono text-2xl font-medium tracking-tight text-ink">{f.value}</dd>
            <dt className="mt-1 text-xs leading-snug text-ink-3">{f.label}</dt>
          </div>
        ))}
      </dl>

      {/* 01-03: what the statement shows */}
      <div id="statement" className="scroll-mt-20">
        <Chapter n="01" name="Holdings" title="What the wallet holds, in dollars." body="Every SOL and token balance with its CoinGecko price, the wallet total, and how that total splits. Tokens with no price are listed separately and left out of the total.">
          <Example>
            <div className="flex items-baseline justify-between">
              <span className="label">Total value</span>
              <span className="tabular font-mono text-2xl font-medium text-ink">$1,284.50</span>
            </div>
            <div className="mt-4 flex h-1.5 gap-px">
              <div className="w-[58%] bg-ink" />
              <div className="w-[31%] bg-brass" />
              <div className="w-[11%] bg-ink-3" />
            </div>
            <table className="tabular mt-4 w-full font-mono text-[13px]">
              <tbody className="divide-y divide-line">
                {[
                  ["SOL", "5.20", "$745.01"],
                  ["USDC", "400.00", "$400.00"],
                  ["JUP", "170", "$139.49"],
                ].map(([sym, amt, val]) => (
                  <tr key={sym} className="[&>td]:py-2">
                    <td className="text-ink">{sym}</td>
                    <td className="text-right text-ink-3">{amt}</td>
                    <td className="text-right text-ink">{val}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Example>
        </Chapter>

        <Chapter n="02" name="Activity" title="Every transfer, worth then and worth now." body="Transfers read as words: Received SOL, Sent USDC, Swapped SOL for USDC. Each one shows its value on the day it happened, its value today, the change, the network fee and the app used.">
          <Example>
            <ul className="divide-y divide-line">
              {SAMPLE_ROWS.map((r) => (
                <li key={r.title} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                  <span aria-hidden="true" className={`w-4 shrink-0 font-mono text-sm ${r.glyphClass}`}>
                    {r.glyph}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink">{r.title}</p>
                    <p className="truncate text-xs text-ink-3">{r.sub}</p>
                  </div>
                  <div className="tabular shrink-0 text-right font-mono text-[13px]">
                    <p className={r.amountClass}>{r.amount}</p>
                    <p className="text-[11px] text-ink-3">
                      {r.then} → {r.now} <span className={r.pctClass}>{r.pct}</span>
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </Example>
        </Chapter>

        <Chapter n="03" name="Monthly" title="One sentence per month." body="This month and the six before it: what came in, what went out, across how many transactions, which apps and tokens you used, and the network fees you paid in SOL.">
          <Example>
            <p className="label">November</p>
            <p className="mt-2 text-[17px] font-medium leading-snug text-ink">
              You received <span className="text-up">$612.40</span> and sent $388.10 across 14 transactions.
            </p>
            <dl className="tabular mt-4 grid grid-cols-3 border-t border-line pt-3 font-mono text-[13px]">
              <div>
                <dt className="label">In</dt>
                <dd className="mt-1 text-up">$612.40</dd>
              </div>
              <div>
                <dt className="label">Out</dt>
                <dd className="mt-1 text-ink">$388.10</dd>
              </div>
              <div>
                <dt className="label">Fees</dt>
                <dd className="mt-1 text-ink">0.0012 SOL</dd>
              </div>
            </dl>
          </Example>
        </Chapter>

        <Chapter n="04" name="Raw vs read" title="The same transfer, twice." body="A block explorer is accurate but written for developers. Vaulta reads the same data and says what happened in money terms.">
          <div className="space-y-3">
            <div className="border border-line bg-sunken p-4">
              <p className="label">On a block explorer</p>
              <div aria-hidden="true" className="mt-3 space-y-1 break-all font-mono text-[11px] leading-relaxed text-ink-3">
                <p>Signature 4sGjMW1sUnHzSxGspuhpqLDx6wiyjNtZAMdL4VZHirAn…</p>
                <p>Program 11111111111111111111111111111111</p>
                <p>Instruction: Transfer · lamports: 40000000</p>
              </div>
            </div>
            <div className="border border-ink bg-surface p-4">
              <p className="label text-ink">On Vaulta</p>
              <div aria-hidden="true" className="mt-3 flex items-start gap-3">
                <span className="w-4 font-mono text-sm text-up">↓</span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-ink">Received SOL</p>
                  <p className="text-xs text-ink-3">From 9xQe…VFin · 10 Dec, 20:53</p>
                </div>
                <div className="tabular text-right font-mono text-[13px]">
                  <p className="text-up">+0.04 SOL</p>
                  <p className="text-[11px] text-ink-3">
                    $2.31 → $2.36 <span className="text-up">+2.2%</span>
                  </p>
                </div>
              </div>
            </div>
            <p className="label">Illustration · sample values</p>
          </div>
        </Chapter>
      </div>

      {/* 05: honest scope */}
      <section id="limits" className="mt-24 scroll-mt-20">
        <ChapterHead n="05" name="Scope" />
        <h2 className="mt-6 max-w-2xl text-3xl font-semibold leading-tight tracking-[-0.02em] text-ink sm:text-4xl">What Vaulta is, and what it is not.</h2>
        <div className="mt-10 grid gap-10 md:grid-cols-2">
          <div>
            <p className="label text-ink">It is</p>
            <ul className="mt-3 divide-y divide-line border-y border-line">
              {IS.map((t) => (
                <li key={t} className="flex gap-3 py-3 text-[15px] leading-snug text-ink">
                  <span aria-hidden="true" className="font-mono text-xs leading-6 text-ink">■</span>
                  {t}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="label">It is not</p>
            <ul className="mt-3 divide-y divide-line border-y border-line">
              {IS_NOT.map((t) => (
                <li key={t} className="flex gap-3 py-3 text-[15px] leading-snug text-ink-2">
                  <span aria-hidden="true" className="font-mono text-xs leading-6 text-ink-3">□</span>
                  {t}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <p className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-ink-2">
          <span className="inline-flex items-center gap-2">
            <span aria-hidden="true" className="h-2 w-2 bg-gecko" />
            Prices by CoinGecko
          </span>
          <span className="inline-flex items-center gap-2">
            <span aria-hidden="true" className="h-2 w-2 bg-ink" />
            Wallet data by Helius
          </span>
          <span className="inline-flex items-center gap-2">
            <span aria-hidden="true" className="h-2 w-2 bg-brass" />
            Built on Solana
          </span>
        </p>
      </section>

      {/* 06: FAQ */}
      <section id="faq" className="mt-24 scroll-mt-20">
        <ChapterHead n="06" name="FAQ" />
        <div className="mt-6 grid gap-10 lg:grid-cols-[1fr_2fr]">
          <h2 className="text-3xl font-semibold leading-tight tracking-[-0.02em] text-ink sm:text-4xl">Straight answers.</h2>
          <div className="divide-y divide-line border-y border-line">
            {FAQ.map((f) => (
              <details key={f.q} className="group">
                <summary className="flex cursor-pointer list-none items-baseline justify-between gap-4 py-4 text-[15px] font-medium text-ink [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <span aria-hidden="true" className="font-mono text-sm text-ink-3">
                    <span className="group-open:hidden">+</span>
                    <span className="hidden group-open:inline">−</span>
                  </span>
                </summary>
                <p className="max-w-2xl pb-5 pr-8 text-sm leading-relaxed text-ink-2">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Closing line */}
      <section className="mt-24 border-t border-ink pt-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 className="text-2xl font-semibold tracking-[-0.02em] text-ink sm:text-3xl">See where the money moved.</h2>
            <p className="mt-2 text-ink-2">One click. No sign-up. Nothing to sign.</p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <button type="button" onClick={onDemo} className="bg-ink px-5 py-3 text-sm font-semibold text-paper transition hover:bg-ink/85 active:scale-[0.99]">
              Open the demo wallet →
            </button>
            <button type="button" onClick={focusAddress} className="border border-ink px-5 py-3 text-sm font-semibold text-ink transition hover:bg-ink hover:text-paper active:scale-[0.99]">
              Paste an address ↑
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

function ChapterHead({ n, name }: { n: string; name: string }) {
  return (
    <div className="flex items-baseline gap-3 border-t border-ink pt-3">
      <span className="font-mono text-[11px] font-medium text-ink">{n}</span>
      <span className="label">/ {name}</span>
    </div>
  );
}

/** A numbered section: text on the left, a labelled example on the right. */
function Chapter({ n, name, title, body, children }: { n: string; name: string; title: string; body: string; children: ReactNode }) {
  return (
    <section className="mt-20">
      <ChapterHead n={n} name={name} />
      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_1fr] lg:gap-16">
        <div>
          <h2 className="text-3xl font-semibold leading-tight tracking-[-0.02em] text-ink sm:text-[2.25rem]">{title}</h2>
          <p className="mt-4 max-w-md leading-relaxed text-ink-2">{body}</p>
        </div>
        <div>{children}</div>
      </div>
    </section>
  );
}

/** Mock UI, always marked as an example so nobody mistakes it for live data. */
function Example({ children }: { children: ReactNode }) {
  return (
    <figure aria-hidden="true" className="border border-line bg-surface">
      <figcaption className="flex items-center justify-between border-b border-line px-4 py-2">
        <span className="label">Example</span>
        <span className="label">Sample numbers</span>
      </figcaption>
      <div className="p-4 sm:p-5">{children}</div>
    </figure>
  );
}

// ---------- sample statement (illustration, sample numbers) ----------

function SampleStatement() {
  return (
    <figure className="self-start border border-ink bg-surface">
      <div aria-hidden="true">
        <div className="flex items-center justify-between border-b border-ink px-5 py-3">
          <span className="font-mono text-xs text-ink">Statement · 7xKq…92Fd</span>
          <span className="label">Sample</span>
        </div>
        <div className="px-5 pb-2 pt-5">
          <p className="label">Total value</p>
          <p className="tabular mt-1 font-mono text-4xl font-medium tracking-tight text-ink">
            $1,284<span className="text-ink-3">.50</span>
          </p>
          <p className="mt-1 text-xs text-ink-3">3 assets · priced by CoinGecko</p>
        </div>
        <div className="mt-3 border-t border-dashed border-line-strong px-5 pt-3">
          <p className="label">Today</p>
          <ul className="mt-1 divide-y divide-line">
            {SAMPLE_ROWS.map((r) => (
              <li key={r.title} className="flex items-start gap-3 py-3">
                <span className={`w-4 shrink-0 font-mono text-sm ${r.glyphClass}`}>{r.glyph}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">{r.title}</p>
                  <p className="truncate text-xs text-ink-3">{r.sub}</p>
                </div>
                <div className="tabular shrink-0 text-right font-mono text-[13px]">
                  <p className={r.amountClass}>{r.amount}</p>
                  <p className="text-[11px] text-ink-3">
                    {r.then} → {r.now}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <div className="border-t border-dashed border-line-strong px-5 py-4">
          <p className="text-sm leading-snug text-ink">
            <span className="label mr-2">Nov</span>
            Received <span className="text-up">$612.40</span>, sent $388.10, 14 transactions.
          </p>
        </div>
      </div>
      <figcaption className="border-t border-line px-5 py-2.5 text-xs text-ink-3">Illustration with made-up numbers. Your statement uses live data.</figcaption>
    </figure>
  );
}

const SAMPLE_ROWS = [
  {
    title: "Swapped SOL for USDC",
    sub: "Jupiter · 14:02",
    glyph: "⇄",
    glyphClass: "text-brass",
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
    glyphClass: "text-up",
    amount: "+1.2 SOL",
    amountClass: "text-up",
    then: "$171.30",
    now: "$180.12",
    pct: "+5.1%",
    pctClass: "text-up",
  },
  {
    title: "Sent JUP",
    sub: "To 9xQe…VFin · 08:15",
    glyph: "↑",
    glyphClass: "text-ink-3",
    amount: "−400 JUP",
    amountClass: "text-ink",
    then: "$328.00",
    now: "$301.20",
    pct: "−8.2%",
    pctClass: "text-down",
  },
];

// ---------- content ----------

const FACTS = [
  { value: "0", label: "transactions to sign. Read-only, always." },
  { value: "7", label: "months of summaries: this one and the six before" },
  { value: "~365d", label: "of SOL price history from CoinGecko" },
  { value: "2", label: "wallets to connect: Phantom and Solflare" },
];

const IS = [
  "A read-only statement for one Solana address at a time.",
  "Priced by CoinGecko, on the day each transfer happened and today.",
  "Free to use. No account, no sign-up, no database of your addresses.",
  "Honest about gaps: an unpriced token says “Value unavailable”.",
];

const IS_NOT = [
  "A wallet. It can't send, swap or sign anything.",
  "A tax report. Values are for understanding, not filing.",
  "A trading terminal. No charts, signals or order books.",
  "Complete for every trade. Multi-token trades show as “Sent and received”.",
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
