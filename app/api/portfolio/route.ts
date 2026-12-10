import type { NextRequest } from "next/server";
import { InvalidAddressError, ProviderError, formatProviderErrorForLog } from "@/lib/errors";
import { getPortfolio, isValidSolanaAddress } from "@/lib/portfolio";

type ErrorCode =
  | "MISSING_ADDRESS"
  | "INVALID_ADDRESS"
  | "RATE_LIMITED"
  | "PROVIDER_TIMEOUT"
  | "PROVIDER_DOWN"
  | "SERVER_ERROR";

function errorResponse(status: number, code: ErrorCode, message: string, retryAfter?: number) {
  const headers: Record<string, string> = { "Cache-Control": "no-store" };
  if (retryAfter) headers["Retry-After"] = String(retryAfter);
  return Response.json({ error: { code, message } }, { status, headers });
}

export async function GET(request: NextRequest) {
  const address = request.nextUrl.searchParams.get("address")?.trim() ?? "";

  if (!address) return errorResponse(400, "MISSING_ADDRESS", "Enter a Solana wallet address.");
  if (!isValidSolanaAddress(address)) {
    return errorResponse(400, "INVALID_ADDRESS", "That doesn't look like a valid Solana wallet address.");
  }

  try {
    const portfolio = await getPortfolio(address);
    return Response.json(portfolio, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    if (err instanceof InvalidAddressError) return errorResponse(400, "INVALID_ADDRESS", err.message);
    if (err instanceof ProviderError) {
      // Key-free diagnostics: provider, code, upstream status, cause, attempt timings, body snippet.
      console.error(`[portfolio] request failed ${formatProviderErrorForLog(err)}`);
      switch (err.code) {
        case "RATE_LIMITED":
          return errorResponse(429, "RATE_LIMITED", "Too many requests to the balance provider. Please wait a minute and try again.", 60);
        case "TIMEOUT":
          return errorResponse(504, "PROVIDER_TIMEOUT", "The balance provider is responding slowly. Please try again.");
        case "PROVIDER_DOWN":
          return errorResponse(503, "PROVIDER_DOWN", "The balance provider is unavailable right now. Please try again shortly.");
        case "BAD_RESPONSE":
        case "PROVIDER_AUTH":
          return errorResponse(502, "PROVIDER_DOWN", "The balance provider returned an error. Please try again shortly.");
        case "CONFIG_ERROR":
          return errorResponse(500, "SERVER_ERROR", "The server is not configured correctly.");
      }
    }
    console.error("[portfolio] unexpected error", err instanceof Error ? err.name : typeof err);
    return errorResponse(500, "SERVER_ERROR", "Something went wrong. Please try again.");
  }
}
