import * as THREE from 'three';
import { groundHeight } from '../world';
import { levelDifficulty } from '../campaign';
import { rollUpgrades } from '../upgrades';
import { strikeConfig } from '../strikes';
import { getOnline } from './config';
import { MeshRoom, cleanRoomCode, makeRoomCode } from './mesh';
import { RemoteAvatar } from './avatars';

/*
 * Online play for Project Eclipse.
 *
 * Co-op strike (2 or 3 players): the player who made the room runs the fight. Their phone
 * spawns the enemies and decides every kill; the others see the same enemies, shoot them,
 * and their hits are sent to the host. Each phone still runs the enemies' aim at its own
 * player, so everyone takes fire. No AI teammates online; foes get tougher per player.
 * When you drop with no Eclipse Core, a teammate standing next to you for 2 seconds brings
 * you back. If everyone is down, the strike fails.
 *
 * 3v3 (2 to 6 players): every phone is in charge of its own player. A hit on someone from
 * the other team is sent to them and their phone takes the damage. First team to 15 kills,
 * or the higher score after 6 minutes. Down players come back at their team's side.
 * Original to Project Eclipse.
 */

export const MAX_PLAYERS = { coop: 3, pvp: 6 };
export const PVP_TARGET = 15;
export const PVP_SECONDS = 360;
const PVP_DAMAGE = 0.4;
const PVP_RESPAWN = 3;
const STATE_GAP = 1 / 15;
const SNAP_GAP = 1 / 10;
const REVIVE_RANGE = 2.8;
const REVIVE_TIME = 2;

function flagsOf(e) {
  return (e.netDowned ? 1 : 0) | (e.time < (e.invulnEnd || 0) ? 2 : 0);
}

export class OnlineSession {
  constructor({ room, me, onChange }) {
    this.room = room;
    this.me = me;
    this.onChange = onChange || (() => {});
    this.roster = [];
    this.kind = 'coop';
    this.strikeId = 'relay';
    this.started = null;
    this.engine = null;
    this.avatars = new Map();
    this.enemies = new Map();
    this.missing = new Map();
    this.reviving = new Map();
    this.error = '';
    this.ended = false;
    this.onStart = null;
    this.sendAcc = 0;
    this.snapAcc = 0;
    this.lastHitBy = null;
    this.applyingKill = false;
  }

  /** Makes (create) or joins a room. */
  static async open({ code, create = false, kind = 'coop', strikeId = 'relay', onChange }) {
    const { client, me } = await getOnline();
    const roomCode = create ? makeRoomCode() : cleanRoomCode(code);
    if (roomCode.length !== 4) throw new Error('Room codes are 4 letters and numbers.');
    let session = null;
    const room = new MeshRoom({
      client,
      code: roomCode,
      me,
      onMessage: (from, t, d) => session?.onMessage(from, t, d),
      onRoster: (roster) => session?.onRoster(roster),
    });
    session = new OnlineSession({ room, me, onChange });
    session.code = roomCode;
    session.kind = kind;
    session.strikeId = strikeId;
    await room.join(create ? { host: true, kind, strike: strikeId } : {});
    return session;
  }

  /* ---------------- lobby ---------------- */

  get hostEntry() {
    return this.roster.find((m) => m.host) || null;
  }

  get isHost() {
    if (this.started) return this.started.host === this.me.id;
    return this.hostEntry?.id === this.me.id;
  }

  get mirror() {
    return Boolean(this.started && this.started.kind === 'coop' && !this.isHost);
  }

  get mode() {
    return this.started?.kind || this.kind;
  }

  onRoster(roster) {
    this.roster = roster;
    const host = this.hostEntry;
    if (host && !this.started) {
      this.kind = host.kind || this.kind;
      this.strikeId = host.strike || this.strikeId;
    }
    if (this.started && this.engine) {
      const ids = new Set(roster.map((m) => m.id));
      // Someone left mid-match.
      [...this.avatars.keys()].forEach((id) => {
        if (ids.has(id)) return;
        const av = this.avatars.get(id);
        this.engine.fx('note', { text: `${av.name} left` });
        av.dispose();
        this.avatars.delete(id);
      });
      // The host closes the room when a won strike ends; only a host leaving mid-fight ends it here.
      if (this.started.kind === 'coop' && !ids.has(this.started.host) && !this.ended && !this.engine.missionDone) {
        this.engine.setBanner('Host left', 'The strike ended', 'danger');
        this.end();
        this.engine.gameOver(true);
      }
    }
    this.onChange(this);
  }

