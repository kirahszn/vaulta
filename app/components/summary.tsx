"use client";

import { useEffect, useMemo, useState } from "react";
import { availableMonths, monthLabel, type MonthFees, type MonthInsights, type MonthSummary, type TokenSummary } from "@/lib/summary-shared";
import { ErrorCard, Notice, fetchApi, isRetryable, formatAmount, formatUsd, type ApiError } from "./ui";

type State = { status: "loading" } | { status: "error"; error: ApiError } | { status: "done"; summary: MonthSummary };

/** Monthly totals for `address`. Remount (change `key`) to refetch. */
export function SummaryPanel({ address }: { address: string }) {
  const months = useMemo(() => availableMonths(), []);
  const [month, setMonth] = useState(months[0]);
  // Keyed by month so switching months shows a loading state without a synchronous setState in the effect.
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; state: State } | null>(null);
  const key = `${month}#${attempt}`;
  const state: State = result?.key === key ? result.state : { status: "loading" };

  useEffect(() => {
    const ac = new AbortController();
    const k = `${month}#${attempt}`;
    fetchApi<MonthSummary>(`/api/summary?address=${encodeURIComponent(address)}&month=${encodeURIComponent(month)}`, ac.signal)
      .then((r) => setResult({ key: k, state: "data" in r ? { status: "done", summary: r.data } : { status: "error", error: r.error } }))
      .catch(() => {}); // aborted
    return () => ac.abort();
  }, [address, month, attempt]);

  const idx = months.indexOf(month);
  const older = months[idx + 1];
  const newer = idx > 0 ? months[idx - 1] : undefined;

  return (
    <div className="@container">
      <div className="flex items-center justify-between gap-3 border-b border-line pb-3">
        <MonthArrow label="Previous month" disabled={!older} onClick={() => older && setMonth(older)} glyph="‹" />
        <p className="text-sm font-medium text-ink" aria-live="polite">
          {monthLabel(month)}
          {idx === 0 && <span className="font-normal text-ink-3"> · so far</span>}
        </p>
        <MonthArrow label="Next month" disabled={!newer} onClick={() => newer && setMonth(newer)} glyph="›" />
      </div>

      <div className="pt-5">
        {state.status === "loading" && <SummarySkeleton />}
        {state.status === "error" && (
          <ErrorCard error={state.error} onRetry={isRetryable(state.error.code) ? () => setAttempt((a) => a + 1) : undefined} />
        )}
        {state.status === "done" && <SummaryView summary={state.summary} />}
      </div>
    </div>
  );
}

function MonthArrow({ label, glyph, disabled, onClick }: { label: string; glyph: string; disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-lg leading-none text-ink transition hover:bg-sunken disabled:cursor-not-allowed disabled:opacity-40"
    >
      {glyph}
    </button>
  );
}

function SummarySkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading monthly summary" className="space-y-3">
      <div className="h-6 w-full animate-pulse rounded bg-sunken" />
      <div className="h-6 w-3/4 animate-pulse rounded bg-sunken" />
      <div className="mt-6 grid grid-cols-2 gap-4">
        <div className="h-12 animate-pulse rounded bg-sunken" />
        <div className="h-12 animate-pulse rounded bg-sunken" />
      </div>
    </div>
  );
}

function Usd({ value, count }: { value: number | null; count: number }) {
  if (count === 0) return <span className="text-ink-3">—</span>;
  return value === null ? <span className="text-ink-3">Unavailable</span> : <>{formatUsd(value)}</>;
}

function SummaryView({ summary: s }: { summary: MonthSummary }) {
  const receivedCount = s.tokens.reduce((n, t) => n + t.receivedCount, 0);
  const sentCount = s.tokens.reduce((n, t) => n + t.sentCount, 0);
  const notes: string[] = [];
  if (!s.complete) notes.push("Only the most recent transfers could be loaded; earlier ones from this month are missing.");
  for (const n of s.priceNotes) notes.push(n.message);
  if (s.unpricedTransfers > 0)
    notes.push(
      `${s.unpricedTransfers} transfer${s.unpricedTransfers === 1 ? " has" : "s have"} no price for ${s.unpricedTransfers === 1 ? "its" : "their"} day and ${
        s.unpricedTransfers === 1 ? "is" : "are"
      } left out of the USD totals.`,
    );
  if (s.unclearTransfers > 0)
    notes.push(`${s.unclearTransfers} transfer${s.unclearTransfers === 1 ? " is" : "s are"} unclear (direction, amount or token) and not counted.`);

  return (
    <>
      <p className="text-xl font-semibold leading-snug tracking-tight text-ink">{s.sentence}</p>

      <dl className="tabular mt-5 grid grid-cols-3 gap-4 border-y border-line py-4">
        <div>
          <dt className="text-xs text-ink-3">Money in</dt>
          <dd className="mt-0.5 text-lg font-medium text-up">
            <Usd value={s.receivedUsd} count={receivedCount} />
          </dd>
        </div>
        <div>
          <dt className="text-xs text-ink-3">Money out</dt>
          <dd className="mt-0.5 text-lg font-medium text-ink">
            <Usd value={s.sentUsd} count={sentCount} />
          </dd>
        </div>
        <div>
          <dt className="text-xs text-ink-3">Transactions</dt>
          <dd className="mt-0.5 text-lg font-medium text-ink">{s.transactionCount}</dd>
        </div>
      </dl>

      {s.fees && s.transactionCount > 0 && <FeesLine fees={s.fees} />}
      {s.insights && s.transactionCount > 0 && <Insights insights={s.insights} />}

      {notes.length > 0 && (
        <div className="mt-4 space-y-1 rounded-lg bg-caution-soft px-4 py-3">
          {notes.map((n) => (
            <Notice key={n}>{n}</Notice>
          ))}
        </div>
      )}

      {s.tokens.length > 0 && (
        <table className="tabular mt-5 w-full text-sm">
          <caption className="mb-2 text-left text-xs font-medium uppercase tracking-wider text-ink-3">By token</caption>
          <thead>
            <tr className="border-b border-line text-left text-xs text-ink-3 [&>th]:pb-2 [&>th]:font-normal">
              <th>Token</th>
              <th className="text-right">In</th>
              <th className="text-right">Out</th>
              <th className="hidden text-right @md:table-cell">Net</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {s.tokens.map((t) => (
              <TokenRow key={t.mint} token={t} />
            ))}
          </tbody>
        </table>
      )}

      <p className="mt-4 text-xs leading-relaxed text-ink-3">
        Months are UTC. USD values use each transfer&apos;s own day&apos;s closing price (today: latest price so far). Money in and out
        don&apos;t include network fees; fees are shown separately, in SOL, read from each transaction.
      </p>
    </>
  );
}

