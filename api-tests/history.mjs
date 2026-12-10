// Feature 2 prep: read-only historical price tests (CoinGecko Demo) + Helius transfers.
// Usage (from project root):  node api-tests/history.mjs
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
function scrub(str) {
  let out = String(str);
  for (const s of SECRETS) out = out.split(s).join('REDACTED');
  return out.replace(/(api[-_]?key=)[^&\s"]+/gi, '$1REDACTED');
}

const WALLET = 'DJqDAuW1kAwU9gV6onVNGqh3fyVGoTdZJz8hHQ7XLEdG';
const JUP = 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN';
const OGRE_FALLBACK = 'HJhSqxpjxNREbJhzx8qerRLRpcAeBngceXQZb6TLbonk'; // seen in the wallet on 2026-12-10
const NATIVE_SOL_HELIUS = 'So11111111111111111111111111111111111111111';

const CG = 'https://api.coingecko.com/api/v3';
const cgHeaders = { accept: 'application/json', 'x-cg-demo-api-key': CG_KEY ?? '' };
const heHeaders = { accept: 'application/json', 'X-Api-Key': HELIUS_KEY ?? '' };

// ---------- helpers ----------
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const iso = (ms) => (Number.isFinite(ms) ? new Date(ms).toISOString().replace('T', ' ').slice(0, 16) + 'Z' : 'n/a');
const days = (ms) => (ms / 86_400_000).toFixed(1);
const truncate = (v, n = 400) => {
  const s = typeof v === 'string' ? v : JSON.stringify(v);
  return s && s.length > n ? s.slice(0, n) + ' …' : s;
};

let seq = 0;
/** Fetch JSON, save the raw response (with the URL redacted), never throw. */
async function call(name, url, headers) {
  const started = Date.now();
  let status = 0, body = null, error = null;
  try {
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(30_000) });
    status = res.status;
    const text = await res.text();
    try { body = JSON.parse(text); } catch { body = { _nonJsonBody: text.slice(0, 5000) }; }
  } catch (e) {
    error = scrub(e?.cause?.code ?? e?.name ?? String(e));
  }
  const ms = Date.now() - started;
  seq += 1;
  const file = `h${String(seq).padStart(2, '0')}_${name}.json`;
  writeFileSync(
    join(RESULTS, file),
    scrub(JSON.stringify({ name, url: scrub(url), status, durationMs: ms, fetchedAt: new Date().toISOString(), error, response: body }, null, 2)),
  );
  return { status, body, error, ms, ok: !error && status >= 200 && status < 300 };
}

function errMsg(r) {
  if (r.error) return `network error: ${r.error}`;
  const b = r.body;
  return truncate(b?.status?.error_message ?? b?.error?.message ?? b?.error ?? b?.errors ?? b, 200);
}

const rows = [];
function report(id, test, r, coverage, notes) {
  rows.push({ '#': id, test, status: r.status || 'n/a', result: r.ok && !notes.fail ? 'PASS' : 'FAIL', 'data goes back to': coverage, notes: notes.text });
  console.log(scrub(`\n=== [${id}] ${test}  →  HTTP ${r.status || 'n/a'} in ${r.ms}ms`));
  console.log(scrub(`coverage: ${coverage}`));
  if (notes.detail) for (const line of notes.detail) console.log(scrub(`  ${line}`));
  if (notes.text) console.log(scrub(`notes: ${notes.text}`));
}

// ---------- 1. coin history (single day snapshot) ----------
{
  const date = '01-12-2026';
  const r = await call('cg_solana_history', `${CG}/coins/solana/history?date=${date}&localization=false`, cgHeaders);
  const md = r.body?.market_data;
  const price = md?.current_price?.usd;
  const missing = [];
  if (!md) missing.push('market_data missing');
  else {
    if (price == null) missing.push('usd price missing');
    if (md.market_cap?.usd == null) missing.push('usd market cap missing');
    if (md.total_volume?.usd == null) missing.push('usd volume missing');
  }
  report(1, `coins/solana/history ${date}`, r, r.ok ? `snapshot for ${date} (00:00 UTC)` : '-', {
    fail: !r.ok || price == null,
    text: r.ok ? (missing.join('; ') || `SOL = $${price} on ${date}`) : errMsg(r),
    detail: r.ok ? [`top-level fields: ${Object.keys(r.body ?? {}).join(', ')}`] : [],
  });
}
await sleep(1500);

