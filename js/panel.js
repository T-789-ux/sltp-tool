// Side panel: settings controls for step 2 and the resulting SL/TP plan.
import { settings } from './settings.js';

const $ = id => document.getElementById(id);

export function initPanel(root) {
  root.hidden = false;
  root.innerHTML = `
    <section>
      <h2>Levels</h2>
      <label class="check"><input type="checkbox" id="opt-fib"> Fibonacci</label>
      <label class="check"><input type="checkbox" id="opt-vp"> Volume Profile</label>
      <label class="check"><input type="checkbox" id="opt-liq"> Liquidation map <span class="muted small">(estimate)</span></label>
      <label class="row">Lookback <input type="number" id="opt-lookback" min="20" max="1000" step="10"> bars</label>
    </section>
    <section>
      <h2>Trade</h2>
      <div class="seg" id="opt-side">
        <button type="button" data-side="auto">Auto</button>
        <button type="button" data-side="long">Long</button>
        <button type="button" data-side="short">Short</button>
      </div>
      <label class="row">Entry <input type="number" id="opt-entry" step="any" placeholder="live price"></label>
      <label class="row">Min R:R <input type="number" id="opt-rr" min="0.5" max="10" step="0.1"></label>
    </section>
    <section>
      <h2 id="plan-title">Plan</h2>
      <div id="plan"></div>
    </section>
    <section>
      <h2>Key levels</h2>
      <div id="levels"></div>
    </section>
    <p class="disclaimer">Levels are calculated, not advice. Always check the chart yourself.</p>`;

  const s = settings.get();
  const liq = $('opt-liq');
  liq.checked = s.showLiq;
  liq.onchange = () => settings.set({ showLiq: liq.checked });
  const fib = $('opt-fib'), vp = $('opt-vp'), lb = $('opt-lookback'), entry = $('opt-entry'), rr = $('opt-rr');
  fib.checked = s.showFib; vp.checked = s.showVP; lb.value = s.lookback; entry.value = s.entry; rr.value = s.minRR;
  fib.onchange = () => settings.set({ showFib: fib.checked });
  vp.onchange = () => settings.set({ showVP: vp.checked });
  lb.onchange = () => settings.set({ lookback: Math.min(1000, Math.max(20, +lb.value || 150)) });
  entry.onchange = () => settings.set({ entry: entry.value });
  rr.onchange = () => settings.set({ minRR: Math.max(0.5, +rr.value || 1.5) });

  const sideBox = $('opt-side');
  const markSide = () => sideBox.querySelectorAll('button').forEach(b => b.classList.toggle('active', b.dataset.side === settings.get().side));
  sideBox.onclick = e => { const v = e.target.dataset?.side; if (v) { settings.set({ side: v }); markSide(); } };
  markSide();
}

// Call when the symbol changes so a typed entry price from another coin is not reused.
export function clearEntry() {
  if (settings.get().entry) { $('opt-entry').value = ''; settings.set({ entry: '' }); }
}

export function renderResult(r, fmt) {
  const plan = $('plan'), levels = $('levels'), title = $('plan-title');
  if (!plan) return;
  if (!r || !r.plan) {
    title.textContent = 'Plan';
    plan.innerHTML = '<p class="muted">Not enough data.</p>';
    levels.innerHTML = '';
    return;
  }
  const p = r.plan;
  const pct = x => `${((x - p.entry) / p.entry * 100).toFixed(2)}%`;
  title.innerHTML = `Plan: <span class="${p.side === 'long' ? 'up' : 'down'}">${p.side.toUpperCase()}</span>` +
    (r.autoSide ? ` <span class="muted small">(auto: ${r.swing.direction} leg)</span>` : '');

  const rows = [
    ...p.targets.slice().reverse().map((t, i, arr) => `
      <tr class="tp"><td>TP${arr.length - i}</td><td>${fmt(t.price)}</td><td>${pct(t.price)}</td>
      <td class="${t.rr >= (+r.minRR || 0) ? '' : 'muted'}">${t.rr.toFixed(2)}R</td></tr>
      <tr class="why"><td></td><td colspan="3">${t.label}</td></tr>`),
    `<tr class="entry"><td>Entry</td><td>${fmt(p.entry)}</td><td></td><td></td></tr>`,
    `<tr class="sl"><td>SL</td><td>${fmt(p.sl.price)}</td><td>${pct(p.sl.price)}</td><td>-1R</td></tr>
     <tr class="why"><td></td><td colspan="3">${p.sl.label}</td></tr>`,
  ];
  plan.innerHTML = `<table class="plan">${rows.join('')}</table>
    <p class="muted small">Risk ${p.riskPct.toFixed(2)}% of entry · ATR ${fmt(r.atr)}</p>`;

  const items = [];
  items.push(`<li><span>Swing high</span><b>${fmt(r.swing.high)}</b></li>`, `<li><span>Swing low</span><b>${fmt(r.swing.low)}</b></li>`);
  if (r.vp) items.push(
    `<li class="poc"><span>POC</span><b>${fmt(r.vp.poc)}</b></li>`,
    `<li class="va"><span>VAH</span><b>${fmt(r.vp.vah)}</b></li>`,
    `<li class="va"><span>VAL</span><b>${fmt(r.vp.val)}</b></li>`);
  if (r.liq) {
    const big = r.liq.max;
    const fmtAmt = v => v >= 1e9 ? (v / 1e9).toFixed(2) + 'B' : v >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : v >= 1e3 ? (v / 1e3).toFixed(0) + 'K' : v.toFixed(0);
    const amt = c => r.liq.source === 'open interest' ? `~$${fmtAmt(c.total)}` : `${Math.round(c.total / big * 100)}%`;
    for (const c of r.liq.above) items.push(`<li class="liq"><span>Short liq ↑ <i class="muted small">${amt(c)}</i></span><b>${fmt(c.price)}</b></li>`);
    for (const c of r.liq.below) items.push(`<li class="liq"><span>Long liq ↓ <i class="muted small">${amt(c)}</i></span><b>${fmt(c.price)}</b></li>`);
    items.push(`<li class="muted small">Liq map from ${r.liq.source}${r.liq.source === 'volume' ? ' (no futures data for this pair)' : ''}</li>`);
  }
  for (const l of [...r.fib].sort((a, b) => b.price - a.price)) {
    items.push(`<li class="${l.kind === 'extension' ? 'ext' : 'fib'}"><span>Fib ${l.ratio}</span><b>${fmt(l.price)}</b></li>`);
  }
  levels.innerHTML = `<ul class="levels">${items.join('')}</ul>`;
}
