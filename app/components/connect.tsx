"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

/**
 * Read-only wallet connection for Phantom and Solflare.
 * Uses the providers the wallet extensions inject into the page (no wallet libraries).
 * Vaulta only reads the public address: it never asks the wallet to sign anything.
 */

export type WalletName = "Phantom" | "Solflare";

interface PublicKeyLike {
  toString(): string;
}

/** The small part of the injected provider Vaulta uses. */
interface InjectedProvider {
  publicKey?: PublicKeyLike | null;
  connect(opts?: { onlyIfTrusted?: boolean }): Promise<unknown>;
  disconnect(): Promise<void>;
  on?(event: string, handler: (arg?: unknown) => void): void;
  off?(event: string, handler: (arg?: unknown) => void): void;
  removeListener?(event: string, handler: (arg?: unknown) => void): void;
}

declare global {
  interface Window {
    phantom?: { solana?: InjectedProvider & { isPhantom?: boolean } };
    solflare?: InjectedProvider & { isSolflare?: boolean };
  }
}

export const WALLETS: WalletName[] = ["Phantom", "Solflare"];

const DOWNLOAD: Record<WalletName, string> = {
  Phantom: "https://phantom.com/download",
  Solflare: "https://solflare.com/download",
};

function getProvider(name: WalletName): InjectedProvider | null {
  if (typeof window === "undefined") return null;
  if (name === "Phantom") {
    const p = window.phantom?.solana;
    return p?.isPhantom ? p : null;
  }
  const s = window.solflare;
  return s?.isSolflare ? s : null;
}

function keyToString(k: unknown): string | null {
  if (!k || typeof (k as PublicKeyLike).toString !== "function") return null;
  const s = (k as PublicKeyLike).toString();
  return s && s !== "[object Object]" ? s : null;
}

/** Phone browsers don't have wallet extensions; there we open Vaulta inside the wallet's own browser. */
function isMobile(): boolean {
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
}

/** Links that reopen the current page inside the wallet app's in-app browser (documented "browse" deeplinks). */
export function openInWalletLink(name: WalletName, pageUrl: string, ref: string): string {
  const u = encodeURIComponent(pageUrl);
  const r = encodeURIComponent(ref);
  return name === "Phantom" ? `https://phantom.app/ul/browse/${u}?ref=${r}` : `https://solflare.com/ul/v1/browse/${u}?ref=${r}`;
}

export interface Connection {
  wallet: WalletName;
  address: string;
}

export type ConnectResult = { ok: true } | { ok: false; message: string } | { ok: false; redirected: true };

/**
 * Connect, disconnect and follow account switches.
 * `onAddress` is called with the connected address, again when the user switches account
 * inside the wallet, and with null when the wallet disconnects.
 */