  /** Host: pick co-op (with a strike) or 3v3. */
  async choose(kind, strikeId = this.strikeId) {
    if (!this.isHost || this.started) return;
    this.kind = kind;
    this.strikeId = strikeId;
    await this.room.setMeta({ host: true, kind, strike: strikeId });
    this.onChange(this);
  }

  canStart() {
    if (!this.isHost || this.started) return false;
    const n = this.roster.length;
    if (n > MAX_PLAYERS[this.kind]) return false;
    return this.kind === 'pvp' ? n >= 2 : n >= 1;
  }

  /** Host: everyone in the room deploys together. */
  start() {
    if (!this.canStart()) return;
    const teams = {};
    // Teams alternate by join order, so 2v2 or 3v3 come out even.
    this.roster.forEach((m, i) => {
      teams[m.id] = this.kind === 'pvp' ? (i % 2 === 0 ? 'A' : 'B') : 'coop';
    });
    const names = Object.fromEntries(this.roster.map((m) => [m.id, m.name]));
    const msg = { kind: this.kind, strike: this.strikeId, host: this.me.id, teams, names, at: Date.now() };
    this.room.send('start', msg, { sure: true });
    this.handleStart(msg);
  }

  handleStart(msg) {
    if (this.started) return;
    this.started = msg;
    this.ended = false;
    this.onChange(this);
    this.onStart?.(this);
  }

  /** What Play needs to deploy: the mode, level and strike for this match. */
  deployPlan() {
    const s = this.started;
    if (!s) return null;
    if (s.kind === 'pvp') return { mode: 'match', level: 1, strike: null };
    const strike = strikeConfig(s.strike);
    const players = Object.keys(s.teams).length;
    // Foes scale with the squad (not with AI teammates, who stay home online).
    const scale = players >= 3 ? 1.4 : players === 2 ? 1.25 : 1;
    return { mode: 'mission', level: strike?.level || 1, strike: strike ? { ...strike, diff: { ...strike.diff, hp: strike.diff.hp * scale }, online: true } : null };
  }

  attach(engine) {
    this.engine = engine;
    engine.setNet(this);
  }

  async leave() {
    this.end();
    if (this.engine?.net === this) this.engine.setNet(null);
    this.engine = null;
    await this.room.leave();
  }

  /** Stops the match side (avatars, mirrored enemies); the room stays open. */
  end() {
    this.ended = true;
    this.avatars.forEach((av) => av.dispose());
    this.avatars.clear();
    this.enemies.clear();
    this.missing.clear();
  }

  /* ---------------- messages ---------------- */

  onMessage(from, t, d) {
    if (t === 'start') {
      if (this.hostEntry?.id === from || !this.hostEntry) this.handleStart(d);
      return;
    }
    if (!this.started || !this.engine || this.ended) return;
    const e = this.engine;
    switch (t) {
      case 'p':
        this.avatarFor(from)?.apply(d);
        break;
      case 'es':
        if (this.mirror && from === this.started.host) this.applySnapshot(d);
        break;
      case 'wave':
        if (this.mirror && from === this.started.host) this.mirrorWave(d.wave);
        break;
      case 'hit':
        if (this.isHost && this.started.kind === 'coop') {
          const enemy = e.enemyById.get(d.id);
          if (enemy && !enemy.dead && !enemy.netPlayer) {
            this.lastHitBy = from;
            e.damageEnemy(enemy, Math.max(0, Math.min(5000, Number(d.amt) || 0)), { crit: Boolean(d.crit), armorMult: Number(d.am) || 0.6, silent: true });
            this.lastHitBy = null;
          }
        }
        break;
      case 'k':
        if (this.mirror && from === this.started.host) this.mirrorKill(d);
        break;
      case 'revive':
        if (d.to === this.me.id) this.revived(from);
        break;
      case 'end':
        if (from === this.started.host && this.started.kind === 'coop') {
          this.end();
          e.gameOver();
        }
        break;
      case 'phit':
        if (d.to === this.me.id && this.started.kind === 'pvp') this.takePvpHit(from, d);
        break;
      case 'died':
        if (this.started.kind === 'pvp') this.scoreDeath(from, d.by);
        break;
      default:
        break;
    }
  }

