// Client-safe: known Solana program IDs, used to say which app a transaction used.
// Only programs whose IDs we are sure of are listed; anything else is "unrecognised", never guessed.

/** Program ID -> app name. */
export const KNOWN_APPS: Record<string, string> = {
  JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4: "Jupiter",
  JUP4Fb2cqiRUcaTHdrPC8h2gNsA2ETXiPDD33WcGuJB: "Jupiter",
  "675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8": "Raydium",
  CAMMCzo5YL8w4VFF8KVHrK22GGUsp5VTaW7grrKgrWqK: "Raydium",
  CPMMoo8L3F4NbTegBCKVNunggL7H1ZpdTHKxQB5qKP1C: "Raydium",
  whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc: "Orca",
  LBUZKhRxPF3XUpBCjp4YzTKgLccjZhTSDM9YuVaPwxo: "Meteora",
  Eo7WjKq67rjJQSZxS6z3YkapzY3eMj6Xy8X5EQVn5UaB: "Meteora",
  "6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P": "Pump.fun",
  pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA: "Pump.fun",
  MarBmsSgKXdrN1egZf5sqe1TMai9K1rChYNDJgjq7aD: "Marinade",
  KLend2g3cP87fffoy8q1mQqGKjrxjC8boSyAYavgmjD: "Kamino",
  dRiftyHA39MWEi3m9aunc5MzRF1JYuBsbn6VPcn33UH: "Drift",
};

/** Plumbing every wallet transaction uses: transfers, token accounts, fees, memos. Not an "app". */
export const BASE_PROGRAMS = new Set<string>([
  "11111111111111111111111111111111", // System
  "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", // Token
  "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb", // Token-2022
  "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL", // Associated token account
  "ComputeBudget111111111111111111111111111111", // Compute budget
  "MemoSq4gqABAXKb96qnH8TuNXK4FhrVY1aqyFbozknbk", // Memo v2
  "Memo1UhkJRfHyvLMcVucJwxXeuD728EqVDDwQDxFMNo", // Memo v1
]);

export interface AppUsage {
  /** Recognised apps, in first-seen order, no duplicates. */
  apps: string[];
  /** True when the transaction also called programs we don't recognise. */
  unrecognised: boolean;
}

export function appsFromPrograms(programIds: string[]): AppUsage {
  const apps: string[] = [];
  let unrecognised = false;
  for (const id of programIds) {
    const app = KNOWN_APPS[id];
    if (app) {
      if (!apps.includes(app)) apps.push(app);
    } else if (!BASE_PROGRAMS.has(id)) {
      unrecognised = true;
    }
  }
  return { apps, unrecognised };
}
