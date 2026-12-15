import { describe, expect, it } from "vitest";
import type { ActivityEntry, ActivityMove } from "./activity-shared";
import { changePct, combineMoves, dayLabel, entryKind, entryTitle, groupByDay } from "./activity-view";

const move = (p: Partial<ActivityMove>): ActivityMove => ({
  direction: "in",
  mint: "mintA",
  kind: "token",
  symbol: "AAA",
  amount: 1,
  counterparty: null,
  counterpartyShort: null,
  valueThenUsd: null,
  valueNowUsd: null,
  ...p,
});
const entry = (moves: ActivityMove[], day = "2026-12-14", ts = 1): ActivityEntry => ({ signature: `s${Math.random()}`, timestamp: ts, day, moves });

describe("entryKind / entryTitle", () => {
  it("detects a swap: one token out, a different one in", () => {
    const e = entry([move({ direction: "out", symbol: "SOL", mint: "sol" }), move({ direction: "in", symbol: "USDC", mint: "usdc" })]);
    expect(entryKind(e)).toBe("swap");
    expect(entryTitle(e)).toBe("Swapped SOL for USDC");
  });
  it("does not call same-token out+in a swap", () => {
    const e = entry([move({ direction: "out", mint: "x" }), move({ direction: "in", mint: "x" })]);
    expect(entryKind(e)).toBe("mixed");
  });
  it("does not call it a swap when an amount is unknown", () => {
    const e = entry([move({ direction: "out", mint: "a", amount: null }), move({ direction: "in", mint: "b" })]);
    expect(entryKind(e)).toBe("mixed");
  });
  it("labels received, sent and unknown", () => {
    expect(entryTitle(entry([move({ direction: "in", symbol: "SOL" })]))).toBe("Received SOL");
    expect(entryTitle(entry([move({ direction: "out", symbol: "SOL" }), move({ direction: "out", symbol: "SOL", mint: "z" })]))).toBe("Sent SOL");
    expect(entryTitle(entry([move({ direction: "unknown" })]))).toBe("Unknown transfer");
    expect(entryKind(entry([move({ direction: "unknown" }), move({ direction: "in" })]))).toBe("mixed");
  });
});

describe("changePct", () => {
  it("computes percent change and refuses missing values", () => {
    expect(changePct(2, 3)).toBeCloseTo(50);
    expect(changePct(null, 3)).toBeNull();
    expect(changePct(2, null)).toBeNull();
    expect(changePct(0, 3)).toBeNull();
  });
});

describe("dayLabel / groupByDay", () => {
  it("labels today, yesterday and older days", () => {
    expect(dayLabel("2026-12-14", "2026-12-14")).toBe("Today");
    expect(dayLabel("2026-12-13", "2026-12-14")).toBe("Yesterday");
    expect(dayLabel("2026-01-01", "2026-12-14")).toBe("1 Jan 2026");
  });
  it("groups consecutive entries by day and keeps undated ones apart", () => {
    const g = groupByDay([entry([], "2026-12-14"), entry([], "2026-12-14"), entry([], "2026-12-10"), entry([], "1970-01-01", 0)]);
    expect(g.map((x) => [x.day, x.entries.length])).toEqual([
      ["2026-12-14", 2],
      ["2026-12-10", 1],
      ["unknown", 1],
    ]);
  });
});

describe("swap with split legs (real Phantom swap, 14 Dec 2026)", () => {
  const SOL = "So11111111111111111111111111111111111111111";
  const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
  const mv = (direction: "in" | "out", mint: string, symbol: string, amount: number, cp: string, then: number | null) => ({
    direction, mint, kind: "token" as const, symbol, amount, counterparty: cp, counterpartyShort: cp, valueThenUsd: then, valueNowUsd: then,
  });
  const e = {
    signature: "5mnj", timestamp: 1, day: "2026-12-14",
    moves: [
      mv("in", USDC, "USDC", 1.74234, "Grr9", 1.74),
      mv("out", SOL, "SOL", 0.00003, "ADKK", 0.002),
      mv("out", SOL, "SOL", 0.000754475, "Egep", 0.04),
      mv("out", SOL, "SOL", 0.02997, "Bukt", 1.67),
    ],
  };
  it("is a swap", () => {
    expect(entryKind(e)).toBe("swap");
    expect(entryTitle(e)).toBe("Swapped SOL for USDC");
  });
  it("combines the SOL legs", () => {
    const c = combineMoves(e.moves);
    expect(c).toHaveLength(2);
    expect(c[1].amount).toBeCloseTo(0.030754475, 9);
    expect(c[1].valueThenUsd).toBeCloseTo(1.712, 6);
    expect(c[1].counterparty).toBeNull();
  });
  it("is not a swap when a leg has an unknown amount or two tokens left", () => {
    expect(entryKind({ ...e, moves: [...e.moves, { ...e.moves[1], amount: null }] })).toBe("mixed");
    expect(entryKind({ ...e, moves: [...e.moves, mv("out", "BONK", "BONK", 1, "x", null)] })).toBe("mixed");
  });
});
