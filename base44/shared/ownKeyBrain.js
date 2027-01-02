// GlyphLock own-key brain.
// The one place that calls AI providers with the keys saved on this app, so
// GlyphBot, Glyph (Jr), Agent Brain and connected agents keep answering when the
// Base44 workspace has no integration credits left.
//
// Nothing here depends on one company. Any provider with a saved key can answer.
// Models and limits are in brainSettings.js. GlyphBot re-tests the providers and reorders them
// itself (glyphbotGrowth.js).
//
// Server only. Never log or return a key, a prompt or a provider's error body.

import { OWN_KEY_BRAIN } from './brainSettings.js';

export { OWN_KEY_BRAIN };

const KEY_NAMES = {
  openai: 'OPENAI_API_KEY',
  gemini: 'GEMINI_API_KEY',
  anthropic: 'ANTHROPIC_API_KEY',
  perplexity: 'PERPLEXITY_API_KEY',
};
const FILE_PROVIDERS = new Set(['anthropic', 'perplexity', 'openai']);
const IMAGE = /\.(png|jpe?g|gif|webp)(\?|$)/i;
const PDF = /\.pdf(\?|$)/i;
const DECLINED = "I can't help with that one.";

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
export const hasKey = (provider, env = readEnv) => Boolean(env(KEY_NAMES[provider]));

// Providers can echo the request inside an error, so keep only the status and a short code.
function safeCode(body) {
  const error = body?.error || {};
  const message = String(error.message || '');
  if (/credit balance|insufficient (?:credit|quota|fund|balance)|billing/i.test(message)) return 'no_credit';
  if (/api.?key not valid|invalid.{0,12}api.?key|incorrect api key/i.test(message)) return 'invalid_api_key';
  if (/web.?search/i.test(message) && /not enabled|disabled|not supported/i.test(message)) return 'no_search';
  const named = [error.code, error.type, error.status].find((value) => value && typeof value === 'string') || error.code || '';
  // Which setting it objected to, from a fixed list, so a bad request can be fixed without logging its text.
  const field = message.match(/max_output_tokens|max_tokens|max_steps|reasoning|effort|thinking|instructions|tools|store|models?\b|tier|input/i)?.[0];
  return [named, field].filter(Boolean).join(':').replace(/[^a-z0-9_.:-]/gi, '').slice(0, 64);
}
/** A key that is refused or unpaid, or a model that is gone. Asking again won't help. */
export const unusable = (status, code) => [401, 402, 403, 404].includes(status) || /quota|billing|credit|balance|invalid_api_key/i.test(String(code || ''));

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
const untagged = (value) => String(value || '').replace(/([?&])utm_source=(?:openai|chatgpt\.com|perplexity|claude(?:\.ai)?|anthropic)(&|(?![\w.%-]))/gi, (_, before, after) => (after ? before : ''));

const source = (title, url) => {
  const link = untagged(url);
  const host = link.length <= 2000 && link.match(/^https:\/\/(?:www\.)?([a-z0-9.-]+)/i)?.[1];
  return host ? { title: String(title || host).replace(/[[\]\r\n]/g, ' ').trim().slice(0, 120), url: link } : null;
};
const uniqueSources = (items) => [...new Map(items.filter(Boolean).map((item) => [item.url, item])).values()].slice(0, 6);

// OpenAI's Responses format, which Perplexity's Agent API shares.
const responsesInput = (prompt, files) => [{
  type: 'message',
  role: 'user',
  content: [
    { type: 'input_text', text: prompt },
    ...files.map((url) => (PDF.test(url) ? { type: 'input_file', file_url: url } : { type: 'input_image', image_url: url })),
  ],
}];
function readResponses(data) {
  const output = data?.output || [];
  const all = output.filter((item) => item?.type === 'message').flatMap((item) => item.content || []);
  const parts = all.filter((part) => part?.type === 'output_text');
  return {
    text: parts.map((part) => part.text || '').join('\n').trim(),
    cited: parts.flatMap((part) => part.annotations || []).filter((note) => note?.type === 'url_citation').map((note) => source(note.title, note.url)),
    found: output.filter((item) => item?.type === 'search_results').flatMap((item) => item.results || []),
    declined: all.some((part) => part?.type === 'refusal'),
    tokens: [data?.usage?.input_tokens, data?.usage?.output_tokens],
  };
}
/** Perplexity marks its sources like [web:2]. Turn each one into a link the first time and drop the rest. */
function linkMarks(text, found) {
  const links = new Map(found.map((item) => [String(item?.id).replace(/^web:/, ''), source('', item?.url)]));
  const used = new Set();
  return text.replace(/\s*\[web:(\d+)\]/g, (_, id) => {
    const link = links.get(id);
    if (!link || used.has(link.url)) return '';
    used.add(link.url);
    return ` ([${link.title}](${link.url}))`;
  });
}

