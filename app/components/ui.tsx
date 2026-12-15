"use client";

import { useState, type ReactNode } from "react";
import { formatUsd, usd } from "@/lib/format";

export type ApiError = { code: string; message: string };

// ---------- formatting ----------
export { formatUsd, usd };

export function formatPrice(n: number): string {
  if (n >= 1) return usd.format(n);
  // Small prices: keep 4 significant digits so 0.00001234 doesn't become $0.00.
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumSignificantDigits: 4 }).format(n);
}

export function formatAmount(n: number): string {
  if (n >= 1_000_000) return new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(n);
  if (n >= 1) return new Intl.NumberFormat("en-US", { maximumFractionDigits: 4 }).format(n);
  return new Intl.NumberFormat("en-US", { maximumSignificantDigits: 6 }).format(n);
}

export function shorten(addr: string): string {
  return `${addr.slice(0, 4)}…${addr.slice(-4)}`;
}

/** Fetch a Vaulta API route; resolves to data or a normalized ApiError. */
export async function fetchApi<T>(url: string, signal?: AbortSignal): Promise<{ data: T } | { error: ApiError }> {
  try {
    const res = await fetch(url, { signal });
    const body = await res.json().catch(() => null);
    if (!res.ok || !body) {
      return { error: body?.error ?? { code: "SERVER_ERROR", message: "Something went wrong. Please try again." } };
    }
    return { data: body as T };
  } catch (err) {
    if ((err as Error).name === "AbortError") throw err;
    return { error: { code: "NETWORK", message: "Couldn't reach the server. Check your connection." } };
  }
}

// ---------- building blocks ----------
export function Logo() {
  return (
    <span className="flex items-center gap-2">
      <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5">
        <rect x="1" y="1" width="22" height="22" fill="none" className="stroke-ink" strokeWidth="2" />
        <circle cx="12" cy="12" r="5" fill="none" stroke="#A07A2E" strokeWidth="2" />
        <circle cx="12" cy="12" r="1.6" fill="#A07A2E" />
      </svg>
      <span className="text-[17px] font-semibold tracking-[-0.02em] text-ink">Vaulta</span>
    </span>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-xl border border-line bg-surface ${className}`}>{children}</div>;
}

export function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard blocked (e.g. insecure context); nothing else to do.
    }
  }
  return (
    <button
      type="button"
      onClick={copy}
      aria-label={label}
      title={label}
      className="shrink-0 rounded-md px-1.5 py-0.5 text-xs text-ink-3 transition hover:bg-sunken hover:text-ink"
    >
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

export function LoadingSkeleton({ label }: { label: string }) {
  return (
    <Card className="p-6">
      <div role="status" aria-busy="true">
        <p className="text-sm text-ink-3">{label}</p>
        <div className="mt-3 h-9 w-48 max-w-full animate-pulse rounded bg-sunken" />
        <div className="mt-8 space-y-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-center gap-3">
              <div className="h-9 w-9 shrink-0 animate-pulse rounded-full bg-sunken" />
              <div className="h-4 flex-1 animate-pulse rounded bg-sunken" />
              <div className="h-4 w-20 shrink-0 animate-pulse rounded bg-sunken" />
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}

/** Placeholder rows shaped like the final list, so nothing jumps when data arrives. */
export function ListSkeleton({ rows, label }: { rows: number; label: string }) {
  return (
    <div role="status" aria-busy="true" aria-label={label}>
      <ul className="divide-y divide-line border-y border-line">
        {Array.from({ length: rows }, (_, i) => (
          <li key={i} className="flex items-center gap-3 py-3.5">
            <div className="h-8 w-8 shrink-0 animate-pulse rounded-full bg-sunken" />
            <div className="flex-1 space-y-2">
              <div className="h-3.5 w-2/5 animate-pulse rounded bg-sunken" />
              <div className="h-3 w-1/4 animate-pulse rounded bg-sunken" />
            </div>
            <div className="w-20 space-y-2">
              <div className="ml-auto h-3.5 w-full animate-pulse rounded bg-sunken" />
              <div className="ml-auto h-3 w-3/4 animate-pulse rounded bg-sunken" />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function errorTitle(code: string): string {
  switch (code) {
    case "INVALID_ADDRESS":
    case "MISSING_ADDRESS":
      return "Invalid address";
    case "INVALID_CURSOR":
      return "Couldn't load more";
    case "INVALID_MONTH":
      return "Month not available";
    case "RATE_LIMITED":
      return "Too many requests";
    case "PROVIDER_TIMEOUT":
      return "Provider is slow";
    case "PROVIDER_DOWN":
      return "Provider unavailable";
    default:
      return "Something went wrong";
  }
}

export function ErrorCard({ error, action, onRetry }: { error: ApiError; action?: ReactNode; onRetry?: () => void }) {
  return (
    <div role="alert" className="rounded-xl border border-line bg-surface p-5">
      <p className="font-medium text-ink">{errorTitle(error.code)}</p>
      <p className="mt-1 text-sm text-ink-2">{error.message}</p>
      {action && <div className="mt-3">{action}</div>}
      {!action && onRetry && (
        <div className="mt-3">
          <RetryButton onClick={onRetry} />
        </div>
      )}
    </div>
  );
}

export function RetryButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-lg border border-line-strong px-3 py-1.5 text-sm font-medium text-ink transition hover:bg-sunken active:scale-[0.98]"
    >
      Try again
    </button>
  );
}

/** Error codes where retrying the same request can help (not bad input). */
export function isRetryable(code: string): boolean {
  return !["INVALID_ADDRESS", "MISSING_ADDRESS", "INVALID_CURSOR", "INVALID_MONTH"].includes(code);
}

export function Notice({ children }: { children: ReactNode }) {
  return <p className="text-sm text-caution">{children}</p>;
}
