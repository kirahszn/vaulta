"use client";

import { useEffect, useRef, useState } from "react";
import { mergeEntries, type ActivityEntry, type ActivityMove, type ActivityPage, type PriceNote } from "@/lib/activity-shared";
import { changePct, combineMoves, dayLabel, entryKind, entryTitle, groupByDay, type EntryKind } from "@/lib/activity-view";
import { CopyButton, ErrorCard, ListSkeleton, Notice, RetryButton, fetchApi, isRetryable, formatAmount, formatUsd, shorten, type ApiError } from "./ui";

type State =
  | { status: "loading" }
  | { status: "error"; error: ApiError }
  | {
      status: "done";
      entries: ActivityEntry[];
      nextCursor: string | null;
      hasMore: boolean;
      notes: PriceNote[];
      more: { status: "idle" } | { status: "loading" } | { status: "error"; error: ApiError };
    };

const timeFmt = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
const fullFmt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  timeZone: "UTC",
});

function notesOf(page: ActivityPage): PriceNote[] {
  return [page.priceNotes.historical, page.priceNotes.current].filter((n): n is PriceNote => n !== null);
}

/** Transfers for `address`, newest first, with "Load more". Remount (change `key`) to refetch. */
export function ActivityPanel({ address }: { address: string }) {
  const [state, setState] = useState<State>({ status: "loading" });
  const moreController = useRef<AbortController | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const ac = new AbortController();
    fetchApi<ActivityPage>(`/api/activity?address=${encodeURIComponent(address)}`, ac.signal)
      .then((r) =>
        setState(
          "data" in r
            ? { status: "done", entries: r.data.entries, nextCursor: r.data.nextCursor, hasMore: r.data.hasMore, notes: notesOf(r.data), more: { status: "idle" } }
            : { status: "error", error: r.error },
        ),
      )
      .catch(() => {}); // aborted
    return () => {
      ac.abort();
      moreController.current?.abort();
    };
  }, [address, attempt]);

  function retry() {
    setState({ status: "loading" });
    setAttempt((a) => a + 1);
  }

  async function loadMore() {
    if (state.status !== "done" || !state.nextCursor || state.more.status === "loading") return;
    const cursor = state.nextCursor;
    setState({ ...state, more: { status: "loading" } });
    const ac = new AbortController();
    moreController.current = ac;
    try {
      const r = await fetchApi<ActivityPage>(
        `/api/activity?address=${encodeURIComponent(address)}&cursor=${encodeURIComponent(cursor)}`,
        ac.signal,
      );
      setState((prev) => {
        if (prev.status !== "done") return prev;
        if ("error" in r) return { ...prev, more: { status: "error", error: r.error } };
        const notes = [...prev.notes];
        for (const n of notesOf(r.data)) if (!notes.some((x) => x.message === n.message)) notes.push(n);
        return {
          status: "done",
          entries: mergeEntries(prev.entries, r.data.entries),
          nextCursor: r.data.nextCursor,
          hasMore: r.data.hasMore,
          notes,
          more: { status: "idle" },
        };
      });
    } catch {
      // aborted
    }
  }

  if (state.status === "loading") return <ListSkeleton rows={5} label="Loading activity…" />;
  if (state.status === "error") return <ErrorCard error={state.error} onRetry={isRetryable(state.error.code) ? retry : undefined} />;

  if (state.entries.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-line-strong px-6 py-12 text-center">
        <p className="font-medium text-ink">No transfers yet</p>
        <p className="mt-1 text-sm text-ink-2">This wallet has no SOL or token transfers to show.</p>
      </div>
    );
  }

  const today = new Date().toISOString().slice(0, 10);

  return (
    <div>
      {state.notes.length > 0 && (
        <div className="mb-4 space-y-1 rounded-lg bg-caution-soft px-4 py-3">
          {state.notes.map((n) => (
            <Notice key={n.message}>{n.message}</Notice>
          ))}
        </div>
      )}

      <div className="space-y-6">
        {groupByDay(state.entries).map((g) => (
          <section key={g.day + g.entries[0].signature} aria-label={g.day === "unknown" ? "Unknown date" : dayLabel(g.day, today)}>
            <h3 className="mb-1 text-xs font-medium uppercase tracking-wider text-ink-3">
              {g.day === "unknown" ? "Unknown date" : dayLabel(g.day, today)}
            </h3>
            <ul className="divide-y divide-line border-y border-line">
              {g.entries.map((e) => (
                <EntryRow key={e.signature} entry={e} />
              ))}
            </ul>
          </section>
        ))}
      </div>

      {state.more.status === "error" && (
        <div className="mt-4">
          <ErrorCard error={state.more.error} action={<RetryButton onClick={loadMore} />} />
        </div>
      )}

      {state.hasMore && state.more.status !== "error" && (
        <div className="mt-6 flex justify-center">
          <button
            onClick={loadMore}
            disabled={state.more.status === "loading"}
            className="rounded-lg border border-line-strong bg-surface px-4 py-2 text-sm font-medium text-ink transition hover:bg-sunken active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {state.more.status === "loading" ? "Loading…" : "Load older transfers"}
          </button>
        </div>
      )}

      <p className="mt-6 text-xs leading-relaxed text-ink-3">
        Times are UTC. Values read &ldquo;worth then → worth now&rdquo;: then uses the closing price of the transfer&apos;s day (today: the
        latest price), now uses today&apos;s price. Prices from CoinGecko. Swaps are detected when one token leaves and a different one arrives in the same
        transaction. App labels (like Jupiter) come from the program IDs each transaction called; anything else is marked unknown.
      </p>
    </div>
  );
}

