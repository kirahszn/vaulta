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