  avatarFor(id) {
    if (id === this.me.id || !this.started?.teams?.[id]) return null;
    let av = this.avatars.get(id);
    if (!av) {
      const team = this.started.teams[id];
      const mine = this.started.teams[this.me.id];
      av = new RemoteAvatar(this.engine, {
        id,
        name: this.started.names?.[id] || 'Player',
        team,
        hostile: this.started.kind === 'pvp' && team !== mine,
        index: this.avatars.size + 1,
      });
      this.avatars.set(id, av);
    }
    return av;
  }

  /* ---------------- every frame (from the engine, after enemies move) ---------------- */

  update(dt) {
    if (!this.started || this.ended) return;
    const e = this.engine;
    this.sendAcc += dt;
    if (this.sendAcc >= STATE_GAP) {
      this.sendAcc = 0;
      const r = (v) => Math.round(v * 100) / 100;
      this.room.send('p', [r(e.pos.x), r(e.pos.y), r(e.pos.z), r(e.yaw), r(e.pitch), Math.ceil(e.health), e.maxHealth, flagsOf(e), e.shots || 0]);
    }
    this.avatars.forEach((av) => av.update(dt));

    if (this.started.kind === 'coop') {
      if (this.isHost) this.hostTick(dt);
      else this.mirrorTick(dt);
      this.reviveTick(dt);
    } else this.pvpTick(dt);
  }

  /* ---------------- co-op: host side ---------------- */

  hostTick(dt) {
    const e = this.engine;
    this.snapAcc += dt;
    if (this.snapAcc >= SNAP_GAP) {
      this.snapAcc = 0;
      const r = (v) => Math.round(v * 100) / 100;
      const list = e.enemies
        .filter((en) => !en.dead && !en.netPlayer)
        .map((en) => [en.id, en.type, r(en.group.position.x), r(en.group.position.y), r(en.group.position.z), r(en.group.rotation.y), Math.ceil(en.hp), Math.ceil(en.maxHp), Math.ceil(en.armor || 0), en.elite ? 1 : 0]);
      this.room.send('es', { w: e.wave, e: list });
    }
    // Everyone down: the strike is lost.
    if (!e.missionDone && e.netDowned && [...this.avatars.values()].every((av) => av.state.down)) {
      this.room.send('end', { result: 'fail' }, { sure: true });
      this.end();
      e.gameOver();
    }
  }

  /** Engine hook: a wave started (host tells the squad). */
  onWave(wave) {
    if (this.started?.kind === 'coop' && this.isHost) this.room.send('wave', { wave }, { sure: true });
  }

  /**
   * Engine hook at the top of killEnemy. Host: tell the squad who got it; if a teammate's
   * shot did it, they get the score and drops on their phone. Returns true when handled.
   */
  onKill(enemy, crit) {
    const s = this.started;
    if (!s || s.kind !== 'coop' || this.ended) return false;
    const e = this.engine;
    if (this.isHost) {
      const by = this.lastHitBy || this.me.id;
      this.room.send('k', { id: enemy.id, crit: Boolean(crit), by }, { sure: true });
      if (by === this.me.id) return false;
      e.spawnBurst(enemy.center.clone(), enemy.def.shell, enemy.def.boss ? 48 : 16);
      if (enemy.def.boss) this.bossDown(enemy, by);
      if (e.boss && e.boss.id === enemy.id) e.boss = null;
      e.retireEnemy(enemy);
      return true;
    }
    // Teammates never decide a kill on their own; the host's word comes as 'k'.
    return !this.applyingKill;
  }

