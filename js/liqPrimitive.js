// Draws the estimated liquidation map as a heat histogram on the left side of the chart.
function heat(t) {
  // dark purple -> magenta -> orange -> yellow
  const stops = [[60, 30, 110], [170, 40, 150], [245, 130, 40], [255, 230, 70]];
  const x = Math.min(0.999, Math.max(0, t)) * (stops.length - 1), i = Math.floor(x), f = x - i;
  const c = stops[i].map((v, k) => Math.round(v + (stops[i + 1][k] - v) * f));
  return `rgba(${c[0]},${c[1]},${c[2]},${0.25 + 0.6 * t})`;
}

export class LiquidationPrimitive {
  constructor() { this.map = null; this.series = null; this.requestUpdate = null; }
  attached({ series, requestUpdate }) { this.series = series; this.requestUpdate = requestUpdate; }
  detached() { this.series = null; }
  setMap(map) { this.map = map; this.requestUpdate?.(); }
  updateAllViews() {}
  paneViews() {
    const self = this;
    return [{
      zOrder: () => 'bottom',
      renderer: () => ({
        draw(target) {
          const m = self.map, s = self.series;
          if (!m || !s) return;
          target.useMediaCoordinateSpace(({ context: ctx, mediaSize }) => {
            const maxW = mediaSize.width * 0.3;
            for (const r of m.rows) {
              if (!r.total) continue;
              const y1 = s.priceToCoordinate(r.to), y2 = s.priceToCoordinate(r.from);
              if (y1 == null || y2 == null) continue;
              const t = Math.sqrt(r.total / m.max);   // sqrt so small clusters stay visible
              ctx.fillStyle = heat(t);
              ctx.fillRect(0, Math.min(y1, y2), t * maxW, Math.max(1, Math.abs(y2 - y1)));
            }
          });
        },
      }),
    }];
  }
}
