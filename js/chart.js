// Chart wrapper around TradingView Lightweight Charts (global `LightweightCharts`).
// Exposes helpers that later steps use to draw price levels (SL, TP, Fib, POC...).
const LC = window.LightweightCharts;

export function createChart(container) {
  const chart = LC.createChart(container, {
    autoSize: true,
    layout: { background: { color: '#0f1216' }, textColor: '#8a94a3', attributionLogo: true },
    grid: { vertLines: { color: '#1b2027' }, horzLines: { color: '#1b2027' } },
    rightPriceScale: { borderColor: '#262c35' },
    timeScale: { borderColor: '#262c35', timeVisible: true, secondsVisible: false },
    crosshair: { mode: LC.CrosshairMode.Normal },
  });

  const candles = chart.addSeries(LC.CandlestickSeries, {
    upColor: '#26a69a', downColor: '#ef5350',
    wickUpColor: '#26a69a', wickDownColor: '#ef5350', borderVisible: false,
  });

  const volume = chart.addSeries(LC.HistogramSeries, {
    priceFormat: { type: 'volume' },
    priceScaleId: 'vol',
    lastValueVisible: false,
    priceLineVisible: false,
  });
  chart.priceScale('vol').applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
  candles.priceScale().applyOptions({ scaleMargins: { top: 0.06, bottom: 0.22 } });

  const volBar = c => ({
    time: c.time, value: c.volume,
    color: c.close >= c.open ? 'rgba(38,166,154,0.4)' : 'rgba(239,83,80,0.4)',
  });

  // Named groups of horizontal lines, e.g. levels.set('fib', [{price, title, color}]).
  const groups = new Map();
  const levels = {
    set(group, list) {
      levels.clear(group);
      groups.set(group, list.map(l => candles.createPriceLine({
        price: l.price, title: l.title ?? '', color: l.color ?? '#3d8bfd',
        lineWidth: l.width ?? 1, lineStyle: l.style ?? LC.LineStyle.Dashed,
        axisLabelVisible: l.axisLabel ?? true,
      })));
    },
    clear(group) {
      (groups.get(group) || []).forEach(pl => candles.removePriceLine(pl));
      groups.delete(group);
    },
    clearAll() { [...groups.keys()].forEach(levels.clear); },
  };

  return {
    chart,
    setData(data) {
      // A manual drag on the price axis turns auto-scale off; turn it back on for new data.
      candles.priceScale().applyOptions({ autoScale: true });
      candles.setData(data);
      volume.setData(data.map(volBar));
      chart.timeScale().fitContent();
      // Show the most recent ~150 bars by default.
      if (data.length > 150) chart.timeScale().setVisibleLogicalRange({ from: data.length - 150, to: data.length + 5 });
    },
    update(c) { candles.update(c); volume.update(volBar(c)); },
    setPricePrecision(precision) {
      candles.applyOptions({ priceFormat: { type: 'price', precision, minMove: 10 ** -precision } });
    },
    levels,
    // Fit price axis to the visible candles again (after dragging the axis).
    autoFit() {
      candles.priceScale().applyOptions({ autoScale: true });
      chart.timeScale().scrollToRealTime();
    },
    setLogScale(on) {
      candles.priceScale().applyOptions({ mode: on ? LC.PriceScaleMode.Logarithmic : LC.PriceScaleMode.Normal });
    },
    onAutoScaleChange(fn) {
      // Poll cheaply on user interaction: LWC has no event for autoScale changes.
      const check = () => fn(candles.priceScale().options().autoScale);
      container.addEventListener('pointerup', check);
      container.addEventListener('wheel', () => setTimeout(check, 50), { passive: true });
      return check;
    },
    attachPrimitive: p => candles.attachPrimitive(p),
    // For step 4 (download chart with levels drawn).
    screenshot: () => chart.takeScreenshot(),
  };
}
