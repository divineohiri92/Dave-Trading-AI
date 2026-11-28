# Dave Trading AI

A responsive market-analysis workspace built with Next.js, TypeScript, TradingView Lightweight Charts, and a server-only Yahoo Finance adapter.

## Run locally

1. Use Node.js 20+.
2. `npm install`
3. No market-data API key is needed for Yahoo Finance; its chart and symbol-search requests run server-side.
4. `npm run dev`

The server adapter uses Yahoo Finance chart and symbol-search endpoints for stocks, forex, digital currencies, and mapped commodity futures. Yahoo Finance does not require an API key for these requests, but its unofficial endpoints can change or rate-limit access. If data is unavailable, the app displays an error; no market data is fabricated.

## Deployment

No Yahoo Finance secret needs to be configured in Vercel. Requests are made server-side so browser components do not call the provider directly.

## Data/API architecture

- `src/lib/market-data.ts`: Yahoo Finance server adapter, OHLC normalization, and EMA/SMA calculation entry points.
- `GET /api/market?symbol=BTC/USD`: quote route.
- `GET /api/market?mode=candles&symbol=BTC/USD&interval=1day`: historical candles; supported intervals are `1min`, `5min`, `15min`, `30min`, `1h`, `4h`, `1day`, and `1week`.
- `GET /api/market?mode=search&query=silver`: server-side Yahoo Finance symbol search.
- `GET /api/market?mode=quotes&symbols=EUR/USD,WTI/USD`: returns the requested symbols; the server calls Yahoo Finance once per ticker and returns partial errors per symbol.
- Provider/network errors and unsupported symbols return explicit error states; Yahoo Finance requests remain server-side.

The dashboard and Markets workspace load quotes for the full listed catalog at startup and refresh every five minutes. Each instrument is requested separately from Yahoo Finance; the server processes the catalog sequentially and surfaces failures per symbol. The workspace includes major/minor forex pairs and commodities (precious metals, energy, industrial metals) with symbol search. NDX/SPX use clearly labeled QQQ/SPY ETF proxy quotes; commodity spot instruments map to Yahoo futures tickers, so their displayed prices are futures prices. Yahoo quotes can be delayed and are not a guaranteed real-time exchange feed.

The client chart refreshes history on symbol/timeframe changes, displays candlesticks, volume, and crosshair OHLCV readout, supports wheel zoom/scale, drag pan, responsive resize and fullscreen. EMA 20/50/200 and Bollinger bands are derived from sourced candles; optional support/resistance pivot lines and Fibonacci retracements are data-derived. No AI entry/exit signals are hard-coded.

## AI, news and Google sign-in

- `POST /api/ai/analyze` calls Google Gemini (`AI_API_KEY`, optional `GEMINI_MODEL`) and supplies the latest Yahoo Finance quote and candles as context. The AI key is never sent to the browser.
- `GET /api/news?symbol=BTC/USD` calls Marketaux using `MARKETAUX_API_KEY`.
- Google OAuth uses an authorization-code flow with state validation and an HttpOnly, signed seven-day cookie. Configure `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` on the server. `AUTH_SECRET` is optional but recommended as a separate high-entropy signing secret; if omitted, the cookie-signing key is domain-separated and derived from the Google client secret. `APP_URL` sets the canonical production origin; Vercel preview builds use `VERCEL_URL`. The signed cookie is not a user database; persistent accounts/session revocation are not included.
- Local Google OAuth: authorized JavaScript origin `http://localhost:3000`; authorized redirect URI `http://localhost:3000/api/auth/google/callback`. For production, set `APP_URL` to the exact HTTPS site origin and register `${APP_URL}/api/auth/google/callback` plus origin `${APP_URL}` with Google. Do not register a guessed production URL.

Live streaming updates are not implemented. Yahoo Finance REST requests are made per symbol and the listed market catalog polls every five minutes; reported prices may be delayed.
## TradingView notice

Charts are rendered with the official `lightweight-charts` npm package. The chart includes a Powered by TradingView Lightweight Charts attribution/link per its attribution requirements; see [the project](https://github.com/tradingview/lightweight-charts) for license details.
