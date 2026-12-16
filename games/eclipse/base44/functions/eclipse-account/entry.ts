import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

/*
 * Project Eclipse player accounts: a name plus a 4-6 digit PIN.
 * - PINs are never stored, only a salted PBKDF2 hash.
 * - Five wrong PINs lock the player for 5 minutes; repeat lockouts grow, capped at 1 hour.
 * - A sign-in returns a session token (only its hash is stored) that the phone keeps.
 * - Both tables are admin-only, so players reach their data only through this function,
 *   and every call is checked against the session token: a player sees only their own data.
 */

const NAME_RE = /^[A-Za-z0-9][A-Za-z0-9 _.-]{1,15}$/;
const PIN_RE = /^\d{4,6}$/;
const MAX_TRIES = 5;
const BASE_LOCK_MS = 5 * 60 * 1000;
const MAX_LOCK_MS = 60 * 60 * 1000;
const SESSION_MS = 60 * 24 * 60 * 60 * 1000;
const MAX_SESSIONS = 6;
const MAX_SAVE_BYTES = 150_000;
const ITERATIONS = 100_000;
const DATA_FIELDS = ['progress', 'profile', 'operators', 'settings'];

const enc = new TextEncoder();

function hex(bytes: Uint8Array) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function randomHex(n: number) {
  const bytes = new Uint8Array(n);
  crypto.getRandomValues(bytes);
  return hex(bytes);
}

function fromHex(value: string) {
  const out = new Uint8Array(value.length / 2);
  for (let i = 0; i < out.length; i += 1) out[i] = parseInt(value.slice(i * 2, i * 2 + 2), 16);
  return out;
}

async function hashPin(pin: string, saltHex: string) {
  const key = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: fromHex(saltHex), iterations: ITERATIONS },
    key,
    256
  );
  return hex(new Uint8Array(bits));
}

async function sha256(value: string) {
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(value))));
}

function safeEqual(a: string, b: string) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function asRows(result: unknown): any[] {
  if (Array.isArray(result)) return result;
  if (result && Array.isArray((result as any).items)) return (result as any).items;
  return [];
}

