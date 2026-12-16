import { useSyncExternalStore } from 'react';
import { base44 } from '@/api/base44Client';

/*
 * The signed-in Eclipse player. Progress, profile, operator tweaks and settings live on the
 * server under the player's name and PIN; this module keeps a copy in memory and saves changes
 * back a moment after they happen (and right away when a run ends or the page is hidden).
 *
 * Game modules read and write through `playerStorage`, which looks like localStorage but is
 * backed by the signed-in player, so nothing is ever saved to this phone without a player.
 */

const SESSION_KEY = 'eclipse.session.v1';
const MIGRATED_KEY = 'eclipse.migrated.v1';
const FIELD_FOR_KEY = {
  'eclipse.progress.v1': 'progress',
  'eclipse.profile.v1': 'profile',
  'eclipse.operators.v1': 'operators',
};
const SAVE_DELAY = 1500;

let state = { status: 'loading', player: null, data: null, error: '', notice: '' };
let dirty = new Set();
let saveTimer = null;
let saving = null;
const listeners = new Set();

function emit() {
  listeners.forEach((fn) => fn());
}

function setState(patch) {
  state = { ...state, ...patch };
  emit();
}

function readToken() {
  try {
    return window.localStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

function writeToken(token) {
  try {
    if (token) window.localStorage.setItem(SESSION_KEY, token);
    else window.localStorage.removeItem(SESSION_KEY);
  } catch {
    /* storage blocked: the player signs in again next visit */
  }
}

async function call(action, payload = {}) {
  try {
    const res = await base44.functions.invoke('eclipse-account', { action, token: readToken(), ...payload });
    return res.data;
  } catch (err) {
    const data = err?.response?.data || {};
    const error = new Error(data.error || err?.message || 'Could not reach the server.');
    error.status = err?.response?.status || 0;
    error.data = data;
    throw error;
  }
}

/* ---------- moving progress saved on this phone (before accounts) into a player ---------- */

function legacyData() {
  try {
    if (window.localStorage.getItem(MIGRATED_KEY)) return null;
    const out = {};
    let found = false;
    Object.entries(FIELD_FOR_KEY).forEach(([key, field]) => {
      const raw = window.localStorage.getItem(key);
      if (raw) {
        out[field] = JSON.parse(raw);
        found = true;
      }
    });
    if (!found || !out.progress) return null;
    return out;
  } catch {
    return null;
  }
}

function clearLegacy() {
  try {
    Object.keys(FIELD_FOR_KEY).forEach((key) => window.localStorage.removeItem(key));
    window.localStorage.setItem(MIGRATED_KEY, new Date().toISOString());
  } catch {
    /* ignore */
  }
}

async function adopt(result) {
  writeToken(result.token || readToken());
  let data = { progress: null, profile: null, operators: null, settings: null, ...(result.data || {}) };
  let notice = '';
  const legacy = result.fresh && !data.progress?.partyExpedition ? legacyData() : null;
  if (legacy) {
    try {
      const moved = { progress: legacy.progress, operators: legacy.operators || data.operators };
      if (legacy.profile) moved.profile = { ...legacy.profile, callsign: result.player.name };
      await call('save', { data: moved, migrate: true });
      data = { ...data, ...moved };
      clearLegacy();
      notice = `Moved the progress saved on this phone into ${result.player.name}.`;
    } catch {
      /* leave the phone's copy in place; it can be moved on a later sign-in */
    }
  }
  dirty = new Set();
  setState({ status: 'signedIn', player: result.player, data, error: '', notice });
}

export async function createPlayer(name, pin) {
  const result = await call('create', { name, pin });
  await adopt(result);
}

export async function signIn(name, pin) {
  const result = await call('signin', { name, pin });
  await adopt(result);
}

export async function resumeSession() {
  if (!readToken()) {
    setState({ status: 'signedOut', player: null, data: null });
    return;
  }
  try {
    const result = await call('resume');
    await adopt(result);
  } catch (err) {
    if (err.status === 401) writeToken(null);
    setState({
      status: 'signedOut',
      player: null,
      data: null,
      error: err.status === 401 ? '' : 'Could not reach the server. Check your connection and try again.',
    });
  }
}

export async function signOut() {
  await flushSave();
  try {
    await call('signout');
  } catch {
    /* the token is dropped below either way */
  }
  writeToken(null);
  dirty = new Set();
  setState({ status: 'signedOut', player: null, data: null, error: '', notice: '' });
}

export function clearNotice() {
  if (state.notice) setState({ notice: '' });
}

/* ---------- data and saving ---------- */

export function getData(field) {
  return state.data ? state.data[field] ?? null : null;
}

export function setData(field, value) {
  if (state.status !== 'signedIn' || !state.data) return;
  state = { ...state, data: { ...state.data, [field]: value } };
  dirty.add(field);
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    flushSave();
  }, SAVE_DELAY);
  emit();
}

export async function flushSave() {
  clearTimeout(saveTimer);
  if (saving) await saving.catch(() => {});
  if (!dirty.size || state.status !== 'signedIn') return;
  const fields = [...dirty];
  dirty = new Set();
  const payload = {};
  fields.forEach((f) => {
    payload[f] = state.data[f] ?? null;
  });
  saving = call('save', { data: payload });
  try {
    const res = await saving;
    // A trade may have settled while this save was on its way: the server sends back progress
    // with those trades applied, which replaces ours if nothing changed here in the meantime.
    if (res?.progress && fields.includes('progress') && state.data?.progress === payload.progress && !dirty.has('progress')) {
      state = { ...state, data: { ...state.data, progress: res.progress } };
      emit();
    }
  } catch (err) {
    if (err.status === 401) {
      writeToken(null);
      setState({ status: 'signedOut', player: null, data: null, error: 'Signed out. Sign in again with your PIN.' });
    } else {
      fields.forEach((f) => dirty.add(f));
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => {
        flushSave();
      }, 8000);
    }
  } finally {
    saving = null;
  }
}

export async function logRun(run) {
  if (state.status !== 'signedIn') return;
  try {
    await call('logRun', { run });
  } catch {
    /* a lost run log never interrupts play */
  }
}

export async function loadHistory() {
  return call('history');
}

/** Social hub and trading calls (presence, player profiles, trade offers). */
export async function hubCall(action, payload = {}) {
  if (state.status !== 'signedIn') throw new Error('Sign in first.');
  return call(action, payload);
}

/** localStorage look-alike backed by the signed-in player (nothing is kept without one). */
export const playerStorage = {
  getItem(key) {
    const field = FIELD_FOR_KEY[key];
    const value = field ? getData(field) : null;
    return value == null ? null : JSON.stringify(value);
  },
  setItem(key, raw) {
    const field = FIELD_FOR_KEY[key];
    if (!field) return;
    setData(field, JSON.parse(raw));
  },
  removeItem(key) {
    const field = FIELD_FOR_KEY[key];
    if (field) setData(field, null);
  },
};

export function getPlayerState() {
  return state;
}

function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function usePlayer() {
  return useSyncExternalStore(subscribe, getPlayerState, getPlayerState);
}

if (typeof window !== 'undefined') {
  resumeSession();
  const flush = () => {
    if (dirty.size) flushSave();
  };
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) flush();
  });
}
