import { DASH_POWERUPS, LEVEL_H } from '@/game/dash/dashLevels';
import { drawAir, drawBolts, drawFoes, drawHero, drawSkyline, drawTiles } from '@/game/dash/dashArt';

/*
 * Lightfall Dash drawing: canvas 2D with campaign backgrounds and animated foreground shapes.
 * view = { W, H, playH, S, camX, camY } in CSS pixels; world units are tiles.
 */

const STARS = Array.from({ length: 70 }, (_, i) => ({
  x: (i * 97.13) % 1,
  y: ((i * 53.71) % 1) * 0.55,
  r: 0.6 + ((i * 7) % 3) * 0.5,
}));

function ridge(x, seed, amp) {
  return (
    Math.sin(x * 0.011 + seed) * amp +
    Math.sin(x * 0.027 + seed * 2.1) * amp * 0.45 +
    Math.sin(x * 0.061 + seed * 3.7) * amp * 0.18
  );
}

export function layout(W, H) {
  const portrait = H > W;
  const band = portrait ? Math.min(200, Math.round(H * 0.26)) : 0;
  const playH = H - band;
  const S = Math.max(18, Math.min(playH / 12.5, W / (portrait ? 10.5 : 19)));
  return { W, H, playH, band, S, portrait, cols: W / S, rows: playH / S };
}

export function followCamera(cam, run, v, dt) {
  const p = run.player;
  const lead = p.facing * Math.min(3, v.cols * 0.12);
  const tx = Math.max(0, Math.min(run.lv.width - v.cols, p.x - v.cols * 0.38 + lead));
  let ty;
  if (v.rows >= LEVEL_H + 0.4) ty = LEVEL_H + 0.4 - v.rows;
  else ty = Math.max(-1, Math.min(LEVEL_H + 0.4 - v.rows, p.y - v.rows * 0.62));
  if (cam.x === undefined) {
    cam.x = tx;
    cam.y = ty;
  }
  const k = 1 - Math.exp(-dt * 6);
  cam.x += (tx - cam.x) * k;
  cam.y += (ty - cam.y) * (1 - Math.exp(-dt * 4));
  return cam;
}

/*
 * The far sky shared with the 3D worlds: violet nebula, a ringed planet and a capital ship
 * hanging over the mesas. Painted once per screen size into an offscreen canvas, so a
 * frame only copies it.
 */
let farCache = null;

function paintFar(W, H) {
  const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(W, H) : Object.assign(document.createElement('canvas'), { width: W, height: H });
  const g = c.getContext('2d');
  // Nebula: a few soft clouds in two colours.
  const clouds = [
    [0.18, 0.18, 0.42, 'rgba(120,70,220,0.20)'],
    [0.42, 0.08, 0.3, 'rgba(255,140,90,0.12)'],
    [0.85, 0.22, 0.38, 'rgba(90,120,255,0.16)'],
    [0.6, 0.35, 0.25, 'rgba(200,90,200,0.10)'],
  ];
  clouds.forEach(([x, y, r, col]) => {
    const gr = g.createRadialGradient(W * x, H * y, 0, W * x, H * y, W * r);
    gr.addColorStop(0, col);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
  });
  // Ringed planet, lit from the eclipse side.
  const px = W * 0.2;
  const py = H * 0.2;
  const pr = Math.max(22, Math.min(W, H) * 0.09);
  const ring = (front) => {
    g.save();
    g.translate(px, py);
    g.rotate(-0.32);
    g.scale(1, 0.24);
    g.beginPath();
    g.arc(0, 0, pr * 2.1, front ? 0 : Math.PI, front ? Math.PI : Math.PI * 2);
    g.lineWidth = pr * 0.55;
    g.strokeStyle = 'rgba(214,190,240,0.32)';
    g.stroke();
    g.lineWidth = pr * 0.12;
    g.strokeStyle = 'rgba(255,225,190,0.38)';
    g.stroke();
    g.restore();
  };
  ring(false);
  const body = g.createRadialGradient(px + pr * 0.45, py - pr * 0.3, pr * 0.1, px, py, pr);
  body.addColorStop(0, '#c9a4d8');
  body.addColorStop(0.55, '#5e3d78');
  body.addColorStop(1, '#1a1030');
  g.fillStyle = body;
  g.beginPath();
  g.arc(px, py, pr, 0, Math.PI * 2);
  g.fill();
  g.save();
  g.clip();
  g.globalAlpha = 0.18;
  for (let i = -4; i <= 4; i++) {
    g.fillStyle = i % 2 ? '#ffd8b0' : '#2a1838';
    g.fillRect(px - pr, py + i * pr * 0.22, pr * 2, pr * 0.09);
  }
  g.restore();
  g.strokeStyle = 'rgba(160,200,255,0.45)';
  g.lineWidth = 2;
  g.beginPath();
  g.arc(px, py, pr, -2.2, 0.6);
  g.stroke();
  ring(true);
  return { c, W, H };
}