const callers = {
  async anthropic({ key, model, effort, system, prompt, web, files, outputTokens }, io) {
    let messages = [{
      role: 'user',
      content: [
        ...files.map((url) => ({ type: PDF.test(url) ? 'document' : 'image', source: { type: 'url', url } })),
        { type: 'text', text: prompt },
      ],
    }];
    let data;
    // A long search can pause. Handing the turn back unchanged lets it finish.
    for (let turn = 0; turn < 3; turn += 1) {
      data = await post('https://api.anthropic.com/v1/messages', { 'x-api-key': key, 'anthropic-version': '2023-06-01' }, {
        model,
        max_tokens: outputTokens,
        ...(system ? { system } : {}),
        messages,
        output_config: { effort },
        ...(web ? { tools: [{ type: 'web_search_20250305', name: 'web_search', max_uses: OWN_KEY_BRAIN.SEARCHES_PER_REPLY }] } : {}),
      }, io);
      if (data?.stop_reason !== 'pause_turn') break;
      messages = [...messages, { role: 'assistant', content: data.content }];
    }
    const blocks = data?.content || [];
    const said = (list) => list.filter((block) => block?.type === 'text');
    // Text before the last search result is a remark about searching, not the answer.
    const answer = said(blocks.slice(blocks.map((block) => block?.type).lastIndexOf('web_search_tool_result') + 1));
    const parts = answer.length ? answer : said(blocks);
    return {
      text: parts.map((part) => part.text || '').join('').trim(),
      sources: uniqueSources(parts.flatMap((part) => part.citations || []).map((note) => source(note?.title, note?.url))),
      declined: data?.stop_reason === 'refusal',
      tokens: [data?.usage?.input_tokens, data?.usage?.output_tokens],
    };
  },

  async openai({ key, model, effort, system, prompt, web, files, outputTokens }, io) {
    const data = await post('https://api.openai.com/v1/responses', { Authorization: `Bearer ${key}` }, {
      model,
      ...(system ? { instructions: system } : {}),
      input: responsesInput(prompt, files),
      max_output_tokens: outputTokens,
      reasoning: { effort },
      store: false,
      ...(web ? { tools: [{ type: 'web_search' }] } : {}),
    }, io);
    const { text, cited, declined, tokens } = readResponses(data);
    return { text, sources: uniqueSources(cited), declined, tokens };
  },

  async gemini({ key, model, effort, system, prompt, web, outputTokens }, io) {
    const data = await post(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      { 'x-goog-api-key': key },
      {
        ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { maxOutputTokens: outputTokens, thinkingConfig: { thinkingLevel: effort } },
        ...(web ? { tools: [{ google_search: {} }] } : {}),
      },
      io,
    );
    const candidate = data?.candidates?.[0];
    return {
      text: (candidate?.content?.parts || []).filter((part) => !part.thought).map((part) => part.text || '').join('').trim(),
      sources: uniqueSources((candidate?.groundingMetadata?.groundingChunks || [])
        .map((chunk) => source(chunk?.web?.title, chunk?.web?.uri))),
      declined: Boolean(data?.promptFeedback?.blockReason) || /SAFETY|PROHIBITED|BLOCKLIST/.test(String(candidate?.finishReason || '')),
      tokens: [data?.usageMetadata?.promptTokenCount, (data?.usageMetadata?.candidatesTokenCount || 0) + (data?.usageMetadata?.thoughtsTokenCount || 0)],
    };
  },

  async perplexity({ key, model, effort, system, prompt, web, files, outputTokens }, io) {
    const data = await post('https://api.perplexity.ai/v1/agent', { Authorization: `Bearer ${key}` }, {
      models: [...new Set([model, ...OWN_KEY_BRAIN.PERPLEXITY_BACKUPS])],
      ...(system ? { instructions: system } : {}),
      input: responsesInput(prompt, files),
      max_output_tokens: outputTokens,
      reasoning: { effort },
      store: false,
      ...(web ? { tools: [{ type: 'web_search', ...OWN_KEY_BRAIN.PERPLEXITY_SEARCH }], max_steps: OWN_KEY_BRAIN.SEARCHES_PER_REPLY } : {}),
    }, io);
    const { text, cited, found, declined, tokens } = readResponses(data);
    if (!text && data?.status === 'failed') throw new ProviderError(502, safeCode(data));
    return { text: linkMarks(text, found), sources: uniqueSources(cited), declined, tokens, model: data?.model };
  },
};

