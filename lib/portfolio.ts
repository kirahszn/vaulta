import bs58 from "bs58";
import { InvalidAddressError, ProviderError, formatProviderErrorForLog, type ProviderErrorCode } from "@/lib/errors";
import { fetchWalletBalances, type HeliusBalance } from "@/lib/providers/helius";
import { fetchTokenPrices } from "@/lib/providers/coingecko";

/** Helius uses this pseudo-mint (ends in ...111) for native SOL. It is not a real SPL mint. */
export const NATIVE_SOL_MINT = "So11111111111111111111111111111111111111111";
/** The real wrapped SOL SPL token mint (ends in ...112). */
export const WRAPPED_SOL_MINT = "So11111111111111111111111111111111111111112";

export type TokenKind = "native-sol" | "wrapped-sol" | "token";

export interface PortfolioToken {
  mint: string;
  kind: TokenKind;
  symbol: string;
  name: string | null;
  logoUrl: string | null;
  decimals: number;
  amount: number;
  /** USD price per token, or null when no price is available. Never 0 as a stand-in. */
  priceUsd: number | null;
  /** amount * priceUsd, or null when priceUsd is null. */
  valueUsd: number | null;
}

export interface Portfolio {
  address: string;
  tokens: PortfolioToken[];
  /** Sum of valueUsd over priced tokens only. */
  totalUsd: number;
  pricedCount: number;
  unpricedCount: number;
  /** Set when the price provider failed entirely; balances are still returned. */
  priceError: { code: ProviderErrorCode; message: string } | null;
  fetchedAt: string;
}

// ---------------------------------------------------------------------------
// Pure helpers (unit tested)
// ---------------------------------------------------------------------------

/** True if `address` is base58 and decodes to a 32-byte public key. */
export function isValidSolanaAddress(address: unknown): address is string {
  if (typeof address !== "string") return false;
  if (address.length < 32 || address.length > 44) return false;
  try {
    return bs58.decode(address).length === 32;
  } catch {
    return false;
  }
}

/**
 * Parse a provider price (CoinGecko sends long decimal strings) into a number.
 * Anything missing, non-numeric, non-finite, or not strictly positive becomes null.
 */
export function parsePrice(value: unknown): number | null {
  let n: number;
  if (typeof value === "number") n = value;
  else if (typeof value === "string" && value.trim() !== "") n = Number(value.trim());
  else return null;
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function classifyMint(mint: string): TokenKind {
  if (mint === NATIVE_SOL_MINT) return "native-sol";
  if (mint === WRAPPED_SOL_MINT) return "wrapped-sol";
  return "token";
}

/** The mint to ask the price provider about. Native SOL is priced as wrapped SOL. */
export function priceMintFor(mint: string): string {
  return mint === NATIVE_SOL_MINT ? WRAPPED_SOL_MINT : mint;
}

function amountOf(b: HeliusBalance): number {
  if (typeof b.balance === "number" && Number.isFinite(b.balance)) return b.balance;
  if (typeof b.balanceRaw === "string" && /^\d+$/.test(b.balanceRaw) && typeof b.decimals === "number") {
    return Number(b.balanceRaw) / 10 ** b.decimals;
  }
  return 0;
}

function safeLogo(url: unknown): string | null {
  if (typeof url !== "string") return null;
  try {
    return new URL(url).protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}

function lookupPrice(prices: Record<string, unknown>, mint: string): unknown {
  if (mint in prices) return prices[mint];
  // Defensive: tolerate a provider that lowercases address keys.
  const lower = mint.toLowerCase();
  for (const [k, v] of Object.entries(prices)) if (k.toLowerCase() === lower) return v;
  return undefined;
}

/**
 * Combine raw Helius balances and raw CoinGecko prices into one clean portfolio.
 * Zero balances are dropped. Native SOL and wrapped SOL stay separate rows.
 */
export function buildPortfolio(
  address: string,
  balances: HeliusBalance[],
  prices: Record<string, unknown>,
  priceError: Portfolio["priceError"] = null,
): Portfolio {
  const tokens: PortfolioToken[] = [];

  for (const b of balances) {
    const amount = amountOf(b);
    if (!(amount > 0)) continue;

    const kind = classifyMint(b.mint);
    const priceUsd = parsePrice(lookupPrice(prices, priceMintFor(b.mint)));
    const symbol =
      kind === "native-sol" ? "SOL" : kind === "wrapped-sol" ? "wSOL" : b.symbol?.trim() || `${b.mint.slice(0, 4)}…${b.mint.slice(-4)}`;
    const name =
      kind === "native-sol" ? "Solana (native)" : kind === "wrapped-sol" ? "Wrapped SOL" : b.name?.trim() || null;

    tokens.push({
      mint: b.mint,
      kind,
      symbol,
      name,
      logoUrl: safeLogo(b.logoUri),
      decimals: typeof b.decimals === "number" ? b.decimals : 0,
      amount,
      priceUsd,
      valueUsd: priceUsd === null ? null : amount * priceUsd,
    });
  }

  // Highest value first; unpriced tokens last, alphabetically.
  tokens.sort((a, b) => {
    if (a.valueUsd === null && b.valueUsd === null) return a.symbol.localeCompare(b.symbol);
    if (a.valueUsd === null) return 1;
    if (b.valueUsd === null) return -1;
    return b.valueUsd - a.valueUsd;
  });

  const priced = tokens.filter((t) => t.valueUsd !== null);
  return {
    address,
    tokens,
    totalUsd: priced.reduce((sum, t) => sum + (t.valueUsd as number), 0),
    pricedCount: priced.length,
    unpricedCount: tokens.length - priced.length,
    priceError,
    fetchedAt: new Date().toISOString(),
  };
}

// ---------------------------------------------------------------------------
// Server orchestration
// ---------------------------------------------------------------------------

/**
 * Fetch and combine balances + prices for a wallet. Throws InvalidAddressError
 * for bad input and ProviderError if balances can't be fetched. A price
 * provider failure does not throw: tokens come back unpriced with priceError set.
 */
export async function getPortfolio(address: string): Promise<Portfolio> {
  if (!isValidSolanaAddress(address)) throw new InvalidAddressError();

  const balances = await fetchWalletBalances(address);
  const mints = balances.filter((b) => amountOf(b) > 0).map((b) => priceMintFor(b.mint));

  let prices: Record<string, unknown> = {};
  let priceError: Portfolio["priceError"] = null;
  try {
    prices = await fetchTokenPrices(mints);
  } catch (err) {
    if (!(err instanceof ProviderError)) throw err;
    // Non-fatal: balances are still returned, so log here rather than in the route.
    console.error(`[portfolio] price lookup failed (continuing without prices) ${formatProviderErrorForLog(err)}`);
    priceError = { code: err.code, message: err.message };
  }
  return buildPortfolio(address, balances, prices, priceError);
}
