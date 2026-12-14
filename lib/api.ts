import { InvalidAddressError, ProviderError, formatProviderErrorForLog } from "@/lib/errors";
import { isValidSolanaAddress } from "@/lib/portfolio";

/** Error codes the browser can receive from Vaulta API routes. */
export type ApiErrorCode =
  | "MISSING_ADDRESS"
  | "INVALID_ADDRESS"
  | "INVALID_CURSOR"
  | "INVALID_MONTH"
  | "RATE_LIMITED"
  | "PROVIDER_TIMEOUT"
  | "PROVIDER_DOWN"
  | "SERVER_ERROR";

export function errorResponse(status: number, code: ApiErrorCode, message: string, retryAfter?: number) {
  const headers: Record<string, string> = { "Cache-Control": "no-store" };
  if (retryAfter) headers["Retry-After"] = String(retryAfter);
  return Response.json({ error: { code, message } }, { status, headers });
}

export function jsonResponse(body: unknown) {
  return Response.json(body, { headers: { "Cache-Control": "no-store" } });
}

/** Validate the `address` query param. Returns the address, or an error Response. */
export function readAddressParam(params: URLSearchParams): string | Response {
  const address = params.get("address")?.trim() ?? "";
  if (!address) return errorResponse(400, "MISSING_ADDRESS", "Enter a Solana wallet address.");
  if (!isValidSolanaAddress(address)) {
    return errorResponse(400, "INVALID_ADDRESS", "That doesn't look like a valid Solana wallet address.");
  }
  return address;
}

/**
 * Map any error thrown while serving a request to a client-safe Response.
 * Provider failures are logged with key-free diagnostics.
 */
export function handleRouteError(route: string, err: unknown): Response {
  if (err instanceof InvalidAddressError) return errorResponse(400, "INVALID_ADDRESS", err.message);
  if (err instanceof ProviderError) {
    console.error(`[${route}] request failed ${formatProviderErrorForLog(err)}`);
    switch (err.code) {
      case "RATE_LIMITED":
        return errorResponse(429, "RATE_LIMITED", "Too many requests to the data provider. Please wait a minute and try again.", 60);
      case "TIMEOUT":
        return errorResponse(504, "PROVIDER_TIMEOUT", "The data provider is responding slowly. Please try again.");
      case "PROVIDER_DOWN":
        return errorResponse(503, "PROVIDER_DOWN", "The data provider is unavailable right now. Please try again shortly.");
      case "BAD_RESPONSE":
      case "PROVIDER_AUTH":
        return errorResponse(502, "PROVIDER_DOWN", "The data provider returned an error. Please try again shortly.");
      case "CONFIG_ERROR":
        return errorResponse(500, "SERVER_ERROR", "The server is not configured correctly.");
    }
  }
  console.error(`[${route}] unexpected error`, err instanceof Error ? err.name : typeof err);
  return errorResponse(500, "SERVER_ERROR", "Something went wrong. Please try again.");
}
