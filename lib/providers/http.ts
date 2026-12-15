import "server-only";
import {
  ProviderError,
  describeFetchFailure,
  errorFromFetchFailure,
  errorFromStatus,
  formatProviderErrorForLog,
  scrubSecrets,
  type ProviderName,
} from "@/lib/errors";

export interface FetchJsonOptions {
  headers: Record<string, string>;
  /** Per-attempt timeout. */
  timeoutMs: number;
  /** Total attempts (1 = no retry). Only timeouts, network errors and 5xx are retried. */
  attempts: number;
  retryDelayMs?: number;
  /** Optional JSON body; when set the request is a POST. */
  body?: unknown;
}

const BODY_SNIPPET_CHARS = 300;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * GET a JSON endpoint with a per-attempt timeout and limited retries.
 * Throws ProviderError carrying key-free diagnostics (status, body snippet,
 * cause, attempt timings) for the server log.
 */
export async function fetchJson<T>(provider: ProviderName, url: string, opts: FetchJsonOptions): Promise<T> {
  const attemptMs: number[] = [];
  let last: ProviderError | undefined;

  for (let attempt = 1; attempt <= opts.attempts; attempt++) {
    const started = performance.now();
    let res: Response;
    try {
      res = await fetch(url, {
        method: opts.body === undefined ? "GET" : "POST",
        headers: {
          accept: "application/json",
          ...(opts.body === undefined ? {} : { "content-type": "application/json" }),
          ...opts.headers,
        },
        body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
        cache: "no-store",
        signal: AbortSignal.timeout(opts.timeoutMs),
      });
    } catch (err) {
      attemptMs.push(Math.round(performance.now() - started));
      last = errorFromFetchFailure(provider, err, { cause: describeFetchFailure(err).cause, attempts: attempt, attemptMs: [...attemptMs] });
      if (attempt < opts.attempts) {
        console.warn(`[provider] retrying ${formatProviderErrorForLog(last)}`);
        await sleep(opts.retryDelayMs ?? 300);
        continue;
      }
      throw last;
    }

    if (!res.ok) {
      const body = await res.text().catch(() => "");
      attemptMs.push(Math.round(performance.now() - started));
      last = errorFromStatus(provider, res.status, {
        upstreamBody: scrubSecrets(body.slice(0, BODY_SNIPPET_CHARS)),
        attempts: attempt,
        attemptMs: [...attemptMs],
      });
      if (res.status >= 500 && attempt < opts.attempts) {
        console.warn(`[provider] retrying ${formatProviderErrorForLog(last)}`);
        await sleep(opts.retryDelayMs ?? 300);
        continue;
      }
      throw last;
    }

    try {
      return (await res.json()) as T;
    } catch (err) {
      attemptMs.push(Math.round(performance.now() - started));
      const { cause } = describeFetchFailure(err);
      throw new ProviderError(provider, "BAD_RESPONSE", "Provider returned invalid JSON.", res.status, {
        upstreamStatus: res.status,
        cause,
        attempts: attempt,
        attemptMs,
      });
    }
  }
  // Unreachable when attempts >= 1.
  throw last ?? new ProviderError(provider, "PROVIDER_DOWN", "Provider request failed.");
}