const KIND_LABELS: [keyof MonthInsights["kinds"], string, string][] = [
  ["received", "received", "received"],
  ["sent", "sent", "sent"],
  ["swap", "swap", "swaps"],
  ["mixed", "sent and received", "sent and received"],
  ["unknown", "unknown", "unknown"],
];

function Insights({ insights: x }: { insights: MonthInsights }) {
  const kinds = KIND_LABELS.filter(([k]) => x.kinds[k] > 0).map(([k, one, many]) => `${x.kinds[k]} ${x.kinds[k] === 1 ? one : many}`);
  return (
    <dl className="mt-5 space-y-3 text-sm">
      <div>
        <dt className="text-xs font-medium uppercase tracking-wider text-ink-3">Transaction types</dt>
        <dd className="mt-1 text-ink">{kinds.join(" · ")}</dd>
      </div>
      {x.topAssets.length > 0 && (
        <div>
          <dt className="text-xs font-medium uppercase tracking-wider text-ink-3">Most used assets</dt>
          <dd className="mt-1 text-ink">
            {x.topAssets.map((a) => `${a.symbol} (${a.count} ${a.count === 1 ? "tx" : "txs"})`).join(" · ")}
          </dd>
        </div>
      )}
      {x.appsReadCount > 0 && (
        <div>
          <dt className="text-xs font-medium uppercase tracking-wider text-ink-3">Apps used</dt>
          <dd className="mt-1 text-ink">
            {x.apps.length === 0
              ? "None recognised"
              : x.apps.map((a) => `${a.name} (${a.count} ${a.count === 1 ? "tx" : "txs"})`).join(" · ")}
            {x.unrecognisedCount > 0 && <span className="text-ink-3"> · {x.unrecognisedCount} with an unknown app</span>}
          </dd>
        </div>
      )}
    </dl>
  );
}

function FeesLine({ fees: f }: { fees: MonthFees }) {
  if (f.readCount === 0) return <p className="mt-3 text-sm text-ink-3">Network fees: not available right now.</p>;
  return (
    <p className="mt-3 text-sm text-ink-2">
      Network fees paid:{" "}
      <span className="tabular font-medium text-ink">{f.paidCount === 0 ? "none" : `${formatAmount(f.sol)} SOL`}</span>
      {f.paidCount > 0 && ` across ${f.paidCount} ${f.paidCount === 1 ? "transaction" : "transactions"}`}
      {f.readCount < f.totalCount && (
        <span className="text-ink-3">
          {" "}
          (read for {f.readCount} of {f.totalCount} transactions)
        </span>
      )}
      .
    </p>
  );
}

function TokenRow({ token: t }: { token: TokenSummary }) {
  const net = t.netAmount;
  const netText = `${net > 0 ? "+" : net < 0 ? "−" : ""}${formatAmount(Math.abs(net))}`;
  const netColor = net > 0 ? "text-up" : net < 0 ? "text-down" : "text-ink-3";
  return (
    <tr className="align-top [&>td]:py-2.5">
      <td className="max-w-[7rem] font-medium text-ink @md:max-w-none" title={t.mint}>
        <div className="truncate">{t.symbol}</div>
        {/* Narrow: net goes under the symbol instead of its own column. */}
        <div className={`text-xs font-normal @md:hidden ${netColor}`}>Net {netText}</div>
      </td>
      <td className="text-right">
        {t.receivedCount === 0 ? (
          <span className="text-ink-3">—</span>
        ) : (
          <>
            <div className="text-ink">{formatAmount(t.receivedAmount)}</div>
            <div className="text-xs text-ink-3">
              <Usd value={t.receivedUsd} count={t.receivedCount} />
            </div>
          </>
        )}
      </td>
      <td className="text-right">
        {t.sentCount === 0 ? (
          <span className="text-ink-3">—</span>
        ) : (
          <>
            <div className="text-ink">{formatAmount(t.sentAmount)}</div>
            <div className="text-xs text-ink-3">
              <Usd value={t.sentUsd} count={t.sentCount} />
            </div>
          </>
        )}
      </td>
      <td className={`hidden text-right @md:table-cell ${netColor}`}>{netText}</td>
    </tr>
  );
}