  bossDown(enemy, by) {
    const e = this.engine;
    e.missionDone = true;
    e.missionEndAt = e.time + 3.2;
    e.boss = null;
    e.shake = 1.2;
    e.spawnShock(enemy.center.clone(), 10, enemy.def.emissive || 0xffffff, false, 0.9);
    const who = this.started.names?.[by] || 'Your squad';
    e.setBanner('Mission complete', `${enemy.name || enemy.def.name} destroyed by ${who}`, 'good');
    e.sfx.levelUp();
  }

  /* ---------------- co-op: teammate side ---------------- */

  /** Engine hook in damageEnemy: a teammate's hit goes to the host. */
  sendHit(enemy, amount, crit, armorMult) {
    if (!this.mirror || enemy.netId == null) return;
    enemy.netHitAt = this.engine.time;
    this.room.send('hit', { id: enemy.netId, amt: Math.round(amount * 10) / 10, crit: crit ? 1 : 0, am: armorMult }, { sure: true });
  }

  applySnapshot(d) {
    const e = this.engine;
    if (!d || !Array.isArray(d.e)) return;
    if (d.w && e.wave !== d.w) this.mirrorWave(d.w);
    const seen = new Set();
    for (const row of d.e) {
      const [id, type, x, y, z, ry, hp, maxHp, armor, elite] = row;
      if (!Number.isFinite(x) || !Number.isFinite(z)) continue;
      seen.add(id);
      let enemy = this.enemies.get(id);
      if (!enemy || enemy.dead) {
        if (enemy?.dead) continue;
        enemy = e.spawnEnemy(type, null, { at: { x, z }, elite: Boolean(elite) });
        if (!enemy) continue;
        enemy.netId = id;
        enemy.netTarget = new THREE.Vector3(x, y, z);
        enemy.netYaw = ry;
        enemy.maxHp = maxHp;
        enemy.hp = hp;
        enemy.armor = armor;
        enemy.maxArmor = Math.max(armor, enemy.maxArmor || 0);
        this.enemies.set(id, enemy);
        continue;
      }
      enemy.netTarget.set(x, y, z);
      enemy.netYaw = ry;
      // Keep our own unconfirmed hits, unless the host clearly disagrees for a while.
      const recent = e.time - (enemy.netHitAt || -9) < 0.6;
      enemy.hp = recent ? Math.min(enemy.hp, hp) : hp;
      enemy.armor = recent ? Math.min(enemy.armor, armor) : armor;
      if (e.boss && e.boss.id === enemy.id) {
        e.boss.hp = Math.max(0, enemy.hp);
        e.boss.armor = enemy.armor;
      }
    }
    // Gone from the host without a kill (cleared away): take them off here too.
    this.enemies.forEach((enemy, id) => {
      if (seen.has(id)) {
        this.missing.delete(id);
        return;
      }
      const n = (this.missing.get(id) || 0) + 1;
      this.missing.set(id, n);
      if (n >= 3) {
        this.enemies.delete(id);
        this.missing.delete(id);
        if (!enemy.dead) e.removeEnemy(enemy);
      }
    });
  }

  mirrorTick(dt) {
    const e = this.engine;
    const k = 1 - Math.exp(-10 * dt);
    this.enemies.forEach((enemy) => {
      if (enemy.dead || !enemy.netTarget) return;
      const p = enemy.group.position;
      p.lerp(enemy.netTarget, k);
      let dy = enemy.netYaw - enemy.group.rotation.y;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      enemy.group.rotation.y += dy * k;
      enemy.center.set(p.x, p.y + enemy.def.centerY, p.z);
      enemy.knock?.set(0, 0, 0);
    });
    e.queue = [];
  }

  /** Host started a new wave: same wave here, with an upgrade picked for you. */
  mirrorWave(wave) {
    const e = this.engine;
    if (!wave || wave === e.wave) return;
    if (e.wave > 0 && wave > e.wave) {
      const pick = rollUpgrades(e.taken, 1)[0];
      e.offering = true;
      e.chooseUpgrade(pick?.id);
      if (pick) e.fx('note', { text: `Upgrade: ${pick.name}` });
    }
    if (e.wave !== wave) e.startWave(wave);
  }

