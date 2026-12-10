import "server-only";
import { ProviderError } from "@/lib/errors";
import { fetchJson } from "@/lib/providers/http";

const PRO = { base: "https://pro-api.coingecko.com/api/v3", header: "x-cg-pro-api-key" } as const;
const DEMO = { base: "https://api.coingecko.com/api/v3", header: "x-cg-demo-api-key" } as const;
// Prices are optional (balances still render without them), so keep this tighter than Helius.
const TIMEOUT_MS = 6_000;
const ATTEMPTS = 2;
const MAX_ADDRESSES_PER_CALL = 30;

function getConfig() {
  const pro = process.env.COINGECKO_PRO_API_KEY?.trim();
  if (pro) return { ...PRO, key: pro };
  const demo = process.env.COINGECKO_DEMO_API_KEY?.trim();
  if (demo) return { ...DEMO, key: demo };
  throw new ProviderError("coingecko", "CONFIG_ERROR", "Server is missing its price provider configuration.");
}

/**
 * Fetch USD prices for Solana token mints from CoinGecko's onchain
 * simple token_price endpoint. Returns the raw values as CoinGecko sent them
 * (usually decimal strings, sometimes null); parsing happens in lib/portfolio.
 */
export async function fetchTokenPrices(mints: string[]): Promise<Record<string, unknown>> {
  const unique = [...new Set(mints)];
  if (unique.length === 0) return {};
  const { base, header, key } = getConfig();

  const out: Record<string, unknown> = {};
  for (let i = 0; i < unique.length; i += MAX_ADDRESSES_PER_CALL) {
    const chunk = unique.slice(i, i + MAX_ADDRESSES_PER_CALL);
    const url = `${base}/onchain/simple/networks/solana/token_price/${chunk.map(encodeURIComponent).join(",")}`;
    const body = await fetchJson<{ data?: { attributes?: { token_prices?: Record<string, unknown> } } }>("coingecko", url, {
      headers: { [header]: key },
      timeoutMs: TIMEOUT_MS,
      attempts: ATTEMPTS,
    });
    const prices = body?.data?.attributes?.token_prices;
    if (prices && typeof prices === "object") Object.assign(out, prices);
  }
  return out;
}
