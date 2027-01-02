// HTTP handler for GlyphBot's own-key brain (functions/glyphbotBrain).
// The server writes the system instructions, so a caller can only choose a registered
// persona. Caps protect the owner's AI accounts, because this endpoint is public.
import { askOwnKeys } from './ownKeyBrain.js';
import { REGISTERED_PERSONA_IDS } from './glyphbotPersonas.js';
import { resolveSources } from './mcpBrain.js';
import { buildPrompt } from './glyphbotPrompt.js';
import { emptyBook, grow, lessonsFor, openStore, takeGap } from './glyphbotGrowth.js';

export const BRAIN_LIMITS = {
  guest: { perMinute: 8, perDay: 40 },
  member: { perMinute: 20, perDay: 200 },
  sitePerDay: 400,
  transcriptChars: 25000,
  contextChars: 16000,
};
const FAST_PERSONAS = new Set(['glyphbot_jr']);
const STAFF_PERSONAS = new Set(['agent_brain']);
const OWNER_EMAILS = ['carloearl@glyphlock.com', 'carloearl@gmail.com'];
export const isAdmin = (user) => Boolean(user && (user.role === 'admin' || OWNER_EMAILS.includes(user.email)));
const MINUTE = 60000;
const DAY = 86400000;

const json = (body, status = 200, headers = {}) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
const readEnv = (name) => globalThis.Deno?.env?.get?.(name);

function readBody(body) {
  const text = (value, max) => (value === undefined || value === null ? '' : typeof value === 'string' && value.length <= max ? value : null);
  const transcript = text(body?.transcript, BRAIN_LIMITS.transcriptChars);
  const extraContext = text(body?.extraContext, BRAIN_LIMITS.contextChars);
  if (!REGISTERED_PERSONA_IDS.includes(body?.personaId) || !transcript?.trim() || extraContext === null) return null;
  return {
    personaId: body.personaId,
    transcript,
    extraContext,
    sourceIds: resolveSources(body.sourceIds).map((item) => item.id),
    web: body.webContext === true,
    fileUrls: Array.isArray(body.fileUrls) ? body.fileUrls.slice(0, 4) : [],
  };
}

/** The last two things the visitor said, so "what does it cost?" still carries its subject. */
const recentQuestions = (transcript) => transcript.split(/\n(?=(?:User|Assistant): )/).filter((line) => line.startsWith('User: ')).slice(-2).map((line) => line.slice(6)).join(' ') || transcript;

