import { createClient } from '@supabase/supabase-js';
import { hubCall } from '@/lib/eclipseAccount';
import { makePlayerId } from './mesh';

/*
 * Online setup. The realtime server's address and public key come from the game's backend
 * (app settings), so they are never written into the code. A test page may set
 * window.__ECLIPSE_ONLINE__ = { url, key, name } to skip the sign-in.
 */

let cached = null;

export async function getOnline() {
  if (cached) return cached;
  let url;
  let key;
  let me;
  const override = typeof window !== 'undefined' ? window.__ECLIPSE_ONLINE__ : null;
  if (override && override.url && override.key) {
    url = override.url;
    key = override.key;
    me = { id: override.id || makePlayerId(), name: String(override.name || 'Guest').slice(0, 16) };
  } else {
    const res = await hubCall('onlineConfig');
    url = res.url;
    key = res.key;
    // A fresh id per page keeps two tabs of the same player apart; the name is the player's.
    me = { id: makePlayerId(), name: String(res.player?.name || 'Operator').slice(0, 16), account: res.player?.id };
  }
  const client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    realtime: { params: { eventsPerSecond: 20 } },
  });
  cached = { client, me };
  return cached;
}
