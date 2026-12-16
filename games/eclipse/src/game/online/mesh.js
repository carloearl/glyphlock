/*
 * Online rooms for Project Eclipse.
 *
 * The online server (Supabase Realtime) only finds the other players and links their
 * phones: a room is one channel, presence is the roster, and broadcast carries the WebRTC
 * hand-shake. Gameplay then flows phone to phone over two data channels per player:
 *   fast  unordered, no resends (positions, enemy snapshots)
 *   sure  ordered and reliable (hits, kills, waves, start/end)
 * If a direct link can't be made (some mobile networks block it), messages fall back to the
 * server channel at a throttled rate so the match still runs, just less smoothly.
 * Original to Project Eclipse.
 */

const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];
const FALLBACK_FAST_GAP = 1 / 4; // seconds between fallback sends of each kind of fast message

export const ROOM_CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function makeRoomCode(rand = Math.random) {
  let code = '';
  for (let i = 0; i < 4; i += 1) code += ROOM_CODE_LETTERS[Math.floor(rand() * ROOM_CODE_LETTERS.length)];
  return code;
}

export function cleanRoomCode(value) {
  return String(value || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4);
}

export function makePlayerId() {
  const bytes = new Uint8Array(6);
  (globalThis.crypto || window.crypto).getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** One room: roster, direct links to every other player, and send/receive. */
export class MeshRoom {
  /**
   * @param {object} o
   * @param {any} o.client supabase client
   * @param {string} o.code room code
   * @param {{id:string,name:string}} o.me
   * @param {(from:string,type:string,data:any)=>void} o.onMessage
   * @param {(roster:any[])=>void} o.onRoster
   * @param {any} [o.RTC] RTCPeerConnection (for tests)
   */
  constructor({ client, code, me, onMessage, onRoster, RTC }) {
    this.client = client;
    this.code = code;
    this.me = me;
    this.meta = {};
    this.onMessage = onMessage || (() => {});
    this.onRoster = onRoster || (() => {});
    this.RTC = RTC || (typeof RTCPeerConnection !== 'undefined' ? RTCPeerConnection : null);
    this.peers = new Map();
    this.roster = [];
    this.channel = null;
    this.closed = false;
    this.lastFallback = new Map();
    this.stats = { direct: 0, relayed: 0 };
  }

  async join(meta = {}) {
    this.meta = { ...meta, joinedAt: meta.joinedAt || Date.now() };
    const channel = this.client.channel(`eclipse-room-${this.code}`, {
      config: { broadcast: { self: false, ack: false }, presence: { key: this.me.id } },
    });
    this.channel = channel;
    channel.on('presence', { event: 'sync' }, () => this.syncRoster());
    channel.on('broadcast', { event: 'sig' }, ({ payload }) => this.onSignal(payload));
    channel.on('broadcast', { event: 'msg' }, ({ payload }) => {
      if (!payload || payload.from === this.me.id) return;
      if (payload.to && payload.to !== this.me.id) return;
      this.stats.relayed += 1;
      this.onMessage(payload.from, payload.t, payload.d);
    });
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('The online server did not answer')), 12000);
      channel.subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          clearTimeout(timer);
          await channel.track({ id: this.me.id, name: this.me.name, ...this.meta });
          resolve();
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          clearTimeout(timer);
          reject(new Error('Could not reach the online server'));
        }
      });
    });
    return this;
  }

  /** Change what this player shows in the roster (team, ready, host). */
  async setMeta(meta) {
    this.meta = { ...this.meta, ...meta };
    if (this.channel && !this.closed) await this.channel.track({ id: this.me.id, name: this.me.name, ...this.meta });
  }

  syncRoster() {
    if (!this.channel) return;
    const state = this.channel.presenceState();
    const roster = Object.values(state)
      .map((metas) => metas[metas.length - 1])
      .filter((m) => m && m.id)
      .sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0));
    this.roster = roster;
    const ids = new Set(roster.map((m) => m.id));
    // Link to everyone new; the player with the smaller id makes the offer.
    roster.forEach((m) => {
      if (m.id === this.me.id || this.peers.has(m.id)) return;
      if (this.me.id < m.id) this.connect(m.id, true);
    });
    // Drop links to players who left.
    [...this.peers.keys()].forEach((id) => {
      if (!ids.has(id)) this.dropPeer(id);
    });
    this.onRoster(roster);
  }

  signal(to, kind, data) {
    this.channel?.send({ type: 'broadcast', event: 'sig', payload: { to, from: this.me.id, kind, data } });
  }

  connect(id, initiator) {
    if (!this.RTC || this.closed) return null;
    const pc = new this.RTC({ iceServers: ICE });
    const peer = { id, pc, fast: null, sure: null, queue: [] };
    this.peers.set(id, peer);
    pc.onicecandidate = (e) => {
      if (e.candidate) this.signal(id, 'ice', e.candidate.toJSON ? e.candidate.toJSON() : e.candidate);
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed') this.dropPeer(id, true);
    };
    const wire = (dc) => {
      dc.onmessage = (e) => {
        let msg;
        try {
          msg = JSON.parse(e.data);
        } catch {
          return;
        }
        this.stats.direct += 1;
        this.onMessage(id, msg.t, msg.d);
      };
      if (dc.label === 'fast') peer.fast = dc;
      else peer.sure = dc;
    };
    if (initiator) {
      wire(pc.createDataChannel('fast', { ordered: false, maxRetransmits: 0 }));
      wire(pc.createDataChannel('sure', { ordered: true }));
      pc.createOffer()
        .then((offer) => pc.setLocalDescription(offer))
        .then(() => this.signal(id, 'offer', { type: pc.localDescription.type, sdp: pc.localDescription.sdp }))
        .catch(() => this.dropPeer(id, true));
    } else {
      pc.ondatachannel = (e) => wire(e.channel);
    }
    return peer;
  }

  async onSignal(p) {
    if (!p || p.to !== this.me.id || this.closed) return;
    let peer = this.peers.get(p.from);
    try {
      if (p.kind === 'offer') {
        if (peer) this.dropPeer(p.from);
        peer = this.connect(p.from, false);
        if (!peer) return;
        await peer.pc.setRemoteDescription(p.data);
        const answer = await peer.pc.createAnswer();
        await peer.pc.setLocalDescription(answer);
        this.signal(p.from, 'answer', { type: peer.pc.localDescription.type, sdp: peer.pc.localDescription.sdp });
        peer.queue.splice(0).forEach((c) => peer.pc.addIceCandidate(c).catch(() => {}));
      } else if (p.kind === 'answer' && peer) {
        await peer.pc.setRemoteDescription(p.data);
        peer.queue.splice(0).forEach((c) => peer.pc.addIceCandidate(c).catch(() => {}));
      } else if (p.kind === 'ice') {
        if (!peer) return;
        if (peer.pc.remoteDescription) await peer.pc.addIceCandidate(p.data).catch(() => {});
        else peer.queue.push(p.data);
      }
    } catch {
      this.dropPeer(p.from, true);
    }
  }

  dropPeer(id, keepRelay = false) {
    const peer = this.peers.get(id);
    if (!peer) return;
    try {
      peer.pc.close();
    } catch {
      /* already closed */
    }
    this.peers.delete(id);
    // A failed link stays as relay-only: mark it so no new offer is made for it.
    if (keepRelay) this.peers.set(id, { id, pc: { close() {} }, fast: null, sure: null, queue: [], relay: true });
  }

  /** True when every other player in the roster has an open direct link. */
  allDirect() {
    return this.roster.every((m) => m.id === this.me.id || this.peers.get(m.id)?.sure?.readyState === 'open');
  }

  /**
   * Sends a message to everyone (or one player with `to`). Fast messages that can't go
   * direct are relayed at most a few times a second; sure messages are always relayed.
   */
  send(t, d, { sure = false, to = null } = {}) {
    if (this.closed) return;
    const text = JSON.stringify({ t, d });
    let needRelay = false;
    const targets = to ? [to] : this.roster.map((m) => m.id).filter((id) => id !== this.me.id);
    for (const id of targets) {
      const peer = this.peers.get(id);
      const dc = sure ? peer?.sure : peer?.fast || peer?.sure;
      if (dc && dc.readyState === 'open') {
        try {
          dc.send(text);
          continue;
        } catch {
          /* fall through to relay */
        }
      }
      needRelay = true;
    }
    if (!needRelay || !this.channel) return;
    const now = performance.now() / 1000;
    if (!sure && now - (this.lastFallback.get(t) || 0) < FALLBACK_FAST_GAP) return;
    if (!sure) this.lastFallback.set(t, now);
    this.channel.send({ type: 'broadcast', event: 'msg', payload: { from: this.me.id, to, t, d } });
  }

  async leave() {
    this.closed = true;
    [...this.peers.keys()].forEach((id) => this.dropPeer(id));
    this.peers.clear();
    if (this.channel) {
      try {
        await this.channel.untrack();
      } catch {
        /* ignore */
      }
      await this.client.removeChannel(this.channel);
    }
    this.channel = null;
  }
}
