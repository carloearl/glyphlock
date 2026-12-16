import * as THREE from 'three';
import { figure, labelSprite } from '../hub/hubScene';
import { groundHeight } from '../world';

/*
 * Other players on the field: the armored trooper body in their team colour, a name tag,
 * smooth movement between network updates, a tracer when they fire, and (in 3v3, for the
 * other team only) an invisible hit capsule that the local gun can hit.
 * Original to Project Eclipse.
 */

export const TEAM_COLORS = { A: 0x6fd7ff, B: 0xff7a4f, coop: 0x9dff8a };
const PROXY_BASE = 1000000;
const tmp = new THREE.Vector3();
const tmp2 = new THREE.Vector3();

export class RemoteAvatar {
  constructor(engine, { id, name, team, hostile, index }) {
    this.e = engine;
    this.id = id;
    this.name = name;
    this.team = team;
    this.hostile = Boolean(hostile);
    const color = TEAM_COLORS[team] || TEAM_COLORS.coop;
    this.fig = figure(color);
    this.fig.root.scale.setScalar(1);
    this.tag = labelSprite(String(name || 'Player').slice(0, 16), null, color);
    this.tag.position.y = 2.25;
    this.tag.scale.multiplyScalar(0.62);
    this.fig.root.add(this.tag);
    engine.scene.add(this.fig.root);
    this.fig.root.traverse((o) => {
      if (o.isMesh) o.castShadow = !engine.mobile;
    });
    this.target = new THREE.Vector3(0, groundHeight(0, 0), 0);
    this.yaw = 0;
    this.pitch = 0;
    this.targetYaw = 0;
    this.moving = false;
    this.lastShots = -1;
    this.state = { hp: 100, max: 100, down: false };
    this.seenAt = performance.now();
    this.shown = false;

    // 3v3: the other team gets a hit capsule the local raycast can find.
    this.proxy = null;
    if (this.hostile) {
      const hitbox = new THREE.Mesh(
        new THREE.CylinderGeometry(0.5, 0.5, 1.9, 8),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitbox.position.y = 0.95;
      this.fig.root.add(hitbox);
      const proxyId = PROXY_BASE + index;
      hitbox.userData.enemyId = proxyId;
      this.proxy = {
        id: proxyId,
        netPlayer: this,
        type: 'player',
        name,
        def: { critY: 1.62, critR: 0.22, height: 1.8, centerY: 1.05, scale: 1, boss: false, miniBoss: false, shell: color, hitR: 0.5 },
        group: this.fig.root,
        hitbox,
        center: new THREE.Vector3(),
        hp: 100,
        maxHp: 100,
        armor: 0,
        dummy: true,
        dead: false,
        knock: new THREE.Vector3(),
        model: { setFlash() {}, play() {}, dispose() {} },
      };
      engine.hitboxes.push(hitbox);
      engine.enemyById.set(proxyId, this.proxy);
    }
  }

  /** A state packet from that player: [x, y, z, yaw, pitch, hp, max, flags, shots]. */
  apply(p) {
    if (!Array.isArray(p) || p.length < 9) return;
    const [x, y, z, yaw, pitch, hp, max, flags, shots] = p;
    if (![x, y, z, yaw].every(Number.isFinite)) return;
    const moved = Math.hypot(x - this.target.x, z - this.target.z);
    this.target.set(x, y, z);
    this.targetYaw = yaw;
    this.pitch = Number(pitch) || 0;
    this.state = { hp: Number(hp) || 0, max: Number(max) || 100, down: Boolean(flags & 1), safe: Boolean(flags & 2) };
    if (this.proxy) {
      this.proxy.hp = this.state.hp;
      this.proxy.maxHp = this.state.max;
      this.proxy.dead = this.state.down;
      this.proxy.hitbox.visible = !this.state.down;
    }
    const nowMoving = moved > 0.02;
    if (nowMoving !== this.moving) {
      this.moving = nowMoving;
      this.fig.walk(nowMoving);
    }
    if (!this.shown) {
      this.shown = true;
      this.fig.root.position.copy(this.target);
      this.yaw = yaw;
    }
    if (this.lastShots >= 0 && shots > this.lastShots && !this.state.down) this.showShot(Math.min(3, shots - this.lastShots));
    this.lastShots = shots;
    this.seenAt = performance.now();
  }

  /** A tracer from their gun along where they are looking. */
  showShot(count) {
    const e = this.e;
    const root = this.fig.root;
    const dir = tmp2.set(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch));
    for (let i = 0; i < count; i += 1) {
      const start = tmp.set(root.position.x + Math.cos(this.yaw) * 0.25, root.position.y + 1.35, root.position.z - Math.sin(this.yaw) * 0.25);
      const end = start.clone().addScaledVector(dir, 40).add(new THREE.Vector3((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4));
      e.spawnTracer(start.clone(), end, { tracerHex: TEAM_COLORS[this.team] || 0xffe4b8 });
    }
    if (e.sfx?.enemyShot) e.sfx.enemyShot();
  }

  update(dt) {
    const root = this.fig.root;
    const k = 1 - Math.exp(-12 * dt);
    root.position.lerp(this.target, k);
    let dy = this.targetYaw - this.yaw;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    this.yaw += dy * k;
    // The body faces where the player looks (camera forward is -Z at yaw 0).
    root.rotation.y = this.yaw + Math.PI;
    // Downed players lie flat until someone brings them back.
    const lie = this.state.down ? -Math.PI / 2 : 0;
    root.rotation.x += (lie - root.rotation.x) * k;
    this.fig.update(dt);
    if (this.proxy) this.proxy.center.set(root.position.x, root.position.y + 1.05, root.position.z);
  }

  distanceTo(point) {
    return Math.hypot(this.fig.root.position.x - point.x, this.fig.root.position.z - point.z);
  }

  dispose() {
    const e = this.e;
    if (this.proxy) {
      e.hitboxes = e.hitboxes.filter((h) => h !== this.proxy.hitbox);
      e.enemyById.delete(this.proxy.id);
      this.proxy.hitbox.geometry.dispose();
      this.proxy.hitbox.material.dispose();
    }
    this.tag.userData.dispose?.();
    this.fig.dispose();
  }
}