function nameKey(name: string) {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

function cleanName(name: unknown) {
  return typeof name === 'string' ? name.trim().replace(/\s+/g, ' ') : '';
}

function fail(status: number, error: string, extra: Record<string, unknown> = {}) {
  return Response.json({ error, ...extra }, { status });
}

/** ISO-8601 week key, e.g. "2026-W50" (UTC). Matches weekKey in src/game/weekly.js. */
function weekKey(date = new Date()) {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

function playerData(player: any) {
  return {
    progress: player.progress ? applyLedger(player.progress, player.trade_ledger) : null,
    profile: player.profile || null,
    operators: player.operators || null,
    settings: player.settings || null,
  };
}

function publicPlayer(player: any) {
  return { id: player.id, name: player.name, created: player.created_date || null };
}

function isEmptyProgress(progress: any) {
  if (!progress || typeof progress !== 'object') return true;
  const ops = progress.ops && typeof progress.ops === 'object' ? Object.keys(progress.ops).length : 0;
  const armory = Array.isArray(progress.armory) ? progress.armory.length : 0;
  return ops === 0 && armory === 0 && !progress.vault?.length && !progress.trainingDone;
}

function num(value: unknown, max = 1e9) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(0, Math.min(max, n)) : 0;
}

async function issueSession(player: any) {
  const secret = randomHex(32);
  const now = Date.now();
  const sessions = (Array.isArray(player.sessions) ? player.sessions : [])
    .filter((s: any) => s && s.expires_at > now)
    .slice(-(MAX_SESSIONS - 1));
  sessions.push({ hash: await sha256(secret), created_at: now, expires_at: now + SESSION_MS });
  return { token: `${player.id}.${secret}`, sessions };
}

async function playerFromToken(Players: any, token: unknown) {
  if (typeof token !== 'string' || !token.includes('.')) return null;
  const [id, secret] = token.split('.', 2);
  if (!id || !secret || secret.length !== 64) return null;
  const player = await Players.get(id).catch((e: any) =>
    e?.status === 404 || e?.response?.status === 404 ? null : Promise.reject(e)
  );
  if (!player) return null;
  const hash = await sha256(secret);
  const now = Date.now();
  const sessions = Array.isArray(player.sessions) ? player.sessions : [];
  const match = sessions.find((s: any) => s && s.expires_at > now && safeEqual(s.hash, hash));
  return match ? player : null;
}

// --- hub logic (pure, unit-tested) ---
const HUB_FRESH_MS = 20_000;
const MAX_OUTGOING = 5;
const MAX_INBOX = 20;
const OFFER_MS = 24 * 60 * 60 * 1000;
const ARMORY_CAP = 48;
const LEDGER_CAP = 200;

function applyLedger(progress: any, entries: any[] = []) {
  const base = progress && typeof progress === 'object' ? progress : {};
  const seen = Number(base.ledgerSeen) || 0;
  const todo = (Array.isArray(entries) ? entries : [])
    .filter((e: any) => e && Number(e.seq) > seen)
    .sort((a: any, b: any) => a.seq - b.seq);
  if (!todo.length) return progress;
  let armory: any[] = Array.isArray(base.armory) ? [...base.armory] : [];
  let vault = Array.isArray(base.vault) ? [...base.vault] : [];
  const ops: Record<string, any> = {};
  Object.entries(base.ops || {}).forEach(([id, op]: [string, any]) => {
    ops[id] = { ...op, equipped: { ...(op?.equipped || {}) } };
  });
  let last = seen;
  todo.forEach((entry: any) => {
    const out = new Set((entry.out || []).map(String));
    if (out.size) {
      vault = vault.filter(item => !out.has(String(item?.id)));
      armory = armory.filter((item: any) => !out.has(String(item?.id)));
      Object.values(ops).forEach((op: any) => {
        Object.keys(op.equipped).forEach((slot) => {
          if (out.has(String(op.equipped[slot]))) op.equipped[slot] = null;
        });
      });
    }
    (entry.in || []).forEach((item: any) => {
      if (item && item.id && !armory.some((x: any) => x?.id === item.id)) armory.push(item);
    });
    last = Math.max(last, Number(entry.seq));
  });
  return { ...base, armory, vault, ops, ledgerSeen: last };
}

function armoryOf(progress: any): any[] {
  return Array.isArray(progress?.armory) ? progress.armory : [];
}

function liveOffers(list: unknown, now: number): any[] {
  return (Array.isArray(list) ? list : []).filter((o: any) => o && o.id && now - Number(o.at || 0) < OFFER_MS);
}

function slimItem(item: any) {
  if (!item || typeof item !== 'object') return null;
  return {
    id: String(item.id || '').slice(0, 40),
    slot: String(item.slot || '').slice(0, 12),
    slotName: String(item.slotName || '').slice(0, 24),
    name: String(item.name || '').slice(0, 40),
    rarity: String(item.rarity || '').slice(0, 12),
    rarityName: String(item.rarityName || '').slice(0, 16),
    color: String(item.color || '').slice(0, 9),
    power: num(item.power, 1000),
    tune: num(item.tune, 5),
    perks: (Array.isArray(item.perks) ? item.perks : []).slice(0, 4).map((p: any) => String(p?.text || '').slice(0, 60)),
  };
}

/** Settles an accepted offer. Returns the new state for both players, or an error string. */
function settleTrade(sender: any, receiver: any, offer: any, newId: () => string, now: number) {
  const senderProgress = applyLedger(sender.progress || {}, sender.trade_ledger) || {};
  const receiverProgress = applyLedger(receiver.progress || {}, receiver.trade_ledger) || {};
  const give = armoryOf(senderProgress).find((i: any) => i?.id === offer.give);
  if (!give) return { error: `${sender.name} no longer has that item.` };
  const ask = offer.ask ? armoryOf(receiverProgress).find((i: any) => i?.id === offer.ask) : null;
  if (offer.ask && !ask) return { error: 'You no longer have the item they asked for.' };
  if (!ask && armoryOf(receiverProgress).length >= ARMORY_CAP) return { error: 'Your armory is full.' };
  const giveNew = { ...give, id: `t${newId()}` };
  const askNew = ask ? { ...ask, id: `t${newId()}` } : null;
  const senderSeq = (Number(sender.trade_seq) || 0) + 1;
  const receiverSeq = (Number(receiver.trade_seq) || 0) + 1;
  const senderEntry = { seq: senderSeq, out: [give.id], in: askNew ? [askNew] : [], at: now, with: receiver.name };
  const receiverEntry = { seq: receiverSeq, out: ask ? [ask.id] : [], in: [giveNew], at: now, with: sender.name };
  return {
    sender: {
      progress: applyLedger(senderProgress, [senderEntry]),
      trade_seq: senderSeq,
      trade_ledger: [...(Array.isArray(sender.trade_ledger) ? sender.trade_ledger : []), senderEntry].slice(-LEDGER_CAP),
      trade_outbox: liveOffers(sender.trade_outbox, now).filter((o: any) => o.id !== offer.id && o.give !== give.id),
    },
    receiver: {
      progress: applyLedger(receiverProgress, [receiverEntry]),
      trade_seq: receiverSeq,
      trade_ledger: [...(Array.isArray(receiver.trade_ledger) ? receiver.trade_ledger : []), receiverEntry].slice(-LEDGER_CAP),
      trade_inbox: liveOffers(receiver.trade_inbox, now).filter((o: any) => o.id !== offer.id && (!ask || o.ask !== ask.id)),
    },
    receiverEntry,
  };
}
// --- end hub logic ---

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const Players = base44.asServiceRole.entities.EclipsePlayer;
    const Runs = base44.asServiceRole.entities.EclipseRun;
    const body = await req.json().catch(() => ({}));
    const action = body?.action;

    if (action === 'create') {
      const name = cleanName(body.name);
      const pin = String(body.pin ?? '');
      if (!NAME_RE.test(name)) return fail(400, 'Pick a name of 2 to 16 letters or numbers.');
      if (!PIN_RE.test(pin)) return fail(400, 'Your PIN must be 4 to 6 digits.');
      const key = nameKey(name);
      const taken = asRows(await Players.filter({ name_key: key }, '-created_date', 1));
      if (taken.length) return fail(409, 'That name is taken. Sign in with its PIN, or pick another name.');
      const salt = randomHex(16);
      const player = await Players.create({
        name,
        name_key: key,
        pin_salt: salt,
        pin_hash: await hashPin(pin, salt),
        failed_tries: 0,
        lock_count: 0,
        locked_until: 0,
        sessions: [],
        profile: { callsign: name, bestScore: 0, bestWave: 0, runs: 0, operatorId: 'vanguard' },
        stats: { runs: 0, kills: 0, best_score: 0, best_wave: 0, seconds_played: 0 },
      });
      const { token, sessions } = await issueSession(player);
      await Players.update(player.id, { sessions });
      return Response.json({ token, player: publicPlayer(player), data: playerData(player), fresh: true });
    }

    if (action === 'signin') {
      const name = cleanName(body.name);
      const pin = String(body.pin ?? '');
      const generic = 'That name and PIN do not match.';
      if (!NAME_RE.test(name) || !PIN_RE.test(pin)) return fail(401, generic);
      const player = asRows(await Players.filter({ name_key: nameKey(name) }, '-created_date', 1))[0];
      if (!player) return fail(401, generic);
      const now = Date.now();
      if (player.locked_until && player.locked_until > now) {
        return fail(423, 'Too many wrong PINs. Try again later.', { retry_in: Math.ceil((player.locked_until - now) / 1000) });
      }
      const ok = safeEqual(await hashPin(pin, player.pin_salt), player.pin_hash);
      if (!ok) {
        const tries = (player.failed_tries || 0) + 1;
        if (tries >= MAX_TRIES) {
          const lockCount = (player.lock_count || 0) + 1;
          const lockMs = Math.min(MAX_LOCK_MS, BASE_LOCK_MS * 2 ** (lockCount - 1));
          await Players.update(player.id, { failed_tries: 0, lock_count: lockCount, locked_until: now + lockMs });
          return fail(423, 'Too many wrong PINs. Try again later.', { retry_in: Math.ceil(lockMs / 1000) });
        }
        await Players.update(player.id, { failed_tries: tries });
        return fail(401, generic, { tries_left: MAX_TRIES - tries });
      }
      const { token, sessions } = await issueSession(player);
      await Players.update(player.id, { sessions, failed_tries: 0, lock_count: 0, locked_until: 0 });
      return Response.json({ token, player: publicPlayer(player), data: playerData(player), fresh: isEmptyProgress(player.progress) });
    }

    // Everything below needs a valid session.
    const player = await playerFromToken(Players, body?.token);
    if (!player) return fail(401, 'Signed out. Sign in again with your PIN.', { signed_out: true });

    if (action === 'resume') {
      return Response.json({ player: publicPlayer(player), data: playerData(player), fresh: isEmptyProgress(player.progress) });
    }

    // Where online rooms live. Both values are public by design (the realtime server's address
    // and its publishable key); they are kept in app settings so they never sit in the code.
    if (action === 'onlineConfig') {
      const url = Deno.env.get('ECLIPSE_ONLINE_URL') || '';
      const key = Deno.env.get('ECLIPSE_ONLINE_KEY') || '';
      if (!url || !key) return fail(503, 'Online play is not set up yet.');
      return Response.json({ url, key, player: { id: player.id, name: player.name } });
    }

    if (action === 'save') {
      const patch: Record<string, unknown> = {};
      const incoming = body.data && typeof body.data === 'object' ? body.data : {};
      for (const field of DATA_FIELDS) {
        if (field in incoming) {
          const value = incoming[field];
          if (value !== null && typeof value !== 'object') return fail(400, `Bad ${field}.`);
          patch[field] = value;
        }
      }
      if (body.migrate === true && !isEmptyProgress(player.progress)) {
        return fail(409, 'This player already has progress, so nothing was moved in.');
      }
      if (body.migrate === true) patch.migrated_at = new Date().toISOString();
      // Trades that settled after this phone last caught up are applied before saving, so a
      // stale save can never bring back an item that was traded away.
      let caughtUp = null;
      const progressIn: any = patch.progress;
      if (progressIn && typeof progressIn === 'object' && (Number(player.trade_seq) || 0) > (Number(progressIn.ledgerSeen) || 0)) {
        caughtUp = applyLedger(progressIn, player.trade_ledger);
        patch.progress = caughtUp;
      }
      if (enc.encode(JSON.stringify(patch)).length > MAX_SAVE_BYTES) return fail(413, 'Save is too large.');
      if (Object.keys(patch).length) await Players.update(player.id, patch);
      return Response.json(caughtUp ? { ok: true, progress: caughtUp } : { ok: true });
    }

    if (action === 'logRun') {
      const run = body.run && typeof body.run === 'object' ? body.run : {};
      const mode = run.mode === 'training' ? 'training' : 'match';
      const record = {
        player_id: player.id,
        player_name: player.name,
        played_at: new Date().toISOString(),
        mode,
        operator_id: String(run.operator_id || '').slice(0, 32),
        operator_name: String(run.operator_name || '').slice(0, 40),
        wave: num(run.wave, 999),
        kills: num(run.kills, 1e6),
        score: num(run.score),
        accuracy: num(run.accuracy, 100),
        duration_seconds: num(run.duration_seconds, 86400),
        boss_kills: num(run.boss_kills, 1e4),
        mini_kills: num(run.mini_kills, 1e4),
        best_combo: num(run.best_combo, 1e5),
        objectives: num(run.objectives, 999),
        completed: Boolean(run.completed),
      };
      await Runs.create(record);
      const s = player.stats || {};
      await Players.update(player.id, {
        stats: {
          runs: (s.runs || 0) + 1,
          kills: (s.kills || 0) + record.kills,
          best_score: Math.max(s.best_score || 0, mode === 'match' ? record.score : 0),
          best_wave: Math.max(s.best_wave || 0, mode === 'match' ? record.wave : 0),
          seconds_played: (s.seconds_played || 0) + record.duration_seconds,
        },
      });
      return Response.json({ ok: true });
    }

    if (action === 'history') {
      const rows = asRows(await Runs.filter({ player_id: player.id }, '-played_at', 50));
      return Response.json({
        stats: player.stats || {},
        runs: rows.map((r) => ({
          id: r.id,
          played_at: r.played_at,
          mode: r.mode,
          operator_name: r.operator_name,
          wave: r.wave,
          kills: r.kills,
          score: r.score,
          accuracy: r.accuracy,
          duration_seconds: r.duration_seconds,
          boss_kills: r.boss_kills,
          objectives: r.objectives,
          completed: r.completed,
        })),
      });
    }

    /* ---------------- Eclipse Run: the weekly hard run ---------------- */

    if (action === 'weeklySubmit') {
      // The week is the server's, so a run can only post to the week in progress.
      const week = weekKey();
      const score = num(body.score);
      const wave = num(body.wave, 999);
      const prev = player.weekly && player.weekly.week === week ? player.weekly : null;
      if (prev && num(prev.best) >= score) return Response.json({ ok: true, week, best: num(prev.best), newBest: false });
      const weekly = { week, best: score, wave, op: String(body.op || '').slice(0, 16), at: new Date().toISOString() };
      await Players.update(player.id, { weekly });
      return Response.json({ ok: true, week, best: score, newBest: true });
    }

    if (action === 'weeklyBoard') {
      const week = weekKey();
      const rows = asRows(await Players.list('-updated_date', 200));
      const board = rows
        .filter((r: any) => r && r.weekly && r.weekly.week === week && num(r.weekly.best) > 0)
        .sort((a: any, b: any) => num(b.weekly.best) - num(a.weekly.best))
        .slice(0, 20)
        .map((r: any) => ({ id: r.id, name: r.name, best: num(r.weekly.best), wave: num(r.weekly.wave, 999), op: String(r.weekly.op || '').slice(0, 16), me: r.id === player.id }));
      return Response.json({ week, board });
    }

    /* ---------------- Meridian Deck: the social hub ---------------- */

    if (action === 'hubPing') {
      const now = Date.now();
      const pos = body.pos && typeof body.pos === 'object' ? body.pos : {};
      const clampPos = (v: unknown) => {
        const n = Number(v);
        return Number.isFinite(n) ? Math.max(-30, Math.min(30, Math.round(n * 100) / 100)) : 0;
      };
      const hub = { x: clampPos(pos.x), z: clampPos(pos.z), yaw: clampPos(pos.yaw), op: String(body.op || '').slice(0, 16), at: now };
      await Players.update(player.id, { hub });
      const rows = asRows(await Players.list('-updated_date', 60));
      const players = rows
        .filter((r: any) => r && r.id !== player.id && r.hub && now - Number(r.hub.at || 0) < HUB_FRESH_MS)
        .slice(0, 24)
        .map((r: any) => ({ id: r.id, name: r.name, op: r.hub.op, x: r.hub.x, z: r.hub.z, yaw: r.hub.yaw }));
      const seen = num(body.seen);
      const ledger = (Array.isArray(player.trade_ledger) ? player.trade_ledger : []).filter((e: any) => e && e.seq > seen);
      return Response.json({
        players,
        inbox: liveOffers(player.trade_inbox, now),
        outbox: liveOffers(player.trade_outbox, now),
        ledger,
      });
    }

    if (action === 'hubLeave') {
      await Players.update(player.id, { hub: { at: 0 } });
      return Response.json({ ok: true });
    }

    if (action === 'hubProfile') {
      const id = String(body.id || '');
      const target = id === player.id ? player : await Players.get(id).catch(() => null);
      if (!target) return fail(404, 'That player is gone.');
      const progress = applyLedger(target.progress || {}, target.trade_ledger) || {};
      const armory = armoryOf(progress);
      const byId = new Map(armory.map((i: any) => [i?.id, i]));
      const ops = Object.entries(progress.ops || {}).map(([opId, op]: [string, any]) => ({
        id: opId.slice(0, 16),
        level: num(op?.level, 99),
        equipped: Object.fromEntries(
          ['weapon', 'core', 'armor'].map((slot) => [slot, slimItem(byId.get(op?.equipped?.[slot]))])
        ),
      }));
      return Response.json({
        id: target.id,
        name: target.name,
        operatorId: String(target.profile?.operatorId || '').slice(0, 16),
        ops,
        armory: armory.slice(0, ARMORY_CAP).map(slimItem),
      });
    }

    if (action === 'tradeOffer') {
      const now = Date.now();
      const to = String(body.to || '');
      if (!to || to === player.id) return fail(400, 'Pick another player.');
      const target = await Players.get(to).catch(() => null);
      if (!target) return fail(404, 'That player is gone.');
      const mine = applyLedger(player.progress || {}, player.trade_ledger) || {};
      const give = armoryOf(mine).find((i: any) => i?.id === body.give);
      if (!give) return fail(400, 'Pick one of your items to offer.');
      const theirs = applyLedger(target.progress || {}, target.trade_ledger) || {};
      const ask = body.ask ? armoryOf(theirs).find((i: any) => i?.id === body.ask) : null;
      if (body.ask && !ask) return fail(400, 'They no longer have that item.');
      const outbox = liveOffers(player.trade_outbox, now);
      const inbox = liveOffers(target.trade_inbox, now);
      if (outbox.length >= MAX_OUTGOING) return fail(429, `You can have ${MAX_OUTGOING} offers out at once. Cancel one first.`);
      if (inbox.length >= MAX_INBOX) return fail(429, `${target.name} has too many offers waiting.`);
      if (outbox.some((o: any) => o.to === target.id && o.give === give.id)) return fail(409, 'You already offered them that item.');
      const offer = {
        id: randomHex(8),
        from: player.id,
        from_name: player.name,
        to: target.id,
        to_name: target.name,
        give: give.id,
        give_item: slimItem(give),
        ask: ask ? ask.id : null,
        ask_item: ask ? slimItem(ask) : null,
        at: now,
      };
      await Players.update(target.id, { trade_inbox: [...inbox, offer] });
      await Players.update(player.id, { trade_outbox: [...outbox, offer] });
      return Response.json({ ok: true, offer });
    }

    if (action === 'tradeAnswer') {
      const now = Date.now();
      const id = String(body.id || '');
      const offer = liveOffers(player.trade_inbox, now).find((o: any) => o.id === id);
      if (!offer) return fail(404, 'That offer is gone.');
      const sender = await Players.get(offer.from).catch(() => null);
      if (!body.accept || !sender) {
        await Players.update(player.id, { trade_inbox: liveOffers(player.trade_inbox, now).filter((o: any) => o.id !== id) });
        if (sender) await Players.update(sender.id, { trade_outbox: liveOffers(sender.trade_outbox, now).filter((o: any) => o.id !== id) });
        return body.accept ? fail(404, 'That player is gone.') : Response.json({ ok: true, declined: true });
      }
      const result: any = settleTrade(sender, player, offer, () => randomHex(6), now);
      if (result.error) {
        await Players.update(player.id, { trade_inbox: liveOffers(player.trade_inbox, now).filter((o: any) => o.id !== id) });
        await Players.update(sender.id, { trade_outbox: liveOffers(sender.trade_outbox, now).filter((o: any) => o.id !== id) });
        return fail(409, result.error);
      }
      await Players.update(sender.id, result.sender);
      await Players.update(player.id, result.receiver);
      return Response.json({ ok: true, ledger: [result.receiverEntry] });
    }

    if (action === 'tradeCancel') {
      const now = Date.now();
      const id = String(body.id || '');
      const offer = liveOffers(player.trade_outbox, now).find((o: any) => o.id === id);
      await Players.update(player.id, { trade_outbox: liveOffers(player.trade_outbox, now).filter((o: any) => o.id !== id) });
      if (offer) {
        const target = await Players.get(offer.to).catch(() => null);
        if (target) await Players.update(target.id, { trade_inbox: liveOffers(target.trade_inbox, now).filter((o: any) => o.id !== id) });
      }
      return Response.json({ ok: true });
    }

    if (action === 'signout') {
      const secret = String(body.token).split('.', 2)[1];
      const hash = await sha256(secret);
      const sessions = (Array.isArray(player.sessions) ? player.sessions : []).filter((s: any) => s && !safeEqual(s.hash, hash));
      await Players.update(player.id, { sessions });
      return Response.json({ ok: true });
    }

    return fail(400, 'Unknown action.');
  } catch (error) {
    return Response.json({ error: (error as Error)?.message || 'Server error' }, { status: 500 });
  }
});
