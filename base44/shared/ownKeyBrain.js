// GlyphLock own-key brain.
// The one place that calls AI providers with the keys saved on this app, so
// GlyphBot, Glyph (Jr), Agent Brain and connected agents keep answering when the
// Base44 workspace has no integration credits left.
//
// Server only. Never log or return a key, a prompt or a provider's error body.

export const OWN_KEY_BRAIN = {
  // Tried in order. A provider with no saved key, or that refuses, is skipped.
  CHAIN: {
    MAIN: [
      { provider: 'openai', model: 'gpt-6.2-sol', effort: 'low' },
      { provider: 'gemini', model: 'gemini-3.8-flash' },
      { provider: 'anthropic', model: 'claude-sonnet-5-6' },
      { provider: 'perplexity', model: 'sonar' },
    ],
    FAST: [
      { provider: 'openai', model: 'gpt-6-luna', effort: 'low' },
      { provider: 'gemini', model: 'gemini-3.8-flash' },
      { provider: 'anthropic', model: 'claude-haiku-5-5' },
      { provider: 'perplexity', model: 'sonar' },
    ],
  },
  MAX_OUTPUT_TOKENS: 4000,
  MAX_PROMPT_CHARS: 60000,
  PROVIDER_TIMEOUT_MS: 28000,
  TOTAL_TIMEOUT_MS: 55000,
};

const KEY_NAMES = {
  openai: 'OPENAI_API_KEY',
  gemini: 'GEMINI_API_KEY',
  anthropic: 'ANTHROPIC_API_KEY',
  perplexity: 'PERPLEXITY_API_KEY',
};
const WEB_PROVIDERS = new Set(['openai', 'gemini', 'perplexity']);
const FILE_PROVIDERS = new Set(['openai', 'anthropic']);
const IMAGE = /\.(png|jpe?g|gif|webp)(\?|$)/i;
const PDF = /\.pdf(\?|$)/i;

export class OwnKeyBrainError extends Error {
  constructor(attempts) {
    super('No AI provider answered');
    this.name = 'OwnKeyBrainError';
    this.attempts = attempts; // [{provider, model, status, code, ms}], safe to log
  }
}

class ProviderError extends Error {
  constructor(status, code) {
    super('Provider refused');
    this.status = status;
    this.code = code;
  }
}

const readEnv = (name) => {
  const runtime = globalThis.Deno;
  return runtime?.env?.get ? runtime.env.get(name) : undefined;
};

// Providers can echo the request inside an error, so keep only the status and a short code.
const safeCode = (body) => String(body?.error?.code || body?.error?.type || body?.error?.status || '')
  .replace(/[^a-z0-9_.-]/gi, '').slice(0, 48);

