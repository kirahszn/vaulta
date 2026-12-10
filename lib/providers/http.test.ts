import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ProviderError, formatProviderErrorForLog } from "@/lib/errors";
import { fetchJson } from "@/lib/providers/http";

const FAKE_KEY = "test-secret-key-123456";
const opts = { headers: { "X-Api-Key": FAKE_KEY }, timeoutMs: 50, attempts: 2, retryDelayMs: 0 };

const timeoutError = () => Object.assign(new Error("The operation was aborted due to timeout"), { name: "TimeoutError" });
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

async function catchErr(p: Promise<unknown>): Promise<ProviderError> {
  try {
    await p;
  } catch (e) {
    return e as ProviderError;
  }
  throw new Error("expected rejection");
}

describe("fetchJson", () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("HELIUS_API_KEY", FAKE_KEY);
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("retries once after a timeout and returns the second response", async () => {
    fetchMock.mockImplementationOnce(async () => { throw timeoutError(); }).mockImplementationOnce(async () => json(200, { ok: 1 }));
    await expect(fetchJson("helius", "https://x/y", opts)).resolves.toEqual({ ok: 1 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining("code=TIMEOUT"));
  });

  it("reports TIMEOUT (not PROVIDER_DOWN) when every attempt times out", async () => {
    fetchMock.mockImplementation(async () => { throw timeoutError(); });
    const err = await catchErr(fetchJson("helius", "https://x/y", opts));
    expect(err).toBeInstanceOf(ProviderError);
    expect(err.code).toBe("TIMEOUT");
    expect(err.diagnostics.attempts).toBe(2);
    expect(err.diagnostics.cause).toBe("TimeoutError");
    expect(formatProviderErrorForLog(err)).toMatch(/provider=helius code=TIMEOUT upstreamStatus=none cause=TimeoutError attempts=2/);
  });

  it("does not retry a 429 and keeps the upstream status and body", async () => {
    fetchMock.mockImplementation(async () => json(429, { error: "rate limited" }));
    const err = await catchErr(fetchJson("helius", "https://x/y", opts));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(err.code).toBe("RATE_LIMITED");
    expect(err.diagnostics.upstreamStatus).toBe(429);
    expect(err.diagnostics.upstreamBody).toContain("rate limited");
  });

  it("retries a 5xx, then reports PROVIDER_DOWN with the upstream status", async () => {
    fetchMock.mockImplementation(async () => json(503, { error: "unavailable" }));
    const err = await catchErr(fetchJson("helius", "https://x/y", opts));
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(err.code).toBe("PROVIDER_DOWN");
    expect(formatProviderErrorForLog(err)).toContain("upstreamStatus=503");
  });

  it("never puts the API key in the logged body", async () => {
    fetchMock.mockImplementation(async () => json(401, { error: `invalid key ${FAKE_KEY}`, url: `https://h/?api-key=${FAKE_KEY}` }));
    const err = await catchErr(fetchJson("helius", "https://x/y", opts));
    const line = formatProviderErrorForLog(err);
    expect(err.code).toBe("PROVIDER_AUTH");
    expect(line).not.toContain(FAKE_KEY);
    expect(line).toContain("[redacted]");
  });
});