// ---------- 2. market_chart/range, last 7 days ----------
{
  const to = Math.floor(Date.now() / 1000);
  const from = to - 7 * 86_400;
  const r = await call('cg_solana_market_chart_range_7d', `${CG}/coins/solana/market_chart/range?vs_currency=usd&from=${from}&to=${to}`, cgHeaders);
  const prices = Array.isArray(r.body?.prices) ? r.body.prices : [];
  let coverage = '-', text = r.ok ? '' : errMsg(r), detail = [];
  if (prices.length) {
    const first = prices[0][0], last = prices.at(-1)[0];
    const gaps = prices.slice(1).map((p, i) => p[0] - prices[i][0]);
    const medianGapMin = gaps.length ? [...gaps].sort((a, b) => a - b)[Math.floor(gaps.length / 2)] / 60_000 : 0;
    const maxGapMin = gaps.length ? Math.max(...gaps) / 60_000 : 0;
    coverage = `${iso(first)} (${days(Date.now() - first)} days)`;
    const nulls = prices.filter((p) => p[1] == null).length;
    text = `${prices.length} points, ~${Math.round(medianGapMin)} min apart (largest gap ${Math.round(maxGapMin)} min)` + (nulls ? `; ${nulls} null prices` : '');
    detail = [
      `fields: ${Object.keys(r.body).join(', ')} (each [unix_ms, value])`,
      `first: ${iso(first)} $${prices[0][1]}   last: ${iso(last)} $${prices.at(-1)[1]}`,
      `requested from ${iso(from * 1000)} to ${iso(to * 1000)}`,
    ];
  }
  report(2, 'coins/solana/market_chart/range 7d', r, coverage, { fail: !prices.length, text, detail });
}
await sleep(1500);

// ---------- 3 & 4. onchain pool OHLCV ----------
async function poolOhlcv(id, label, mint) {
  const pools = await call(`cg_onchain_pools_${label}`, `${CG}/onchain/networks/solana/tokens/${mint}/pools`, cgHeaders);
  const list = Array.isArray(pools.body?.data) ? pools.body.data : [];
  if (!pools.ok || !list.length) {
    report(`${id}a`, `${label} pools`, pools, '-', { fail: true, text: pools.ok ? 'no pools returned' : errMsg(pools) });
    return;
  }
  // "Top pool" = highest liquidity (reserve_in_usd).
  const reserve = (p) => Number(p?.attributes?.reserve_in_usd ?? 0);
  const top = [...list].sort((a, b) => reserve(b) - reserve(a))[0];
  const poolAddr = top.attributes?.address;
  report(`${id}a`, `${label} pools`, pools, '-', {
    text: `${list.length} pools; top by liquidity: ${top.attributes?.name} (${top.relationships?.dex?.data?.id ?? '?'}) reserve $${Math.round(reserve(top)).toLocaleString('en-US')}, 24h vol $${Math.round(Number(top.attributes?.volume_usd?.h24 ?? 0)).toLocaleString('en-US')}`,
    detail: [
      `pool: ${poolAddr}`,
      `list order matches liquidity order: ${list[0]?.attributes?.address === poolAddr}`,
      `pool price fields: base_token_price_usd=${top.attributes?.base_token_price_usd}, quote_token_price_usd=${top.attributes?.quote_token_price_usd}`,
    ],
  });
  await sleep(1500);

  // token=<mint> asks for OHLCV of our token even if it is the pool's quote side.
  const r = await call(`cg_onchain_ohlcv_day_${label}`, `${CG}/onchain/networks/solana/pools/${poolAddr}/ohlcv/day?token=${mint}`, cgHeaders);
  const ohlcv = Array.isArray(r.body?.data?.attributes?.ohlcv_list) ? r.body.data.attributes.ohlcv_list : [];
  let coverage = '-', text = r.ok ? '' : errMsg(r), detail = [];
  if (ohlcv.length) {
    // Rows are [unix_seconds, open, high, low, close, volume], newest first.
    const ts = ohlcv.map((c) => c[0] * 1000).sort((a, b) => a - b);
    const oldest = ts[0], newest = ts.at(-1);
    const expectedDays = Math.round((newest - oldest) / 86_400_000) + 1;
    const missingDays = expectedDays - ts.length;
    const zeroVol = ohlcv.filter((c) => !Number(c[5])).length;
    const nulls = ohlcv.filter((c) => c.some((v) => v == null)).length;
    coverage = `${iso(oldest).slice(0, 10)} (${days(Date.now() - oldest)} days)`;
    const parts = [`${ohlcv.length} daily candles`];
    if (missingDays > 0) parts.push(`${missingDays} days missing in range`);
    if (zeroVol) parts.push(`${zeroVol} zero-volume days`);
    if (nulls) parts.push(`${nulls} candles with nulls`);
    text = parts.join('; ');
    const meta = r.body?.meta;
    detail = [
      `meta: base=${meta?.base?.symbol} quote=${meta?.quote?.symbol}`,
      `newest candle: ${iso(newest).slice(0, 10)}  close=$${ohlcv[0]?.[4]}`,
      `oldest candle: ${iso(oldest).slice(0, 10)}  close=$${ohlcv.at(-1)?.[4]}`,
      `order: ${ohlcv[0][0] > ohlcv.at(-1)[0] ? 'newest first' : 'oldest first'}; values are ${typeof ohlcv[0][4]}`,
    ];
  }
  report(`${id}b`, `${label} pool OHLCV day`, r, coverage, { fail: !ohlcv.length, text, detail });
  await sleep(1500);
}

