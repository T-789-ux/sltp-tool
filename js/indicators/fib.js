// Fibonacci retracement + extension levels for a swing leg.
export const RETRACEMENTS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
export const EXTENSIONS = [1.272, 1.618, 2, 2.618];

/**
 * Up leg (low -> high): retracements are pulled back down from the high,
 * extensions project above the high. Down leg is mirrored.
 * Returns [{ ratio, price, kind: 'retracement' | 'extension' }]
 */
export function fibLevels({ high, low, direction }) {
  const range = high - low;
  const up = direction === 'up';
  const levels = RETRACEMENTS.map(r => ({
    ratio: r, kind: 'retracement',
    price: up ? high - r * range : low + r * range,
  }));
  for (const e of EXTENSIONS) {
    levels.push({ ratio: e, kind: 'extension', price: up ? low + e * range : high - e * range });
  }
  return levels.filter(l => l.price > 0);
}
