// Side-panel section for step 3: upload / paste / drop a chart image (or use the
// current chart) and get Claude's SL/TP suggestion, optionally drawn on the chart.
import { MODELS, getKey, setKey, toImagePayload, analyzeChart } from './ai.js';
import { store } from './store.js';

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function initAiPanel(root, { view, getAnalysis, fmt }) {
  const sec = document.createElement('section');
  sec.className = 'ai';
  sec.innerHTML = `
    <h2>AI chart check</h2>
    <div id="ai-keybox">
      <p class="muted small">Uses your own Anthropic API key. It is saved only in this browser and sent only to api.anthropic.com.</p>
      <input type="password" id="ai-key" placeholder="sk-ant-..." autocomplete="off" spellcheck="false">
      <button type="button" id="ai-key-save">Save key</button>
    </div>
    <div id="ai-main" hidden>
      <div id="ai-drop" class="drop" tabindex="0">
        <span>Drop, paste (Ctrl+V) or <u>choose</u> a chart screenshot</span>
        <img id="ai-preview" alt="" hidden>
      </div>
      <input type="file" id="ai-file" accept="image/*" hidden>
      <button type="button" id="ai-use-chart">Use current chart instead</button>
      <label class="check"><input type="checkbox" id="ai-ctx"> Also send live price and levels for <span id="ai-sym"></span></label>
      <input type="text" id="ai-note" placeholder="Optional note, e.g. 'only longs', 'swing trade'">
      <div class="row-btns">
        <select id="ai-model">${MODELS.map(m => `<option value="${m.id}">${m.label}</option>`).join('')}</select>
        <button type="button" id="ai-run" class="primary" disabled>Analyze</button>
      </div>
      <div id="ai-out"></div>
      <p class="small"><a href="#" id="ai-key-forget">Forget API key</a></p>
    </div>`;
  root.insertBefore(sec, root.querySelector('.disclaimer'));

  const $ = s => sec.querySelector(s);
  const keybox = $('#ai-keybox'), main = $('#ai-main'), out = $('#ai-out');
  const drop = $('#ai-drop'), file = $('#ai-file'), preview = $('#ai-preview'), run = $('#ai-run'), ctx = $('#ai-ctx');
  const modelSel = $('#ai-model');
  modelSel.value = localStorage.getItem('sltp:aiModel') || MODELS[0].id;
  modelSel.onchange = () => localStorage.setItem('sltp:aiModel', modelSel.value);

  let image = null, fromChart = false, busy = false;

  const showKeyUI = () => { const has = !!getKey(); keybox.hidden = has; main.hidden = !has; };
  $('#ai-key-save').onclick = () => { const k = $('#ai-key').value.trim(); if (k) { setKey(k); $('#ai-key').value = ''; showKeyUI(); } };
  $('#ai-key').onkeydown = e => { if (e.key === 'Enter') $('#ai-key-save').click(); };
  $('#ai-key-forget').onclick = e => { e.preventDefault(); setKey(''); showKeyUI(); };
  showKeyUI();

  const updateSym = () => { $('#ai-sym').textContent = store.get().symbol || 'this coin'; };
  store.subscribe(updateSym); updateSym();

  async function setImage(src, isChart) {
    try {
      image = await toImagePayload(src);
      fromChart = isChart;
      ctx.checked = isChart;          // live data only matches when it's our own chart
      preview.src = image.preview; preview.hidden = false;
      drop.classList.add('has-image');
      run.disabled = busy;
      out.innerHTML = '';
    } catch (e) { out.innerHTML = `<p class="error">${esc(e.message)}</p>`; }
  }

  drop.onclick = () => file.click();
  drop.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); file.click(); } };
  file.onchange = () => { if (file.files[0]) setImage(file.files[0], false); file.value = ''; };
  drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); };
  drop.ondragleave = () => drop.classList.remove('over');
  drop.ondrop = e => {
    e.preventDefault(); drop.classList.remove('over');
    const f = [...e.dataTransfer.files].find(f => f.type.startsWith('image/'));
    if (f) setImage(f, false);
  };
  window.addEventListener('paste', e => {
    if (main.hidden) return;
    const item = [...(e.clipboardData?.items || [])].find(i => i.type.startsWith('image/'));
    if (item) { e.preventDefault(); setImage(item.getAsFile(), false); }
  });
  $('#ai-use-chart').onclick = () => setImage(view.screenshot().toDataURL('image/png'), true);

  function liveContext() {
    const { symbol, interval, candles } = store.get();
    const r = getAnalysis();
    const last = candles.at(-1);
    if (!last) return '';
    const lines = [`Symbol ${symbol}, timeframe ${interval}, last price ${fmt(last.close)}.`];
    if (r) {
      lines.push(`ATR(14) ${fmt(r.atr)}. Swing high ${fmt(r.swing.high)}, swing low ${fmt(r.swing.low)} over last ${r.lookback} bars (${r.swing.direction} leg).`);
      if (r.vp) lines.push(`Volume profile: POC ${fmt(r.vp.poc)}, VAH ${fmt(r.vp.vah)}, VAL ${fmt(r.vp.val)}.`);
      if (r.fib.length) lines.push('Fib: ' + r.fib.map(l => `${l.ratio}=${fmt(l.price)}`).join(', ') + '.');
    }
    return lines.join('\n');
  }

  function render(a) {
    const noTrade = a.side === 'no_trade';
    const rr = tp => (a.stop_loss && a.entry && a.entry !== a.stop_loss) ? (Math.abs(tp - a.entry) / Math.abs(a.entry - a.stop_loss)).toFixed(2) + 'R' : '';
    out.innerHTML = `
      <div class="ai-result">
        <div class="ai-head">
          <b class="${a.side === 'long' ? 'up' : a.side === 'short' ? 'down' : 'muted'}">${noTrade ? 'NO TRADE' : a.side.toUpperCase()}</b>
          <span class="muted small">${esc(a.symbol_seen)} ${esc(a.timeframe_seen)} · confidence ${esc(a.confidence)}</span>
        </div>
        ${noTrade ? '' : `<table class="plan">
          ${a.take_profits.slice().reverse().map((t, i, arr) => `<tr class="tp"><td>TP${arr.length - i}</td><td>${fmt(t.price)}</td><td>${rr(t.price)}</td></tr>
            <tr class="why"><td></td><td colspan="2">${esc(t.reason)}</td></tr>`).join('')}
          <tr class="entry"><td>Entry</td><td>${fmt(a.entry)}</td><td></td></tr>
          <tr class="sl"><td>SL</td><td>${fmt(a.stop_loss)}</td><td>-1R</td></tr>
        </table>`}
        <p>${esc(a.reasoning)}</p>
        <p class="muted small"><b>Invalidated if:</b> ${esc(a.invalidation)}</p>
        ${noTrade ? '' : `<div class="row-btns"><button type="button" id="ai-draw">Draw on chart</button><button type="button" id="ai-clear">Clear lines</button></div>`}
      </div>`;
    if (noTrade) return;
    $('#ai-draw').onclick = () => view.levels.set('ai', [
      { price: a.entry, title: 'AI entry', color: '#b39ddb', style: 1 },
      { price: a.stop_loss, title: 'AI SL', color: '#ff7aa2', width: 2, style: 2 },
      ...a.take_profits.map((t, i) => ({ price: t.price, title: `AI TP${i + 1}`, color: '#7ee0c3', width: 2, style: 2 })),
    ]);
    $('#ai-clear').onclick = () => view.levels.clear('ai');
  }

  run.onclick = async () => {
    if (!image || busy) return;
    busy = true; run.disabled = true; run.textContent = 'Analyzing…';
    out.innerHTML = '<p class="muted small">Asking Claude. This can take 20 to 60 seconds.</p>';
    try {
      const a = await analyzeChart({
        apiKey: getKey(), model: modelSel.value, image,
        context: ctx.checked ? liveContext() : '',
        note: $('#ai-note').value.trim(),
      });
      render(a);
    } catch (e) {
      out.innerHTML = `<p class="error">${esc(e.message || e)}</p>`;
    } finally {
      busy = false; run.disabled = !image; run.textContent = 'Analyze';
    }
  };

  // Clear AI lines when switching coins (they belong to the old chart).
  let lastSym = store.get().symbol;
  store.subscribe(s => { if (s.symbol !== lastSym) { lastSym = s.symbol; view.levels.clear('ai'); } });
}
