// Tiny shared state with change listeners. Indicators (Fib, Volume Profile),
// SL/TP logic and position sizing in later steps read candles from here and
// re-run whenever they change.
const state = { symbol: '', interval: '', candles: [], oi: null, oiStatus: '' };
const listeners = new Set();

export const store = {
  get: () => state,
  set(patch) {
    Object.assign(state, patch);
    listeners.forEach(fn => fn(state));
  },
  // Update or append the newest candle from the live stream.
  upsertCandle(c) {
    const last = state.candles[state.candles.length - 1];
    if (last && last.time === c.time) state.candles[state.candles.length - 1] = c;
    else if (!last || c.time > last.time) state.candles.push(c);
    else return;
    listeners.forEach(fn => fn(state));
  },
  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
};
