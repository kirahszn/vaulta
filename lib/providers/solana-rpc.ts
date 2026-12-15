import "server-only";
import { ProviderError, formatProviderErrorForLog } from "@/lib/errors";
import { fetchJson } from "@/lib/providers/http";

// Standard Solana JSON-RPC (getTransaction), served by Helius with the same key.
const RPC_URL = "https://mainnet.helius-rpc.com/";
const TIMEOUT_MS = 8_000;
// Helius free plans allow about 10 RPC requests a second. Send 4 at a time and pace each
// group to at least 500ms, so the Activity and Monthly lookups together stay under that.
const CONCURRENCY = 4;
const MIN_GROUP_MS = 500;
const RATE_LIMIT_RETRY_MS = 1_200;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** What Vaulta reads from one confirmed transaction. */
export interface TxDetails {
  /** Network fee in lamports (meta.fee). */
  feeLamports: number;
  /** The first account key: the signer that paid the fee. */
  feePayer: string | null;
  /** Every program the transaction called, top-level and inner, no duplicates. */
  programIds: string[];
  failed: boolean;
}

interface RpcKey { pubkey?: string }
interface RpcIx { programId?: string }
interface RpcTx {
  meta?: { fee?: number; err?: unknown; innerInstructions?: { instructions?: RpcIx[] }[] | null } | null;
  transaction?: { message?: { accountKeys?: (RpcKey | string)[]; instructions?: RpcIx[] } };
}

/** Parse one getTransaction (jsonParsed) result. Returns null if the shape is unusable. */
export function parseTxDetails(tx: unknown): TxDetails | null {
  const t = tx as RpcTx | null;
  const fee = t?.meta?.fee;
  if (!t || typeof fee !== "number" || !Number.isFinite(fee) || fee < 0) return null;
  const first = t.transaction?.message?.accountKeys?.[0];
  const feePayer = typeof first === "string" ? first : typeof first?.pubkey === "string" ? first.pubkey : null;
  const ids = new Set<string>();
  for (const ix of t.transaction?.message?.instructions ?? []) if (typeof ix?.programId === "string") ids.add(ix.programId);
  for (const inner of t.meta?.innerInstructions ?? []) {
    for (const ix of inner?.instructions ?? []) if (typeof ix?.programId === "string") ids.add(ix.programId);
  }
  return { feeLamports: fee, feePayer, programIds: [...ids], failed: t.meta?.err != null };
}

/**
 * Fee, fee payer and programs for each signature. Never throws: a failed lookup
 * leaves that signature as null, so the UI shows nothing rather than a guess.
 */
export async function fetchTxDetails(signatures: string[], tag: string): Promise<Record<string, TxDetails | null>> {
  const out: Record<string, TxDetails | null> = {};
  const key = process.env.HELIUS_API_KEY?.trim();
  if (!key || signatures.length === 0) return out;
  const url = `${RPC_URL}?api-key=${encodeURIComponent(key)}`;
  let logged = false;

  const lookup = (sig: string) =>
    fetchJson<{ result?: unknown; error?: unknown }>("helius", url, {
      headers: {},
      timeoutMs: TIMEOUT_MS,
      attempts: 2,
      body: {
        jsonrpc: "2.0",
        id: 1,
        method: "getTransaction",
        params: [sig, { encoding: "jsonParsed", maxSupportedTransactionVersion: 0, commitment: "confirmed" }],
      },
    });

  for (let i = 0; i < signatures.length; i += CONCURRENCY) {
    const started = Date.now();
    await Promise.all(
      signatures.slice(i, i + CONCURRENCY).map(async (sig) => {
        try {
          let body;
          try {
            body = await lookup(sig);
          } catch (err) {
            if (!(err instanceof ProviderError) || err.code !== "RATE_LIMITED") throw err;
            await sleep(RATE_LIMIT_RETRY_MS);
            body = await lookup(sig);
          }
          out[sig] = parseTxDetails(body?.result);
        } catch (err) {
          if (!(err instanceof ProviderError)) throw err;
          out[sig] = null;
          if (!logged) {
            logged = true;
            console.error(`[${tag}] transaction details lookup failed (continuing) ${formatProviderErrorForLog(err)}`);
          }
        }
      }),
    );
    const left = MIN_GROUP_MS - (Date.now() - started);
    if (left > 0 && i + CONCURRENCY < signatures.length) await sleep(left);
  }
  return out;
}
