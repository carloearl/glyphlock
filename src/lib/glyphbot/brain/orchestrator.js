// DACO 007 Phase A — A1 single brain orchestrator.
// ALL GlyphBot persona LLM calls route through askGlyphBot(). No scattered
// InvokeLLM calls in components. Model/token/stream settings resolve from
// brainConfig (MDL-23). Product-domain law: zero NUPS imports (R-006A-3).
//
// Order: 1) functions/glyphbotBrain, which uses GlyphLock's own AI keys and no
// Base44 integration credits, 2) Base44 InvokeLLM, 3) GlyphLock's published guides.
//
// STREAMING LIMITATION (A1, reported, not faked): Base44's Core.InvokeLLM
// returns complete responses — no token streaming API exists. Approved
// fallback implemented here: callers get an immediate call start (typing
// indicator) and a chunked progressive reveal via onChunk.

import { base44 } from '@/api/base44Client';
import { BRAIN_CONFIG, resolveModel } from './brainConfig';
import { buildSystemInstructions } from './personaRegistry';
import { resolveSources, retrieveForMessages, sourcePrompt } from './retrieval';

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

/** GlyphLock's own AI keys, on the server. Uses no Base44 integration credits. */
async function askOwnBrain(body) {
  const { data } = await base44.functions.invoke('glyphbotBrain', body);
  if (!data?.text?.trim()) throw new Error('No reply was returned.');
  // GlyphBot has something to study. The server does it while the visitor reads, so don't wait.
  if (data.grow) base44.functions.invoke('glyphbotLearn', { action: 'session' }).catch(() => {});
  return { text: data.text, model: data.model };
}

/** Backup: Base44's built-in AI. Needs integration credits. */
async function askBase44({ personaId, system, extraContext, transcript, webContext, fileUrls }) {
  const model = resolveModel(personaId, { webContext });
  const prompt = [
    system,
    extraContext ? `[SURFACE CONTEXT]\n${extraContext}\n[END SURFACE CONTEXT]` : '',
    `[CONVERSATION]\n${transcript}\n[END CONVERSATION]`,
    'Respond to the last user message as the Assistant. Output only your reply.',
  ].filter(Boolean).join('\n\n');
  const response = await base44.integrations.Core.InvokeLLM({
    prompt,
    model,
    add_context_from_internet: !!webContext,
    // §3 — attached files (image/PDF/text URLs) reach the model as input.
    file_urls: fileUrls && fileUrls.length > 0 ? fileUrls : undefined,
  });
  const text = typeof response === 'string' ? response : (response?.text || '');
  if (!text.trim()) throw new Error('No reply was returned.');
  return { text, model };
}

/** Last resort: answer from GlyphLock's published guides, so visitors never hit a dead end. */
export function guideReply(sourceIds) {
  const [guide] = resolveSources(sourceIds);
  return guide
    ? `I can't reach my full brain right now, so here is what the GlyphLock guide says:\n\n${guide.body}\n\nRead more: [${guide.title}](${guide.path})`
    : "I can't reach my full brain right now. Try again in a few minutes, ask me about a GlyphLock tool, or reach the team at [Contact](/Contact).";
}

/**
 * THE single GlyphBot brain entry point.
 *
 * @param {string}   personaId    persona registry id (e.g. 'GENERAL', 'glyphbot_jr')
 * @param {Array}    messages     conversation history [{role, content|text}] incl. latest user msg
 * @param {string}   extraContext optional surface-specific context (e.g. Jr site knowledge)
 * @param {boolean}  webContext   live web lookup
 * @param {Array}    fileUrls     uploaded attachment URLs passed to the model (§3)
 * @param {Function} onChunk      optional (partialText) => void for progressive reveal
 * @returns {Promise<{text, model, personaId, truncated, sourceIds}>}
 */
export async function askGlyphBot({ personaId = 'GENERAL', messages = [], extraContext = '', webContext = false, fileUrls = [], onChunk = null }) {
  const sourceIds = retrieveForMessages(messages);
  const { transcript, truncated } = buildHistoryBlock(messages);

  let reply;
  try {
    reply = await askOwnBrain({
      personaId, transcript, sourceIds, webContext: !!webContext,
      extraContext: extraContext.slice(0, BRAIN_CONFIG.CONTEXT_CHAR_BUDGET),
      fileUrls: fileUrls || [],
    });
  } catch (error) {
    // A usage limit is an answer, not an outage: don't spend credits to get around it.
    if (error?.response?.status === 429) {
      reply = { text: error.response.data?.error || 'I need a short break. Ask me again in a minute.', model: 'limit' };
    } else {
      const system = buildSystemInstructions(personaId, sourcePrompt(sourceIds));
      reply = await askBase44({ personaId, system, extraContext, transcript, webContext, fileUrls })
        .catch(() => ({ text: guideReply(sourceIds), model: 'glyphlock-guides' }));
    }
  }

  if (onChunk) await streamReveal(reply.text, onChunk);
  return { text: reply.text, model: reply.model, personaId, truncated, sourceIds };
}

export default { askGlyphBot, streamReveal };
