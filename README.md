<div align="center">

# Vaulta

### Your Solana wallet, explained in dollars.

Vaulta turns any Solana address into a plain-English statement: what it holds, every transfer valued **on the day it happened** and **today**, and a one-sentence summary for each month.

**[Open the live app →](https://vaulta-rust.vercel.app)** &nbsp;·&nbsp; [Watch the demo](#demo-video) &nbsp;·&nbsp; [How CoinGecko is used](#how-coingecko-powers-vaulta) &nbsp;·&nbsp; [Run it locally](#run-it-locally)

Built for the **Long Tail hackathon: CoinGecko API × Solana** (Consumer Applications track).

</div>

---

## Demo video

<!-- YOUTUBE LINK: when the YouTube version is up, add it on the next line, e.g.  ▶ **[Watch on YouTube](https://youtu.be/...)** -->

[![Watch the Vaulta demo (1:15)](docs/screenshots/video-poster.jpg)](https://github.com/kirahszn/vaulta/raw/main/docs/vaulta-demo.mp4)

Click the image to play the 75-second walkthrough, or [download the video (MP4, 5 MB)](https://github.com/kirahszn/vaulta/raw/main/docs/vaulta-demo.mp4).

---

## The problem

A Solana wallet is easy to open and hard to understand. Explorers show long lists of signatures, token mints and lamports. They don't answer the questions normal people actually ask:

- *What do I own, in dollars?*
- *What did I send and receive this month?*
- *Was that $50 I received worth more or less now?*
- *How much have I paid in network fees?*

Portfolio trackers mostly show today's value. Vaulta's focus is **history**: every transfer is priced at the moment it happened, using CoinGecko's historical data, and shown next to what the same amount is worth now.

## Try it in 10 seconds

1. Open **https://vaulta-rust.vercel.app**
2. Click **"Try it with the demo wallet"**, paste any Solana address, or connect Phantom / Solflare (read-only).
3. Read the statement. No sign-up, no signing, nothing to install.

---

## Screenshots

> Screenshots use sample data so no real wallet is exposed. The live app shows real on-chain data.

**Landing page**

![Vaulta landing page](docs/screenshots/landing.png)

**Wallet statement (desktop):** Activity is the main column; Holdings and Monthly sit beside it.

![Vaulta wallet statement on desktop](docs/screenshots/wallet-desktop.png)

<table>
<tr>
<td width="50%" valign="top"><b>Activity</b><br/>Plain-English rows, "worth then → worth now", app tags.<br/><br/><img src="docs/screenshots/activity.png" alt="Activity"/></td>
<td width="50%" valign="top"><b>Holdings</b><br/>Balances in USD with a split bar.<br/><br/><img src="docs/screenshots/holdings.png" alt="Holdings"/><br/><br/><b>Monthly</b><br/>One sentence per month, fees, insights.<br/><br/><img src="docs/screenshots/monthly.png" alt="Monthly summary"/></td>
</tr>
</table>

<details>
<summary><b>On a phone</b> (tabs, Activity first)</summary>
<br/>
<img src="docs/screenshots/wallet-phone.png" alt="Vaulta on a phone" width="360"/>
</details>

---

## Features

### Connect or paste, always read-only
- Connect **Phantom** or **Solflare**, or paste any Solana wallet address.
- Connecting only shares the public address. Vaulta never asks you to sign a message or a transaction, and never holds keys.
- A **demo wallet** button lets anyone try it without a wallet.

### Activity: what moved, and what it was worth
- Every incoming and outgoing transfer, grouped by day and written as a sentence: *"Received SOL"*, *"Sent USDC"*, *"Swapped SOL for USDC"*.
- Each amount shows its **USD value on the day it happened → its value today**, with the percent change.
- **App tags** (Jupiter, Raydium, Orca, Meteora, Pump.fun, Marinade, Kamino, Drift) read from the program IDs each transaction called. Anything else is labelled **"Unknown app"**, never guessed.
- **Swap detection:** a transaction where one token leaves the wallet and a different token arrives is shown as a swap.
- Tap a transaction for the exact time, the addresses, the **network fee and who paid it**, and links to **Solana Explorer** and **Solscan**.

### Holdings: what the wallet owns now
- SOL and token balances with current price and USD value.
- The wallet total and a bar showing how the value is split between assets.

### Monthly: one plain sentence per month
- Pick the current month or any of the 6 before it and get a line like *"In December this wallet received $12.33 and sent $6.43 across 4 transactions."*
- Money in, money out, transaction count, and **network fees paid** (in SOL, kept separate from money in/out).
- Light insights: transaction types, most-used assets, apps used.
- A per-token table: received, sent and net change.

### Honest by design
- Missing data is never shown as $0. No price means **"Value unavailable"**; an unclear transfer is **"Unknown"**.
- The landing page illustration is clearly marked as sample data.

---

## How CoinGecko powers Vaulta

CoinGecko is the **pricing and token-data engine** of the app. Every dollar figure in Vaulta comes from it.

| What Vaulta shows | CoinGecko endpoint |
|---|---|
| **Current prices** for Holdings values and "worth now" | `GET /onchain/simple/networks/solana/token_price/{addresses}` |
| **Historical SOL price** for SOL "worth then" | `GET /coins/solana/market_chart/range` |
| **Most liquid pool** for a token (to price it historically) | `GET /onchain/networks/solana/tokens/{mint}/pools` |
| **Daily token prices** (OHLCV candles) for token "worth then" and Monthly totals | `GET /onchain/networks/solana/pools/{pool}/ohlcv/day` |
| **Token symbols** the wallet data leaves blank | `GET /onchain/networks/solana/tokens/multi/{addresses}` |

**Pricing rules**
- A transfer is valued at the closing price of **its own UTC day**. Transfers made today use the latest price so far.
- If that day has no price, the value is shown as unavailable. Vaulta never substitutes an older day's price.
- Daily prices and token symbols are cached in memory to save API calls.
- The app uses the CoinGecko **Demo API** by default, and the **Pro API** automatically when a Pro key is set.

### Helius: wallet data (supplement)

CoinGecko's wallet endpoints aren't available on the Demo plan, so wallet data comes from Helius:

| What | Endpoint |
|---|---|
| Current balances | `GET /v1/wallet/{address}/balances` |
| Transfer history (paged) | `GET /v1/wallet/{address}/transfers` |
| Network fee and programs used per transaction | Solana RPC `getTransaction` (served by Helius) |

Each provider sits behind its own module in `lib/providers/`, so either can be swapped later.

---

## Architecture

```
Browser (Next.js pages, no API keys)
   │
   ▼
Next.js API routes (server only)
   ├── /api/portfolio  → Helius balances + CoinGecko current prices
   ├── /api/activity   → Helius transfers + RPC details + CoinGecko historical & current prices
   └── /api/summary    → one month of activity, totals, fees, insights
   │
   ▼
lib/providers/  coingecko.ts · helius.ts · solana-rpc.ts
```

- **All API calls run on the server.** Keys live in environment variables and never reach the browser.
- Wallet connection uses the wallet's injected provider to read the public key only.
- Business logic (swap detection, app tags, pricing by day, monthly totals) lives in `lib/` and is covered by unit tests.

---

## Run it locally

You need **Node.js 20.9 or newer**, a free [CoinGecko Demo API key](https://www.coingecko.com/en/api) and a free [Helius API key](https://www.helius.dev/).

```bash
git clone https://github.com/kirahszn/vaulta.git
cd vaulta
npm install
```

Create a file named `.env.local` in the project folder (it is git-ignored, never commit it):

```
COINGECKO_DEMO_API_KEY=your-coingecko-demo-key
HELIUS_API_KEY=your-helius-key
# Optional: used instead of the Demo key when set
COINGECKO_PRO_API_KEY=
```

Start the app:

```bash
npm run dev       # open http://localhost:3000
```

Run the tests:

```bash
npm test          # 84 unit tests (Vitest)
```

---

## Known limits

- **History window:** Monthly covers the current month and the 6 before it. CoinGecko's daily token candles reach back about 6 months, so older transfers may show "Value unavailable".
- **Swap detection is a rule, not a label from the data provider:** only a transaction where one token leaves (possibly in several parts, such as a small platform fee) and a different one arrives is a swap. More complex transactions show as "Sent and received" with every amount listed. No profit or loss is calculated.
- **Network fees** are read from each transaction and shown in SOL. If a lookup fails the fee says "Not available". Monthly reads fees for up to 60 transactions per month and says so when it couldn't read them all.
- **Very busy wallets:** a monthly summary reads up to 200 recent transfer records (10 pages of 20) and says when the month is incomplete.
- **Unpriced tokens:** tokens without a liquid pool on CoinGecko have no price and are shown as such, not as $0.
- **App tags** cover a short list of well-known programs; everything else is "Unknown app".

---

## Tech stack

- **Next.js 16** (App Router, route handlers) + **React 19** + **TypeScript**
- **Tailwind CSS 4**
- **Vitest** for unit tests
- Only two runtime dependencies beyond Next/React: `bs58` and `server-only`
- Deployed on **Vercel**

## Credits

- Prices and token data: **[CoinGecko API](https://www.coingecko.com/en/api)**
- Wallet data and RPC: **[Helius](https://www.helius.dev/)**
- Before/after photos on the landing page: **Francis Ledger** on **[Unsplash](https://unsplash.com/)**

## Hackathon

Submitted to **Long Tail: CoinGecko API × Solana** on Superteam Earn, Consumer Applications track.
Thanks to the CoinGecko and Superteam teams for running it.
