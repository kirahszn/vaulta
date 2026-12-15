# Vaulta

See what a Solana wallet holds, what moved, and what it was worth then vs now.

**Live:** https://vaulta-rust.vercel.app (click "Try a demo wallet" to try it without your own address)

## What it does

Connect Phantom or Solflare, or paste any Solana wallet address. It's read-only: connecting only shares your public address, and Vaulta never asks you to sign anything.

- **Activity:** every incoming and outgoing transfer, grouped by day and written in plain English ("Received SOL", "Sent USDC", "Swapped SOL for USDC"). Each amount shows its USD value **on the day it happened** next to its value **today**, with the percent change. Transactions that used a known app (Jupiter, Raydium, Orca, Meteora, Pump.fun and others) get a label read from their program IDs; others are marked "Unknown app". Tap a transaction for the exact time, addresses, the network fee and who paid it, and links to Solana Explorer and Solscan.
- **Holdings:** current SOL and token balances with price and USD value, the wallet total, and a bar showing how the value is split.
- **Monthly:** pick a month and get one plain-English line, such as "In June you received $0.78 and sent $1.49 across 3 transactions." Below it are money in, money out, network fees this wallet paid, light insights (transaction types, most used assets, apps used), and a per-token table of what was received, sent, and the net change.

On a computer all three sit on one screen, with Activity as the main column. On a phone they are tabs, Activity first.

Swaps are not labelled by the data provider, so Vaulta detects them: a transaction where exactly one token leaves the wallet and a different token arrives is shown as a swap. Transactions that move more tokens than that show as "Sent and received" with every amount listed.

Missing data is never shown as $0. If a price isn't available, the app says "Value unavailable"; if a transfer is unclear, it's labelled "Unknown".

## How the data APIs are used

All API calls happen on the server (Next.js route handlers). Keys never reach the browser.

### Helius: wallet data

| What | Endpoint |
|---|---|
| Current balances | `GET /v1/wallet/{address}/balances` |
| Transfer history (paged) | `GET /v1/wallet/{address}/transfers` |

### CoinGecko: prices and token data

| Use | Endpoint | Where it shows |
|---|---|---|
| **Current prices** | `/onchain/simple/networks/solana/token_price/{addresses}` | Holdings values, Activity "worth now" |
| **Historical SOL prices** | `/coins/solana/market_chart/range` (daily points for past days, intraday for today) | SOL "worth then" |
| **Pool price data for tokens** | `/onchain/networks/solana/tokens/{mint}/pools` picks the token's most liquid pool, then `/onchain/networks/solana/pools/{pool}/ohlcv/day` gives daily candles | Token "worth then", Monthly totals |
| **Token symbols** | `/onchain/networks/solana/tokens/multi/{addresses}` | Fills in names Helius leaves blank (e.g. USDC in some transfers) |

Pricing rules:

- A transfer is valued at the closing price of **its own UTC day**. Transfers made today use the latest price so far.
- If that day has no price, the value is unavailable. The app never uses an older day's price instead.
- Daily prices and token symbols are cached in memory to save API calls.
- The app uses the Pro API when a Pro key is set, and the Demo API otherwise.

## Run it locally

Requires Node.js 20.9 or newer.

```bash
npm install
```

Create `.env.local` in the project root:

```
HELIUS_API_KEY=
COINGECKO_DEMO_API_KEY=
# optional; used instead of the Demo key when set
COINGECKO_PRO_API_KEY=
```

Then:

```bash
npm run dev     # http://localhost:3000
npm test        # unit tests (Vitest)
```

## Known limits

- **History:** Monthly covers the current month and the 6 before it. CoinGecko's daily token data only reaches back about 6 months, so older transfers may show "Value unavailable".
- **Swap detection is a simple rule:** only a transaction where one token leaves (possibly in several parts, such as a small platform fee) and a different one arrives is labelled a swap. Anything more complex shows as "Sent and received". No profit or loss is calculated.
- **Network fees** come from each transaction itself (Solana RPC `getTransaction` via Helius) and are shown in SOL, never mixed into money in/out. If a lookup fails the fee shows "Not available". Monthly reads fees for up to 60 transactions per month and says so when it couldn't read them all.
- **Very busy wallets:** a summary loads up to 200 recent transactions. If the month reaches further back than that, the summary says it's incomplete.
- **Tokens without a liquid pool** on CoinGecko have no price.
