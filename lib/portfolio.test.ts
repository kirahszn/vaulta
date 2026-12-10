import { beforeEach, describe, expect, it, vi } from "vitest";
import { InvalidAddressError, ProviderError } from "@/lib/errors";
import type { HeliusBalance } from "@/lib/providers/helius";

// Providers are mocked: these tests never touch the network or API keys.
vi.mock("@/lib/providers/helius", () => ({ fetchWalletBalances: vi.fn() }));
vi.mock("@/lib/providers/coingecko", () => ({ fetchTokenPrices: vi.fn() }));

import { fetchWalletBalances } from "@/lib/providers/helius";
import { fetchTokenPrices } from "@/lib/providers/coingecko";
import {
  NATIVE_SOL_MINT,
  WRAPPED_SOL_MINT,
  buildPortfolio,
  getPortfolio,
  isValidSolanaAddress,
  parsePrice,
  priceMintFor,
} from "@/lib/portfolio";

const WALLET = "DJqDAuW1kAwU9gV6onVNGqh3fyVGoTdZJz8hHQ7XLEdG";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const JUP = "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN";
const MEME = "HJhSqxpjxNREbJhzx8qerRLRpcAeBngceXQZb6TLbonk";

const bal = (mint: string, balance: number, extra: Partial<HeliusBalance> = {}): HeliusBalance => ({
  mint,
  balance,
  decimals: 6,
  symbol: "TKN",
  ...extra,
});

describe("parsePrice", () => {
  it("parses CoinGecko's long decimal strings into numbers", () => {
    expect(parsePrice("1.0017983990508175022250088996030443250247064")).toBeCloseTo(1.0018, 4);
    expect(parsePrice("0.206856099196781436972664321428143645874902665139737944118482891")).toBeCloseTo(0.206856, 6);
    expect(parsePrice(" 60.977 ")).toBe(60.977);
    expect(typeof parsePrice("60.97")).toBe("number");
  });

  it("accepts finite positive numbers", () => {
    expect(parsePrice(60.83)).toBe(60.83);
  });

  it("returns null (never 0) for missing or junk values", () => {
    for (const v of [null, undefined, "", "   ", "abc", "NaN", "Infinity", NaN, Infinity, "0", 0, -1, "-2.5", {}, []]) {
      expect(parsePrice(v)).toBeNull();
    }
  });
});

describe("native vs wrapped SOL", () => {
  const prices = { [WRAPPED_SOL_MINT]: "60.977" };

  it("keeps native SOL (...111) and wrapped SOL (...112) as separate rows", () => {
    const p = buildPortfolio(WALLET, [bal(NATIVE_SOL_MINT, 2, { symbol: "SOL", decimals: 9 }), bal(WRAPPED_SOL_MINT, 0.5, { symbol: "SOL", decimals: 9 })], prices);
    expect(p.tokens).toHaveLength(2);
    const native = p.tokens.find((t) => t.kind === "native-sol")!;
    const wrapped = p.tokens.find((t) => t.kind === "wrapped-sol")!;
    expect(native.mint).toBe(NATIVE_SOL_MINT);
    expect(native.symbol).toBe("SOL");
    expect(wrapped.mint).toBe(WRAPPED_SOL_MINT);
    expect(wrapped.symbol).toBe("wSOL");
  });

  it("prices native SOL using the wrapped SOL mint", () => {
    expect(priceMintFor(NATIVE_SOL_MINT)).toBe(WRAPPED_SOL_MINT);
    expect(priceMintFor(USDC)).toBe(USDC);
    const p = buildPortfolio(WALLET, [bal(NATIVE_SOL_MINT, 2, { decimals: 9 })], prices);
    expect(p.tokens[0].priceUsd).toBe(60.977);
    expect(p.tokens[0].valueUsd).toBeCloseTo(121.954, 6);
  });

  it("does not treat an ordinary token as SOL just because Helius labels it SOL", () => {
    const p = buildPortfolio(WALLET, [bal(USDC, 1, { symbol: "SOL" })], {});
    expect(p.tokens[0].kind).toBe("token");
  });
});

