"use client";

import type { ReactNode } from "react";
import { CountUp, Reveal, useInView, useProgress } from "./motion";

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
      {/* Hero */}
      <section className="grid gap-14 pt-14 sm:pt-20 lg:grid-cols-[1.15fr_1fr] lg:items-center lg:gap-16">
        <div>
          <Reveal>
            <p className="label flex items-center gap-2">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-up shadow-[0_0_10px_rgba(95,208,143,0.9)]" />
              Read-only · priced by CoinGecko
            </p>
          </Reveal>
          <Reveal delay={120}>
            <h1 className="mt-6 font-serif text-[3.1rem] leading-[1] tracking-[-0.01em] text-ink sm:text-[4.25rem] lg:text-[4.75rem]">
              Your Solana wallet, <span className="accent">explained in dollars.</span>
            </h1>
          </Reveal>
          <Reveal delay={240}>
            <p className="mt-6 max-w-xl text-[17px] leading-relaxed text-ink-2">
              Vaulta turns any Solana address into a plain statement: what it holds, every transfer valued on the day it happened and
              today, and one sentence per month.
            </p>
          </Reveal>
          <Reveal delay={360}>
            <div className="mt-9 max-w-xl">
              {form}
              {error && (
                <p role="alert" className="mt-2 text-sm text-down">
                  {error}
                </p>
              )}
              <p className="label mb-2.5 mt-6">Or connect, read-only</p>
              {connect}
              <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
                <button type="button" onClick={onDemo} className="btn-glow px-6 py-3 text-sm font-semibold">
                  Try it with the demo wallet
                </button>
                <span className="text-sm text-ink-3">No sign-up. Nothing to sign.</span>
              </div>
            </div>
          </Reveal>
        </div>
        <Reveal delay={300}>
          <SampleStatement />
        </Reveal>
      </section>

      <Ledger />

      {/* Fact strip */}
      <Reveal>
        <dl className="panel mt-20 grid grid-cols-2 sm:grid-cols-4">
          {FACTS.map((f, i) => (
            <div key={f.label} className={`p-5 sm:p-6 ${i % 2 === 1 ? "border-l border-line" : ""} ${i > 1 ? "border-t border-line sm:border-t-0" : ""} ${i === 2 ? "sm:border-l" : ""}`}>
              <dd className="font-serif text-4xl leading-none text-ink sm:text-5xl">
                <CountUp value={f.value} format={(n) => `${f.prefix ?? ""}${Math.round(n)}${f.suffix ?? ""}`} ms={2200} />
              </dd>
              <dt className="mt-2 text-xs leading-snug text-ink-3">{f.label}</dt>
            </div>
          ))}
        </dl>
      </Reveal>

      <PeopleSplit />

      {/* 01-03: what the statement shows */}
      <div id="statement" className="scroll-mt-20">
        <Chapter n={1} name="Holdings" title={<>What the wallet holds, <span className="accent">in dollars.</span></>} body="Every SOL and token balance with its CoinGecko price, the wallet total, and how that total splits. Tokens with no price are listed separately and left out of the total.">
          <HoldingsExample />
        </Chapter>

        <Chapter n={2} name="Activity" title={<>Every transfer, <span className="accent">then and now.</span></>} body="Transfers read as words: Received SOL, Sent USDC, Swapped SOL for USDC. Each shows its value on the day it happened, its value today, the change, the network fee and the app used.">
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

        <Chapter n={3} name="Monthly" title={<>One sentence <span className="accent">per month.</span></>} body="This month and the six before it: what came in, what went out, across how many transactions, which apps and tokens you used, and the network fees you paid in SOL.">
          <MonthlyExample />
        </Chapter>
      </div>

      {/* Price history stat */}
      <HistoryStat />

      {/* Raw vs read */}
      <Chapter n={4} name="Raw vs read" title={<>The same transfer, <span className="accent">twice.</span></>} body="A block explorer is accurate but written for developers. Vaulta reads the same data and says what happened in money terms.">
        <div className="space-y-3">
          <div className="rounded-2xl border border-line bg-sunken/60 p-4">
            <p className="label">On a block explorer</p>
            <div aria-hidden="true" className="mt-3 space-y-1 break-all font-mono text-[11px] leading-relaxed text-ink-3">
              <p>Signature 4sGjMW1sUnHzSxGspuhpqLDx6wiyjNtZAMdL4VZHirAn…</p>
              <p>Program 11111111111111111111111111111111</p>
              <p>Instruction: Transfer · lamports: 40000000</p>
            </div>
          </div>
          <div className="rounded-2xl border border-brass/40 bg-surface p-4 shadow-[0_0_40px_-12px_rgba(230,185,86,0.35)]">
            <p className="label !text-brass">On Vaulta</p>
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

      {/* Scope */}
      <section id="limits" className="mt-28 scroll-mt-20">
        <Reveal>
          <ChapterHead n={5} name="Scope" />
          <h2 className="mt-6 max-w-3xl font-serif text-[2.6rem] leading-[1.05] text-ink sm:text-[3.4rem]">
            What Vaulta is, <span className="accent">and what it is not.</span>
          </h2>
        </Reveal>
        <div className="mt-10 grid gap-5 md:grid-cols-2">
          <Reveal className="panel p-6 sm:p-7">
            <p className="label !text-up">It is</p>
            <ul className="mt-3 divide-y divide-line">
              {IS.map((t) => (
                <li key={t} className="flex gap-3 py-3 text-[15px] leading-snug text-ink">
                  <span aria-hidden="true" className="font-mono text-xs leading-6 text-up">■</span>
                  {t}
                </li>
              ))}
            </ul>
          </Reveal>
          <Reveal delay={150} className="panel p-6 sm:p-7">
            <p className="label">It is not</p>
            <ul className="mt-3 divide-y divide-line">
              {IS_NOT.map((t) => (
                <li key={t} className="flex gap-3 py-3 text-[15px] leading-snug text-ink-2">
                  <span aria-hidden="true" className="font-mono text-xs leading-6 text-ink-3">□</span>
                  {t}
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
        <Reveal>
          <p className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-ink-2">
            <span className="inline-flex items-center gap-2">
              <span aria-hidden="true" className="h-2 w-2 rounded-full bg-gecko shadow-[0_0_10px_rgba(141,198,63,0.8)]" />
              Prices by CoinGecko
            </span>
            <span className="inline-flex items-center gap-2">
              <span aria-hidden="true" className="h-2 w-2 rounded-full bg-ink-2" />
              Wallet data by Helius
            </span>
            <span className="inline-flex items-center gap-2">
              <span aria-hidden="true" className="h-2 w-2 rounded-full bg-brass" />
              Built on Solana
            </span>
          </p>
        </Reveal>
      </section>

      {/* FAQ */}
      <section id="faq" className="mt-28 scroll-mt-20">
        <Reveal>
          <ChapterHead n={6} name="FAQ" />
        </Reveal>
        <div className="mt-6 grid gap-10 lg:grid-cols-[1fr_2fr]">
          <Reveal>
            <h2 className="font-serif text-[2.6rem] leading-[1.05] text-ink sm:text-[3.4rem]">
              Straight <span className="accent">answers.</span>
            </h2>
          </Reveal>
          <Reveal delay={120}>
            <div className="divide-y divide-line border-y border-line">
              {FAQ.map((f) => (
                <details key={f.q} className="group">
                  <summary className="flex cursor-pointer list-none items-baseline justify-between gap-4 py-4 text-[15px] font-medium text-ink transition hover:text-brass [&::-webkit-details-marker]:hidden">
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
          </Reveal>
        </div>
      </section>

      {/* Closing */}
      <Reveal>
        <section className="relative mt-28 overflow-hidden rounded-3xl border border-line px-6 py-14 text-center sm:px-12 sm:py-20">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(36rem_18rem_at_50%_0%,rgba(230,185,86,0.18),transparent_70%)]" />
          <h2 className="relative font-serif text-[2.6rem] leading-[1.05] text-ink sm:text-[3.6rem]">
            See where the <span className="accent">money moved.</span>
          </h2>
          <p className="relative mt-3 text-ink-2">One click. No sign-up. Nothing to sign.</p>
          <div className="relative mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <button type="button" onClick={onDemo} className="btn-glow px-7 py-3.5 text-sm font-semibold">
              Open the demo wallet
            </button>
            <button type="button" onClick={focusAddress} className="rounded-full border border-line-strong px-7 py-3.5 text-sm font-semibold text-ink transition hover:border-ink">
              Paste an address
            </button>
          </div>
        </section>
      </Reveal>
    </div>
  );
}

function ChapterHead({ n, name }: { n: number; name: string }) {
  return (
    <div className="flex items-center gap-4">
      <span className="font-serif text-5xl italic leading-none text-brass [text-shadow:0_0_24px_rgba(230,185,86,0.4)]">{n}</span>
      <span aria-hidden="true" className="h-px w-12 bg-gradient-to-r from-brass/70 to-transparent" />
      <span className="label">{name}</span>
    </div>
  );
}

/** A numbered section: text on the left, a labelled example on the right. */
function Chapter({ n, name, title, body, children }: { n: number; name: string; title: ReactNode; body: string; children: ReactNode }) {
  return (
    <section className="mt-28">
      <div className="grid gap-10 lg:grid-cols-[1fr_1fr] lg:items-center lg:gap-16">
        <Reveal>
          <ChapterHead n={n} name={name} />
          <h2 className="mt-6 font-serif text-[2.4rem] leading-[1.05] text-ink sm:text-[3rem]">{title}</h2>
          <p className="mt-5 max-w-md leading-relaxed text-ink-2">{body}</p>
        </Reveal>
        <Reveal delay={150}>{children}</Reveal>
      </div>
    </section>
  );
}

/** Mock UI, always marked as an example so nobody mistakes it for live data. */
function Example({ children }: { children: ReactNode }) {
  return (
    <figure aria-hidden="true" className="panel overflow-hidden">
      <figcaption className="flex items-center justify-between border-b border-line px-5 py-2.5">
        <span className="label">Example</span>
        <span className="label">Sample numbers</span>
      </figcaption>
      <div className="p-5">{children}</div>
    </figure>
  );
}

const SPLIT = [
  { sym: "SOL", amt: "5.20", val: "$745.01", pct: 58, color: "bg-brass" },
  { sym: "USDC", amt: "400.00", val: "$400.00", pct: 31, color: "bg-ink-2" },
  { sym: "JUP", amt: "170", val: "$139.49", pct: 11, color: "bg-up" },
];

function HoldingsExample() {
  const [ref, inView] = useInView<HTMLDivElement>(0.4);
  const p = useProgress(inView, 3500);
  return (
    <div ref={ref}>
      <Example>
        <div className="flex items-baseline justify-between">
          <span className="label">Total value</span>
          <span className="tabular font-mono text-2xl font-medium text-ink">${(1284.5 * p).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
        </div>
        <div className="mt-4 flex h-2 gap-0.5 overflow-hidden rounded-full bg-sunken">
          {SPLIT.map((s) => (
            <div key={s.sym} className={`${s.color} rounded-full`} style={{ width: `${s.pct * p}%` }} />
          ))}
        </div>
        <table className="tabular mt-4 w-full font-mono text-[13px]">
          <tbody className="divide-y divide-line">
            {SPLIT.map((s) => (
              <tr key={s.sym} className="[&>td]:py-2">
                <td className="text-ink">
                  <span className={`mr-2 inline-block h-2 w-2 rounded-full ${s.color}`} />
                  {s.sym}
                </td>
                <td className="text-right text-ink-3">{s.amt}</td>
                <td className="text-right text-ink-3">{Math.round(s.pct * p)}%</td>
                <td className="text-right text-ink">{s.val}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Example>
    </div>
  );
}

function MonthlyExample() {
  const [ref, inView] = useInView<HTMLDivElement>(0.4);
  const p = useProgress(inView, 3500);
  const max = 612.4;
  const bars = [
    { label: "In", value: 612.4, color: "bg-up", text: "text-up" },
    { label: "Out", value: 388.1, color: "bg-ink-2", text: "text-ink" },
  ];
  return (
    <div ref={ref}>
      <Example>
        <p className="label">November</p>
        <p className="mt-2 font-serif text-2xl leading-snug text-ink">
          You received <span className="text-up">$612.40</span> and sent $388.10 across 14 transactions.
        </p>
        <div className="mt-5 space-y-3 border-t border-line pt-4">
          {bars.map((b) => (
            <div key={b.label} className="grid grid-cols-[2.5rem_1fr_5.5rem] items-center gap-3 font-mono text-[13px]">
              <span className="label">{b.label}</span>
              <div className="h-2 overflow-hidden rounded-full bg-sunken">
                <div className={`h-full rounded-full ${b.color}`} style={{ width: `${(b.value / max) * 100 * p}%` }} />
              </div>
              <span className={`tabular text-right ${b.text}`}>${(b.value * p).toFixed(2)}</span>
            </div>
          ))}
          <div className="grid grid-cols-[2.5rem_1fr_5.5rem] items-center gap-3 font-mono text-[13px]">
            <span className="label">Fees</span>
            <span className="text-[11px] text-ink-3">paid by this wallet, in SOL</span>
            <span className="text-right text-ink">0.0012 SOL</span>
          </div>
        </div>
      </Example>
    </div>
  );
}

/** A year of days that fill in, one square per day of SOL price history. */
function HistoryStat() {
  const [ref, inView] = useInView<HTMLDivElement>(0.35);
  const p = useProgress(inView, 3800);
  const filled = Math.round(365 * p);
  return (
    <section className="mt-28">
      <div ref={ref} className="panel relative overflow-hidden p-6 sm:p-10">
        <div aria-hidden="true" className="pointer-events-none absolute -left-20 -top-24 h-72 w-72 rounded-full bg-brass/10 blur-3xl" />
        <div className="relative grid gap-10 lg:grid-cols-[1fr_1.3fr] lg:items-end">
          <div>
            <p className="label">Any day, priced</p>
            <h2 className="mt-4 font-serif text-[2.4rem] leading-[1.05] text-ink sm:text-[3rem]">
              Worth <span className="accent">on the day</span> it moved.
            </h2>
            <p className="mt-4 max-w-md leading-relaxed text-ink-2">
              Wallets show today&apos;s price. Vaulta looks up the price on the day each transfer happened, using CoinGecko&apos;s daily
              history: about a year back for SOL, about six months for most tokens.
            </p>
            <p className="mt-8 flex items-baseline gap-3">
              <span className="tabular font-serif text-7xl leading-none text-ink sm:text-8xl">{filled}</span>
              <span className="text-sm text-ink-3">days of SOL price history</span>
            </p>
          </div>
          <div>
            <div role="img" aria-label="365 squares, one per day of SOL price history" className="grid auto-cols-fr grid-flow-col grid-rows-7 gap-[3px]">
              {Array.from({ length: 365 }, (_, i) => (
                <span
                  key={i}
                  className={`aspect-square rounded-[2px] transition-colors duration-300 ${i < filled ? (i >= 365 - 182 ? "bg-brass shadow-[0_0_6px_rgba(230,185,86,0.5)]" : "bg-brass/45") : "bg-sunken"}`}
                />
              ))}
            </div>
            <div className="mt-3 flex flex-wrap justify-between gap-2 text-[11px] text-ink-3">
              <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-[2px] bg-brass/45" /> SOL only</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-[2px] bg-brass" /> SOL and most tokens, last ~6 months</span>
              <span>Today →</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// ---------- ledger ticker (sample transfers) ----------

const LEDGER = [
  { glyph: "↓", cls: "text-up", text: "Received", amt: "25.00 USDC", who: "4Nd1…kP3a", usd: "$25.00" },
  { glyph: "⇄", cls: "text-brass", text: "Swapped", amt: "1.75 SOL → 250 USDC", who: "Jupiter", usd: "$250.00" },
  { glyph: "↑", cls: "text-ink-3", text: "Sent", amt: "0.03 SOL", who: "9xQe…VFin", usd: "$4.29" },
  { glyph: "↓", cls: "text-up", text: "Received", amt: "1.2 SOL", who: "7mQa…2LsP", usd: "$171.30" },
  { glyph: "↑", cls: "text-ink-3", text: "Sent", amt: "400 JUP", who: "3kVb…Tt9e", usd: "$328.00" },
  { glyph: "⇄", cls: "text-brass", text: "Swapped", amt: "50 USDC → 0.35 SOL", who: "Jupiter", usd: "$50.00" },
  { glyph: "↓", cls: "text-up", text: "Received", amt: "1,200,000 BONK", who: "8pWc…aZ1m", usd: "$2.64" },
];

function Ledger() {
  const items = [...LEDGER, ...LEDGER];
  return (
    <div aria-label="Sample transfers, for illustration" className="marquee-wrap relative mt-20 flex items-stretch overflow-hidden rounded-full border border-line bg-surface/60">
      <span className="z-10 flex shrink-0 items-center gap-2 border-r border-line bg-paper px-5 py-3 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-brass">
        <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-brass shadow-[0_0_8px_rgba(230,185,86,0.9)]" />
        Ledger
      </span>
      <div className="relative min-w-0 flex-1 overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_6%,black_94%,transparent)]">
        <ul aria-hidden="true" className="marquee flex w-max items-center py-3">
          {items.map((l, i) => (
            <li key={i} className="flex shrink-0 items-center gap-3 px-6 font-mono text-[12px] text-ink-3">
              <span className={l.cls}>{l.glyph}</span>
              <span className="font-sans text-[13px] text-ink-2">{l.text}</span>
              <span className="text-ink">{l.amt}</span>
              <span>{l.who}</span>
              <span className="text-ink-2">{l.usd}</span>
              <span className="text-[10px] uppercase tracking-[0.16em] text-ink-3">sample</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

// ---------- before / after, with people ----------

/**
 * Photos for the before/after section. Set to a file in /public/people and credit the photographer.
 * While null, a drawn stand-in is shown instead.
 */
const PHOTOS: { before: { src: string; credit: string } | null; after: { src: string; credit: string } | null } = {
  before: { src: "/people/before.jpg", credit: "Francis Ledger / Unsplash" },
  after: { src: "/people/after.jpg", credit: "Francis Ledger / Unsplash" },
};

function PeopleSplit() {
  return (
    <section className="mt-28">
      <Reveal>
        <p className="label">Before and after</p>
        <h2 className="mt-4 max-w-3xl font-serif text-[2.6rem] leading-[1.05] text-ink sm:text-[3.4rem]">
          From <span className="italic text-ink-2">&ldquo;where did it go?&rdquo;</span> to <span className="accent">&ldquo;oh, that&apos;s where.&rdquo;</span>
        </h2>
      </Reveal>
      <div className="mt-10 grid gap-5 md:grid-cols-2">
        <Reveal>
          <PersonPanel
            photo={PHOTOS.before}
            tone="before"
            bubbles={["How much did I actually spend this month?", "Wait… what's even left in here?"]}
          >
            <p className="label">Without Vaulta</p>
            <div aria-hidden="true" className="mt-2 space-y-0.5 break-all font-mono text-[10px] leading-relaxed text-ink-3">
              <p>4sGjMW1sUnHzSxGspuhpqLDx6wiy…</p>
              <p>Program JUP6LkbZbjS1jKKwapdHNy74zcZ3…</p>
              <p>lamports: 1750000000 · decimals: 6</p>
            </div>
          </PersonPanel>
        </Reveal>
        <Reveal delay={150}>
          <PersonPanel photo={PHOTOS.after} tone="after" bubbles={["Oh. So that's where it went."]}>
            <div className="flex items-center justify-between">
              <p className="label !text-brass">With Vaulta · November</p>
              <span className="font-mono text-[10px] uppercase tracking-wider text-ink-3">Sample</span>
            </div>
            <dl className="tabular mt-3 grid grid-cols-3 gap-3 font-mono text-[13px]">
              <div>
                <dt className="label">In</dt>
                <dd className="mt-1 text-up">$612.40</dd>
              </div>
              <div>
                <dt className="label">Out</dt>
                <dd className="mt-1 text-ink">$388.10</dd>
              </div>
              <div>
                <dt className="label">Holding</dt>
                <dd className="mt-1 text-ink">$1,284.50</dd>
              </div>
            </dl>
          </PersonPanel>
        </Reveal>
      </div>
    </section>
  );
}

function PersonPanel({
  photo,
  tone,
  bubbles,
  children,
}: {
  photo: { src: string; credit: string } | null;
  tone: "before" | "after";
  bubbles: string[];
  children: ReactNode;
}) {
  const after = tone === "after";
  const [ref, inView] = useInView<HTMLElement>(0.35);
  return (
    <figure
      ref={ref}
      className={`relative flex aspect-[4/5] flex-col justify-end overflow-hidden rounded-3xl border sm:aspect-[6/5] ${after ? "border-brass/30" : "border-line"}`}
    >
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={photo.src}
          alt={after ? "A man smiling and fist-pumping at his laptop" : "A man at his laptop holding his head, confused"}
          loading="lazy"
          className={`absolute inset-0 h-full w-full object-cover object-[68%_30%] ${after ? "brightness-[0.8] saturate-[0.9]" : "brightness-[0.62] saturate-[0.45]"}`}
        />
      ) : (
        <StandIn after={after} />
      )}
      <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-paper via-paper/30 to-paper/10" />
      {!after && <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(30rem_20rem_at_70%_20%,transparent,rgba(10,13,12,0.5))]" />}
      {after && <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(26rem_18rem_at_65%_25%,rgba(230,185,86,0.18),transparent_70%)]" />}

      {/* What he's thinking: pops in once the panel is on screen. */}
      <div className="absolute left-4 top-4 flex max-w-[62%] flex-col items-start gap-2 sm:left-5 sm:top-5">
        {bubbles.map((b, i) => (
          <p
            key={b}
            style={{ transitionDelay: `${400 + i * 700}ms` }}
            className={`relative rounded-2xl rounded-bl-sm px-3.5 py-2 text-[13px] font-medium leading-snug shadow-lg transition-all duration-500 sm:text-sm ${
              inView ? "translate-y-0 scale-100 opacity-100" : "translate-y-2 scale-95 opacity-0"
            } ${after ? "bg-brass text-[#15110a] shadow-brass/30" : "bg-ink text-paper"}`}
          >
            {b}
          </p>
        ))}
      </div>

      <div
        className={`relative m-4 rounded-2xl border p-4 backdrop-blur-md sm:m-5 sm:p-5 ${after ? "border-brass/30 bg-surface/80 shadow-[0_0_40px_-10px_rgba(230,185,86,0.45)]" : "border-line bg-surface/75"}`}
      >
        {children}
      </div>
      {photo && <figcaption className="absolute bottom-1 right-4 text-[10px] text-ink-3">Photo: {photo.credit}</figcaption>}
    </figure>
  );
}

/** Drawn placeholder used until real photos are added: noise for "before", a calm glow for "after". */
function StandIn({ after }: { after: boolean }) {
  if (after) {
    return (
      <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(28rem_22rem_at_50%_30%,rgba(230,185,86,0.28),transparent_70%)]">
        <div className="absolute left-1/2 top-[30%] -translate-x-1/2 -translate-y-1/2 font-serif text-[9rem] italic leading-none text-brass/80 [text-shadow:0_0_60px_rgba(230,185,86,0.6)]">$</div>
      </div>
    );
  }
  return (
    <div aria-hidden="true" className="absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 select-none break-all p-6 font-mono text-[11px] leading-5 text-ink-3/25">
        {"5Kx9bQ2r7mJ1pZ8wT4vN6cY3hD0sF2gL8aE5uR1iO7kP9jX3qW6nB4mV2cZ8 ".repeat(22)}
      </div>
      <div className="absolute left-1/2 top-[30%] -translate-x-1/2 -translate-y-1/2 font-serif text-[9rem] italic leading-none text-ink-3/50">?</div>
    </div>
  );
}

// ---------- sample statement (illustration, sample numbers) ----------

function SampleStatement() {
  return (
    <figure className="relative">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-[2rem] lg:-inset-6 bg-[radial-gradient(closest-side,rgba(230,185,86,0.18),transparent)] blur-2xl" />
      <div aria-hidden="true" className="panel relative overflow-hidden bg-surface/80 backdrop-blur">
        <div className="flex items-center justify-between border-b border-line px-5 py-3">
          <span className="font-mono text-xs text-ink-2">Statement · 7xKq…92Fd</span>
          <span className="rounded-full border border-line-strong px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-ink-3">Sample</span>
        </div>
        <div className="px-5 pb-2 pt-5">
          <p className="label">Total value</p>
          <p className="tabular mt-2 font-serif text-6xl leading-none text-ink">
            $1,284<span className="text-ink-3">.50</span>
          </p>
          <div className="mt-4 flex h-1.5 gap-0.5 overflow-hidden rounded-full">
            <div className="w-[58%] rounded-full bg-brass" />
            <div className="w-[31%] rounded-full bg-ink-2" />
            <div className="w-[11%] rounded-full bg-up" />
          </div>
        </div>
        <div className="mt-3 border-t border-line px-5 pt-3">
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
        <div className="border-t border-line px-5 py-4">
          <p className="text-sm leading-snug text-ink-2">
            <span className="label mr-2">Nov</span>
            Received <span className="text-up">$612.40</span>, sent $388.10, 14 transactions.
          </p>
        </div>
      </div>
      <figcaption className="relative mt-3 text-center text-xs text-ink-3">Illustration with made-up numbers. Your statement uses live data.</figcaption>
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

const FACTS: { value: number; label: string; prefix?: string; suffix?: string }[] = [
  { value: 0, label: "transactions to sign. Read-only, always." },
  { value: 7, label: "months of summaries: this one and the six before" },
  { value: 365, prefix: "~", suffix: "d", label: "of SOL price history from CoinGecko" },
  { value: 2, label: "wallets to connect: Phantom and Solflare" },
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