  mirrorKill(d) {
    const e = this.engine;
    const enemy = this.enemies.get(d.id);
    if (!enemy) return;
    this.enemies.delete(d.id);
    if (enemy.dead) return;
    if (d.by === this.me.id) {
      enemy.hp = 0;
      this.applyingKill = true;
      e.killEnemy(enemy, Boolean(d.crit));
      this.applyingKill = false;
      return;
    }
    e.spawnBurst(enemy.center.clone(), enemy.def.shell, enemy.def.boss ? 48 : 16);
    if (e.boss && e.boss.id === enemy.id) e.boss = null;
    if (enemy.def.boss) this.bossDown(enemy, d.by);
    e.retireEnemy(enemy);
  }

  /* ---------------- co-op: going down and getting back up ---------------- */

  /** Engine hook at the top of fall(). Returns true when online play handles it. */
  onFall() {
    const s = this.started;
    if (!s || this.ended) return false;
    const e = this.engine;
    if (s.kind === 'coop') {
      if (e.cores > 0) return false;
      this.down('Down', 'Hold on. A teammate can bring you back.');
      return true;
    }
    // 3v3: tell everyone who got you, then come back at your side.
    this.room.send('died', { by: e.netLastAttacker || null }, { sure: true });
    this.scoreDeath(this.me.id, e.netLastAttacker || null);
    this.down('Eliminated', `Back in ${PVP_RESPAWN} seconds`);
    e.netRespawnAt = e.time + PVP_RESPAWN;
    return true;
  }

  down(title, sub) {
    const e = this.engine;
    e.netDowned = true;
    e.health = 0;
    e.firing = false;
    e.autoFiring = false;
    e.aiming = false;
    e.sfx.beam(false);
    e.sfx.kill();
    e.buzz(160);
    e.setBanner(title, sub, 'danger');
    e.emitState();
  }

  revived(from) {
    const e = this.engine;
    if (!e.netDowned || this.started.kind !== 'coop') return;
    e.netDowned = false;
    e.health = Math.round(e.maxHealth * 0.5);
    e.invulnEnd = e.time + 2;
    e.setBanner('Back up', `${this.started.names?.[from] || 'A teammate'} brought you back`, 'good');
    e.sfx.levelUp();
    e.emitState();
  }

  reviveTick(dt) {
    const e = this.engine;
    if (e.netDowned) return;
    this.avatars.forEach((av, id) => {
      if (!av.state.down || av.distanceTo(e.pos) > REVIVE_RANGE) {
        this.reviving.delete(id);
        return;
      }
      const t = (this.reviving.get(id) || 0) + dt;
      if (t === dt) e.fx('note', { text: `Reviving ${av.name}...` });
      if (t >= REVIVE_TIME) {
        this.reviving.delete(id);
        this.room.send('revive', { to: id }, { sure: true });
        av.state.down = false;
        e.fx('note', { text: `${av.name} is back up` });
      } else this.reviving.set(id, t);
    });
  }

  /* ---------------- 3v3 ---------------- */

  /** Engine hook instead of startWave: an empty arena, your team's side, score to 15. */
  startPvp() {
    const e = this.engine;
    e.wave = 0;
    e.levelWave = 0;
    e.level = 1;
    e.diff = levelDifficulty(1);
    e.plan = null;
    e.queue = [];
    e.queueTotal = 0;
    e.titan = null;
    e.director?.stopHazard?.();
    this.score = { A: 0, B: 0 };
    this.pvpEndAt = e.time + PVP_SECONDS;
    this.myKills = 0;
    this.myDeaths = 0;
    this.respawn();
    const team = this.started.teams[this.me.id];
    e.setBanner(`3v3 · ${team === 'A' ? 'Blue' : 'Ember'} team`, `First to ${PVP_TARGET} takedowns`, 'accent');
    this.updateObjective();
  }

