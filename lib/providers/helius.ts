import "server-only";
import { ProviderError } from "@/lib/errors";
import { fetchJson } from "@/lib/providers/http";

const BASE_URL = "https://api.helius.xyz/v1";
// Normal responses take 0.2-2.5s (first call after idle is slowest). Give each
// attempt 8s and retry once, so a single stalled connection doesn't fail the page.
const TIMEOUT_MS = 8_000;
const ATTEMPTS = 2;
const MAX_PAGES = 5; // Helius pages at 100 items; cap to keep a single request bounded.

/** One row from Helius /v1/wallet/{address}/balances, as returned by the API. */
export interface HeliusBalance {
  mint: string;
  symbol?: string | null;
  name?: string | null;
  balance?: number | null;
  balanceRaw?: string | null;
  decimals?: number | null;
  logoUri?: string | null;
  tokenProgram?: string | null;
  // Helius also returns usdValue / pricePerToken; we deliberately ignore them
  // and price everything through CoinGecko.
}

interface HeliusBalancesPage {
  balances: HeliusBalance[];
  pagination?: { page?: number; limit?: number; hasMore?: boolean };
}

function getKey(): string {
  const key = process.env.HELIUS_API_KEY?.trim();
  if (!key) throw new ProviderError("helius", "CONFIG_ERROR", "Server is missing its balance provider configuration.");
  return key;
}

/** One row from Helius /v1/wallet/{address}/transfers. One transaction can produce several rows. */
export interface HeliusTransfer {
  signature: string;
  timestamp: number; // unix seconds
  direction?: string | null; // "in" | "out" observed; anything else is treated as unknown
  counterparty?: string | null;
  mint?: string | null;
  symbol?: string | null;
  amount?: number | null;
  amountRaw?: string | null;
  decimals?: number | null;
  feePayer?: string | null;
}

export interface HeliusTransfersPage {
  rows: HeliusTransfer[];
  nextCursor: string | null;
  hasMore: boolean;
}

const TRANSFERS_PAGE_SIZE = 20;

/**
 * Fetch one page of transfers, newest first. Pagination uses `before=<nextCursor>`;
 * Helius ignores a `cursor=` param and silently returns page 1 again (checked 2026-12-10).
 * `limit` counts transactions, so a page can hold more than 20 rows.
 */
export async function fetchTransfers(address: string, cursor?: string | null): Promise<HeliusTransfersPage> {
  const key = getKey();
  let url = `${BASE_URL}/wallet/${encodeURIComponent(address)}/transfers?limit=${TRANSFERS_PAGE_SIZE}`;
  if (cursor) url += `&before=${encodeURIComponent(cursor)}`;

  const body = await fetchJson<{ data?: unknown; pagination?: { hasMore?: boolean; nextCursor?: string | null } }>("helius", url, {
    headers: { "X-Api-Key": key },
    timeoutMs: TIMEOUT_MS,
    attempts: ATTEMPTS,
  });
  if (!body || !Array.isArray(body.data)) {
    throw new ProviderError("helius", "BAD_RESPONSE", "Transfer provider returned an unexpected shape.", 200, {
      upstreamStatus: 200,
      upstreamBody: JSON.stringify(body).slice(0, 300),
    });
  }
  const rows = (body.data as HeliusTransfer[]).filter(
    (r) => r && typeof r.signature === "string" && typeof r.timestamp === "number",
  );
  const hasMore = Boolean(body.pagination?.hasMore && body.pagination?.nextCursor);
  return { rows, hasMore, nextCursor: hasMore ? (body.pagination!.nextCursor as string) : null };
}

export async function fetchWalletBalances(address: string): Promise<HeliusBalance[]> {
  const key = getKey();
  const all: HeliusBalance[] = [];

  for (let page = 1; page <= MAX_PAGES; page++) {
    const url = `${BASE_URL}/wallet/${encodeURIComponent(address)}/balances?page=${page}`;
    const body = await fetchJson<HeliusBalancesPage>("helius", url, {
      headers: { "X-Api-Key": key },
      timeoutMs: TIMEOUT_MS,
      attempts: ATTEMPTS,
    });
    if (!body || !Array.isArray(body.balances)) {
      throw new ProviderError("helius", "BAD_RESPONSE", "Balance provider returned an unexpected shape.", 200, {
        upstreamStatus: 200,
        upstreamBody: JSON.stringify(body).slice(0, 300),
      });
    }

    all.push(...body.balances.filter((b) => b && typeof b.mint === "string"));
    if (!body.pagination?.hasMore) break;
  }
  return all;
}
