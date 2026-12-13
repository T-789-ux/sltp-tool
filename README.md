# SL/TP Tool

A personal, single-page web app for picking stop-loss and take-profit levels on crypto charts.
Static HTML/JS, no build step, no login. Hosted on GitHub Pages.

## Current features (step 1)
- Live candlestick + volume chart from the Binance public API (no key needed)
- Pick any Binance spot pair (type `eth` → `ETHUSDT`) and a timeframe (1m to 1w)
- Real-time updates via Binance WebSocket
- Selection is kept in the URL (`#ETHUSDT/4h`) and remembered between visits

## Roadmap
2. Fibonacci retracement/extension from recent swing high/low + Volume Profile (POC, VAH/VAL), suggested SL/TP with risk:reward
3. Upload a chart screenshot for AI-vision SL/TP suggestions (your own API key, stored only in your browser)
4. Long/short toggle, position sizing from risk %, download chart image with levels drawn

## Code layout
- `index.html` – page shell
- `js/config.js` – timeframes, symbols, API hosts
- `js/binance.js` – REST candles + WebSocket live stream
- `js/store.js` – shared state (candles) that indicators subscribe to
- `js/chart.js` – chart wrapper with `levels.set(group, [...])` for drawing SL/TP/Fib/POC lines
- `js/app.js` – UI wiring

## Run locally
Any static server works, e.g. `python3 -m http.server` then open http://localhost:8000.

Charts by [TradingView Lightweight Charts](https://www.tradingview.com/lightweight-charts/).
Not financial advice.
