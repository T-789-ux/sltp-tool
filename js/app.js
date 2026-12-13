import { TIMEFRAMES, DEFAULT_TIMEFRAME, DEFAULT_SYMBOL, POPULAR_SYMBOLS } from './config.js';
import { fetchCandles, fetchSymbols, subscribeKlines } from './binance.js';
import { fetchOpenInterest } from './futures.js';
import { store } from './store.js';
import { createChart } from './chart.js';
import { initAnalysis } from './analysis.js';
import { initPanel, renderResult, clearEntry } from './panel.js';

const $ = id => document.getElementById(id);
const symbolInput = $('symbol');
const tfBox = $('timeframes');
const statusEl = $('status');
const priceBar = $('price-bar');

const view = createChart($('chart'));
initPanel($('panels'));
const fmtPrice = p => p.toFixed(decimalsFor(store.get().candles.at(-1)?.close || p));
initAnalysis(view, r => renderResult(r, fmtPrice));

// Price-axis controls
const fitBtn = $('btn-fit'), logBtn = $('btn-log');
let logOn = localStorage.getItem('sltp:log') === '1';
const markLog = () => { logBtn.classList.toggle('active', logOn); view.setLogScale(logOn); };
logBtn.onclick = () => { logOn = !logOn; localStorage.setItem('sltp:log', logOn ? '1' : '0'); markLog(); };
markLog();
const markFit = view.onAutoScaleChange(auto => fitBtn.classList.toggle('attention', !auto));
fitBtn.onclick = () => { view.autoFit(); markFit(); };
let unsubscribeLive = null;
let loadSeq = 0;

// ---- initial selection: URL hash (#ETHUSDT/4h) > last used > defaults ----
const [hashSym, hashTf] = location.hash.slice(1).split('/');
const saved = JSON.parse(localStorage.getItem('sltp:last') || '{}');
let symbol = (hashSym || saved.symbol || DEFAULT_SYMBOL).toUpperCase();
let interval = TIMEFRAMES.includes(hashTf) ? hashTf : (TIMEFRAMES.includes(saved.interval) ? saved.interval : DEFAULT_TIMEFRAME);

// ---- UI ----
function setStatus(text, cls = '') {
  statusEl.textContent = text;
  statusEl.className = 'status ' + cls;
}

function fillSymbolList(list) {
  $('symbol-list').innerHTML = list.map(s => `<option value="${s}">`).join('');
}
fillSymbolList(POPULAR_SYMBOLS);
fetchSymbols()
  .then(all => {
    const rest = all.filter(s => !POPULAR_SYMBOLS.includes(s)).sort();
    fillSymbolList([...POPULAR_SYMBOLS, ...rest]);
  })
  .catch(() => { /* keep the short list */ });

tfBox.innerHTML = TIMEFRAMES.map(tf => `<button type="button" data-tf="${tf}">${tf}</button>`).join('');
function markTimeframe() {
  tfBox.querySelectorAll('button').forEach(b => b.classList.toggle('active', b.dataset.tf === interval));
}
tfBox.addEventListener('click', e => {
  const tf = e.target.dataset?.tf;
  if (tf && tf !== interval) { interval = tf; load(); }
});

symbolInput.value = symbol;
function applySymbol() {
  const s = symbolInput.value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!s) { symbolInput.value = symbol; return; }
  // Allow typing just "eth" -> ETHUSDT
  const QUOTES = ['USDT', 'USDC', 'FDUSD', 'BTC', 'ETH', 'BNB', 'EUR', 'TRY'];
  const hasQuote = QUOTES.some(q => s.endsWith(q) && s.length > q.length + 1);
  const full = hasQuote ? s : s + 'USDT';
  symbolInput.value = full;
  if (full !== symbol) { symbol = full; clearEntry(); load(); }
}
symbolInput.addEventListener('change', applySymbol);
symbolInput.addEventListener('keydown', e => { if (e.key === 'Enter') { applySymbol(); symbolInput.blur(); } });
symbolInput.addEventListener('focus', () => symbolInput.select());
$('reload').addEventListener('click', () => load());

// ---- price header ----
function decimalsFor(price) {
  if (price >= 1000) return 2;
  if (price >= 1) return 4;
  if (price >= 0.01) return 5;
  return Math.min(10, Math.max(6, -Math.floor(Math.log10(price)) + 3));
}
function renderPriceBar({ candles }) {
  if (!candles.length) { priceBar.innerHTML = ''; return; }
  const last = candles[candles.length - 1];
  const first = candles[Math.max(0, candles.length - 1 - barsIn24h())];
  const chg = ((last.close - first.open) / first.open) * 100;
  const d = decimalsFor(last.close);
  const dir = chg >= 0 ? 'up' : 'down';
  priceBar.innerHTML = `
    <span><strong>${symbol}</strong> <span class="muted">${interval}</span></span>
    <span class="last ${dir}">${last.close.toFixed(d)}</span>
    <span class="${dir}">${chg >= 0 ? '+' : ''}${chg.toFixed(2)}% <span class="muted">24h</span></span>
    <span class="muted">O ${last.open.toFixed(d)} H ${last.high.toFixed(d)} L ${last.low.toFixed(d)}</span>`;
}
function barsIn24h() {
  const mins = { m: 1, h: 60, d: 1440, w: 10080 }[interval.slice(-1)] * parseInt(interval, 10);
  return Math.max(1, Math.round(1440 / mins));
}
store.subscribe(renderPriceBar);

// ---- load + live ----
let oiTimer = null;
async function loadOI(seq) {
  try {
    const oi = await fetchOpenInterest(symbol, interval);
    if (seq === loadSeq) store.set({ oi, oiStatus: 'ok' });
  } catch {
    // Not a futures pair (or futures API blocked): the map falls back to volume.
    if (seq === loadSeq) store.set({ oi: null, oiStatus: 'unavailable' });
  }
}

async function load() {
  const seq = ++loadSeq;
  unsubscribeLive?.();
  unsubscribeLive = null;
  markTimeframe();
  history.replaceState(null, '', `#${symbol}/${interval}`);
  localStorage.setItem('sltp:last', JSON.stringify({ symbol, interval }));
  setStatus(`Loading ${symbol} ${interval}…`);
  store.set({ symbol, interval, candles: [], oi: null, oiStatus: '' });
  clearInterval(oiTimer);

  try {
    const candles = await fetchCandles(symbol, interval);
    if (seq !== loadSeq) return; // a newer load started
    if (!candles.length) throw new Error('No candles returned');
    view.setPricePrecision(decimalsFor(candles[candles.length - 1].close));
    view.setData(candles);
    fitBtn.classList.remove('attention');
    store.set({ symbol, interval, candles });
    setStatus(`${candles.length} candles`);
    loadOI(seq);
    oiTimer = setInterval(() => loadOI(seq), 5 * 60 * 1000);

    unsubscribeLive = subscribeKlines(symbol, interval, c => {
      if (seq !== loadSeq) return;
      view.update(c);
      store.upsertCandle(c);
    }, state => {
      if (seq !== loadSeq) return;
      setStatus(state === 'live' ? 'Live' : 'Reconnecting…', state === 'live' ? 'live' : '');
    });
  } catch (e) {
    if (seq !== loadSeq) return;
    const msg = /Invalid symbol/i.test(e.message) ? `${symbol} not found on Binance spot` : `Could not load data: ${e.message}`;
    setStatus(msg, 'error');
  }
}

load();
