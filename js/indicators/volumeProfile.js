// Volume profile over a set of candles. Each candle's volume is spread evenly
// across the price range it traded (low..high).
export function volumeProfile(candles, rows = 48, valueAreaPct = 0.7) {
  if (!candles.length) return null;
  let lo = Infinity, hi = -Infinity;
  for (const c of candles) { lo = Math.min(lo, c.low); hi = Math.max(hi, c.high); }
  if (hi <= lo) return null;
  const step = (hi - lo) / rows;
  const bins = new Array(rows).fill(0);

  for (const c of candles) {
    if (!c.volume) continue;
    const span = c.high - c.low;
    const a = Math.min(rows - 1, Math.floor((c.low - lo) / step));
    const b = Math.min(rows - 1, Math.floor((c.high - lo) / step));
    if (span === 0 || a === b) { bins[a] += c.volume; continue; }
    for (let i = a; i <= b; i++) {
      const binLo = lo + i * step, binHi = binLo + step;
      const overlap = Math.min(binHi, c.high) - Math.max(binLo, c.low);
      if (overlap > 0) bins[i] += c.volume * (overlap / span);
    }
  }

  const total = bins.reduce((s, v) => s + v, 0);
  let poc = 0;
  bins.forEach((v, i) => { if (v > bins[poc]) poc = i; });

  // Value area: grow outward from the POC, always taking the bigger neighbour.
  let up = poc, down = poc, acc = bins[poc];
  while (acc < total * valueAreaPct && (up < rows - 1 || down > 0)) {
    const nextUp = up < rows - 1 ? bins[up + 1] : -1;
    const nextDown = down > 0 ? bins[down - 1] : -1;
    if (nextUp >= nextDown) acc += bins[++up]; else acc += bins[--down];
  }

  return {
    low: lo, high: hi, step,
    rows: bins.map((volume, i) => ({ price: lo + (i + 0.5) * step, from: lo + i * step, to: lo + (i + 1) * step, volume, inValueArea: i >= down && i <= up })),
    maxVolume: bins[poc],
    poc: lo + (poc + 0.5) * step,
    vah: lo + (up + 1) * step,
    val: lo + down * step,
  };
}
