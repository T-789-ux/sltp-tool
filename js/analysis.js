// Step 2: turns candles + settings into Fib levels, Volume Profile and an SL/TP plan,
// draws them on the chart and hands the numbers to the side panel.
import { store } from './store.js';
import { settings } from './settings.js';
import { atr } from './indicators/atr.js';
import { findSwing } from './indicators/swing.js';
import { fibLevels } from './indicators/fib.js';
import { volumeProfile } from './indicators/volumeProfile.js';
import { suggestPlan } from './sltp.js';
import { VolumeProfilePrimitive } from './vpPrimitive.js';
import { liquidationMap } from './indicators/liquidation.js';
import { LiquidationPrimitive } from './liqPrimitive.js';

const COLORS = {
  fib: '#c9a227', fibKey: '#f0c93a', ext: '#9b7fd1',
  poc: '#ff9f43', va: '#3d8bfd',
  sl: '#ef5350', tp: '#26a69a', entry: '#d6dbe1',
};
const SOLID = 0, DOTTED = 1, DASHED = 2;

export function computeAnalysis(candles, s, oi = null) {
  if (candles.length < 20) return null;
  const lookback = Math.min(candles.length, Math.max(20, s.lookback | 0));
  const recent = candles.slice(-lookback);
  const last = candles[candles.length - 1];
  const a = atr(candles.slice(-Math.max(lookback, 50)));
  const swing = findSwing(candles, lookback);
  const fib = s.showFib ? fibLevels(swing) : [];
  const vp = s.showVP ? volumeProfile(recent, s.vpRows) : null;
  const liq = s.showLiq ? liquidationMap(candles, oi) : null;

  const candidates = [];
  if (s.showFib) {
    for (const l of fib) candidates.push({ price: l.price, label: `Fib ${l.ratio}` });
  } else {
    candidates.push({ price: swing.high, label: 'Swing high' }, { price: swing.low, label: 'Swing low' });
  }
  if (vp) candidates.push({ price: vp.poc, label: 'POC' }, { price: vp.vah, label: 'VAH' }, { price: vp.val, label: 'VAL' });
  if (liq) for (const c of [...liq.above, ...liq.below]) candidates.push({ price: c.price, label: 'Liq cluster' });

  const entryNum = parseFloat(s.entry);
  const entry = entryNum > 0 ? entryNum : last.close;
  const side = s.side === 'auto' ? (swing.direction === 'up' ? 'long' : 'short') : s.side;
  const plan = suggestPlan({ entry, side, atr: a, candidates, minRR: +s.minRR || 1.5 });

  return { swing, fib, vp, liq, atr: a, plan, entry, side, autoSide: s.side === 'auto', lookback, minRR: +s.minRR || 1.5 };
}

export function initAnalysis(view, onResult) {
  const vpPrim = new VolumeProfilePrimitive();
  view.attachPrimitive(vpPrim);
  const liqPrim = new LiquidationPrimitive();
  view.attachPrimitive(liqPrim);
  let timer = null, lastKey = '';

  const run = () => {
    timer = null;
    const { candles, oi } = store.get();
    const s = settings.get();
    const r = computeAnalysis(candles, s, oi);
    onResult(r);
    if (!r) { view.levels.clearAll(); vpPrim.setProfile(null); liqPrim.setMap(null); return; }

    // Only redraw lines when something visible changed (avoids flicker on live ticks).
    const key = JSON.stringify([r.fib.map(l => l.price), r.vp && [r.vp.poc, r.vp.vah, r.vp.val],
      r.plan && [r.plan.sl.price, r.plan.targets.map(t => t.price), s.entry ? r.entry : 0]]);
    vpPrim.setProfile(r.vp);
    liqPrim.setMap(r.liq);
    if (key === lastKey) return;
    lastKey = key;

    view.levels.set('fib', r.fib.map(l => ({
      price: l.price,
      title: `${l.ratio}`,
      color: l.kind === 'extension' ? COLORS.ext : ([0.5, 0.618].includes(l.ratio) ? COLORS.fibKey : COLORS.fib),
      style: l.kind === 'extension' ? DOTTED : DASHED,
    })));
    view.levels.set('vp', r.vp ? [
      { price: r.vp.poc, title: 'POC', color: COLORS.poc, width: 2, style: SOLID},
      { price: r.vp.vah, title: 'VAH', color: COLORS.va, style: DASHED},
      { price: r.vp.val, title: 'VAL', color: COLORS.va, style: DASHED},
    ] : []);
    const p = r.plan;
    view.levels.set('plan', p ? [
      { price: p.sl.price, title: 'SL', color: COLORS.sl, width: 2, style: SOLID },
      ...p.targets.map((t, i) => ({ price: t.price, title: `TP${i + 1} ${t.rr.toFixed(1)}R`, color: COLORS.tp, width: 2, style: SOLID })),
      ...(s.entry ? [{ price: r.entry, title: 'Entry', color: COLORS.entry, style: DOTTED }] : []),
    ] : []);
  };

  const schedule = () => { if (!timer) timer = setTimeout(run, 250); };
  store.subscribe(schedule);
  settings.subscribe(() => { lastKey = ''; schedule(); });
  return { refresh: schedule };
}
