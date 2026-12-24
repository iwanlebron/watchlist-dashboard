# Watchlist Dashboard

**English** | [简体中文](./README.zh-CN.md)

A unified, mobile-first PWA investment research dashboard combining **Overview Hub (market sentiment + standalone Fed rate & cycle board + 4-market daily turnover + 12-indicator quick reference)**, **Circle (`CRCL`)**, **Google (`GOOGL`)**, **Tencent (`0700.HK`)**, and **Portfolio (multi-currency assets & position health check)**.

- **Unified Design + Light/Dark Themes**: Automatically follows system appearance with a one-tap Dark/Light toggle in the header; consistent color-coded price changes and tabular monospace numerals.
- **Scoped Portfolio Protection**: Only the Portfolio (`我的`) tab and `/api/portfolio` require password authentication (fail-closed when `APP_ACCESS_PASSWORD` is unset, including local deployments). All other dashboards and APIs are publicly accessible.
- **Auto-Refresh + Instant SWR Caching**: Customizable refresh interval with countdown (automatically pauses on background tabs) and local SWR caching for zero blank screens on repeat visits.
- **Native-Like iPhone PWA**: Frosted-glass bottom Tab Bar with safe-area inset support and full-screen launch via Safari's "Add to Home Screen".
- **Zero-Ops Cloud Hosting**: Built on Vercel Serverless Functions + Vercel Blob + Vercel Schedules with automatic daily historical archiving—no self-hosted database or always-on server required.

---

## Core Modules

### 1. Overview Hub
- **Market Sentiment & 8-Tile Macro Strip**:
  - Live sync with the CNN Fear & Greed Index (US equities) and Alternative.me Crypto Fear & Greed Index.
  - 8 macro and cycle anchors: `10Y Treasury`, `VIX`, `DXY`, `BTC`, `S&P 500`, `Nasdaq 100`, `HYG (High Yield)`, and `3M T-Bill`.
- **Federal Reserve Rate & Monetary Policy Cycle (Standalone Section)**:
  - Live feed from the New York Fed for the official FOMC federal funds target range, Effective Federal Funds Rate (`EFFR`), and Secured Overnight Financing Rate (`SOFR`).
  - Automatically classifies the current **hiking / cutting cycle** (cumulative basis point moves, consecutive actions, effective date of the latest decision, and spread from cycle peak/trough).
  - Combines 30-day Fed Funds Futures (`ZQ=F`) implied rates with the `2Y` Treasury yield to gauge hawkish/dovish market pricing, featuring a step chart of all FOMC decisions from 2022 to present and transmission notes for `CRCL`, `GOOG`, and `0700.HK`.
- **Watchlist Snapshot**: Displays live prices, daily changes, and key metrics for `CRCL`, `GOOG`, and `0700.HK` at a glance—tap any card to open its deep-dive dashboard.
- **Market Turnover (China A-Shares / Hong Kong / US / Crypto)**:
  - **China A-Shares (`CN`)**: Combined Shanghai/Shenzhen/Beijing equity turnover (Eastmoney daily feed with Tencent fallback, in `CNY trillions`), ~260 trading days of history.
  - **Hong Kong (`HK`)**: HKEX main board market turnover (Eastmoney daily K-line with Tencent fallback, in `HKD 100M`), ~260 trading days of history.
  - **US Equities (`US`)**: Total US cash equities across exchanges and FINRA TRF (Cboe official historical daily CSV, in `USD 100M`), ~260 trading days of history.
  - **Crypto (`CR`)**: Global 24H crypto market turnover (CoinPaprika primary, with fallback chain CoinLore / Alternative.me / CoinGecko, in `USD 100M`), archived daily to build a persistent historical series.
  - **Detailed History Modal**: Tap "History" on any card to open a wide modal with **4-market quick switching**, **range filters** (`7D` / `30D` / `90D` / `1Y` / `All`), **4-metric summary KPIs** (average, peak, trough, percentile rank & volume expansion/contraction signal), an **interactive Recharts bar chart with average reference line**, and a daily breakdown table sortable by latest date or turnover descending.
  - **Unattended Daily Archiving**: Vercel Schedules (`turnover-daily-sync`) invokes the private function `api/turnover-sync` three times daily at **`08:30` / `16:30` / `23:30` CST (UTC+8)** to fetch and persist the latest data (up to 400 days retained).
- **Indicator Guide (12-Item 4×3 Grid)**:
  - Automatically highlights the current regime with actionable reference notes across: US Fear & Greed, Crypto Fear & Greed, 10Y Treasury Yield, VIX, DXY, BTC Daily Change, S&P 500 vs. MA200, Nasdaq 100 52W Drawdown, HYG vs. MA200, 10Y-3M Spread, **Hang Seng Index vs. MA200**, and **3M T-Bill Yield**.

