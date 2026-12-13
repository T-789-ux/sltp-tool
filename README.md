# SL/TP Tool

A personal, single-page web app for picking stop-loss and take-profit levels on crypto charts.
Static HTML/JS, no build step, no login. Hosted on GitHub Pages.

## Current features (step 1)
- Live candlestick + volume chart from the Binance public API (no key needed)
- Pick any Binance spot pair (type `eth` → `ETHUSDT`) and a timeframe (1m to 1w)
- Real-time updates via Binance WebSocket
- Selection is kept in the URL (`#ETHUSDT/4h`) and remembered between visits

## Levels and SL/TP (step 2)
- **Fibonacci** retracement (0 to 1) and extension (1.272 to 2.618) from the highest high and lowest low in the lookback window
- **Volume Profile** over the same window: histogram on the right, POC, VAH and VAL (70% value area)
- Toggle either or both; the SL/TP plan uses whichever is on (swing high/low are used if Fib is off)
- **Side**: Auto picks long after an up leg and short after a down leg, or force Long/Short
- **Entry**: blank uses the live price, or type your own
- **SL**: nearest level beyond entry on the losing side, plus a 0.2×ATR buffer (1.5×ATR if no level)
- **TP1–3**: next levels on the winning side, starting from the first one that meets your Min R:R. Levels within 0.15×ATR of each other are merged and shown together (e.g. `Fib 0.618 + POC`)

## AI chart check (step 3)
- Drop, paste or choose a chart screenshot (from any app), or use the current chart
- Claude (Opus 5.5 or Sonnet 5.5) reads it and returns side, entry, SL, 1–3 TPs with reasons, confidence and what would invalidate the idea
- Optionally sends this app's live price, ATR, Fib and Volume Profile numbers along with the image
- "Draw on chart" adds the AI levels as separate lines next to the calculated ones
- Uses **your own Anthropic API key**, stored only in your browser's localStorage and sent only to `api.anthropic.com`. Each analysis costs a few cents of API usage.

## Roadmap
4. Long/short toggle, position sizing from risk %, download chart image with levels drawn

## Code layout
- `index.html` – page shell
- `js/config.js` – timeframes, symbols, API hosts
- `js/binance.js` – REST candles + WebSocket live stream
- `js/store.js` – shared state (candles) that indicators subscribe to
- `js/chart.js` – chart wrapper with `levels.set(group, [...])` for drawing SL/TP/Fib/POC lines
- `js/indicators/` – ATR, swing, Fibonacci, Volume Profile (pure functions)
- `js/sltp.js` – SL/TP suggestion logic
- `js/analysis.js` – runs indicators on candle/setting changes and draws lines
- `js/vpPrimitive.js` – draws the Volume Profile histogram on the chart
- `js/panel.js`, `js/settings.js` – side panel UI and saved settings
- `js/ai.js`, `js/aiPanel.js` – Claude vision call (SDK bundled in `vendor/anthropic-sdk.js`) and its panel
- `js/app.js` – UI wiring

## Run locally
Any static server works, e.g. `python3 -m http.server` then open http://localhost:8000.

Charts by [TradingView Lightweight Charts](https://www.tradingview.com/lightweight-charts/).
Not financial advice.
