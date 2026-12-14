"use client";

import { useEffect, useRef, useState } from "react";
import { mergeEntries, type ActivityEntry, type ActivityMove, type ActivityPage, type PriceNote } from "@/lib/activity-shared";
import { Card, ErrorCard, LoadingSkeleton, Notice, RetryButton, fetchApi, isRetryable, formatAmount, formatUsd, type ApiError } from "./ui";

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

const dateFmt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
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

  if (state.status === "loading") return <LoadingSkeleton label="Loading activity…" />;
  if (state.status === "error") return <ErrorCard error={state.error} onRetry={isRetryable(state.error.code) ? retry : undefined} />;

  if (state.entries.length === 0) {
    return (
      <Card className="px-6 py-12 text-center">
        <p className="font-medium text-zinc-200">No transfers yet</p>
        <p className="mt-1 text-sm text-zinc-500">This wallet has no SOL or token transfers to show.</p>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {state.notes.length > 0 && (
        <div className="space-y-1">
          {state.notes.map((n) => (
            <Notice key={n.message}>{n.message}</Notice>
          ))}
        </div>
      )}

      <Card className="overflow-hidden">
        <ul className="divide-y divide-white/5">
          {state.entries.map((e) => (
            <EntryRow key={e.signature} entry={e} />
          ))}
        </ul>
      </Card>

      <p className="px-1 text-xs text-zinc-500">
        Dates are in UTC. &ldquo;Worth then&rdquo; uses that day&apos;s closing price (today: latest price so far).
      </p>

      {state.more.status === "error" && (
        <ErrorCard
          error={state.more.error}
          action={<RetryButton onClick={loadMore} />}
        />
      )}

      {state.hasMore && state.more.status !== "error" && (
        <div className="flex justify-center">
          <button
            onClick={loadMore}
            disabled={state.more.status === "loading"}
            className="rounded-xl border border-white/10 bg-white/[0.03] px-5 py-2.5 text-sm font-medium text-zinc-200 transition hover:bg-white/[0.06] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {state.more.status === "loading" ? "Loading…" : "Load more"}
          </button>
        </div>
      )}
    </div>
  );
}

function EntryRow({ entry }: { entry: ActivityEntry }) {
  return (
    <li className="px-5 py-4 sm:px-6">
      <div className="mb-3 flex items-center justify-between gap-3 text-xs text-zinc-500">
        <time dateTime={new Date(entry.timestamp * 1000).toISOString()}>
          {entry.timestamp ? `${dateFmt.format(new Date(entry.timestamp * 1000))} UTC` : "Unknown date"}
        </time>
        <a
          href={`https://solscan.io/tx/${encodeURIComponent(entry.signature)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 text-zinc-400 underline-offset-4 transition hover:text-zinc-100 hover:underline"
        >
          Solscan ↗
        </a>
      </div>
      <div className="space-y-3">
        {entry.moves.map((m, i) => (
          <MoveRow key={i} move={m} />
        ))}
      </div>
    </li>
  );
}

function DirectionBadge({ direction }: { direction: ActivityMove["direction"] }) {
  const styles =
    direction === "in"
      ? "bg-emerald-400/10 text-emerald-300 ring-emerald-400/20"
      : direction === "out"
        ? "bg-rose-400/10 text-rose-300 ring-rose-400/20"
        : "bg-amber-400/10 text-amber-300 ring-amber-400/20";
  const label = direction === "in" ? "In" : direction === "out" ? "Out" : "Unknown";
  return <span className={`inline-flex w-16 justify-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${styles}`}>{label}</span>;
}

function Value({ value }: { value: number | null }) {
  return value === null ? <span className="text-zinc-500">Value unavailable</span> : <span className="text-zinc-100">{formatUsd(value)}</span>;
}

function MoveRow({ move }: { move: ActivityMove }) {
  const prep = move.direction === "in" ? "From" : move.direction === "out" ? "To" : "Counterparty";
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <div className="flex min-w-0 items-center gap-3">
        <DirectionBadge direction={move.direction} />
        <div className="min-w-0">
          <p className="truncate font-medium tabular-nums text-zinc-100">
            {move.amount === null ? "Unknown amount" : formatAmount(move.amount)} <span className="text-zinc-300">{move.symbol}</span>
          </p>
          <p className="truncate text-xs text-zinc-500">
            {prep}{" "}
            <span className="font-mono" title={move.counterparty ?? undefined}>
              {move.counterpartyShort ?? "Unknown"}
            </span>
          </p>
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-0.5 pl-[76px] text-sm tabular-nums sm:pl-0 sm:text-right">
        <dt className="text-xs text-zinc-500">Worth then</dt>
        <dt className="text-xs text-zinc-500">Worth now</dt>
        <dd>
          <Value value={move.valueThenUsd} />
        </dd>
        <dd>
          <Value value={move.valueNowUsd} />
        </dd>
      </dl>
    </div>
  );
}
