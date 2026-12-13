// Suggest stop-loss and take-profit levels from candidate support/resistance.
//
// candidates: [{ price, label }] from Fib, Volume Profile and the swing.
// Levels closer than `mergeAtr` ATR are merged (confluence, e.g. "Fib 0.618 + POC").
// SL = nearest level beyond entry on the losing side, pushed out by a small ATR buffer.
// TPs = next levels on the winning side, each with its risk:reward.

function mergeClose(cands, tol) {
  const sorted = [...cands].sort((a, b) => a.price - b.price);
  const out = [];
  for (const c of sorted) {
    const last = out[out.length - 1];
    if (last && c.price - last.max <= tol) {
      last.labels.push(c.label);
      last.sum += c.price; last.n++; last.max = c.price;
      last.price = last.sum / last.n;
    } else {
      out.push({ price: c.price, labels: [c.label], sum: c.price, n: 1, max: c.price });
    }
  }
  return out.map(({ price, labels }) => ({ price, label: labels.join(' + '), strength: labels.length }));
}

export function suggestPlan({ entry, side, atr, candidates, minRR = 1.5, maxTargets = 3 }) {
  const long = side === 'long';
  const gap = 0.25 * atr;          // ignore levels this close to entry
  const buffer = 0.2 * atr;        // put SL a bit beyond the level
  const levels = mergeClose(candidates, 0.15 * atr);

  const losing = levels
    .filter(l => long ? l.price < entry - gap : l.price > entry + gap)
    .sort((a, b) => long ? b.price - a.price : a.price - b.price);
  const winning = levels
    .filter(l => long ? l.price > entry + gap : l.price < entry - gap)
    .sort((a, b) => long ? a.price - b.price : b.price - a.price);

  let sl;
  if (losing.length) {
    const anchor = losing[0];
    sl = { price: long ? anchor.price - buffer : anchor.price + buffer, label: `Beyond ${anchor.label}` };
  } else {
    sl = { price: long ? entry - 1.5 * atr : entry + 1.5 * atr, label: '1.5 × ATR (no level found)' };
  }
  const risk = Math.abs(entry - sl.price);
  if (!(risk > 0)) return null;

  const rr = p => Math.abs(p - entry) / risk;
  let targets = winning.map(l => ({ ...l, rr: rr(l.price) }));
  // Skip targets that are too small to be worth it, but keep at least one.
  const firstGood = targets.findIndex(t => t.rr >= minRR);
  if (firstGood > 0) targets = targets.slice(firstGood);
  targets = targets.slice(0, maxTargets);
  if (!targets.length || targets[0].rr < minRR) {
    const p = long ? entry + minRR * risk : entry - minRR * risk;
    targets.unshift({ price: p, label: `${minRR}R (no level that far)`, rr: minRR, strength: 0 });
    targets = targets.slice(0, maxTargets).sort((a, b) => a.rr - b.rr);
  }

  return { side, entry, sl, risk, riskPct: (risk / entry) * 100, targets };
}
