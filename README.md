# Dave Trading AI

A responsive market-analysis workspace built with Next.js, TypeScript, the official TradingView Lightweight Charts package and a server-only Twelve Data adapter.

## Run locally

1. Use Node.js 20+.
2. `npm install`
3. Copy `.env.example` to `.env.local` and set `TWELVE_DATA_API_KEY` on the server. Never prefix this key with `NEXT_PUBLIC_`.
4. `npm run dev`

Without a configured API key, quote cards and charts intentionally show explicit unavailable states; no market data is fabricated. Twelve Data symbol access, endpoints, quotas, and timeframes depend on the account plan. BTC/USD and forex formats are passed through to the provider; equity index symbols may require a plan-specific supported symbol such as `NDX`/`SPX` or a mapped exchange symbol.

## Deployment

Configure `TWELVE_DATA_API_KEY` as a server environment variable in the hosting project (for example, Vercel Project Settings → Environment Variables), then redeploy. `.env*` files are git-ignored. Never use secrets supplied in chat or source code; rotate any credentials that have been exposed and replace them with newly issued keys in the provider/hosting secret manager.

## Data/API architecture

- `src/lib/market-data.ts`: Twelve Data server adapter, OHLC normalization and EMA/SMA calculation entry points.
- `GET /api/market?symbol=BTC/USD`: quote route.
- `GET /api/market?mode=candles&symbol=BTC/USD&interval=1day`: historical candles; supported intervals are `1min`, `5min`, `15min`, `30min`, `1h`, `4h`, `1day`, and `1week`.
- `GET /api/market?mode=search&query=silver`: server-side Twelve Data symbol search.
- `GET /api/market?mode=quotes&symbols=EUR/USD,WTI/USD`: batched quote request (up to 12 symbols); index quote fallbacks are explicitly marked in the result.
- Provider errors and missing credentials return useful JSON errors; secrets stay server-side.

The dashboard quote set auto-syncs every 60 seconds. The Markets workspace adds major/minor forex pairs and commodities (precious metals, energy, industrial metals), refreshes the extended catalog on entry and every five minutes, and provides Twelve Data symbol search. NDX/SPX are requested as index symbols; if the provider denies index entitlement, the UI transparently falls back to QQQ/SPY ETF proxies and labels the source instead of presenting those as index prices. Twelve Data market-index coverage may require a higher plan tier.

The client chart refreshes history on symbol/timeframe changes, displays candlesticks, volume, and crosshair OHLCV readout, supports wheel zoom/scale, drag pan, responsive resize and fullscreen. EMA 20/50/200 and Bollinger bands are derived from sourced candles; optional support/resistance pivot lines and Fibonacci retracements are data-derived. No AI entry/exit signals are hard-coded.

## AI, news and Google sign-in

- `POST /api/ai/analyze` calls Google Gemini (`AI_API_KEY`, optional `GEMINI_MODEL`) and supplies the latest Twelve Data quote and candles as context. The AI key is never sent to the browser.
- `GET /api/news?symbol=BTC/USD` calls Marketaux using `MARKETAUX_API_KEY`.
- Google OAuth uses an authorization-code flow with state validation and an HttpOnly, signed seven-day cookie. Configure `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` on the server. `AUTH_SECRET` is optional but recommended as a separate high-entropy signing secret; if omitted, the cookie-signing key is domain-separated and derived from the Google client secret. `APP_URL` sets the canonical production origin; Vercel preview builds use `VERCEL_URL`. The signed cookie is not a user database; persistent accounts/session revocation are not included.
- Local Google OAuth: authorized JavaScript origin `http://localhost:3000`; authorized redirect URI `http://localhost:3000/api/auth/google/callback`. For production, set `APP_URL` to the exact HTTPS site origin and register `${APP_URL}/api/auth/google/callback` plus origin `${APP_URL}` with Google. Do not register a guessed production URL.

Live streaming updates are not implemented because the market-data integration uses Twelve Data REST endpoints; dashboard quotes refresh every 60 seconds.
## TradingView notice

Charts are rendered with the official `lightweight-charts` npm package. The chart includes a Powered by TradingView Lightweight Charts attribution/link per its attribution requirements; see [the project](https://github.com/tradingview/lightweight-charts) for license details.
