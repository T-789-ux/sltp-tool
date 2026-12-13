// Binance USDT-M futures public data (open interest history) for the liquidation map.
const FAPI = 'https://fapi.binance.com';
// openInterestHist periods; spot timeframes map to the nearest supported one.
const PERIOD = { '1m': '5m', '5m': '5m', '15m': '15m', '30m': '30m', '1h': '1h', '4h': '4h', '1d': '1d', '1w': '1d' };

/** Returns [{ time (unix s), oi (contracts) }] or throws. Max 500 points, about the last 30 days. */
export async function fetchOpenInterest(symbol, interval) {
  const q = new URLSearchParams({ symbol, period: PERIOD[interval] || '1h', limit: '500' });
  const res = await fetch(`${FAPI}/futures/data/openInterestHist?${q}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const rows = await res.json();
  if (!Array.isArray(rows) || !rows.length) throw new Error('No futures data');
  return rows.map(r => ({ time: Math.floor(r.timestamp / 1000), oi: +r.sumOpenInterest }));
}
