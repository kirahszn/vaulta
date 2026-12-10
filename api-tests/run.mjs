// Read-only API smoke tests for CoinGecko Demo + Helius.
// Usage (from project root):  node api-tests/run.mjs
// No npm packages. Keys are loaded from .env.local and never printed or saved.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');
const RESULTS = join(HERE, 'results');
mkdirSync(RESULTS, { recursive: true });

process.loadEnvFile(join(ROOT, '.env.local'));
const CG_KEY = process.env.COINGECKO_DEMO_API_KEY;
const HELIUS_KEY = process.env.HELIUS_API_KEY;
if (!CG_KEY) console.warn('WARN: COINGECKO_DEMO_API_KEY not set');
if (!HELIUS_KEY) console.warn('WARN: HELIUS_API_KEY not set');

const SECRETS = [CG_KEY, HELIUS_KEY].filter((s) => s && s.length >= 6);

// Remove any secret value from any string (URLs, bodies, error messages).
function scrub(str) {
  let out = String(str);
  for (const s of SECRETS) out = out.split(s).join('REDACTED');
  return out.replace(/(api[-_]?key=)[^&\s"]+/gi, '$1REDACTED');
}

const WALLET = 'DJqDAuW1kAwU9gV6onVNGqh3fyVGoTdZJz8hHQ7XLEdG';
const WSOL = 'So11111111111111111111111111111111111111112';
const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const JUP = 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN';
const TOKENS = [WSOL, USDC, JUP];
const TOKENS_CSV = TOKENS.join(',');

const CG = 'https://api.coingecko.com/api/v3';
const cgHeaders = { accept: 'application/json', 'x-cg-demo-api-key': CG_KEY ?? '' };
const heHeaders = { accept: 'application/json', 'X-Api-Key': HELIUS_KEY ?? '' };

const tests = [
  { id: 1, name: 'cg_ping', url: `${CG}/ping`, headers: cgHeaders },
  { id: 2, name: 'cg_simple_price', url: `${CG}/simple/price?ids=solana&vs_currencies=usd`, headers: cgHeaders },
  { id: 3, name: 'cg_onchain_token_price', url: `${CG}/onchain/simple/networks/solana/token_price/${TOKENS_CSV}`, headers: cgHeaders },
  { id: 4, name: 'cg_onchain_tokens_multi', url: `${CG}/onchain/networks/solana/tokens/multi/${TOKENS_CSV}`, headers: cgHeaders },
  { id: 5, name: 'cg_onchain_wallet_balances', url: `${CG}/onchain/wallets/${WALLET}/balances?networks=solana`, headers: cgHeaders, expectFail: true },
  {
    id: 6, name: 'helius_rpc_getBalance', method: 'POST',
    url: `https://mainnet.helius-rpc.com/?api-key=${HELIUS_KEY}`,
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: { jsonrpc: '2.0', id: 1, method: 'getBalance', params: [WALLET] },
  },
  { id: 7, name: 'helius_wallet_balances', url: `https://api.helius.xyz/v1/wallet/${WALLET}/balances`, headers: heHeaders },
  { id: 8, name: 'helius_wallet_transfers', url: `https://api.helius.xyz/v1/wallet/${WALLET}/transfers?limit=20`, headers: heHeaders },
  { id: 9, name: 'helius_wallet_history', url: `https://api.helius.xyz/v1/wallet/${WALLET}/history?limit=20`, headers: heHeaders },
];

// ---------- helpers ----------
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);

// Find the "main" list of items in a response: top-level array, or first array found up to 2 levels deep.
function findItems(body) {
  if (Array.isArray(body)) return { path: '(root)', items: body };
  if (!isObj(body)) return null;
  for (const [k, v] of Object.entries(body)) if (Array.isArray(v) && v.length) return { path: k, items: v };
  for (const [k, v] of Object.entries(body)) {
    if (isObj(v)) for (const [k2, v2] of Object.entries(v)) if (Array.isArray(v2) && v2.length) return { path: `${k}.${k2}`, items: v2 };
  }
  for (const [k, v] of Object.entries(body)) if (Array.isArray(v)) return { path: k, items: v };
  return null;
}

// Collect dotted paths whose value is null, across an object/array (bounded).
function nullPaths(obj, prefix = '', out = new Set(), depth = 0) {
  if (depth > 6 || out.size > 60) return out;
  if (obj === null) { out.add(prefix || '(root)'); return out; }
  if (Array.isArray(obj)) { obj.forEach((v) => nullPaths(v, `${prefix}[]`, out, depth + 1)); return out; }
  if (isObj(obj)) for (const [k, v] of Object.entries(obj)) nullPaths(v, prefix ? `${prefix}.${k}` : k, out, depth + 1);
  return out;
}

function truncate(v, n = 600) {
  const s = JSON.stringify(v);
  return s && s.length > n ? s.slice(0, n) + ' …(truncated)' : s;
}

const PRICE_KEYS = /price|usd|value/i;
function walk(obj, fn, depth = 0) {
  if (depth > 6 || obj === null || typeof obj !== 'object') return;
  for (const [k, v] of Object.entries(obj)) { fn(k, v, obj); walk(v, fn, depth + 1); }
}

// ---------- per-test "surprise" analysis ----------
function analyze(t, status, body) {
  const notes = [];
  const nulls = [...nullPaths(body)];
  if (nulls.length) notes.push(`null fields: ${nulls.slice(0, 15).join(', ')}${nulls.length > 15 ? ` (+${nulls.length - 15} more)` : ''}`);

  if (t.id === 3 && isObj(body?.data?.attributes?.token_prices)) {
    const tp = body.data.attributes.token_prices;
    const lower = Object.fromEntries(Object.entries(tp).map(([k, v]) => [k.toLowerCase(), v]));
    const missing = TOKENS.filter((a) => lower[a.toLowerCase()] == null);
    notes.push(missing.length ? `missing prices for: ${missing.join(', ')}` : 'all 3 tokens priced');
    if (Object.keys(tp).some((k) => !TOKENS.includes(k))) notes.push('token_prices keys are not in original case (lowercased?)');
    notes.push(`prices are ${typeof Object.values(tp)[0]} values`);
  }
  if (t.id === 4 && Array.isArray(body?.data)) {
    const got = body.data.map((d) => d?.attributes?.address);
    const missing = TOKENS.filter((a) => !got.includes(a));
    if (missing.length) notes.push(`tokens missing from response: ${missing.join(', ')}`);
    const noPrice = body.data.filter((d) => d?.attributes?.price_usd == null).map((d) => d?.attributes?.symbol);
    if (noPrice.length) notes.push(`no price_usd for: ${noPrice.join(', ')}`);
    notes.push(`price_usd type: ${typeof body.data[0]?.attributes?.price_usd}`);
  }
  if (t.id === 5) {
    const msg = body?.error ?? body?.status?.error_message ?? body?.message ?? body?.errors ?? body;
    notes.push(`error message: ${truncate(msg, 300)}`);
  }
  if (t.id === 6 && body?.result) {
    const lamports = body.result.value;
    notes.push(`lamports=${lamports} => ${lamports / 1e9} SOL (slot ${body.result.context?.slot})`);
  }
  if (t.id === 7) {
    const f = findItems(body);
    if (f) {
      const hasSol = f.items.some((i) => JSON.stringify(i).includes(WSOL) || /^(SOL|wSOL)$/i.test(i?.symbol ?? '') || i?.native === true);
      notes.push(`native/wrapped SOL present in balances list: ${hasSol}`);
      const noPrice = f.items.filter((i) => !Object.keys(i ?? {}).some((k) => PRICE_KEYS.test(k) && i[k] != null));
      if (noPrice.length) notes.push(`${noPrice.length}/${f.items.length} items without any non-null price/usd/value field`);
    }
  }
  if (t.id === 8) {
    const f = findItems(body);
    if (f) {
      const s = JSON.stringify(f.items);
      const solLike = f.items.filter((i) => {
        const j = JSON.stringify(i);
        return j.includes(WSOL) || /"(symbol|token)":"SOL"/i.test(j) || /native/i.test(j) || i?.mint === null;
      });
      notes.push(`native SOL appears in transfers: ${solLike.length > 0} (${solLike.length}/${f.items.length} items look SOL/native; wSOL mint string present: ${s.includes(WSOL)})`);
      const types = new Set();
      walk(f.items, (k, v) => { if (/^(type|direction|kind|transferType)$/i.test(k) && typeof v === 'string') types.add(`${k}=${v}`); });
      if (types.size) notes.push(`type/direction values: ${[...types].join(', ')}`);
    }
  }
  if (t.id === 9) {
    const f = findItems(body);
    if (f) {
      const labels = new Map();
      walk(f.items, (k, v) => {
        if (/^(type|category|label|source|action|kind|transactionType)$/i.test(k) && typeof v === 'string') {
          const key = `${k}=${v}`; labels.set(key, (labels.get(key) ?? 0) + 1);
        }
      });
      notes.push(`label values: ${[...labels].map(([k, n]) => `${k} (${n})`).join(', ') || '(none found)'}`);
      const swapLike = f.items.filter((i) => /swap/i.test(JSON.stringify(i)));
      notes.push(`${swapLike.length}/${f.items.length} items mention "swap" anywhere`);
      if (swapLike[0]) notes.push(`first swap-like item: ${truncate(swapLike[0], 500)}`);
    }
  }
  if (t.expectFail) notes.push(status >= 400 ? 'failed as expected on Demo' : 'UNEXPECTED: did not fail');
  return notes;
}

// ---------- run ----------
const rows = [];
for (const t of tests) {
  const method = t.method ?? 'GET';
  const safeUrl = scrub(t.url);
  let status = 0, body = null, error = null, ms = 0;
  const started = Date.now();
  try {
    const res = await fetch(t.url, {
      method,
      headers: t.headers,
      body: t.body ? JSON.stringify(t.body) : undefined,
      signal: AbortSignal.timeout(30_000),
    });
    status = res.status;
    const text = await res.text();
    try { body = JSON.parse(text); } catch { body = { _nonJsonBody: text.slice(0, 5000) }; }
  } catch (e) {
    error = scrub(e?.cause?.message ?? e?.message ?? String(e));
  }
  ms = Date.now() - started;

  const ok = error ? false : t.expectFail ? status >= 400 : status >= 200 && status < 300 && !body?.error;
  const topFields = Array.isArray(body) ? [`(array, ${body.length} items)`] : isObj(body) ? Object.keys(body) : [];
  const f = findItems(body);
  const sample = f?.items?.[0] ?? (isObj(body?.data) ? body.data : body);
  const notes = error ? [`network error: ${error}`] : analyze(t, status, body);

  const record = {
    test: t.id, name: t.name, method, url: safeUrl, requestBody: t.body ?? null,
    status, pass: ok, durationMs: ms, fetchedAt: new Date().toISOString(), error, response: body,
  };
  writeFileSync(join(RESULTS, `${String(t.id).padStart(2, '0')}_${t.name}.json`), scrub(JSON.stringify(record, null, 2)));

  rows.push({ '#': t.id, test: t.name, status, result: ok ? 'PASS' : 'FAIL', ms, items: f ? `${f.path}: ${f.items.length}` : '-' });

  console.log(scrub(`\n=== [${t.id}] ${t.name} — ${method} ${safeUrl}`));
  console.log(scrub(`status: ${status || 'n/a'}  ${ok ? 'PASS' : 'FAIL'}${t.expectFail ? ' (expected failure)' : ''}  ${ms}ms`));
  console.log(scrub(`top-level fields: ${topFields.join(', ') || '(none)'}`));
  if (f) console.log(scrub(`item list: ${f.path} (${f.items.length} items)`));
  console.log(scrub(`sample: ${truncate(sample)}`));
  for (const n of notes) console.log(scrub(`note: ${n}`));
}

console.log('\n=== SUMMARY');
console.table(rows);
console.log(`Raw responses saved in ${RESULTS}`);
