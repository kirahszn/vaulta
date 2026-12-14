"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { availableMonths, monthLabel, type MonthSummary, type TokenSummary } from "@/lib/summary-shared";
import { Card, ErrorCard, LoadingSkeleton, Notice, fetchApi, isRetryable, formatAmount, formatUsd, type ApiError } from "./ui";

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

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor="summary-month" className="text-sm text-zinc-400">
          Month (UTC)
        </label>
        <select
          id="summary-month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="rounded-lg border border-white/10 bg-zinc-900 px-3 py-1.5 text-sm text-zinc-100 outline-none focus:border-violet-400/60"
        >
          {months.map((m) => (
            <option key={m} value={m}>
              {monthLabel(m)}
              {m === months[0] ? " (so far)" : ""}
            </option>
          ))}
        </select>
      </div>

      {state.status === "loading" && <LoadingSkeleton label="Loading monthly summary…" />}
      {state.status === "error" && (
        <ErrorCard error={state.error} onRetry={isRetryable(state.error.code) ? () => setAttempt((a) => a + 1) : undefined} />
      )}
      {state.status === "done" && <SummaryView summary={state.summary} />}
    </div>
  );
}

function Usd({ value, count }: { value: number | null; count: number }) {
  if (count === 0) return <span className="text-zinc-600">—</span>;
  return value === null ? <span className="text-zinc-500">Value unavailable</span> : <span className="text-zinc-100">{formatUsd(value)}</span>;
}

function SummaryView({ summary: s }: { summary: MonthSummary }) {
  const receivedCount = s.tokens.reduce((n, t) => n + t.receivedCount, 0);
  const sentCount = s.tokens.reduce((n, t) => n + t.sentCount, 0);
  return (
    <>
      <Card className="p-6">
        <p className="text-lg leading-relaxed text-zinc-100">{s.sentence}</p>
      </Card>

      {(s.priceNotes.length > 0 || !s.complete || s.unpricedTransfers > 0 || s.unclearTransfers > 0) && (
        <div className="space-y-1">
          {!s.complete && <Notice>Only the most recent transfers could be loaded; earlier ones from this month are missing.</Notice>}
          {s.priceNotes.map((n) => (
            <Notice key={n.message}>{n.message}</Notice>
          ))}
          {s.unpricedTransfers > 0 && (
            <Notice>
              {s.unpricedTransfers} transfer{s.unpricedTransfers === 1 ? " has" : "s have"} no price for {s.unpricedTransfers === 1 ? "its" : "their"} day and{" "}
              {s.unpricedTransfers === 1 ? "is" : "are"} left out of the USD totals.
            </Notice>
          )}
          {s.unclearTransfers > 0 && (
            <Notice>
              {s.unclearTransfers} transfer{s.unclearTransfers === 1 ? " is" : "s are"} Unknown (unclear direction, amount or token) and not counted.
            </Notice>
          )}
        </div>
      )}

      <div className="grid grid-cols-3 gap-3">
        <Stat label="Received">
          <Usd value={s.receivedUsd} count={receivedCount} />
        </Stat>
        <Stat label="Sent">
          <Usd value={s.sentUsd} count={sentCount} />
        </Stat>
        <Stat label="Transactions">
          <span className="text-zinc-100">{s.transactionCount}</span>
        </Stat>
      </div>

      {s.tokens.length > 0 && (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm tabular-nums">
            <thead>
              <tr className="border-b border-white/5 text-left text-xs text-zinc-500 [&>th]:px-3 [&>th]:py-3 [&>th]:font-normal sm:[&>th]:px-5">
                <th>Token</th>
                <th className="text-right">Received</th>
                <th className="text-right">Sent</th>
                <th className="hidden text-right sm:table-cell">Net amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {s.tokens.map((t) => (
                <TokenRow key={t.mint} token={t} />
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <p className="px-1 text-xs text-zinc-500">
        Months are in UTC. USD values use each transfer&apos;s own day&apos;s closing price (today: latest price so far). Network fees are not included.
      </p>
    </>
  );
}

function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Card className="px-4 py-3">
      <p className="text-xs text-zinc-500">{label}</p>
      <p className="mt-1 text-lg font-medium tabular-nums">{children}</p>
    </Card>
  );
}

function TokenRow({ token: t }: { token: TokenSummary }) {
  const net = t.netAmount;
  const netText = `${net > 0 ? "+" : net < 0 ? "−" : ""}${formatAmount(Math.abs(net))}`;
  const netColor = net > 0 ? "text-emerald-300" : net < 0 ? "text-rose-300" : "text-zinc-400";
  return (
    <tr className="[&>td]:px-3 [&>td]:py-3 sm:[&>td]:px-5">
      <td className="max-w-[7rem] font-medium text-zinc-200 sm:max-w-none" title={t.mint}>
        <div className="truncate">{t.symbol}</div>
        {/* Phones: net goes under the symbol instead of its own column. */}
        <div className={`text-xs font-normal sm:hidden ${netColor}`}>Net {netText}</div>
      </td>
      <td className="text-right">
        {t.receivedCount === 0 ? (
          <span className="text-zinc-600">—</span>
        ) : (
          <>
            <div className="text-zinc-100">{formatAmount(t.receivedAmount)}</div>
            <div className="text-xs">
              <Usd value={t.receivedUsd} count={t.receivedCount} />
            </div>
          </>
        )}
      </td>
      <td className="text-right">
        {t.sentCount === 0 ? (
          <span className="text-zinc-600">—</span>
        ) : (
          <>
            <div className="text-zinc-100">{formatAmount(t.sentAmount)}</div>
            <div className="text-xs">
              <Usd value={t.sentUsd} count={t.sentCount} />
            </div>
          </>
        )}
      </td>
      <td className={`hidden text-right sm:table-cell ${netColor}`}>{netText}</td>
    </tr>
  );
}
