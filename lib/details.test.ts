import { describe, expect, it } from "vitest";
import { applyDetails, type ActivityEntry } from "@/lib/activity-shared";
import { appsFromPrograms } from "@/lib/programs";
import { parseTxDetails } from "@/lib/providers/solana-rpc";
import { summarizeFees } from "@/lib/summary-shared";

const ME = "DJqDAuW1kAwU9gV6onVNGqh3fyVGoTdZJz8hHQ7XLEdG";
const OTHER = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";
const JUP = "JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4";
const SYSTEM = "11111111111111111111111111111111";
const TOKEN = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";

const entry = (signature: string): ActivityEntry => ({ signature, timestamp: 1, day: "1970-01-01", moves: [] });

describe("parseTxDetails", () => {
  it("reads fee, fee payer and programs (top-level and inner, deduped)", () => {
    const d = parseTxDetails({
      meta: { fee: 5000, err: null, innerInstructions: [{ instructions: [{ programId: TOKEN }, { programId: JUP }] }] },
      transaction: { message: { accountKeys: [{ pubkey: ME, signer: true }], instructions: [{ programId: JUP }, { programId: SYSTEM }] } },
    });
    expect(d).toEqual({ feeLamports: 5000, feePayer: ME, programIds: [JUP, SYSTEM, TOKEN], failed: false });
  });
  it("returns null without a usable fee", () => {
    expect(parseTxDetails(null)).toBeNull();
    expect(parseTxDetails({ meta: {} })).toBeNull();
    expect(parseTxDetails({ meta: { fee: -1 } })).toBeNull();
  });
  it("marks failed transactions", () => {
    expect(parseTxDetails({ meta: { fee: 5000, err: { InstructionError: [0, "x"] } } })?.failed).toBe(true);
  });
});

describe("appsFromPrograms", () => {
  it("names known apps, ignores plumbing, flags others", () => {
    expect(appsFromPrograms([SYSTEM, TOKEN])).toEqual({ apps: [], unrecognised: false });
    expect(appsFromPrograms([JUP, TOKEN, JUP])).toEqual({ apps: ["Jupiter"], unrecognised: false });
    expect(appsFromPrograms([OTHER])).toEqual({ apps: [], unrecognised: true });
  });
});

describe("applyDetails + summarizeFees", () => {
  it("fills fee in SOL and who paid; leaves missing details alone", () => {
    const out = applyDetails(
      [entry("a"), entry("b"), entry("c")],
      { a: { feeLamports: 5000, feePayer: ME, programIds: [JUP] }, b: { feeLamports: 10000, feePayer: OTHER, programIds: [] }, c: null },
      ME,
    );
    expect(out[0]).toMatchObject({ fee: { sol: 0.000005, paidByWallet: true }, apps: ["Jupiter"], unrecognisedPrograms: false });
    expect(out[1]).toMatchObject({ fee: { sol: 0.00001, paidByWallet: false }, apps: [] });
    expect(out[2].fee).toBeUndefined();
    expect(summarizeFees(out)).toEqual({ sol: 0.000005, paidCount: 1, readCount: 2, totalCount: 3 });
  });
});

import { monthInsights } from "@/lib/summary-shared";
import type { ActivityMove } from "@/lib/activity-shared";

const move = (direction: "in" | "out", mint: string, symbol: string): ActivityMove => ({
  direction, mint, kind: "token", symbol, amount: 1, counterparty: null, counterpartyShort: null, valueThenUsd: null, valueNowUsd: null,
});

describe("monthInsights", () => {
  it("counts kinds, top assets and apps from evidence only", () => {
    const x = monthInsights([
      { ...entry("s"), moves: [move("out", "A", "SOL"), move("in", "B", "USDC")], apps: ["Jupiter"], unrecognisedPrograms: false },
      { ...entry("r"), moves: [move("in", "A", "SOL")], apps: [], unrecognisedPrograms: false },
      { ...entry("u"), moves: [move("out", "A", "SOL")], apps: [], unrecognisedPrograms: true },
      { ...entry("n"), moves: [move("out", "C", "BONK")] },
    ]);
    expect(x.kinds).toEqual({ received: 1, sent: 2, swap: 1, mixed: 0, unknown: 0 });
    expect(x.topAssets).toEqual([{ symbol: "SOL", count: 3 }, { symbol: "BONK", count: 1 }, { symbol: "USDC", count: 1 }]);
    expect(x.apps).toEqual([{ name: "Jupiter", count: 1 }]);
    expect(x.appsReadCount).toBe(3);
    expect(x.unrecognisedCount).toBe(1);
  });
});