describe("totals", () => {
  it("excludes unpriced tokens from the total and counts them", () => {
    const p = buildPortfolio(
      WALLET,
      [bal(USDC, 100), bal(JUP, 10), bal(MEME, 52648.49), bal("tvjLrv5DSz1sST9urxf5Bwm3PmUwAeeeMSJEaGNbonk", 5)],
      { [USDC]: "1.0", [JUP]: "0.5", [MEME]: null },
    );
    expect(p.totalUsd).toBeCloseTo(105, 10);
    expect(p.pricedCount).toBe(2);
    expect(p.unpricedCount).toBe(2);
    const meme = p.tokens.find((t) => t.mint === MEME)!;
    expect(meme.priceUsd).toBeNull();
    expect(meme.valueUsd).toBeNull();
  });

  it("reports a 0 total with all tokens unpriced when no prices are available", () => {
    const p = buildPortfolio(WALLET, [bal(USDC, 1), bal(JUP, 1)], {}, { code: "RATE_LIMITED", message: "x" });
    expect(p.totalUsd).toBe(0);
    expect(p.unpricedCount).toBe(2);
    expect(p.tokens.every((t) => t.priceUsd === null && t.valueUsd === null)).toBe(true);
    expect(p.priceError?.code).toBe("RATE_LIMITED");
  });

  it("drops zero balances and sorts priced tokens by value, unpriced last", () => {
    const p = buildPortfolio(WALLET, [bal(MEME, 5), bal(JUP, 10), bal(USDC, 100), bal(NATIVE_SOL_MINT, 0)], { [USDC]: "1", [JUP]: "0.5" });
    expect(p.tokens.map((t) => t.mint)).toEqual([USDC, JUP, MEME]);
  });

  it("returns an empty portfolio for an empty wallet", () => {
    const p = buildPortfolio(WALLET, [bal(NATIVE_SOL_MINT, 0)], {});
    expect(p.tokens).toEqual([]);
    expect(p.totalUsd).toBe(0);
    expect(p.unpricedCount).toBe(0);
  });
});

describe("address validation", () => {
  it("accepts real Solana addresses", () => {
    for (const a of [WALLET, USDC, JUP, WRAPPED_SOL_MINT, "11111111111111111111111111111111"]) {
      expect(isValidSolanaAddress(a)).toBe(true);
    }
  });

  it("rejects invalid addresses", () => {
    const bad = [
      "",
      "hello",
      "0xAbC0000000000000000000000000000000000000", // EVM address
      "1".repeat(31), // decodes to 31 bytes
      "1".repeat(33), // decodes to 33 bytes
      WALLET + "1", // 45 chars, too long
      WALLET.replace("D", "0"), // '0' is not base58
      WALLET.replace("D", "l"), // 'l' is not base58
      ` ${WALLET}`,
      null,
      undefined,
      12345,
    ];
    for (const a of bad) expect(isValidSolanaAddress(a)).toBe(false);
  });
});

describe("getPortfolio", () => {
  beforeEach(() => {
    vi.mocked(fetchWalletBalances).mockReset();
    vi.mocked(fetchTokenPrices).mockReset();
  });

  it("rejects an invalid address without calling any provider", async () => {
    await expect(getPortfolio("not-a-wallet")).rejects.toBeInstanceOf(InvalidAddressError);
    expect(fetchWalletBalances).not.toHaveBeenCalled();
    expect(fetchTokenPrices).not.toHaveBeenCalled();
  });

  it("asks for the wrapped SOL price for native SOL, and still returns balances if pricing fails", async () => {
    vi.mocked(fetchWalletBalances).mockResolvedValue([bal(NATIVE_SOL_MINT, 1, { decimals: 9 }), bal(USDC, 5)]);
    vi.mocked(fetchTokenPrices).mockImplementation(async () => {
      throw new ProviderError("coingecko", "RATE_LIMITED", "slow down", 429);
    });

    const p = await getPortfolio(WALLET);
    expect(fetchTokenPrices).toHaveBeenCalledWith([WRAPPED_SOL_MINT, USDC]);
    expect(p.tokens).toHaveLength(2);
    expect(p.unpricedCount).toBe(2);
    expect(p.priceError).toEqual({ code: "RATE_LIMITED", message: "slow down" });
  });

  it("propagates balance provider errors", async () => {
    vi.mocked(fetchWalletBalances).mockImplementation(async () => {
      throw new ProviderError("helius", "PROVIDER_DOWN", "down");
    });
    await expect(getPortfolio(WALLET)).rejects.toMatchObject({ code: "PROVIDER_DOWN" });
  });
});
