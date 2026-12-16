import { playerStorage } from '@/lib/eclipseAccount';

// Saved under the signed-in player (see eclipseAccount.js), not on this phone.
const KEY = 'eclipse.profile.v1';

const BLANK = { callsign: '', bestScore: 0, bestWave: 0, runs: 0, operatorId: 'vanguard' };

export function loadProfile() {
  try {
    const raw = playerStorage.getItem(KEY);
    return { ...BLANK, ...(raw ? JSON.parse(raw) : {}) };
  } catch {
    return { ...BLANK };
  }
}

export function saveProfile(patch) {
  const next = { ...loadProfile(), ...patch };
  try {
    playerStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* storage unavailable */
  }
  return next;
}

export function recordRun({ score = 0, wave = 0 }) {
  const profile = loadProfile();
  return saveProfile({
    bestScore: Math.max(profile.bestScore, score),
    bestWave: Math.max(profile.bestWave, wave),
    runs: profile.runs + 1,
  });
}
