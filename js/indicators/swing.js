// Highest high and lowest low in the last `lookback` candles.
// direction 'up' means the low came first (an up leg), 'down' means the high came first.
export function findSwing(candles, lookback) {
  const start = Math.max(0, candles.length - lookback);
  let hi = start, lo = start;
  for (let i = start; i < candles.length; i++) {
    if (candles[i].high >= candles[hi].high) hi = i;
    if (candles[i].low <= candles[lo].low) lo = i;
  }
  return {
    high: candles[hi].high, highTime: candles[hi].time,
    low: candles[lo].low, lowTime: candles[lo].time,
    direction: lo < hi ? 'up' : 'down',
  };
}
