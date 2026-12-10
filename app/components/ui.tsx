import type { ReactNode } from "react";

export type ApiError = { code: string; message: string };

// ---------- formatting ----------
export const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export function formatUsd(n: number): string {
  if (n > 0 && n < 0.01) return "< $0.01";
  return usd.format(n);
}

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
export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-white/10 bg-white/[0.02] backdrop-blur ${className}`}>{children}</div>;
}

export function LoadingSkeleton({ label }: { label: string }) {
  return (
    <Card className="p-6" aria-busy="true">
      <span className="sr-only">{label}</span>
      <div className="h-4 w-24 animate-pulse rounded bg-white/10" />
      <div className="mt-3 h-9 w-48 animate-pulse rounded bg-white/10" />
      <div className="mt-8 space-y-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex items-center gap-3">
            <div className="h-9 w-9 animate-pulse rounded-full bg-white/10" />
            <div className="h-4 flex-1 animate-pulse rounded bg-white/10" />
            <div className="h-4 w-20 animate-pulse rounded bg-white/10" />
          </div>
        ))}
      </div>
    </Card>
  );
}

export function errorTitle(code: string): string {
  switch (code) {
    case "INVALID_ADDRESS":
    case "MISSING_ADDRESS":
      return "Invalid address";
    case "INVALID_CURSOR":
      return "Couldn't load more";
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

export function ErrorCard({ error, action }: { error: ApiError; action?: ReactNode }) {
  return (
    <div role="alert" className="rounded-2xl border border-red-500/20 bg-red-500/[0.06] p-5">
      <p className="font-medium text-red-300">{errorTitle(error.code)}</p>
      <p className="mt-1 text-sm text-red-200/80">{error.message}</p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function Notice({ children }: { children: ReactNode }) {
  return <p className="text-sm text-amber-300/80">{children}</p>;
}
