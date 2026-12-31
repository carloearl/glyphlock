// DACO 007 Phase A — A1 single brain orchestrator.
// ALL GlyphBot persona LLM calls route through askGlyphBot(). No scattered
// InvokeLLM calls in components. Model/token/stream settings resolve from
// brainConfig (MDL-23). Product-domain law: zero NUPS imports (R-006A-3).
//
// Dec 30 2026: the brain runs outside Base44 (Supabase edge function "glyph-brain"
// calling Gemini), so answers keep working when Base44 integration credits are out.
// The AI key lives only on that server. Responses arrive complete; callers still
// get the typing indicator and the chunked progressive reveal via onChunk.

import { BRAIN_CONFIG, resolveModel } from './brainConfig';
import { buildSystemInstructions } from './personaRegistry';
import { retrieveForMessages, sourcePrompt } from './retrieval';

const GLYPH_BRAIN_URL = 'https://dctvigzhxrrgclvehtrq.supabase.co/functions/v1/glyph-brain';

/**
 * A4 — in-session memory. Keep full history within the char budget;
 * oldest messages are truncated into a running summary line block.
 */
export function buildHistoryBlock(messages) {
  const budget = BRAIN_CONFIG.HISTORY_CHAR_BUDGET;
  const lines = messages.filter(m => m && !m.isError && !m.streaming).map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content || m.text || ''}`);

  // A long source appendix must never evict the actual user question.
  const last = lines.length - 1;
  if (last >= 0 && lines[last].length >= budget) {
    return { transcript: lines[last].slice(0, budget), truncated: lines[last].length > budget };
  }

  let total = 0;
  let cut = lines.length; // index of first KEPT line
  for (let i = lines.length - 1; i >= 0; i--) {
    total += lines[i].length + 1;
    if (total > budget) break;
    cut = i;
  }

  const kept = lines.slice(cut);
  const dropped = lines.slice(0, cut);
  let summary = '';
  if (dropped.length > 0) {
    const max = BRAIN_CONFIG.SUMMARY_LINE_MAX_CHARS;
    summary = '[Earlier conversation summary]\n' + dropped.map((l) => l.slice(0, max)).join('\n') + '\n[End summary]\n\n';
  }
  const transcript = kept.join('\n');
  const room = Math.max(0,budget-transcript.length);
  return { transcript: (summary.length<=room ? summary : '') + transcript, truncated: dropped.length > 0 };
}

/**
 * Progressive reveal fallback — chunks the complete response to onChunk
 * at the cadence set in brainConfig. Resolves when fully revealed.
 */
export function streamReveal(fullText, onChunk) {
  const { CHUNK_CHARS, INTERVAL_MS } = BRAIN_CONFIG.STREAM_FALLBACK;
  return new Promise((resolve) => {
    let pos = 0;
    const tick = () => {
      pos = Math.min(pos + CHUNK_CHARS, fullText.length);
      onChunk(fullText.slice(0, pos));
      if (pos >= fullText.length) return resolve(fullText);
      setTimeout(tick, INTERVAL_MS);
    };
    tick();
  });
}

/**
 * THE single GlyphBot brain entry point.
 *
 * @param {string}   personaId    persona registry id (e.g. 'GENERAL', 'glyphbot_jr')
 * @param {Array}    messages     conversation history [{role, content|text}] incl. latest user msg
 * @param {string}   extraContext optional surface-specific context (e.g. Jr site knowledge)
 * @param {boolean}  webContext   live web lookup (Google Search grounding on the brain server)
 * @param {Array}    fileUrls     uploaded attachment URLs, passed to the model as links
 * @param {Function} onChunk      optional (partialText) => void for progressive reveal
 * @returns {Promise<{text, model, personaId, truncated, sourceIds, webSources}>}
 */
export async function askGlyphBot({ personaId = 'GENERAL', messages = [], extraContext = '', webContext = false, fileUrls = [], onChunk = null }) {
  const sourceIds = retrieveForMessages(messages);
  const knowledge = sourcePrompt(sourceIds);
  const system = buildSystemInstructions(personaId, knowledge);
  const { transcript, truncated } = buildHistoryBlock(messages);
  const model = resolveModel(personaId, { webContext });

  const prompt = [
    system,
    extraContext ? `[SURFACE CONTEXT]\n${extraContext}\n[END SURFACE CONTEXT]` : '',
    fileUrls && fileUrls.length > 0 ? `[ATTACHED FILE LINKS]\n${fileUrls.join('\n')}\n[END ATTACHED FILE LINKS]` : '',
    `[CONVERSATION]\n${transcript}\n[END CONVERSATION]`,
    'Respond to the last user message as the Assistant. Output only your reply.',
  ].filter(Boolean).join('\n\n');

  let res;
  try {
    res = await fetch(GLYPH_BRAIN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt, web: !!webContext }),
    });
  } catch {
    throw new Error('No reply was returned. Please retry.');
  }
  let response = null;
  try { response = await res.json(); } catch { response = null; }

  // Per-visitor limit reached: show the friendly line instead of an error.
  if (res.status === 429 && response?.text) {
    if (onChunk) await streamReveal(response.text, onChunk);
    return { text: response.text, model: 'rate_limited', personaId, truncated, sourceIds, webSources: [] };
  }
  if (!res.ok || !response) throw new Error('No reply was returned. Please retry.');

  const text = typeof response.text === 'string' ? response.text : '';
  if (!text.trim()) throw new Error('No reply was returned. Please retry.');
  const webSources = Array.isArray(response.sources) ? response.sources.filter(s => s && s.url) : [];
  if (onChunk) await streamReveal(text, onChunk);

  return { text, model: response.model || model, personaId, truncated, sourceIds, webSources };
}

export default { askGlyphBot, streamReveal };