### 2. Deep-Dive Stock Dashboards
- **Circle (`CRCL`)**: Live quotes, USDC circulating supply & reserve interest income sensitivity model, and core business KPI tracking.
- **Google (`GOOGL`)**: Financial breakdown, AI CapEx & valuation model, earnings countdown, and thesis/risk catalyst tracker (statuses and research notes auto-saved locally).
- **Tencent (`0700.HK`)**: HKEX live quotes, FX & Hang Seng Tech correlation, core fundamentals, and valuation analysis.

### 3. Portfolio
- Track multi-currency cash balances (`USD` / `CNY` / `HKD`) and stock positions with cloud persistence synced in real time across devices (Mac / iPhone).
- Automatic display currency conversion, P&L and allocation breakdown, and sentiment-aware position health checks.

---

## Backend API & Storage Architecture

- **Public Endpoints (6, no password required)**:
  - `/api/sentiment`: US/crypto sentiment + 9 macro cycle indicators (including `^HSI`, `^IRX`, etc.)
  - `/api/fed`: FOMC target rate range, `EFFR`/`SOFR`, automated hiking/cutting cycle classification, 2022–present decision history, and market-implied forward rates
  - `/api/turnover`: Aggregated daily turnover and history across CN / HK / US / Crypto (with 5-minute in-memory cache)
  - `/api/circle`, `/api/google`, `/api/tencent`: Live data endpoints for each deep-dive stock dashboard
- **Protected Portfolio Endpoints (2, password-protected & fail-closed)**:
  - `/api/auth`: Login verification, configuration status check, and lock/logout
  - `/api/portfolio`: Personal cash & holdings read/write + live mark-to-market valuation (disabled by default when `APP_ACCESS_PASSWORD` is not configured)
- **Private Scheduled Function (1)**:
  - `api/turnover-sync`: Triggered by `vercel.json` `schedules` (`schedule/v1beta` private trigger) with no public HTTP endpoint; archives market turnover history three times daily.
- **3-Tier Automatic Fallback Storage** (shared by portfolio and turnover history):
  1. **Upstash Redis / Vercel KV** (preferred when `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` or `KV_REST_API_*` are configured)
  2. **Vercel Blob Private Store** (enabled with `BLOB_READ_WRITE_TOKEN`, recommended default)
  3. **Local JSON File Fallback** (local dev only when no cloud store is configured; writes to `.local-*.json`, ignored by `.gitignore`)

---

## Environment Variables

Configure these in `.env.local` locally or under Vercel Project **Settings → Environment Variables**:

| Variable | Required | Description |
| :--- | :---: | :--- |
| `APP_ACCESS_PASSWORD` | Recommended | Access password for login and lock-screen protection |
| `APP_AUTH_SECRET` | Recommended | Session signing secret (32+ random characters recommended) |
| `BLOB_READ_WRITE_TOKEN` | Recommended | Vercel Blob private store token for cloud persistence of portfolio & turnover history |
| `UPSTASH_REDIS_REST_URL` | Optional | REST URL if using Upstash Redis for persistence |
| `UPSTASH_REDIS_REST_TOKEN` | Optional | REST token if using Upstash Redis for persistence |

---

## Local Development

```bash
npm install
npm run dev
```

Runs on `http://localhost:5180` by default (with all `/api/*` development middleware built in).

Available scripts:

```bash
npm run dev        # Start local dev server (Vite + API middleware)
npm run typecheck  # Run strict TypeScript type checking
npm run build      # Type-check and build production bundle (dist/)
npm run preview    # Preview production build locally (port 4180)
```

---

## Deploy to Vercel & Manage Schedules

### One-Command CLI Deploy

```bash
npx vercel login
npx vercel deploy --prod --yes
```

Once deployed, the CLI prints your production URL and automatically activates the `turnover-daily-sync` schedule declared in `vercel.json`.

### Useful Vercel Schedules Commands

```bash
# Check schedule status in production (verify turnover-daily-sync is Active)
npx vercel schedules list

# Inspect auto-archive execution history over the past 7 days
npx vercel schedules executions list turnover-daily-sync --since 7d

# Manually trigger a production archive run immediately
npx vercel schedules invoke turnover-daily-sync
```

> **Tip**: You can also import this GitHub repository in the Vercel Dashboard (select `Vite` as the framework) to enable automatic production deploys on `git push`.

---

## Add to iPhone Home Screen (Native-Like App Experience)

1. Open your deployed Vercel URL in **Safari** on iPhone.
2. Tap the **Share** button (square with an upward arrow) at the bottom center.
3. Scroll down and tap **"Add to Home Screen"** → tap **"Add"** in the top right.
4. Launch directly from the home screen icon for a full-screen experience without the address bar, complete with safe-area support and automatic Light/Dark theme switching.
