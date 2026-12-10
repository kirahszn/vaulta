/** Helius uses this pseudo-mint (ends in ...111) for native SOL. It is not a real SPL mint. */
export const NATIVE_SOL_MINT = "So11111111111111111111111111111111111111111";
/** The real wrapped SOL SPL token mint (ends in ...112). */
export const WRAPPED_SOL_MINT = "So11111111111111111111111111111111111111112";

export type TokenKind = "native-sol" | "wrapped-sol" | "token";

export function classifyMint(mint: string): TokenKind {
  if (mint === NATIVE_SOL_MINT) return "native-sol";
  if (mint === WRAPPED_SOL_MINT) return "wrapped-sol";
  return "token";
}

/** The mint to ask the price provider about. Native SOL is priced as wrapped SOL. */
export function priceMintFor(mint: string): string {
  return mint === NATIVE_SOL_MINT ? WRAPPED_SOL_MINT : mint;
}