function capitalShip(g, x, y, L, t) {
  g.fillStyle = '#120c1c';
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x + L * 0.18, y - L * 0.05);
  g.lineTo(x + L * 0.78, y - L * 0.07);
  g.lineTo(x + L * 0.82, y - L * 0.12);
  g.lineTo(x + L * 0.9, y - L * 0.12);
  g.lineTo(x + L * 0.92, y - L * 0.06);
  g.lineTo(x + L, y - L * 0.05);
  g.lineTo(x + L, y + L * 0.03);
  g.lineTo(x + L * 0.2, y + L * 0.035);
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(255,214,160,0.85)';
  for (let i = 0; i < 14; i++) {
    if ((i * 7) % 5 === 1) continue;
    g.fillRect(x + L * (0.24 + i * 0.04), y - L * 0.02, Math.max(1, L * 0.012), 1.2);
  }
  const pulse = 0.6 + 0.4 * Math.sin(t * 3);
  g.fillStyle = `rgba(140,200,255,${0.7 * pulse})`;
  g.beginPath();
  g.arc(x + L + 2, y - L * 0.01, Math.max(2, L * 0.025), 0, Math.PI * 2);
  g.fill();
}

function farSky(g, v, camX, t) {
  const { W, playH, S } = v;
  if (!farCache || farCache.W !== W || farCache.H !== playH) farCache = paintFar(W, playH);
  const shift = (camX * S * 0.01) % (W * 0.5);
  g.drawImage(farCache.c, -shift * 0.4, 0);
  // A capital ship drifting slowly across the upper sky.
  const L = Math.max(90, W * 0.22);
  const span = W + L * 2;
  const sx = W - ((t * 6 + camX * S * 0.025) % span) + L * 0.2;
  capitalShip(g, sx - L, playH * 0.12, L, t);
}

