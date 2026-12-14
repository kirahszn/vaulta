// Client-safe formatting shared by the UI and server-built text (e.g. the monthly summary sentence).

export const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export function formatUsd(n: number): string {
  if (n > 0 && n < 0.01) return "< $0.01";
  return usd.format(n);
}
