// Draws the volume profile as horizontal bars on the right side of the chart,
// using Lightweight Charts' series primitive API.
export class VolumeProfilePrimitive {
  constructor() { this.profile = null; this.series = null; this.requestUpdate = null; }

  attached({ series, requestUpdate }) { this.series = series; this.requestUpdate = requestUpdate; }
  detached() { this.series = null; }
  setProfile(profile) { this.profile = profile; this.requestUpdate?.(); }
  updateAllViews() {}

  paneViews() {
    const self = this;
    return [{
      zOrder: () => 'bottom',
      renderer: () => ({
        draw(target) {
          const p = self.profile, s = self.series;
          if (!p || !s) return;
          target.useMediaCoordinateSpace(({ context: ctx, mediaSize }) => {
            const maxW = mediaSize.width * 0.22;
            const right = mediaSize.width;
            for (const row of p.rows) {
              const y1 = s.priceToCoordinate(row.to), y2 = s.priceToCoordinate(row.from);
              if (y1 == null || y2 == null) continue;
              const w = (row.volume / p.maxVolume) * maxW;
              ctx.fillStyle = row.inValueArea ? 'rgba(61,139,253,0.28)' : 'rgba(138,148,163,0.16)';
              ctx.fillRect(right - w, Math.min(y1, y2) + 0.5, w, Math.max(1, Math.abs(y2 - y1) - 1));
            }
          });
        },
      }),
    }];
  }
}