function fallbackSky(g, v, camX, t) {
  const { W, playH, S } = v;
  const grad = g.createLinearGradient(0, 0, 0, playH);
  grad.addColorStop(0, '#0e0820');
  grad.addColorStop(0.45, '#3d1a44');
  grad.addColorStop(0.8, '#a2463f');
  grad.addColorStop(1, '#ff9a52');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, playH);
  g.fillStyle = '#fff';
  STARS.forEach((s) => {
    const x = (((s.x * W * 1.6 - camX * S * 0.04) % W) + W) % W;
    g.globalAlpha = 0.35 + 0.35 * Math.sin(t * 1.3 + s.x * 40);
    g.fillRect(x, s.y * playH, s.r, s.r);
  });
  g.globalAlpha = 1;
  farSky(g, v, camX, t);

  // The eclipse
  const ex = W * 0.7 - ((camX * S * 0.02) % (W * 0.3));
  const ey = playH * 0.3;
  const r = Math.max(26, S * 1.5);
  const corona = g.createRadialGradient(ex, ey, r * 0.9, ex, ey, r * 3.2);
  corona.addColorStop(0, 'rgba(255,214,150,0.95)');
  corona.addColorStop(0.2, 'rgba(255,150,80,0.45)');
  corona.addColorStop(1, 'rgba(255,120,60,0)');
  g.fillStyle = corona;
  g.beginPath();
  g.arc(ex, ey, r * 3.2, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#07030c';
  g.beginPath();
  g.arc(ex, ey, r, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(255,236,200,0.9)';
  g.lineWidth = 1.5;
  g.stroke();

}

// Keep the active stage painting decoded and move it more slowly than the ground.
const stagePlates = ['ashfall', 'frostline', 'mire', 'dunes', 'corona-watch'];
let lastPlate;
function sky(g, v, camX, t, stageNo) {
  const { W, playH, S } = v;
  if (lastPlate?.stageNo !== stageNo) {
    const image = new Image();
    image.decoding = 'async';
    image.src = '/story/' + stagePlates[stageNo - 1] + '.webp';
    lastPlate = { stageNo, image };
  }
  const image = lastPlate.image;
  if (image.complete && image.naturalWidth) {
    const scale = Math.max(1.13 * W / image.naturalWidth, playH / image.naturalHeight);
    const width = image.naturalWidth * scale;
    const height = image.naturalHeight * scale;
    const pan = 0.25 + 0.52 * (1 - Math.exp(-Math.max(0, camX) / 70));
    g.drawImage(image, (W - width) * pan, (playH - height) * 0.45, width, height);
    g.fillStyle = 'rgba(12, 11, 31, 0.25)';
    g.fillRect(0, 0, W, playH);
  } else {
    fallbackSky(g, v, camX, t);
  }
  // Two ridges of mesas, slower than the ground
  [
    { par: 0.12, base: 0.72, amp: 0.1, col: '#2a1332', seed: 1.3 },
    { par: 0.3, base: 0.84, amp: 0.09, col: '#1d0d22', seed: 4.1 },
  ].forEach((L) => {
    g.fillStyle = L.col;
    g.beginPath();
    g.moveTo(0, playH);
    for (let x = 0; x <= W + 8; x += 8) {
      const wx = x + camX * S * L.par;
      const step = Math.floor(wx / 46);
      const flat = ridge(step * 46, L.seed, playH * L.amp);
      g.lineTo(x, playH * L.base - Math.abs(flat));
    }
    g.lineTo(W, playH);
    g.closePath();
    g.fill();
  });
}

// Earlier flat drawing, kept as a fallback reference.
// eslint-disable-next-line no-unused-vars
function tiles(g, run, v, camX, camY, t) {
  const { S } = v;
  const lv = run.lv;
  const x0 = Math.max(0, Math.floor(camX) - 1);
  const x1 = Math.min(lv.width - 1, Math.ceil(camX + v.cols) + 1);
  const y0 = Math.max(0, Math.floor(camY));
  const y1 = Math.min(LEVEL_H - 1, Math.ceil(camY + v.rows));
  for (let ty = y0; ty <= y1; ty += 1) {
    for (let tx = x0; tx <= x1; tx += 1) {
      const c = lv.grid[ty][tx];
      if (c === '.') continue;
      const sx = Math.floor((tx - camX) * S);
      const sy = Math.floor((ty - camY) * S);
      const sz = Math.ceil(S) + 1;
      const above = ty > 0 ? lv.grid[ty - 1][tx] : '.';
      if (c === '#') {
        g.fillStyle = (tx + ty) % 2 ? '#2b1d31' : '#30213a';
        g.fillRect(sx, sy, sz, sz);
        if (above !== '#' && above !== '^') {
          g.fillStyle = '#6a3a3a';
          g.fillRect(sx, sy, sz, S * 0.22);
          g.fillStyle = '#ff9a4a';
          g.fillRect(sx, sy, sz, Math.max(2, S * 0.07));
        }
      } else if (c === '^') {
        g.fillStyle = '#2b1d31';
        g.fillRect(sx, sy + S * 0.55, sz, S * 0.45 + 1);
        g.fillStyle = '#ff5a3a';
        g.shadowColor = '#ff5a3a';
        g.shadowBlur = 8;
        g.beginPath();
        for (let k = 0; k < 3; k += 1) {
          const bx = sx + (k * S) / 3;
          g.moveTo(bx, sy + S * 0.6);
          g.lineTo(bx + S / 6, sy + S * (0.08 + 0.04 * Math.sin(t * 6 + tx)));
          g.lineTo(bx + S / 3, sy + S * 0.6);
        }
        g.fill();
        g.shadowBlur = 0;
      } else if (c === '=') {
        g.fillStyle = '#4a3b68';
        g.fillRect(sx, sy, sz, S * 0.3);
        g.fillStyle = '#6fd7ff';
        g.fillRect(sx, sy, sz, Math.max(2, S * 0.06));
      }
    }
  }
}

function props(g, run, v, camX, camY, t) {
  const { S } = v;
  const X = (x) => (x - camX) * S;
  const Y = (y) => (y - camY) * S;
  const lv = run.lv;
  lv.springs.forEach((s) => {
    const x = X(s.x);
    const y = Y(s.y);
    g.strokeStyle = '#ffd27a';
    g.lineWidth = Math.max(2, S * 0.08);
    g.beginPath();
    for (let k = 0; k <= 4; k += 1) g.lineTo(x + (k % 2 ? 0.25 : -0.25) * S, y - k * 0.12 * S);
    g.stroke();
    g.fillStyle = '#ff9a4a';
    g.fillRect(x - S * 0.45, y - S * 0.62, S * 0.9, S * 0.14);
  });
  lv.beacons.forEach((b, i) => {
    const lit = run.beaconsLit[i];
    const x = X(b.x);
    const y = Y(b.y);
    g.fillStyle = '#3a2e4a';
    g.fillRect(x - S * 0.08, y - S * 2, S * 0.16, S * 2);
    g.fillStyle = lit ? '#6fd7ff' : '#5a5068';
    g.shadowColor = '#6fd7ff';
    g.shadowBlur = lit ? 18 : 0;
    g.beginPath();
    g.arc(x, y - S * 2.1, S * 0.28, 0, Math.PI * 2);
    g.fill();
    g.shadowBlur = 0;
  });
  if (lv.goal) {
    const x = X(lv.goal.x);
    const y = Y(lv.goal.y);
    const open = run.gateOpen !== false;
    g.fillStyle = '#3a2a4c';
    g.fillRect(x - S * 1.3, y - S * 3.6, S * 0.4, S * 3.6);
    g.fillRect(x + S * 0.9, y - S * 3.6, S * 0.4, S * 3.6);
    g.fillRect(x - S * 1.3, y - S * 3.9, S * 2.6, S * 0.4);
    if (open) {
      const beam = g.createLinearGradient(x, y - S * 3.5, x, y);
      beam.addColorStop(0, 'rgba(255,240,200,0.2)');
      beam.addColorStop(1, `rgba(255,214,140,${0.55 + 0.2 * Math.sin(t * 4)})`);
      g.fillStyle = beam;
      g.fillRect(x - S * 0.9, y - S * 3.5, S * 1.8, S * 3.5);
    } else {
      g.strokeStyle = '#ff4a3a';
      g.lineWidth = Math.max(2, S * 0.08);
      for (let k = 0; k < 4; k += 1) {
        g.beginPath();
        g.moveTo(x - S * 0.9, y - S * (0.6 + k * 0.8));
        g.lineTo(x + S * 0.9, y - S * (0.6 + k * 0.8));
        g.stroke();
      }
    }
  }
  for (const item of run.powerups) {
    if (item.got) continue;
    const x = X(item.x);
    if (x < -S || x > v.W + S) continue;
    const y = Y(item.y + Math.sin(t * 4 + item.x) * .09);
    const { icon, color } = DASH_POWERUPS[item.kind];
    g.save();
    g.translate(x, y);
    g.fillStyle = '#0b1320';
    g.strokeStyle = color;
    g.shadowColor = color;
    g.shadowBlur = S * .28;
    g.lineWidth = Math.max(2, S * .065);
    g.beginPath();
    g.moveTo(0, -S * .43);
    g.lineTo(S * .38, 0);
    g.lineTo(0, S * .43);
    g.lineTo(-S * .38, 0);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = color;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = 'bold ' + Math.round(S * .32) + 'px monospace';
    g.fillText(icon, 0, 0);
    g.restore();
  }
  run.motes.forEach((m, i) => {
    if (m.got) return;
    const x = X(m.x);
    if (x < -S || x > v.W + S) return;
    const y = Y(m.y + Math.sin(t * 3 + i) * 0.08);
    const glow = g.createRadialGradient(x, y, 0, x, y, S * 0.45);
    glow.addColorStop(0, 'rgba(255,245,210,1)');
    glow.addColorStop(0.35, 'rgba(255,190,90,0.8)');
    glow.addColorStop(1, 'rgba(255,150,60,0)');
    g.fillStyle = glow;
    g.beginPath();
    g.arc(x, y, S * 0.45, 0, Math.PI * 2);
    g.fill();
  });
}

// Earlier flat drawing, kept as a fallback reference.
// eslint-disable-next-line no-unused-vars
function foes(g, run, v, camX, camY, t) {
  const { S } = v;
  const p = run.player;
  run.enemies.forEach((e) => {
    if (!e.alive) return;
    const x = (e.x - camX) * S;
    const y = (e.y - camY) * S;
    if (x < -S * 3 || x > v.W + S * 3) return;
    const white = e.flash > 0;
    const face = p.x < e.x ? -1 : 1;
    if (e.type === 'crawler') {
      g.fillStyle = white ? '#fff' : '#3b2450';
      g.beginPath();
      g.ellipse(x, y - S * 0.42, S * 0.5, S * 0.38, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#1a0f22';
      g.lineWidth = Math.max(2, S * 0.07);
      for (let k = -1; k <= 1; k += 1) {
        const lift = Math.sin(t * 14 + k * 2) * S * 0.06;
        g.beginPath();
        g.moveTo(x + k * S * 0.28, y - S * 0.2);
        g.lineTo(x + k * S * 0.36, y - lift);
        g.stroke();
      }
      g.fillStyle = '#ff4a3a';
      g.fillRect(x + Math.sign(e.vx || face) * S * 0.25 - S * 0.08, y - S * 0.58, S * 0.16, S * 0.12);
    } else if (e.type === 'drone') {
      g.save();
      g.translate(x, y - S * 0.3);
      g.rotate(Math.sin(t * 3 + e.phase) * 0.2);
      g.fillStyle = white ? '#fff' : '#2c3a58';
      g.beginPath();
      g.moveTo(0, -S * 0.32);
      g.lineTo(S * 0.42, 0);
      g.lineTo(0, S * 0.32);
      g.lineTo(-S * 0.42, 0);
      g.closePath();
      g.fill();
      g.fillStyle = '#ff6a4a';
      g.shadowColor = '#ff6a4a';
      g.shadowBlur = 10;
      g.beginPath();
      g.arc(0, 0, S * 0.12, 0, Math.PI * 2);
      g.fill();
      g.shadowBlur = 0;
      g.strokeStyle = 'rgba(200,220,255,0.6)';
      g.lineWidth = 1.5;
      const spin = Math.cos(t * 40) * S * 0.35;
      g.beginPath();
      g.moveTo(-spin, -S * 0.4);
      g.lineTo(spin, -S * 0.4);
      g.stroke();
      g.restore();
    } else if (e.type === 'turret') {
      g.fillStyle = white ? '#fff' : '#3a2e48';
      g.fillRect(x - S * 0.45, y - S * 0.35, S * 0.9, S * 0.35);
      g.beginPath();
      g.arc(x, y - S * 0.35, S * 0.36, Math.PI, 0);
      g.fill();
      const ang = Math.atan2(p.y - 0.7 - (e.y - 0.6), p.x - e.x);
      g.strokeStyle = '#1c1426';
      g.lineWidth = S * 0.16;
      g.beginPath();
      g.moveTo(x, y - S * 0.5);
      g.lineTo(x + Math.cos(ang) * S * 0.6, y - S * 0.5 + Math.sin(ang) * S * 0.6);
      g.stroke();
      g.fillStyle = e.cd < 0.4 ? '#ffde7a' : '#ff4a3a';
      g.fillRect(x - S * 0.08, y - S * 0.52, S * 0.16, S * 0.1);
    } else if (e.type === 'warden') {
      const bob = Math.sin(t * 2) * S * 0.05;
      g.fillStyle = white ? '#fff' : '#2a1a3a';
      g.beginPath();
      g.moveTo(x - S * 0.85, y);
      g.lineTo(x - S * 1.0, y - S * 1.7 + bob);
      g.lineTo(x - S * 0.4, y - S * 2.3 + bob);
      g.lineTo(x + S * 0.4, y - S * 2.3 + bob);
      g.lineTo(x + S * 1.0, y - S * 1.7 + bob);
      g.lineTo(x + S * 0.85, y);
      g.closePath();
      g.fill();
      g.fillStyle = '#4a2f5e';
      g.fillRect(x - S * 1.15, y - S * 1.85 + bob, S * 0.5, S * 0.3);
      g.fillRect(x + S * 0.65, y - S * 1.85 + bob, S * 0.5, S * 0.3);
      g.fillStyle = '#ff4a3a';
      g.shadowColor = '#ff4a3a';
      g.shadowBlur = 14;
      g.fillRect(x + face * S * 0.15 - S * 0.3, y - S * 1.95 + bob, S * 0.18, S * 0.12);
      g.fillRect(x + face * S * 0.15 + S * 0.08, y - S * 1.95 + bob, S * 0.18, S * 0.12);
      g.shadowBlur = 0;
      const w = S * 2.4;
      g.fillStyle = 'rgba(0,0,0,0.6)';
      g.fillRect(x - w / 2, y - S * 2.8, w, S * 0.16);
      g.fillStyle = '#ff6a4a';
      g.fillRect(x - w / 2, y - S * 2.8, (w * Math.max(0, e.hp)) / e.maxHp, S * 0.16);
    }
  });
}

// Earlier flat drawing, kept as a fallback reference.
// eslint-disable-next-line no-unused-vars
function hero(g, run, v, camX, camY, t, accent, trail) {
  const { S } = v;
  const p = run.player;
  const draw = (px, py, alpha, pose) => {
    const x = (px - camX) * S;
    const y = (py - camY) * S;
    const f = p.facing;
    g.globalAlpha = alpha;
    g.strokeStyle = '#151020';
    g.lineCap = 'round';
    g.lineWidth = Math.max(3, S * 0.16);
    const stride = p.onGround && Math.abs(p.vx) > 0.5 ? Math.sin(pose * 2.4) : p.onGround ? 0 : 0.6;
    g.beginPath();
    g.moveTo(x, y - S * 0.62);
    g.lineTo(x + stride * S * 0.28, y);
    g.moveTo(x, y - S * 0.62);
    g.lineTo(x - stride * S * 0.28, y - (p.onGround ? 0 : S * 0.18));
    g.stroke();
    g.fillStyle = accent;
    g.beginPath();
    if (g.roundRect) g.roundRect(x - S * 0.26, y - S * 1.16, S * 0.52, S * 0.6, S * 0.12);
    else g.rect(x - S * 0.26, y - S * 1.16, S * 0.52, S * 0.6);
    g.fill();
    g.fillStyle = '#1b1426';
    g.beginPath();
    g.arc(x, y - S * 1.3, S * 0.2, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ffe2b0';
    g.fillRect(x + f * S * 0.02 - (f < 0 ? S * 0.2 : 0), y - S * 1.36, S * 0.2, S * 0.08);
    g.strokeStyle = '#2a2236';
    g.lineWidth = Math.max(2, S * 0.1);
    g.beginPath();
    g.moveTo(x + f * S * 0.05, y - S * 0.88);
    g.lineTo(x + f * S * 0.6, y - S * 0.88);
    g.stroke();
    g.globalAlpha = 1;
  };
  trail.forEach((tp, i) => draw(tp.x, tp.y, 0.12 + i * 0.05, tp.run));
  if (p.inv > 0 && Math.floor(t * 18) % 2) return;
  draw(p.x, p.y, 1, p.run);
}

// Earlier flat drawing, kept as a fallback reference.
// eslint-disable-next-line no-unused-vars
function bolts(g, run, v, camX, camY) {
  const { S } = v;
  g.lineCap = 'round';
  g.strokeStyle = '#ffd27a';
  g.lineWidth = Math.max(2, S * 0.09);
  run.shots.forEach((s) => {
    const x = (s.x - camX) * S;
    const y = (s.y - camY) * S;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x - s.vx * 0.018 * S, y - s.vy * 0.018 * S);
    g.stroke();
  });
  g.fillStyle = '#ff5a4a';
  g.shadowColor = '#ff5a4a';
  g.shadowBlur = 10;
  run.foeShots.forEach((s) => {
    g.beginPath();
    g.arc((s.x - camX) * S, (s.y - camY) * S, Math.max(3, S * 0.13), 0, Math.PI * 2);
    g.fill();
  });
  g.shadowBlur = 0;
}

export function spawnFx(fx, ev) {
  const add = (n, col, spd, life, size) => {
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.5;
      const s = spd * (0.5 + Math.random() * 0.7);
      fx.push({ x: ev.x, y: ev.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1, life, max: life, col, size });
    }
  };
  if (ev.type === 'mote') add(6, '#ffd27a', 4, 0.35, 0.1);
  else if (ev.type === 'kill') add(ev.big ? 40 : 14, '#ff7a4a', ev.big ? 10 : 6, 0.6, 0.14);
  else if (ev.type === 'hit') add(4, '#fff2c0', 4, 0.2, 0.08);
  else if (ev.type === 'land') add(5, '#a07a6a', 2.5, 0.25, 0.08);
  else if (ev.type === 'beacon') add(18, '#6fd7ff', 6, 0.7, 0.12);
  else if (ev.type === 'spring') add(8, '#ffd27a', 5, 0.35, 0.1);
  else if (ev.type === 'hurt') add(8, '#ff4a3a', 5, 0.35, 0.1);
}

function particles(g, fx, v, camX, camY, dt) {
  const { S } = v;
  for (let i = fx.length - 1; i >= 0; i -= 1) {
    const f = fx[i];
    f.life -= dt;
    if (f.life <= 0) {
      fx.splice(i, 1);
      continue;
    }
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.vy += 9 * dt;
    g.globalAlpha = f.life / f.max;
    g.fillStyle = f.col;
    const s = Math.max(2, f.size * S);
    g.fillRect((f.x - camX) * S - s / 2, (f.y - camY) * S - s / 2, s, s);
  }
  g.globalAlpha = 1;
}

export function drawFrame(g, run, v, cam, t, dt, { accent, trail, fx, hurtFlash }) {
  const camX = cam.x;
  const camY = cam.y;
  g.save();
  g.beginPath();
  g.rect(0, 0, v.W, v.playH);
  g.clip();
  sky(g, v, camX, t, run.stageNo);
  // Art pass (dashArt.js): lit skyline, shaded ground, armoured pilot and enemies, glowing shots, air.
  drawSkyline(g, v, camX, run.stageNo);
  drawTiles(g, run, v, camX, camY, t);
  props(g, run, v, camX, camY, t);
  drawFoes(g, run, v, camX, camY, t);
  drawBolts(g, run, v, camX, camY);
  drawHero(g, run, v, camX, camY, t, accent, trail);
  particles(g, fx, v, camX, camY, dt);
  drawAir(g, v, camX, t, run.stageNo);
  if (hurtFlash > 0) {
    g.fillStyle = `rgba(255,40,30,${Math.min(0.35, hurtFlash)})`;
    g.fillRect(0, 0, v.W, v.playH);
  }
  g.restore();
  if (v.band > 0) {
    g.fillStyle = '#0a0712';
    g.fillRect(0, v.playH, v.W, v.band);
    g.fillStyle = '#ff9a4a';
    g.fillRect(0, v.playH, v.W, 2);
  }
}
