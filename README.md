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

## Liquidation map (estimate)
- Heat bars on the left of the chart show where leveraged positions would be liquidated; brighter and wider means more
- Model: rises in Binance Futures open interest (last ~30 days) are treated as new positions at that bar's price, split 50/50 long/short across 10x/25x/50x/100x. Levels price has already traded through are removed
- Falls back to candle volume when the pair has no USDT-M futures data
- The biggest clusters above (short liquidations) and below (long liquidations) are listed in Key levels and used as SL/TP candidates
- It is an estimate, like other public liquidation heatmaps: exchanges don't publish real positions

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
- `js/futures.js`, `js/indicators/liquidation.js`, `js/liqPrimitive.js` – liquidation map data, model and drawing
- `js/panel.js`, `js/settings.js` – side panel UI and saved settings
- `js/app.js` – UI wiring

## Run locally
Any static server works, e.g. `python3 -m http.server` then open http://localhost:8000.

Charts by [TradingView Lightweight Charts](https://www.tradingview.com/lightweight-charts/).
Not financial advice.
