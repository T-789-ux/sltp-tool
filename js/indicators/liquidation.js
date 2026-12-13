// Estimated liquidation map.
//
// Exchanges don't publish where open positions will be liquidated, so (like the
// popular "liquidation heatmaps") this is a model:
//  1. New positions = rises in futures open interest (or candle volume if OI is not
//     available), opened at that bar's close price, split 50/50 long/short.
//  2. Each is spread across common leverages. Liquidation price for leverage L:
//     long  = entry × (1 − 1/L + mmr),  short = entry × (1 + 1/L − mmr)
//  3. A level is removed once price has traded through it after the position opened.
//  4. What's left is binned by price.
export const LEVERAGES = [
  { lev: 10, weight: 0.3 }, { lev: 25, weight: 0.3 }, { lev: 50, weight: 0.25 }, { lev: 100, weight: 0.15 },
];
const MMR = 0.004;

function indexAtOrBefore(candles, t) {
  let lo = 0, hi = candles.length - 1, ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (candles[mid].time <= t) { ans = mid; lo = mid + 1; } else hi = mid - 1;
  }
  return ans;
}

export function liquidationMap(candles, oi, { rows = 120, span = 0.25 } = {}) {
  const n = candles.length;
  if (n < 20) return null;
  const price = candles[n - 1].close;

  // Lowest low / highest high strictly after each candle, to know which levels were already hit.
  const minAfter = new Float64Array(n + 1).fill(Infinity), maxAfter = new Float64Array(n + 1).fill(-Infinity);
  for (let i = n - 1; i >= 0; i--) {
    minAfter[i] = Math.min(minAfter[i + 1], candles[i].low);
    maxAfter[i] = Math.max(maxAfter[i + 1], candles[i].high);
  }

  // Opening events: { idx, price, amount (quote currency) }
  const events = [];
  let source = 'volume';
  if (oi && oi.length > 1) {
    source = 'open interest';
    for (let k = 1; k < oi.length; k++) {
      const d = oi[k].oi - oi[k - 1].oi;
      if (d <= 0) continue;
      const idx = indexAtOrBefore(candles, oi[k].time);
      if (idx < 0) continue;
      events.push({ idx, price: candles[idx].close, amount: d * candles[idx].close });
    }
  }
  if (!events.length) {
    source = 'volume';
    const start = Math.max(0, n - 500);
    for (let i = start; i < n; i++) events.push({ idx: i, price: candles[i].close, amount: candles[i].volume * candles[i].close });
  }

  const lo = price * (1 - span), hi = price * (1 + span), step = (hi - lo) / rows;
  const longs = new Float64Array(rows), shorts = new Float64Array(rows);
  for (const e of events) {
    for (const { lev, weight } of LEVERAGES) {
      const a = e.amount * weight / 2;
      const lp = e.price * (1 - 1 / lev + MMR);
      const sp = e.price * (1 + 1 / lev - MMR);
      if (minAfter[e.idx + 1] > lp && lp >= lo && lp < hi) longs[Math.floor((lp - lo) / step)] += a;
      if (maxAfter[e.idx + 1] < sp && sp >= lo && sp < hi) shorts[Math.floor((sp - lo) / step)] += a;
    }
  }

  const out = [];
  let max = 0;
  for (let i = 0; i < rows; i++) {
    const v = longs[i] + shorts[i];
    max = Math.max(max, v);
    out.push({ from: lo + i * step, to: lo + (i + 1) * step, price: lo + (i + 0.5) * step, long: longs[i], short: shorts[i], total: v });
  }
  if (!max) return null;

  // Clusters: local peaks (3-bin window), biggest first, per side of current price.
  const peaks = out.filter((r, i) => r.total > 0 &&
    r.total >= (out[i - 1]?.total ?? 0) && r.total >= (out[i + 1]?.total ?? 0) && r.total >= max * 0.15);
  const above = peaks.filter(r => r.price > price).sort((a, b) => b.total - a.total).slice(0, 3);
  const below = peaks.filter(r => r.price < price).sort((a, b) => b.total - a.total).slice(0, 3);

  return { rows: out, max, above, below, source, price };
}
