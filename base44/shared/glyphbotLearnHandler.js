// GlyphBot's study sessions, and the owner's controls for its notebook (functions/glyphbotLearn).
// Any GlyphBot page may start a session, because a session only does work that is already due,
// once, and returns nothing. Everything else is for admins.
import { askOwnKeys, hasKey as savedKey, OWN_KEY_BRAIN } from './ownKeyBrain.js';
import { GROWTH, grow, openStore, words } from './glyphbotGrowth.js';
import { isAdmin } from './glyphbotBrainHandler.js';

const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const clean = (value, max) => String(value || '').replace(/[[\]{}<>`|\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const sameText = (a, b) => a.toLowerCase() === String(b || '').toLowerCase();
class Refused extends Error {}
/** One log line per finished step: scores, counts and times, never a question or an answer. */
const reporter = (log) => (step) => log.log('[glyphbotGrowth]', JSON.stringify(step));

const actions = {
  status: ({ store }) => store.load(),
  pause: ({ store }) => store.change(() => ({ paused: true }), { did: 'paused' }),
  resume: ({ store }) => store.change(() => ({ paused: false }), { did: 'resumed' }),

  // The owner's word is final: no test, no second opinion.
  async teach({ store, body, at }) {
    const q = clean(body.question, 160);
    const a = clean(body.answer, 600);
    if (!words(q).length || a.length < 2) throw new Refused('Add a question and an answer.');
    if ((await store.load()).lessons.filter((note) => !sameText(q, note.q)).length >= GROWTH.MAX_NOTES) throw new Refused('The notebook is full. Remove a note first.');
    return store.change((book) => ({
      lessons: [...book.lessons.filter((note) => !sameText(q, note.q)), { id: `n${book.version + 1}-1`, q, a, by: 'owner', at }],
      forOwner: book.forOwner.filter((item) => !sameText(q, item.q)),
    }), { did: 'taught' });
  },
  // Earlier versions of the notebook still hold a removed note.
  remove: ({ store, body }) => store.change((book) => ({ lessons: book.lessons.filter((note) => note.id !== body.id) }), { did: 'removed' }),
  dismiss: ({ store, body }) => store.change((book) => ({
    forOwner: book.forOwner.filter((item) => !sameText(item.q, body.question)),
    dismissed: [...book.dismissed, clean(body.question, 160)].slice(-100),
  }), { did: 'dismissed' }),

  async study({ store, ask, library, hasKey, now, pause, log }) {
    await grow({ store, ask, library, hasKey, now, pause, report: reporter(log), studyNow: true, sessionMs: GROWTH.OWNER_SESSION_MS });
    return store.load();
  },
};

/** What the owner sees. Keys are reported as saved or not, never shown. */
const view = (book, hasKey) => ({
  version: book.version, paused: book.paused, lessons: [...book.lessons].reverse(), forOwner: book.forOwner,
  waiting: book.queue.length + book.drafts.length, lastStudy: book.lastStudy, maxNotes: GROWTH.MAX_NOTES,
  brains: (book.order.length ? book.order : OWN_KEY_BRAIN.PREFERRED).map((provider) => ({
    ...book.brains.find((item) => item.provider === provider), provider, model: OWN_KEY_BRAIN.MODELS.MAIN[provider], key: hasKey(provider),
  })),
});

export function createLearnHandler({ createClientFromRequest, ask = askOwnKeys, library, now = Date.now, log = console, hasKey = savedKey, pause }) {
  return async (req) => {
    if (req.method !== 'POST') return json({ error: 'POST required' }, 405);
    const body = await req.json().catch(() => null);
    const client = createClientFromRequest(req);
    const store = openStore(client, { now });
    if (body?.action === 'session') {
      try {
        await grow({ store, ask, library, hasKey, now, pause, report: reporter(log) });
      } catch (error) {
        log.error('[glyphbotGrowth] stopped', error?.name || 'Error', JSON.stringify(error?.attempts || []));
      }
      return json({ ok: true });
    }
    const user = req.headers.get('authorization') ? await client.auth.me().catch(() => null) : null;
    if (!isAdmin(user)) return json({ error: 'Administrator access required.' }, 403);
    const action = Object.hasOwn(actions, body?.action) ? actions[body.action] : null;
    if (!action) return json({ error: 'Unknown action.' }, 400);
    try {
      return json(view(await action({ store, body, ask, library, hasKey, now, pause, log, at: new Date(now()).toISOString() }), hasKey));
    } catch (error) {
      if (error instanceof Refused) return json({ error: error.message }, 400);
      log.error('[glyphbotLearn] failed', error?.name || 'Error', JSON.stringify(error?.attempts || []));
      return json({ error: 'That did not finish. Steps already done are saved.' }, 500);
    }
  };
}