export function useWalletConnection(onAddress: (c: Connection | null) => void) {
  const [connection, setConnection] = useState<Connection | null>(null);
  const [connecting, setConnecting] = useState<WalletName | null>(null);
  const cb = useRef(onAddress);
  useEffect(() => {
    cb.current = onAddress;
  });

  const update = useCallback((c: Connection | null) => {
    setConnection(c);
    cb.current(c);
  }, []);

  // Follow account switches and disconnects that happen inside the wallet.
  useEffect(() => {
    if (!connection) return;
    const provider = getProvider(connection.wallet);
    if (!provider?.on) return;
    const wallet = connection.wallet;
    const onAccount = (k?: unknown) => {
      const next = keyToString(k) ?? keyToString(provider.publicKey);
      if (next) {
        update({ wallet, address: next });
      } else {
        // Phantom sends null when the new account hasn't approved this site yet: ask again (still read-only).
        provider.connect().then(
          () => {
            const a = keyToString(provider.publicKey);
            update(a ? { wallet, address: a } : null);
          },
          () => update(null),
        );
      }
    };
    const onDisconnect = () => update(null);
    provider.on("accountChanged", onAccount);
    provider.on("disconnect", onDisconnect);
    return () => {
      const off = (provider.off ?? provider.removeListener)?.bind(provider);
      off?.("accountChanged", onAccount);
      off?.("disconnect", onDisconnect);
    };
  }, [connection, update]);

  const connect = useCallback(
    async (name: WalletName): Promise<ConnectResult> => {
      const provider = getProvider(name);
      if (!provider) {
        if (isMobile()) {
          window.location.href = openInWalletLink(name, window.location.href, window.location.origin);
          return { ok: false, redirected: true };
        }
        window.open(DOWNLOAD[name], "_blank", "noopener,noreferrer");
        return { ok: false, message: `${name} isn't installed in this browser. We opened its download page.` };
      }
      setConnecting(name);
      try {
        // Only asks the wallet to share its public address. No signature is requested.
        const res = await provider.connect();
        const address = keyToString(provider.publicKey) ?? keyToString((res as { publicKey?: unknown } | null)?.publicKey);
        if (!address) return { ok: false, message: `${name} didn't share an address.` };
        update({ wallet: name, address });
        return { ok: true };
      } catch {
        return { ok: false, message: `Connection to ${name} was cancelled.` };
      } finally {
        setConnecting(null);
      }
    },
    [update],
  );

  const disconnect = useCallback(async () => {
    const provider = connection ? getProvider(connection.wallet) : null;
    setConnection(null);
    try {
      await provider?.disconnect();
    } catch {
      // Already disconnected on the wallet side; nothing to do.
    }
  }, [connection]);

  return { connection, connecting, connect, disconnect };
}

const noop = () => () => {};
/** Which wallets are installed in this browser. Empty during server rendering. */
export function useInstalledWallets(): Record<WalletName, boolean> {
  const phantom = useSyncExternalStore(noop, () => getProvider("Phantom") !== null, () => false);
  const solflare = useSyncExternalStore(noop, () => getProvider("Solflare") !== null, () => false);
  return { Phantom: phantom, Solflare: solflare };
}

export function WalletIcon({ name, className = "h-5 w-5" }: { name: WalletName; className?: string }) {
  // Simple neutral marks (not the brands' logos): a coloured tile with the initial.
  const bg = name === "Phantom" ? "#ab9ff2" : "#fc7227";
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-md text-[0.65rem] font-bold text-white ${className}`}
      style={{ background: bg }}
    >
      {name[0]}
    </span>
  );
}

/** Two buttons: Connect Phantom, Connect Solflare. Shows a short message if it fails. */
export function ConnectButtons({
  onConnect,
  connecting,
  dark = false,
}: {
  onConnect: (name: WalletName) => Promise<ConnectResult>;
  connecting: WalletName | null;
  dark?: boolean;
}) {
  const installed = useInstalledWallets();
  const mobile = useSyncExternalStore(noop, isMobile, () => false);
  const [message, setMessage] = useState<string | null>(null);

  async function click(name: WalletName) {
    setMessage(null);
    const res = await onConnect(name);
    if (!res.ok && "message" in res) setMessage(res.message);
  }

  return (
    <div>
      <div className="flex flex-col gap-2 sm:flex-row">
        {WALLETS.map((name) => (
          <button
            key={name}
            type="button"
            onClick={() => click(name)}
            disabled={connecting !== null}
            className={`flex flex-1 items-center justify-center gap-2 rounded-full border px-4 py-3 text-sm font-semibold transition active:scale-[0.99] disabled:opacity-60 ${
              dark ? "border-paper/30 text-paper hover:border-paper" : "border-line-strong bg-surface/70 text-ink hover:border-brass/70"
            }`}
          >
            <WalletIcon name={name} />
            {connecting === name ? `Waiting for ${name}…` : `Connect ${name}`}
            {!installed[name] && !mobile && connecting !== name && (
              <span className={`text-xs font-normal ${dark ? "text-paper/60" : "text-ink-3"}`}>· not detected</span>
            )}
          </button>
        ))}
      </div>
      {message && (
        <p role="alert" className={`mt-2 text-sm ${dark ? "text-paper/80" : "text-down"}`}>
          {message}
        </p>
      )}
    </div>
  );
}