  respawn() {
    const e = this.engine;
    const team = this.started.teams[this.me.id];
    const side = team === 'A' ? -1 : 1;
    const x = (Math.random() - 0.5) * 10;
    const z = side * 30;
    e.pos.set(x, groundHeight(x, z), z);
    e.vel?.set(0, 0, 0);
    // Face the middle of the arena.
    e.yaw = side < 0 ? Math.PI : 0;
    e.pitch = 0;
    e.netDowned = false;
    e.health = e.maxHealth;
    e.refillAmmo();
    e.reloading = false;
    e.invulnEnd = e.time + 2;
    e.netRespawnAt = 0;
    e.emitState();
  }

  /** Engine hook in damageEnemy: a hit on a player from the other team. */
  hitPlayer(proxy, amount, crit) {
    if (!this.started || this.started.kind !== 'pvp' || this.ended) return;
    const av = proxy.netPlayer;
    if (!av || av.state.down || av.state.safe) return;
    this.room.send('phit', { to: av.id, amt: Math.round(amount * PVP_DAMAGE * 10) / 10, crit: crit ? 1 : 0 }, { to: av.id, sure: true });
  }

  takePvpHit(from, d) {
    const e = this.engine;
    if (e.netDowned) return;
    const av = this.avatars.get(from);
    if (!av || av.team === this.started.teams[this.me.id]) return;
    e.netLastAttacker = from;
    e.damagePlayer(Math.max(0, Math.min(400, Number(d.amt) || 0)), av.fig.root.position);
  }

  scoreDeath(victim, by) {
    const teams = this.started.teams;
    const vTeam = teams[victim];
    const kTeam = by && teams[by] && teams[by] !== vTeam ? teams[by] : vTeam === 'A' ? 'B' : 'A';
    this.score[kTeam] = (this.score[kTeam] || 0) + 1;
    const e = this.engine;
    const name = (id) => (id === this.me.id ? 'You' : this.started.names?.[id] || 'Player');
    if (by === this.me.id) {
      this.myKills += 1;
      e.kills += 1;
      e.score += 100;
      e.sfx.kill();
      e.fx('kill', { score: 100, mult: 1, crit: false, boss: false });
    }
    if (victim === this.me.id) this.myDeaths += 1;
    e.fx('note', { text: by ? `${name(by)} took down ${name(victim)}` : `${name(victim)} went down` });
    this.updateObjective();
    if (this.score[kTeam] >= PVP_TARGET) this.finishPvp();
  }

  updateObjective() {
    const e = this.engine;
    const mine = this.started.teams[this.me.id];
    const us = this.score[mine] || 0;
    const them = this.score[mine === 'A' ? 'B' : 'A'] || 0;
    const left = Math.max(0, Math.ceil((this.pvpEndAt || 0) - e.time));
    const clock = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    e.objective = { id: 'pvp', label: `Your team ${us} · ${them} them · ${clock}`, goal: PVP_TARGET, progress: us, done: false, failed: false, startedAt: 0 };
  }

  pvpTick() {
    const e = this.engine;
    if (e.netDowned && e.netRespawnAt && e.time >= e.netRespawnAt) {
      this.respawn();
      e.setBanner('Back in', 'Shields up for 2 seconds', 'good');
    }
    if (Math.floor(e.time) !== this.lastClock) {
      this.lastClock = Math.floor(e.time);
      this.updateObjective();
    }
    if (e.time >= this.pvpEndAt) this.finishPvp();
  }

  finishPvp() {
    if (this.ended) return;
    const e = this.engine;
    const mine = this.started.teams[this.me.id];
    const us = this.score[mine] || 0;
    const them = this.score[mine === 'A' ? 'B' : 'A'] || 0;
    const result = us > them ? 'win' : us < them ? 'loss' : 'draw';
    this.pvpResult = { result, us, them, kills: this.myKills, deaths: this.myDeaths };
    e.setBanner(result === 'win' ? 'Victory' : result === 'loss' ? 'Defeat' : 'Draw', `${us} to ${them}`, result === 'win' ? 'good' : 'danger');
    this.end();
    e.finishMatch();
  }

  /** What the results screen shows for an online match. */
  summary() {
    if (!this.started) return null;
    return {
      kind: this.started.kind,
      code: this.code,
      players: Object.keys(this.started.teams).length,
      pvp: this.pvpResult || null,
    };
  }
}
