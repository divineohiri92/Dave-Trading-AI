# Dave Trading AI

A responsive market-analysis workspace built with Next.js, TypeScript, TradingView Lightweight Charts, and a server-only Alpha Vantage adapter.

## Run locally

1. Use Node.js 20+.
2. `npm install`
3. Copy `.env.example` to `.env.local` and set `ALPHA_VANTAGE_API_KEY` on the server. Never prefix this key with `NEXT_PUBLIC_`.
4. `npm run dev`

Without a configured API key, quote cards and charts show explicit unavailable states; no market data is fabricated. The server adapter uses Alpha Vantage stock, forex, digital-currency, and commodity endpoints. Provider symbol coverage, endpoint access, and request quotas depend on the key's plan. Alpha Vantage APIs generally return one symbol per request, so quote refreshes consume multiple requests; verify current limits for your account.

## Deployment

Configure `ALPHA_VANTAGE_API_KEY` as a server environment variable in the hosting project (for example, Vercel Project Settings → Environment Variables), then redeploy. `.env*` files are git-ignored. Keep credentials in the provider/hosting secret manager and never commit them or expose them in browser code.

## Data/API architecture

- `src/lib/market-data.ts`: Alpha Vantage server adapter, OHLC normalization, and EMA/SMA calculation entry points.
- `GET /api/market?symbol=BTC/USD`: quote route.
- `GET /api/market?mode=candles&symbol=BTC/USD&interval=1day`: historical candles; supported intervals are `1min`, `5min`, `15min`, `30min`, `1h`, `4h`, `1day`, and `1week`.
- `GET /api/market?mode=search&query=silver`: server-side Alpha Vantage symbol search.
- `GET /api/market?mode=quotes&symbols=EUR/USD,WTI/USD`: batched quote request (up to 12 symbols); index quote fallbacks are explicitly marked in the result.
- Provider errors and missing credentials return useful JSON errors; secrets stay server-side.

The dashboard quote set auto-syncs every 60 seconds. The Markets workspace adds major/minor forex pairs and commodities (precious metals, energy, industrial metals), refreshes the extended catalog on entry and every five minutes, and provides Alpha Vantage symbol search. Alpha Vantage requests quotes one symbol at a time; frequent refreshes or loading the full catalog can exhaust provider quotas. NDX/SPX use clearly labeled QQQ/SPY ETF proxy quotes because they are not directly supported as index symbols here.

The client chart refreshes history on symbol/timeframe changes, displays candlesticks, volume, and crosshair OHLCV readout, supports wheel zoom/scale, drag pan, responsive resize and fullscreen. EMA 20/50/200 and Bollinger bands are derived from sourced candles; optional support/resistance pivot lines and Fibonacci retracements are data-derived. No AI entry/exit signals are hard-coded.

## AI, news and Google sign-in

- `POST /api/ai/analyze` calls Google Gemini (`AI_API_KEY`, optional `GEMINI_MODEL`) and supplies the latest Alpha Vantage quote and candles as context. The AI key is never sent to the browser.
- `GET /api/news?symbol=BTC/USD` calls Marketaux using `MARKETAUX_API_KEY`.
- Google OAuth uses an authorization-code flow with state validation and an HttpOnly, signed seven-day cookie. Configure `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` on the server. `AUTH_SECRET` is optional but recommended as a separate high-entropy signing secret; if omitted, the cookie-signing key is domain-separated and derived from the Google client secret. `APP_URL` sets the canonical production origin; Vercel preview builds use `VERCEL_URL`. The signed cookie is not a user database; persistent accounts/session revocation are not included.
- Local Google OAuth: authorized JavaScript origin `http://localhost:3000`; authorized redirect URI `http://localhost:3000/api/auth/google/callback`. For production, set `APP_URL` to the exact HTTPS site origin and register `${APP_URL}/api/auth/google/callback` plus origin `${APP_URL}` with Google. Do not register a guessed production URL.

Live streaming updates are not implemented because the market-data integration uses Alpha Vantage REST endpoints; dashboard quotes currently refresh every 60 seconds. Consider your provider's request quota when enabling frequent refreshes.
## TradingView notice

Charts are rendered with the official `lightweight-charts` npm package. The chart includes a Powered by TradingView Lightweight Charts attribution/link per its attribution requirements; see [the project](https://github.com/tradingview/lightweight-charts) for license details.
