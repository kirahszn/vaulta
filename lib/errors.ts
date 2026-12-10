export type ProviderName = "helius" | "coingecko";

export type ProviderErrorCode =
  | "RATE_LIMITED" // provider returned 429
  | "TIMEOUT" // no response within our per-attempt timeout
  | "PROVIDER_DOWN" // network error (DNS, connection reset, TLS) or 5xx
  | "PROVIDER_AUTH" // 401/403 - our key was rejected or the plan lacks access
  | "BAD_RESPONSE" // unexpected status or body shape
  | "CONFIG_ERROR"; // required API key missing on the server

/**
 * Server-side diagnostics for a provider failure. Only ever logged on the
 * server; never sent to the browser. Must not contain keys or request URLs.
 */
export interface ProviderDiagnostics {
  /** Upstream HTTP status, if a response arrived. */
  upstreamStatus?: number;
  /** First part of the upstream error body, with secrets removed. */
  upstreamBody?: string;
  /** Low-level cause, e.g. TimeoutError, UND_ERR_CONNECT_TIMEOUT, ECONNRESET. */
  cause?: string;
  /** Number of attempts made, and how long each took. */
  attempts?: number;
  attemptMs?: number[];
}

/**
 * Error raised by a provider client. `message` is written for end users and
 * must never contain API keys or full request URLs.
 */
export class ProviderError extends Error {
  constructor(
    public readonly provider: ProviderName,
    public readonly code: ProviderErrorCode,
    message: string,
    public readonly status?: number,
    public readonly diagnostics: ProviderDiagnostics = {},
  ) {
    super(message);
    this.name = "ProviderError";
  }
}

export class InvalidAddressError extends Error {
  readonly code = "INVALID_ADDRESS";
  constructor(message = "That doesn't look like a valid Solana wallet address.") {
    super(message);
    this.name = "InvalidAddressError";
  }
}

const label = (p: ProviderName) => (p === "helius" ? "Balance provider" : "Price provider");

/** Map a non-OK HTTP status to a ProviderError. */
export function errorFromStatus(provider: ProviderName, status: number, diagnostics: ProviderDiagnostics = {}): ProviderError {
  const d = { upstreamStatus: status, ...diagnostics };
  if (status === 429) return new ProviderError(provider, "RATE_LIMITED", `${label(provider)} is rate limiting requests. Try again in a minute.`, status, d);
  if (status === 401 || status === 403) return new ProviderError(provider, "PROVIDER_AUTH", `${label(provider)} rejected the request.`, status, d);
  if (status >= 500) return new ProviderError(provider, "PROVIDER_DOWN", `${label(provider)} is unavailable right now.`, status, d);
  return new ProviderError(provider, "BAD_RESPONSE", `${label(provider)} returned an unexpected response (HTTP ${status}).`, status, d);
}

/** Describe a thrown fetch error (timeout, DNS, reset…) without leaking anything sensitive. */
export function describeFetchFailure(err: unknown): { timedOut: boolean; cause: string } {
  const e = err as { name?: string; message?: string; cause?: { code?: string; name?: string } } | undefined;
  const timedOut = e?.name === "TimeoutError" || e?.cause?.code === "UND_ERR_CONNECT_TIMEOUT" || e?.cause?.code === "UND_ERR_HEADERS_TIMEOUT";
  const cause = [e?.name, e?.cause?.code ?? e?.cause?.name].filter(Boolean).join("/") || "unknown";
  return { timedOut, cause };
}

/** Map a thrown fetch error (network failure, timeout) to a ProviderError. */
export function errorFromFetchFailure(provider: ProviderName, err: unknown, diagnostics: ProviderDiagnostics = {}): ProviderError {
  if (err instanceof ProviderError) return err;
  const { timedOut, cause } = describeFetchFailure(err);
  return timedOut
    ? new ProviderError(provider, "TIMEOUT", `${label(provider)} took too long to respond.`, undefined, { cause, ...diagnostics })
    : new ProviderError(provider, "PROVIDER_DOWN", `${label(provider)} could not be reached.`, undefined, { cause, ...diagnostics });
}

/** Remove any configured API key values (and api-key query params) from a string. */
export function scrubSecrets(text: string): string {
  let out = text;
  for (const name of ["HELIUS_API_KEY", "COINGECKO_DEMO_API_KEY", "COINGECKO_PRO_API_KEY"]) {
    const v = process.env[name]?.trim();
    if (v && v.length >= 6) out = out.split(v).join("[redacted]");
  }
  return out.replace(/(api[-_]?key=)[^&\s"']+/gi, "$1[redacted]");
}

/** One-line, key-free summary of a provider failure for server logs. */
export function formatProviderErrorForLog(err: ProviderError): string {
  const d = err.diagnostics;
  const parts = [
    `provider=${err.provider}`,
    `code=${err.code}`,
    `upstreamStatus=${d.upstreamStatus ?? err.status ?? "none"}`,
    d.cause ? `cause=${d.cause}` : null,
    d.attempts ? `attempts=${d.attempts}` : null,
    d.attemptMs?.length ? `attemptMs=[${d.attemptMs.join(",")}]` : null,
    d.upstreamBody ? `body=${JSON.stringify(d.upstreamBody)}` : null,
  ].filter(Boolean);
  return scrubSecrets(parts.join(" "));
}
