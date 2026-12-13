// Step 3: send a chart image to Claude (vision) and get back a structured SL/TP idea.
// The API key is the user's own and is stored only in this browser (localStorage).
// The Anthropic SDK is bundled in vendor/ and loaded only when first needed.

const KEY_STORE = 'sltp:anthropicKey';
export const MODELS = [
  { id: 'claude-opus-5-5', label: 'Opus 5.5 (best)' },
  { id: 'claude-sonnet-5-5', label: 'Sonnet 5.5 (cheaper)' },
];

export const getKey = () => localStorage.getItem(KEY_STORE) || '';
export const setKey = k => (k ? localStorage.setItem(KEY_STORE, k.trim()) : localStorage.removeItem(KEY_STORE));

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['symbol_seen', 'timeframe_seen', 'side', 'entry', 'stop_loss', 'take_profits', 'confidence', 'reasoning', 'invalidation'],
  properties: {
    symbol_seen: { type: 'string', description: 'Symbol read from the chart, or "unknown"' },
    timeframe_seen: { type: 'string', description: 'Timeframe read from the chart, or "unknown"' },
    side: { type: 'string', enum: ['long', 'short', 'no_trade'] },
    entry: { type: 'number', description: 'Suggested entry price (0 if no_trade)' },
    stop_loss: { type: 'number', description: 'Stop-loss price (0 if no_trade)' },
    take_profits: {
      type: 'array',
      description: 'One to three targets, nearest first',
      items: {
        type: 'object', additionalProperties: false, required: ['price', 'reason'],
        properties: { price: { type: 'number' }, reason: { type: 'string' } },
      },
    },
    confidence: { type: 'string', enum: ['low', 'medium', 'high'] },
    reasoning: { type: 'string', description: 'Short explanation: structure, key levels, why SL and TPs sit where they do' },
    invalidation: { type: 'string', description: 'What price action would make this idea wrong' },
  },
};

const SYSTEM = `You are a careful crypto technical analyst helping one trader pick stop-loss and take-profit levels from a chart screenshot.
Read the price axis carefully and only give prices that are visible or clearly implied by the chart. Base levels on market structure (swing highs/lows, support/resistance, liquidity), and on Fibonacci or volume-profile levels when they are drawn.
Put the stop-loss beyond a level that would invalidate the idea, not at an arbitrary distance. Give 1 to 3 take-profits at real levels, nearest first.
If the chart is unreadable or there is no reasonable setup, return side "no_trade" with prices set to 0 and explain why.
Keep reasoning under 120 words. This is decision support, not financial advice.`;

/** Turn a File/Blob/dataURL into { media_type, data } base64, downscaled to <= 1800px. */
export async function toImagePayload(src) {
  const url = typeof src === 'string' ? src : URL.createObjectURL(src);
  try {
    const img = await new Promise((res, rej) => {
      const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Could not read that image')); i.src = url;
    });
    const scale = Math.min(1, 1800 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * scale); c.height = Math.round(img.naturalHeight * scale);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const dataUrl = c.toDataURL('image/png');
    return { media_type: 'image/png', data: dataUrl.split(',')[1], preview: dataUrl };
  } finally {
    if (typeof src !== 'string') URL.revokeObjectURL(url);
  }
}

let clientPromise = null, clientKey = '';
async function getClient(apiKey) {
  if (!clientPromise || clientKey !== apiKey) {
    clientKey = apiKey;
    clientPromise = import('../vendor/anthropic-sdk.js').then(({ default: Anthropic }) => ({
      Anthropic,
      client: new Anthropic({ apiKey, dangerouslyAllowBrowser: true }),
    }));
  }
  return clientPromise;
}

/**
 * Ask Claude for an SL/TP idea.
 * image: { media_type, data }, context: optional text with live price/levels from this app.
 */
export async function analyzeChart({ apiKey, model, image, context, note }) {
  const { Anthropic, client } = await getClient(apiKey);
  const text = [
    'Suggest entry, stop-loss and take-profit levels for this chart.',
    context ? `Live data from my tool (trust these numbers over what you read from the image):\n${context}` : '',
    note ? `My note: ${note}` : '',
  ].filter(Boolean).join('\n\n');

  let res;
  try {
    res = await client.beta.messages.create({
      model,
      max_tokens: 16000,
      system: SYSTEM,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
      messages: [{
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: image.media_type, data: image.data } },
          { type: 'text', text },
        ],
      }],
    });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) throw new Error('API key was rejected. Check it in the AI settings.');
    if (e instanceof Anthropic.PermissionDeniedError) throw new Error('This API key cannot use that model.');
    if (e instanceof Anthropic.RateLimitError) throw new Error('Rate limited by the API. Wait a bit and try again.');
    if (e instanceof Anthropic.APIConnectionError) throw new Error('Could not reach the Anthropic API. Check your connection.');
    if (e instanceof Anthropic.APIError) throw new Error(`API error ${e.status ?? ''}: ${e.message}`);
    throw e;
  }

  if (res.stop_reason === 'refusal') {
    throw new Error(`The model declined this request${res.stop_details?.explanation ? `: ${res.stop_details.explanation}` : '.'}`);
  }
  if (res.stop_reason === 'max_tokens') throw new Error('The answer was cut off. Try again.');
  const textBlock = res.content.find(b => b.type === 'text');
  if (!textBlock) throw new Error('No answer returned.');
  const out = JSON.parse(textBlock.text);
  out.take_profits = (out.take_profits || []).filter(t => t.price > 0).slice(0, 3);
  out.model = res.model;
  out.usage = res.usage;
  return out;
}