const ICONS: Record<EntryKind, { glyph: string; className: string; label: string }> = {
  received: { glyph: "↓", className: "bg-up/10 text-up", label: "Received" },
  sent: { glyph: "↑", className: "bg-sunken text-ink-2", label: "Sent" },
  swap: { glyph: "⇄", className: "bg-brass-soft text-brass", label: "Swap" },
  mixed: { glyph: "↕", className: "bg-sunken text-ink-2", label: "Sent and received" },
  unknown: { glyph: "?", className: "bg-caution-soft text-caution", label: "Unknown" },
};

function EntryRow({ entry }: { entry: ActivityEntry }) {
  const kind = entryKind(entry);
  const icon = ICONS[kind];
  // A swap's counterparties are pools or market makers, not people: list them only in the details.
  const counterparties =
    kind === "swap" ? [] : [...new Set(entry.moves.map((m) => m.counterpartyShort).filter((c): c is string => c !== null))];
  const prep = kind === "received" ? "From" : kind === "sent" ? "To" : kind === "swap" ? "Via" : "With";
  // Swaps show what arrived first, then the total that left (its legs are listed in the details).
  const swapMoves = kind === "swap" ? combineMoves(entry.moves) : [];
  const moves = kind === "swap" ? [...swapMoves.filter((m) => m.direction === "in"), ...swapMoves.filter((m) => m.direction === "out")] : entry.moves;

  return (
    <li>
      <details className="group">
        <summary className="flex cursor-pointer list-none items-start gap-3 py-3.5 transition-colors hover:bg-sunken/50 sm:px-2 [&::-webkit-details-marker]:hidden">
          <span aria-hidden="true" className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${icon.className}`}>
            {icon.glyph}
          </span>
          <div className="min-w-[5.5rem] flex-1">
            <p className="flex min-w-0 items-center gap-2">
              <span className="truncate text-[15px] font-medium text-ink">{entryTitle(entry, kind)}</span>
              <AppChip entry={entry} />
            </p>
            <p className="truncate text-xs text-ink-3">
              {counterparties.length > 0 && (
                <>
                  {prep} <span className="font-mono">{counterparties.length === 1 ? counterparties[0] : `${counterparties.length} addresses`}</span> ·{" "}
                </>
              )}
              {entry.timestamp ? timeFmt.format(new Date(entry.timestamp * 1000)) : "Time unknown"}
            </p>
          </div>
          <div className="min-w-0 max-w-[60%] shrink-0 space-y-1.5 text-right">
            {moves.map((m, i) => (
              <MoveAmount key={i} move={m} />
            ))}
          </div>
        </summary>
        <EntryDetails entry={entry} />
      </details>
    </li>
  );
}

/** Long token symbols are cut so amounts stay readable; the full symbol is in the row's details. */
function shortSymbol(symbol: string): string {
  return symbol.length > 10 ? `${symbol.slice(0, 9)}…` : symbol;
}

function signedAmount(m: ActivityMove): string {
  const symbol = shortSymbol(m.symbol);
  if (m.amount === null) return `? ${symbol}`;
  const sign = m.direction === "in" ? "+" : m.direction === "out" ? "−" : "";
  return `${sign}${formatAmount(m.amount)} ${symbol}`;
}

function MoveAmount({ move: m }: { move: ActivityMove }) {
  const pct = changePct(m.valueThenUsd, m.valueNowUsd);
  return (
    <div className="tabular">
      <p className={`truncate text-[15px] font-medium ${m.direction === "in" ? "text-up" : "text-ink"}`} title={m.symbol}>
        {signedAmount(m)}
      </p>
      {m.valueThenUsd === null ? (
        <p className="text-xs text-ink-3">Value unavailable</p>
      ) : (
        <p
          className="truncate text-xs text-ink-3"
          aria-label={`Worth ${formatUsd(m.valueThenUsd)} then${m.valueNowUsd !== null ? `, ${formatUsd(m.valueNowUsd)} now` : ", value now unavailable"}`}
          title="Worth then → worth now"
        >
          {formatUsd(m.valueThenUsd)}
          {m.valueNowUsd !== null && (
            <>
              {" → "}
              <span className="text-ink-2">{formatUsd(m.valueNowUsd)}</span>
              {pct !== null && <Change pct={pct} />}
            </>
          )}
        </p>
      )}
    </div>
  );
}

function Change({ pct }: { pct: number }) {
  if (Math.abs(pct) < 0.05) return <span className="ml-1 text-ink-3">0.0%</span>;
  const up = pct > 0;
  return (
    <span className={`ml-1 font-medium ${up ? "text-up" : "text-down"}`}>
      {up ? "+" : "−"}
      {Math.abs(pct).toFixed(1)}%
    </span>
  );
}

/** "Jupiter" when the transaction called a known app's program; "Unknown app" when it called one we don't recognise. */
function AppChip({ entry }: { entry: ActivityEntry }) {
  if (!entry.apps) return null;
  if (entry.apps.length > 0)
    return (
      <span className="shrink-0 rounded-full bg-brass-soft px-2 py-0.5 text-[11px] font-medium text-brass" title={`Interacted with ${entry.apps.join(", ")}`}>
        {entry.apps.join(" · ")}
      </span>
    );
  if (entry.unrecognisedPrograms)
    return (
      <span className="shrink-0 rounded-full bg-sunken px-2 py-0.5 text-[11px] font-medium text-ink-3" title="Used a program Vaulta doesn't recognise">
        Unknown app
      </span>
    );
  return null;
}

function appText(entry: ActivityEntry): string {
  if (!entry.apps) return "Not available";
  if (entry.apps.length > 0) return `Interacted with ${entry.apps.join(", ")}${entry.unrecognisedPrograms ? ", plus programs Vaulta doesn't recognise" : ""}`;
  if (entry.unrecognisedPrograms) return "Unknown: used a program Vaulta doesn't recognise";
  return "None: a plain wallet transfer";
}

function EntryDetails({ entry }: { entry: ActivityEntry }) {
  return (
    <div className="mb-3 ml-11 rounded-lg bg-sunken/60 p-4 text-sm sm:mr-2">
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
        <dt className="text-ink-3">Time</dt>
        <dd className="text-ink">{entry.timestamp ? `${fullFmt.format(new Date(entry.timestamp * 1000))} UTC` : "Unknown"}</dd>
        <dt className="text-ink-3">Transaction</dt>
        <dd className="flex min-w-0 items-center gap-1">
          <span className="truncate font-mono text-xs text-ink" title={entry.signature}>
            {shorten(entry.signature)}
          </span>
          <CopyButton value={entry.signature} label="Copy transaction signature" />
        </dd>
        {entry.moves.map((m, i) => (
          <MoveDetail key={i} move={m} />
        ))}
        <dt className="text-ink-3">App</dt>
        <dd className="text-ink-2">{appText(entry)}</dd>
        <dt className="text-ink-3">Network fee</dt>
        <dd className="text-ink-2">
          {entry.fee ? (
            <>
              <span className="tabular text-ink">{formatAmount(entry.fee.sol)} SOL</span>{" "}
              {entry.fee.paidByWallet ? "· paid by this wallet" : "· paid by the other side, not this wallet"}
            </>
          ) : (
            "Not available"
          )}
        </dd>
      </dl>
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1">
        {[
          ["Solana Explorer", `https://explorer.solana.com/tx/${encodeURIComponent(entry.signature)}`],
          ["Solscan", `https://solscan.io/tx/${encodeURIComponent(entry.signature)}`],
        ].map(([label, href]) => (
          <a
            key={label}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block text-ink-2 underline decoration-line-strong underline-offset-4 transition hover:text-ink hover:decoration-ink"
          >
            View on {label} ↗
          </a>
        ))}
      </div>
    </div>
  );
}

function MoveDetail({ move: m }: { move: ActivityMove }) {
  const label = m.direction === "in" ? "From" : m.direction === "out" ? "To" : "Counterparty";
  return (
    <>
      <dt className="text-ink-3">{signedAmount(m)}</dt>
      <dd className="flex min-w-0 items-center gap-1 text-ink-2">
        {label}{" "}
        {m.counterparty ? (
          <>
            <span className="truncate font-mono text-xs text-ink" title={m.counterparty}>
              {m.counterpartyShort}
            </span>
            <CopyButton value={m.counterparty} label="Copy address" />
          </>
        ) : (
          "unknown"
        )}
      </dd>
    </>
  );
}