await poolOhlcv(3, 'JUP', JUP);

// Find OGRE's mint from the wallet's current balances (fallback to the mint seen earlier).
let ogreMint = OGRE_FALLBACK;
{
  const r = await call('helius_balances_for_ogre', `https://api.helius.xyz/v1/wallet/${WALLET}/balances`, heHeaders);
  const found = r.body?.balances?.find((b) => String(b?.symbol).toUpperCase() === 'OGRE');
  if (found?.mint) ogreMint = found.mint;
  console.log(scrub(`\nOGRE mint: ${ogreMint} (${found ? 'from wallet balances' : 'fallback: not found in current balances'})`));
}
await poolOhlcv(4, 'OGRE', ogreMint);

// ---------- 5. Helius transfers: incoming SOL ----------
{
  const r = await call('helius_transfers_20', `https://api.helius.xyz/v1/wallet/${WALLET}/transfers?limit=20`, heHeaders);
  const items = Array.isArray(r.body?.data) ? r.body.data : [];
  const isSol = (t) => t?.mint === NATIVE_SOL_HELIUS || (t?.symbol === 'SOL' && !t?.mint);
  const incoming = items.filter((t) => t?.direction === 'in' && isSol(t));
  const sorted = items.map((t) => t.timestamp * 1000).sort((a, b) => a - b);
  const coverage = sorted.length ? `${iso(sorted[0])} (${days(Date.now() - sorted[0])} days)` : '-';
  const detail = incoming.map((t) => `IN  ${iso(t.timestamp * 1000)}  ${t.amount} SOL  from ${t.counterparty}  sig ${String(t.signature).slice(0, 16)}…`);
  if (r.body?.pagination?.hasMore) detail.push('pagination.hasMore = true (older transfers exist beyond these 20)');
  report(5, 'Helius transfers (last 20)', r, coverage, {
    fail: !r.ok,
    text: r.ok ? `${items.length} rows; ${incoming.length} incoming SOL` + (incoming.length ? ` (latest ${iso(Math.max(...incoming.map((t) => t.timestamp * 1000)))})` : ' in this page') : errMsg(r),
    detail,
  });
}

console.log('\n=== SUMMARY');
console.table(rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, typeof v === 'string' ? scrub(truncate(v, 90)) : v]))));
console.log(`Raw responses saved in ${RESULTS} (files h01_… onwards)`);
