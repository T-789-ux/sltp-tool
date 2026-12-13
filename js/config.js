// Central settings. Later steps add their defaults here too.
export const TIMEFRAMES = ['1m', '5m', '15m', '30m', '1h', '4h', '1d', '1w'];
export const DEFAULT_TIMEFRAME = '1h';
export const DEFAULT_SYMBOL = 'BTCUSDT';
export const CANDLE_LIMIT = 1000; // Binance max per request

export const POPULAR_SYMBOLS = [
  'BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT', 'DOGEUSDT',
  'ADAUSDT', 'AVAXUSDT', 'LINKUSDT', 'DOTUSDT', 'TONUSDT', 'SUIUSDT',
  'LTCUSDT', 'NEARUSDT', 'PEPEUSDT', 'TRXUSDT',
];

// Public market-data hosts. data-api.binance.vision serves the same public
// data as api.binance.com and works in regions where the main API is blocked.
export const REST_HOSTS = ['https://data-api.binance.vision', 'https://api.binance.com'];
export const WS_HOSTS = ['wss://data-stream.binance.vision', 'wss://stream.binance.com:9443'];
