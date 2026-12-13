// User settings, saved in localStorage.
const KEY = 'sltp:settings';
const defaults = {
  showFib: true,
  showVP: true,
  showLiq: true,
  lookback: 150,     // candles used for swing + volume profile
  vpRows: 48,
  side: 'auto',      // 'auto' | 'long' | 'short'
  entry: '',         // blank = live price
  minRR: 1.5,
};
const state = { ...defaults, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
const listeners = new Set();

export const settings = {
  get: () => state,
  set(patch) {
    Object.assign(state, patch);
    localStorage.setItem(KEY, JSON.stringify(state));
    listeners.forEach(fn => fn(state));
  },
  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
};
