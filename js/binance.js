// Binance public market data: REST history + WebSocket live updates.
// Candle shape used across the app:
//   { time (unix seconds), open, high, low, close, volume }
import { REST_HOSTS, WS_HOSTS, CANDLE_LIMIT } from './config.js';

function parseKline(k) {
  return {
    time: Math.floor(k[0] / 1000),
    open: +k[1], high: +k[2], low: +k[3], close: +k[4], volume: +k[5],
  };
}

async function getJson(path) {
  let lastErr;
  for (const host of REST_HOSTS) {
    try {
      const res = await fetch(host + path);
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        const msg = body?.msg || `HTTP ${res.status}`;
        // A bad symbol is the same on every host, so stop early.
        if (res.status === 400) throw Object.assign(new Error(msg), { fatal: true });
        throw new Error(msg);
      }
      return body;
    } catch (e) {
      lastErr = e;
      if (e.fatal) break;
    }
  }
  throw lastErr;
}

export async function fetchCandles(symbol, interval, limit = CANDLE_LIMIT) {
  const q = new URLSearchParams({ symbol, interval, limit: String(limit) });
  const rows = await getJson(`/api/v3/klines?${q}`);
  return rows.map(parseKline);
}

export async function fetchSymbols() {
  const info = await getJson('/api/v3/exchangeInfo?permissions=SPOT&symbolStatus=TRADING');
  return info.symbols.map(s => s.symbol);
}

/**
 * Subscribe to live kline updates. Returns an unsubscribe function.
 * onCandle(candle, isClosed) fires on every tick of the current candle.
 */
export function subscribeKlines(symbol, interval, onCandle, onState = () => {}) {
  let ws, closed = false, hostIdx = 0, retry = 0, timer;
  const stream = `${symbol.toLowerCase()}@kline_${interval}`;

  const connect = () => {
    ws = new WebSocket(`${WS_HOSTS[hostIdx]}/ws/${stream}`);
    ws.onopen = () => { retry = 0; onState('live'); };
    ws.onmessage = ev => {
      const k = JSON.parse(ev.data).k;
      if (!k) return;
      onCandle({
        time: Math.floor(k.t / 1000),
        open: +k.o, high: +k.h, low: +k.l, close: +k.c, volume: +k.v,
      }, k.x);
    };
    ws.onclose = () => {
      if (closed) return;
      onState('reconnecting');
      hostIdx = (hostIdx + 1) % WS_HOSTS.length;
      timer = setTimeout(connect, Math.min(30000, 1000 * 2 ** retry++));
    };
    ws.onerror = () => ws.close();
  };
  connect();

  return () => { closed = true; clearTimeout(timer); ws?.close(); };
}