/** Only public https files that a provider can read: images and PDFs, four at most. */
export function readableFiles(urls) {
  if (!Array.isArray(urls)) return [];
  return urls.filter((url) => typeof url === 'string' && url.length <= 2000 && /^https:\/\//i.test(url)
    && (IMAGE.test(url) || PDF.test(url))).slice(0, 4);
}

/** The full line-up, in the order given. Providers the order leaves out keep their usual place at the end. */
export const lineUp = (order = []) => [...new Set([...order, ...OWN_KEY_BRAIN.PREFERRED])].filter((name) => name in KEY_NAMES);

/** The providers that will be tried, best match first. */
export function planChain({ tier = 'MAIN', web = false, files = [], order = [], only, env = readEnv } = {}) {
  const models = OWN_KEY_BRAIN.MODELS[tier] || OWN_KEY_BRAIN.MODELS.MAIN;
  const chain = lineUp(order).filter((provider) => (!only || only.includes(provider)) && hasKey(provider, env))
    .map((provider) => ({ provider, model: models[provider] }));
  const readsFiles = (step) => !files.length || FILE_PROVIDERS.has(step.provider);
  const fits = chain.filter(readsFiles).map((step) => ({ ...step, web }));
  // If live search or the files are refused everywhere, an answer without them still beats an error.
  const plain = (web ? chain : chain.filter((step) => !readsFiles(step))).map((step) => ({ ...step, web: false }));
  return [...fits, ...plain];
}

const resting = new Map(); // provider -> when to trust its key again (this instance)

/**
 * Ask the saved providers, in order, until one replies.
 * `system` holds trusted instructions; `prompt` holds everything a visitor or a page wrote.
 * @returns {Promise<{text:string, sources:{title:string,url:string}[], provider:string, model:string, web:boolean, attempts:object[]}>}
 */
export async function askOwnKeys({
  system = '', prompt, tier = 'MAIN', web = false, fileUrls = [], order = [], only,
  env = readEnv, fetchImpl = globalThis.fetch, rest = resting,
}) {
  const text = String(prompt || '').slice(0, OWN_KEY_BRAIN.MAX_PROMPT_CHARS);
  if (!text.trim()) throw new OwnKeyBrainError([]);
  const files = readableFiles(fileUrls);
  const limits = OWN_KEY_BRAIN.LIMITS[tier] || OWN_KEY_BRAIN.LIMITS.MAIN;
  const started = Date.now();
  const attempts = [];
  const refused = new Set(); // a bad key, an empty balance or a silent provider won't recover within one reply

  const plan = planChain({ tier, web, files, order, only, env });
  const isResting = (step) => (rest.get(step.provider) || 0) > started;
  for (const step of [...plan.filter((item) => !isResting(item)), ...plan.filter(isResting)]) {
    const left = limits.totalMs - (Date.now() - started);
    if (left < 3000) break;
    if (refused.has(step.provider)) continue;
    const at = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), Math.min(left, limits.providerMs));
    try {
      const reply = await callers[step.provider]({
        ...step, system, effort: limits.effort, outputTokens: limits.outputTokens, key: env(KEY_NAMES[step.provider]), prompt: text,
        files: FILE_PROVIDERS.has(step.provider) ? files : [],
      }, { fetchImpl, signal: controller.signal });
      const done = { provider: step.provider, model: reply.model || step.model, web: step.web };
      attempts.push({ ...done, status: reply.text || reply.declined ? 200 : 204, code: reply.declined ? 'declined' : '', ms: Date.now() - at, tokens: reply.tokens });
      rest.delete(step.provider);
      // A safety refusal is the answer. Never shop around for a provider that will say yes.
      if (reply.declined) return { ...done, text: DECLINED, sources: [], attempts };
      if (reply.text) return { ...done, text: untagged(reply.text), sources: reply.sources, attempts };
    } catch (error) {
      const status = error instanceof ProviderError ? error.status : 0;
      const code = status ? error.code : error?.name === 'AbortError' ? 'timeout' : 'network';
      attempts.push({ provider: step.provider, model: step.model, web: step.web, status, code, ms: Date.now() - at });
      if (unusable(status, code) || code === 'timeout') {
        refused.add(step.provider);
        rest.set(step.provider, Date.now() + OWN_KEY_BRAIN.REST_MS);
      }
    } finally {
      clearTimeout(timer);
    }
  }
  throw new OwnKeyBrainError(attempts);
}