async function post(url, headers, body, { fetchImpl, signal }) {
  const response = await fetchImpl(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
    signal,
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new ProviderError(response.status, safeCode(data));
  return data;
}

// Providers tag the links they cite. GlyphBot never reveals its provider, so drop the tag.
const untagged = (value) => String(value || '').replace(/([?&])utm_source=(?:openai|chatgpt\.com|perplexity)(&|(?![\w.%-]))/gi, (_, before, after) => (after ? before : ''));

const source = (title, url) => {
  const link = untagged(url);
  if (!/^https:\/\//i.test(link) || link.length > 2000) return null;
  return { title: String(title || new URL(link).hostname).replace(/[[\]\r\n]/g, ' ').trim().slice(0, 120), url: link };
};
const uniqueSources = (items) => [...new Map(items.filter(Boolean).map((item) => [item.url, item])).values()].slice(0, 6);

const callers = {
  async openai({ key, model, effort, prompt, web, files }, io) {
    const content = [
      { type: 'input_text', text: prompt },
      ...files.map((url) => (PDF.test(url) ? { type: 'input_file', file_url: url } : { type: 'input_image', image_url: url })),
    ];
    const data = await post('https://api.openai.com/v1/responses', { Authorization: `Bearer ${key}` }, {
      model,
      input: [{ role: 'user', content }],
      max_output_tokens: OWN_KEY_BRAIN.MAX_OUTPUT_TOKENS,
      reasoning: { effort: effort || 'low' },
      store: false,
      ...(web ? { tools: [{ type: 'web_search' }] } : {}),
    }, io);
    const parts = (data?.output || []).filter((item) => item?.type === 'message')
      .flatMap((item) => item.content || []).filter((part) => part?.type === 'output_text');
    return {
      text: parts.map((part) => part.text || '').join('\n').trim(),
      sources: uniqueSources(parts.flatMap((part) => part.annotations || [])
        .filter((note) => note?.type === 'url_citation').map((note) => source(note.title, note.url))),
    };
  },

  async gemini({ key, model, prompt, web }, io) {
    const data = await post(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      { 'x-goog-api-key': key },
      {
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          maxOutputTokens: OWN_KEY_BRAIN.MAX_OUTPUT_TOKENS,
          thinkingConfig: { thinkingLevel: 'low' },
        },
        ...(web ? { tools: [{ google_search: {} }] } : {}),
      },
      io,
    );
    const candidate = data?.candidates?.[0];
    return {
      text: (candidate?.content?.parts || []).filter((part) => !part.thought).map((part) => part.text || '').join('').trim(),
      sources: uniqueSources((candidate?.groundingMetadata?.groundingChunks || [])
        .map((chunk) => source(chunk?.web?.title, chunk?.web?.uri))),
    };
  },

  async anthropic({ key, model, prompt, files }, io) {
    const content = [
      ...files.map((url) => ({ type: PDF.test(url) ? 'document' : 'image', source: { type: 'url', url } })),
      { type: 'text', text: prompt },
    ];
    const data = await post('https://api.anthropic.com/v1/messages', {
      'x-api-key': key, 'anthropic-version': '2023-06-01',
    }, { model, max_tokens: OWN_KEY_BRAIN.MAX_OUTPUT_TOKENS, messages: [{ role: 'user', content }] }, io);
    return {
      text: (data?.content || []).filter((part) => part?.type === 'text').map((part) => part.text || '').join('').trim(),
      sources: [],
    };
  },

  async perplexity({ key, model, prompt }, io) {
    const data = await post('https://api.perplexity.ai/chat/completions', { Authorization: `Bearer ${key}` }, {
      model, max_tokens: OWN_KEY_BRAIN.MAX_OUTPUT_TOKENS, messages: [{ role: 'user', content: prompt }],
    }, io);
    return {
      text: String(data?.choices?.[0]?.message?.content || '').trim(),
      sources: uniqueSources((data?.search_results || []).map((item) => source(item?.title, item?.url))),
    };
  },
};

/** Only public https files that a provider can read: images and PDFs, four at most. */
export function readableFiles(urls) {
  if (!Array.isArray(urls)) return [];
  return urls.filter((url) => typeof url === 'string' && url.length <= 2000 && /^https:\/\//i.test(url)
    && (IMAGE.test(url) || PDF.test(url))).slice(0, 4);
}

/** The providers that will be tried, best match first. */
export function planChain({ tier = 'MAIN', web = false, files = [], env = readEnv } = {}) {
  const chain = (OWN_KEY_BRAIN.CHAIN[tier] || OWN_KEY_BRAIN.CHAIN.MAIN).filter((step) => env(KEY_NAMES[step.provider]));
  const needs = (step) => (files.length ? FILE_PROVIDERS : web ? WEB_PROVIDERS : null)?.has(step.provider) ?? true;
  const fits = chain.filter(needs).map((step) => ({ ...step, web: web && WEB_PROVIDERS.has(step.provider) }));
  // If live search is refused everywhere, an answer without it still beats an error.
  const plain = web ? chain.filter((step) => step.provider !== 'perplexity').map((step) => ({ ...step, web: false }))
    : chain.filter((step) => !needs(step)).map((step) => ({ ...step, web: false }));
  const seen = new Set();
  return [...fits, ...plain].filter((step) => {
    const id = [step.provider, step.model, step.web].join();
    return !seen.has(id) && seen.add(id);
  });
}

/**
 * Ask the saved providers, in order, until one replies.
 * @returns {Promise<{text:string, sources:{title:string,url:string}[], provider:string, model:string, web:boolean, attempts:object[]}>}
 */
export async function askOwnKeys({ prompt, tier = 'MAIN', web = false, fileUrls = [], env = readEnv, fetchImpl = globalThis.fetch }) {
  const text = String(prompt || '').slice(0, OWN_KEY_BRAIN.MAX_PROMPT_CHARS);
  if (!text.trim()) throw new OwnKeyBrainError([]);
  const files = readableFiles(fileUrls);
  const started = Date.now();
  const attempts = [];
  const refused = new Set(); // a bad key or empty balance will not recover within one reply

  for (const step of planChain({ tier, web, files, env })) {
    const left = OWN_KEY_BRAIN.TOTAL_TIMEOUT_MS - (Date.now() - started);
    if (left < 3000) break;
    if (refused.has(step.provider)) continue;
    const at = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), Math.min(left, OWN_KEY_BRAIN.PROVIDER_TIMEOUT_MS));
    try {
      const reply = await callers[step.provider]({
        ...step, key: env(KEY_NAMES[step.provider]), prompt: text, files: FILE_PROVIDERS.has(step.provider) ? files : [],
      }, { fetchImpl, signal: controller.signal });
      attempts.push({ provider: step.provider, model: step.model, web: step.web, status: reply.text ? 200 : 204, code: '', ms: Date.now() - at });
      if (reply.text) return { ...reply, text: untagged(reply.text), provider: step.provider, model: step.model, web: step.web, attempts };
    } catch (error) {
      const status = error instanceof ProviderError ? error.status : 0;
      attempts.push({ provider: step.provider, model: step.model, web: step.web, status, code: error?.code && status ? error.code : error?.name === 'AbortError' ? 'timeout' : 'network', ms: Date.now() - at });
      if ([401, 402, 403].includes(status) || /quota|billing|credit|balance/i.test(String(error?.code || ''))) refused.add(step.provider);
    } finally {
      clearTimeout(timer);
    }
  }
  throw new OwnKeyBrainError(attempts);
}
