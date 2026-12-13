// Average True Range (Wilder smoothing). Returns the latest value.
export function atr(candles, period = 14) {
  if (candles.length < 2) return 0;
  let value = 0;
  for (let i = 1; i < candles.length; i++) {
    const c = candles[i], p = candles[i - 1];
    const tr = Math.max(c.high - c.low, Math.abs(c.high - p.close), Math.abs(c.low - p.close));
    value = i <= period ? value + tr / period : (value * (period - 1) + tr) / period;
  }
  return value;
}