// Guests are counted by a one-way code that changes daily. The address itself is never stored.
async function callerId(req, user, now, env) {
  if (user?.id) return `brain:m:${user.id}`;
  const address = (req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for') || 'unknown').split(',')[0].trim();
  const day = new Date(now).toISOString().slice(0, 10);
  const bytes = new TextEncoder().encode([address, day, env('KEY_PEPPER') || 'glyphbot'].join('|'));
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return `brain:g:${[...digest.slice(0, 12)].map((byte) => byte.toString(16).padStart(2, '0')).join('')}`;
}

function withSources(text, sources) {
  const extra = sources.filter((item) => !text.includes(item.url));
  if (!extra.length || /\]\(https:\/\//.test(text)) return text;
  return `${text}\n\n**Sources**\n${extra.map((item) => `- [${item.title}](${item.url})`).join('\n')}`;
}

/** `waitUntil` keeps the server running after the reply is sent, so visitors never wait for GlyphBot to study. */
export function createBrainHandler({ createClientFromRequest, ask = askOwnKeys, env = readEnv, now = Date.now, log = console, waitUntil = null, learn = grow }) {
  const recent = new Map(); // caller -> times within the last minute (this instance)
  const daily = new Map(); // caller or 'site' -> { day, count } (this instance, topped up from the ledger)
  let notebook = { at: 0, book: emptyBook() }; // what GlyphBot has learned (this instance, a minute old at most)
  let lastSession = 0;

  async function currentBook(store) {
    if (now() - notebook.at >= MINUTE) notebook = { at: now(), book: await store.load().catch(() => notebook.book) };
    return notebook.book;
  }

  async function afterReply(store, gap) {
    try {
      if (gap) await store.addGap(gap);
      if (now() - lastSession < MINUTE) return;
      lastSession = now();
      const done = await learn({ store, ask, now });
      if (!done.length) return;
      notebook.at = 0;
      log.log('[glyphbotGrowth]', JSON.stringify(done));
    } catch (error) {
      log.warn('[glyphbotGrowth] stopped', error?.name || 'Error');
    }
  }

  const bump = (key, day) => {
    const entry = daily.get(key);
    const count = entry?.day === day ? entry.count + 1 : 1;
    daily.set(key, { day, count });
    return count;
  };

  async function ledgerCounts(client, caller, day) {
    try {
      const rows = await client.asServiceRole.entities.ServiceUsage.filter(
        { service_name: 'GlyphBot', last_used_at: { $gte: `${day}T00:00:00.000Z` } }, '-last_used_at', BRAIN_LIMITS.sitePerDay);
      // Other features write to this table too. Only this handler creates "brain:" keys.
      const mine = rows.filter((row) => String(row?.subject_key || '').startsWith('brain:'));
      return { site: mine.length, caller: mine.filter((row) => row.subject_key === caller).length };
    } catch {
      return { site: 0, caller: 0 };
    }
  }

  async function overLimit(client, caller, member) {
    const time = now();
    const day = new Date(time).toISOString().slice(0, 10);
    const caps = member ? BRAIN_LIMITS.member : BRAIN_LIMITS.guest;
    const times = (recent.get(caller) || []).filter((at) => time - at < MINUTE);
    if (times.length >= caps.perMinute) return { retry: Math.max(1, Math.ceil((times[0] + MINUTE - time) / 1000)), text: 'That was a lot of questions at once. Give me a minute and ask again.' };
    recent.set(caller, [...times, time]);
    if (recent.size > 5000) recent.clear();

    const stored = await ledgerCounts(client, caller, day);
    const used = Math.max(stored.caller, bump(caller, day) - 1);
    const site = Math.max(stored.site, bump('site', day) - 1);
    const retry = Math.ceil((DAY - (time % DAY)) / 1000);
    if (used >= caps.perDay) return { retry, text: "You've reached today's question limit. It resets tomorrow, or you can reach the team at [Contact](/Contact)." };
    if (site >= BRAIN_LIMITS.sitePerDay) return { retry, text: "I've reached today's reply limit. It resets tomorrow, or you can reach the team at [Contact](/Contact)." };
    return null;
  }

  return async (req) => {
    if (req.method !== 'POST') return json({ error: 'POST required' }, 405);
    const input = readBody(await req.json().catch(() => null));
    if (!input) return json({ error: 'Check the question and try again.' }, 400);

    const client = createClientFromRequest(req);
    // Visitors send no sign-in, so don't ask Base44 who they are (it logs an error each time).
    const user = req.headers.get('authorization') ? await client.auth.me().catch(() => null) : null;
    const staff = STAFF_PERSONAS.has(input.personaId);
    if (staff && !isAdmin(user)) return json({ error: 'Administrator access required.' }, 403);

    const caller = await callerId(req, user, now(), env);
    const store = openStore(client, { now });
    const [limited, book] = await Promise.all([overLimit(client, caller, Boolean(user)), currentBook(store)]);
    if (limited) return json({ error: limited.text, code: 'LIMIT' }, 429, { 'Retry-After': String(limited.retry) });

    const tier = staff ? 'STAFF' : FAST_PERSONAS.has(input.personaId) ? 'FAST' : 'MAIN';
    const lessons = lessonsFor(recentQuestions(input.transcript), book.lessons);
    const started = now();
    try {
      const reply = await ask({ ...buildPrompt({ ...input, lessons, learning: !staff, now: started }), tier, web: input.web, fileUrls: input.fileUrls, order: book.order });
      const { text, gap } = staff ? { text: reply.text, gap: '' } : takeGap(reply.text);
      log.log('[glyphbotBrain] replied', JSON.stringify({ persona: input.personaId, web: reply.web, notes: lessons.length, gap: Boolean(gap), attempts: reply.attempts }));
      // A count only: no question, reply or provider name is stored.
      const at = new Date(started).toISOString();
      await client.asServiceRole.entities.ServiceUsage.create({
        service_name: 'GlyphBot', user_email: user?.email || caller, subject_key: caller, request_id: crypto.randomUUID(),
        usage_count: 1, is_trial: !user, first_used_at: at, last_used_at: at,
      }).catch(() => log.warn('[glyphbotBrain] usage row not saved'));
      if (waitUntil && !staff) waitUntil(afterReply(store, gap));
      return json({ text: withSources(text, reply.sources || []), model: tier === 'FAST' ? 'glyphbot-fast' : 'glyphbot-main', webUsed: reply.web });
    } catch (error) {
      log.error('[glyphbotBrain] no reply', JSON.stringify({ persona: input.personaId, attempts: error?.attempts || [] }));
      return json({ error: 'GlyphBot could not reach its AI. Try again in a minute.', code: 'BRAIN_UNAVAILABLE' }, 503);
    }
  };
}
