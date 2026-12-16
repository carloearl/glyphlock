import { LEVEL_H } from '@/game/dash/dashLevels';

/*
 * Lightfall Dash art pass: shaded, detailed drawing for the ground, the pilot, the enemies,
 * the industrial skyline and the air. Tiles are painted once per size and stage into small
 * offscreen canvases, so a frame only copies them; characters are drawn with shaded shapes.
 * Astra's painted stage backgrounds (dashDraw.js sky) stay underneath all of this.
 */

const PALETTES = {
  4: { rock: ['#50382e', '#221b25'], cap: '#a76e47', edge: '#ffce82', glow: '255,173,84', haze: '58,22,27', moss: '#bc8452', win: '255,211,124' },
  5: { rock: ['#373442', '#15141f'], cap: '#626477', edge: '#ff7289', glow: '255,82,116', haze: '39,17,43', moss: '#b16a7b', win: '255,144,135' },
  1: { rock: ['#3a2a2c', '#24181d'], cap: '#7a4a3a', edge: '#ffae5a', glow: '255,150,80', haze: '40,18,30', moss: '#8a5a3a', win: '255,170,90' },
  2: { rock: ['#2a3444', '#161d29'], cap: '#5a6e86', edge: '#9fe4ff', glow: '120,210,255', haze: '14,26,44', moss: '#cfe6f4', win: '150,220,255' },
  3: { rock: ['#2c2638', '#17131f'], cap: '#4c5a46', edge: '#b4ff8a', glow: '170,255,140', haze: '22,16,32', moss: '#7a9a5a', win: '190,255,150' },
};
const pal = (stageNo) => PALETTES[stageNo] || PALETTES[1];

function makeCanvas(w, h) {
  return typeof OffscreenCanvas !== 'undefined'
    ? new OffscreenCanvas(w, h)
    : Object.assign(document.createElement('canvas'), { width: w, height: h });
}

function hash(x, y, s = 1) {
  const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

/* ---------- tiles ---------- */

let tileCache = null;

function paintRock(size, P, variant) {
  const c = makeCanvas(size, size);
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, P.rock[0]);
  grad.addColorStop(1, P.rock[1]);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  // grain
  for (let i = 0; i < size * 1.4; i += 1) {
    const x = hash(i, variant) * size,
      y = hash(variant, i) * size,
      r = 0.6 + hash(i, i + variant) * 1.6;
    g.fillStyle = hash(i * 3, variant) > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.18)';
    g.fillRect(x, y, r, r);
  }
  // stone blocks with bevel light/shadow
  const rows = 2;
  for (let r = 0; r < rows; r += 1) {
    const y = (r * size) / rows;
    const off = r % 2 ? size * 0.5 : 0;
    for (let k = -1; k < 2; k += 1) {
      const x = off + k * size;
      g.strokeStyle = 'rgba(0,0,0,0.45)';
      g.lineWidth = Math.max(1, size * 0.03);
      g.strokeRect(x + 0.5, y + 0.5, size - 1, size / rows - 1);
      g.strokeStyle = 'rgba(255,255,255,0.07)';
      g.beginPath();
      g.moveTo(x + 1.5, y + size / rows - 1.5);
      g.lineTo(x + 1.5, y + 1.5);
      g.lineTo(x + size - 1.5, y + 1.5);
      g.stroke();
    }
  }
  // a crack
  if (variant % 3 === 0) {
    g.strokeStyle = 'rgba(0,0,0,0.5)';
    g.lineWidth = 1;
    g.beginPath();
    let x = size * (0.2 + hash(variant, 9) * 0.6),
      y = 0;
    g.moveTo(x, y);
    while (y < size) {
      x += (hash(x, y) - 0.5) * size * 0.25;
      y += size * 0.18;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  return c;
}

function paintCap(size, P, variant) {
  const c = paintRock(size, P, variant);
  const g = c.getContext('2d');
  const h = size * 0.3;
  // steel cap plate
  const plate = g.createLinearGradient(0, 0, 0, h);
  plate.addColorStop(0, P.cap);
  plate.addColorStop(1, P.rock[1]);
  g.fillStyle = plate;
  g.fillRect(0, 0, size, h);
  g.fillStyle = 'rgba(0,0,0,0.45)';
  g.fillRect(0, h - 2, size, 2);
  // rivets
  g.fillStyle = 'rgba(255,255,255,0.25)';
  for (const fx of [0.18, 0.82]) {
    g.beginPath();
    g.arc(size * fx, h * 0.55, Math.max(1, size * 0.035), 0, Math.PI * 2);
    g.fill();
  }
  // lit edge
  g.fillStyle = P.edge;
  g.fillRect(0, 0, size, Math.max(2, size * 0.06));
  // ash, frost or moss tufts on the lip
  g.fillStyle = P.moss;
  for (let i = 0; i < 5; i += 1) {
    const x = hash(i, variant, 3) * size;
    const w = size * (0.06 + hash(variant, i, 5) * 0.08);
    g.globalAlpha = 0.55;
    g.beginPath();
    g.moveTo(x, 2);
    g.lineTo(x + w / 2, -size * 0.06 - hash(i, variant) * size * 0.06);
    g.lineTo(x + w, 2);
    g.fill();
  }
  g.globalAlpha = 1;
  return c;
}

function paintPlatform(size, P) {
  const h = Math.ceil(size * 0.34);
  const c = makeCanvas(size, h);
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#5a5272');
  grad.addColorStop(1, '#221d30');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, h);
  // truss holes
  g.fillStyle = 'rgba(0,0,0,0.5)';
  for (let k = 0; k < 3; k += 1) {
    g.beginPath();
    const x = size * (0.16 + k * 0.34);
    g.moveTo(x, h * 0.4);
    g.lineTo(x + size * 0.14, h * 0.4);
    g.lineTo(x + size * 0.07, h * 0.85);
    g.closePath();
    g.fill();
  }
  g.fillStyle = `rgb(${P.glow})`;
  g.fillRect(0, 0, size, Math.max(2, size * 0.05));
  g.fillStyle = 'rgba(255,255,255,0.2)';
  g.fillRect(0, Math.max(2, size * 0.05), size, 1);
  return c;
}

function tileSet(S, stageNo) {
  const size = Math.ceil(S) + 1;
  if (tileCache && tileCache.size === size && tileCache.stageNo === stageNo) return tileCache;
  const P = pal(stageNo);
  tileCache = {
    size,
    stageNo,
    rock: [0, 1, 2, 3].map((k) => paintRock(size, P, k + 1)),
    cap: [0, 1, 2].map((k) => paintCap(size, P, k + 7)),
    platform: paintPlatform(size, P),
  };
  return tileCache;
}

export function drawTiles(g, run, v, camX, camY, t) {
  const { S } = v;
  const lv = run.lv;
  const set = tileSet(S, run.stageNo);
  const P = pal(run.stageNo);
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
      const above = ty > 0 ? lv.grid[ty - 1][tx] : '.';
      if (c === '#') {
        const top = above !== '#' && above !== '^';
        const img = top ? set.cap[(tx * 7) % 3] : set.rock[(tx * 3 + ty * 5) % 4];
        g.drawImage(img, sx, sy);
        // depth: tiles deeper under the surface sink into shadow
        let depth = 0;
        for (let k = ty - 1; k >= 0 && lv.grid[k][tx] === '#' && depth < 4; k -= 1) depth += 1;
        if (depth > 0) {
          g.fillStyle = `rgba(0,0,0,${Math.min(0.55, depth * 0.14)})`;
          g.fillRect(sx, sy, set.size, set.size);
        }
        // side walls catch a rim of light
        const left = tx > 0 ? lv.grid[ty][tx - 1] : '#';
        const right = tx < lv.width - 1 ? lv.grid[ty][tx + 1] : '#';
        if (left === '.') {
          g.fillStyle = 'rgba(255,255,255,0.08)';
          g.fillRect(sx, sy, Math.max(1, S * 0.05), set.size);
        }
        if (right === '.') {
          g.fillStyle = 'rgba(0,0,0,0.35)';
          g.fillRect(sx + set.size - Math.max(2, S * 0.08), sy, Math.max(2, S * 0.08), set.size);
        }
      } else if (c === '^') {
        g.drawImage(set.rock[1], sx, sy + S * 0.55, set.size, set.size * 0.45);
        // crystal energy spikes
        for (let k = 0; k < 3; k += 1) {
          const bx = sx + (k * S) / 3;
          const tip = sy + S * (0.08 + 0.05 * Math.sin(t * 6 + tx + k));
          const grad = g.createLinearGradient(0, tip, 0, sy + S * 0.6);
          grad.addColorStop(0, '#fff0e0');
          grad.addColorStop(0.3, '#ff6a3a');
          grad.addColorStop(1, '#5a1a1a');
          g.fillStyle = grad;
          g.beginPath();
          g.moveTo(bx + S * 0.02, sy + S * 0.6);
          g.lineTo(bx + S / 6, tip);
          g.lineTo(bx + S / 3 - S * 0.02, sy + S * 0.6);
          g.fill();
        }
        g.save();
        g.globalCompositeOperation = 'lighter';
        const glow = g.createRadialGradient(sx + S / 2, sy + S * 0.4, 0, sx + S / 2, sy + S * 0.4, S * 0.7);
        glow.addColorStop(0, 'rgba(255,90,50,0.35)');
        glow.addColorStop(1, 'rgba(255,90,50,0)');
        g.fillStyle = glow;
        g.fillRect(sx - S * 0.2, sy - S * 0.3, S * 1.4, S * 1.2);
        g.restore();
      } else if (c === '=') {
        g.drawImage(set.platform, sx, sy);
        if ((tx + ty) % 3 === 0) {
          g.save();
          g.globalCompositeOperation = 'lighter';
          g.fillStyle = `rgba(${P.glow},${0.25 + 0.15 * Math.sin(t * 3 + tx)})`;
          g.fillRect(sx, sy + S * 0.34, set.size, S * 0.5);
          g.restore();
        }
      }
    }
  }
}

/* ---------- industrial skyline between the painting and the ground ---------- */

const skylineCache = new Map();

function paintSkyline(W, H, stageNo, layer) {
  const key = `${W}x${H}:${stageNo}:${layer}`;
  if (skylineCache.has(key)) return skylineCache.get(key);
  const P = pal(stageNo);
  const span = Math.ceil(W * 2);
  const c = makeCanvas(span, H);
  const g = c.getContext('2d');
  const base = H * (layer === 0 ? 0.62 : 0.74);
  const tone = layer === 0 ? 'rgba(36,26,48,0.82)' : 'rgba(20,14,28,0.95)';
  g.fillStyle = tone;
  let x = 0;
  let i = 0;
  while (x < span) {
    const w = H * (0.04 + hash(i, layer, stageNo) * 0.09);
    const h = H * (0.06 + hash(layer, i, 2) * (layer === 0 ? 0.32 : 0.2));
    const top = base - h;
    g.fillStyle = tone;
    g.fillRect(x, top, w, H - top);
    // roof furniture: antennas, tanks, stacks
    const kind = Math.floor(hash(i, 7, layer) * 4);
    if (kind === 0) g.fillRect(x + w * 0.45, top - h * 0.35, Math.max(1, w * 0.06), h * 0.35);
    if (kind === 1) {
      g.beginPath();
      g.arc(x + w / 2, top, w * 0.35, Math.PI, 0);
      g.fill();
    }
    if (kind === 2) g.fillRect(x + w * 0.2, top - h * 0.18, w * 0.18, h * 0.18);
    // lit windows
    const rows = Math.floor(h / (H * 0.022));
    const cols = Math.max(1, Math.floor(w / (H * 0.018)));
    for (let r = 1; r < rows; r += 1) {
      for (let k = 0; k < cols; k += 1) {
        if (hash(i * 13 + r, k, layer) < (layer === 0 ? 0.22 : 0.14)) {
          g.fillStyle = `rgba(${P.win},${layer === 0 ? 0.5 : 0.75})`;
          g.fillRect(x + (k + 0.3) * (w / cols), top + r * H * 0.022, Math.max(1, H * 0.006), Math.max(1, H * 0.008));
        }
      }
    }
    // warning beacon on the tallest
    if (h > H * 0.2) {
      g.fillStyle = 'rgba(255,70,50,0.9)';
      g.fillRect(x + w * 0.45, top - 3, 3, 3);
    }
    x += w + H * (0.005 + hash(i, 3) * 0.05);
    i += 1;
  }
  // atmospheric haze over the far layer
  const haze = g.createLinearGradient(0, base - H * 0.3, 0, H);
  haze.addColorStop(0, `rgba(${P.haze},0)`);
  haze.addColorStop(1, `rgba(${P.haze},${layer === 0 ? 0.55 : 0.3})`);
  g.fillStyle = haze;
  g.globalCompositeOperation = 'source-atop';
  g.fillRect(0, 0, span, H);
  const out = { canvas: c, span };
  skylineCache.set(key, out);
  return out;
}

export function drawSkyline(g, v, camX, stageNo) {
  const { W, playH, S } = v;
  g.save();
  g.globalAlpha = .68;
  // Keep the authored vistas and long sightlines above the moving silhouette.
  g.translate(0, playH * .34);
  g.scale(1, .66);
  [0, 1].forEach((layer) => {
    const { canvas, span } = paintSkyline(Math.round(W), Math.round(playH), stageNo, layer);
    const par = layer === 0 ? 0.18 : 0.38;
    let off = -((camX * S * par) % span);
    if (off > 0) off -= span;
    g.drawImage(canvas, off, 0);
    if (off + span < W) g.drawImage(canvas, off + span, 0);
  });
  g.restore();
}

/* ---------- the pilot ---------- */

function limb(g, x1, y1, x2, y2, w, col) {
  g.strokeStyle = col;
  g.lineWidth = w;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.stroke();
}

function pilot(g, x, y, S, f, pose, p, accent, t, ghost) {
  const run = p.onGround && Math.abs(p.vx) > 0.5;
  const air = !p.onGround;
  const ph = pose * 2.4;
  const sw = run ? Math.sin(ph) : 0;
  const hip = [x, y - S * 0.66];
  const legW = Math.max(3, S * 0.15);
  // legs: thigh + shin, far leg darker
  const leg = (phase, col) => {
    const a = air ? (phase > 0 ? 0.7 : -0.2) : Math.sin(ph + phase) * 0.7;
    const knee = [hip[0] + Math.sin(a) * S * 0.32 * f, hip[1] + Math.cos(a) * S * 0.32];
    const bend = air ? 0.9 : Math.max(0, -Math.cos(ph + phase)) * 0.9 + 0.1;
    const foot = [knee[0] + Math.sin(a - bend) * S * 0.32 * f, knee[1] + Math.cos(a - bend) * S * 0.32];
    limb(g, hip[0], hip[1], knee[0], knee[1], legW, col);
    limb(g, knee[0], knee[1], foot[0], foot[1], legW * 0.9, col);
    g.fillStyle = '#0d0a14';
    g.fillRect(foot[0] - S * 0.06 + (f > 0 ? 0 : -S * 0.08), foot[1] - S * 0.05, S * 0.2, S * 0.08);
    g.fillStyle = 'rgba(255,255,255,0.12)';
    g.beginPath();
    g.arc(knee[0], knee[1], legW * 0.45, 0, Math.PI * 2);
    g.fill();
  };
  leg(Math.PI, '#1a1424');
  // backpack thruster
  const packX = x - f * S * 0.3;
  g.fillStyle = '#231b30';
  g.fillRect(packX - S * 0.1, y - S * 1.2, S * 0.2, S * 0.46);
  if ((air || p.dashT > 0) && !ghost) {
    g.save();
    g.globalCompositeOperation = 'lighter';
    const len = S * (p.dashT > 0 ? 1.1 : 0.55) * (0.85 + 0.15 * Math.sin(t * 40));
    const flame = g.createLinearGradient(packX, y - S * 0.74, packX - f * (p.dashT > 0 ? len : 0), y - S * 0.74 + (p.dashT > 0 ? 0 : len));
    flame.addColorStop(0, 'rgba(255,255,230,0.95)');
    flame.addColorStop(0.3, accent);
    flame.addColorStop(1, 'rgba(255,120,40,0)');
    g.strokeStyle = flame;
    g.lineWidth = S * 0.14;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(packX, y - S * 0.76);
    if (p.dashT > 0) g.lineTo(packX - f * len, y - S * 0.76);
    else g.lineTo(packX - f * S * 0.05, y - S * 0.76 + len);
    g.stroke();
    g.restore();
  }
  leg(0, '#2a2236');
  // torso armour
  const torso = g.createLinearGradient(x - S * 0.26, 0, x + S * 0.26, 0);
  torso.addColorStop(f > 0 ? 0 : 1, '#1c1628');
  torso.addColorStop(0.55, '#3a3150');
  torso.addColorStop(f > 0 ? 1 : 0, '#5a4f72');
  g.fillStyle = torso;
  g.beginPath();
  if (g.roundRect) g.roundRect(x - S * 0.25, y - S * 1.22, S * 0.5, S * 0.6, S * 0.1);
  else g.rect(x - S * 0.25, y - S * 1.22, S * 0.5, S * 0.6);
  g.fill();
  // chest plate and accent stripe
  g.fillStyle = 'rgba(255,255,255,0.08)';
  g.fillRect(x - S * 0.17 + f * S * 0.04, y - S * 1.14, S * 0.3, S * 0.2);
  g.fillStyle = accent;
  g.fillRect(x - S * 0.2, y - S * 0.86, S * 0.4, Math.max(2, S * 0.05));
  // belt
  g.fillStyle = '#120e1a';
  g.fillRect(x - S * 0.24, y - S * 0.7, S * 0.48, S * 0.08);
  // helmet
  const hy = y - S * 1.38;
  const helm = g.createRadialGradient(x - f * S * 0.05, hy - S * 0.08, S * 0.02, x, hy, S * 0.24);
  helm.addColorStop(0, '#6a6088');
  helm.addColorStop(1, '#17121f');
  g.fillStyle = helm;
  g.beginPath();
  g.arc(x, hy, S * 0.22, 0, Math.PI * 2);
  g.fill();
  // Split brow plate and respirator cheeks frame the pilot's visor.
  g.fillStyle = '#334656';
  g.beginPath();
  for (const [u,w] of [[-.24,-.02],[-.16,-.19],[.12,-.21],[.26,-.09],[.13,-.05],[-.07,-.02],[-.11,.12],[-.19,.1]])
    g.lineTo(x+f*S*u,hy+S*w);
  g.closePath();
  g.fill();
  limb(g,x-f*S*.14,hy-S*.18,x+f*S*.11,hy-S*.19,S*.036,'#cfdee8');
  limb(g,x+f*S*.04,hy+S*.13,x+f*S*.16,hy+S*.085,S*.07,'#868f9c');
  // visor glow
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.fillStyle = accent;
  g.beginPath();
  if (g.roundRect) g.roundRect(x + (f > 0 ? S * 0.0 : -S * 0.22), hy - S * 0.06, S * 0.22, S * 0.09, S * 0.04);
  else g.rect(x + (f > 0 ? 0 : -S * 0.22), hy - S * 0.06, S * 0.22, S * 0.09);
  g.fill();
  g.restore();
  // shoulder pad
  g.fillStyle = '#4a4062';
  g.beginPath();
  g.ellipse(x + f * S * 0.06, y - S * 1.15, S * 0.16, S * 0.1, 0, 0, Math.PI * 2);
  g.fill();
  // rifle: stock, receiver, barrel, glow strip
  const gy = y - S * 0.95 + (run ? Math.sin(ph * 2) * S * 0.015 : 0);
  const gx = x + f * S * 0.05;
  g.fillStyle = '#100c16';
  g.fillRect(gx + (f > 0 ? -S * 0.12 : -S * 0.06), gy - S * 0.03, S * 0.18, S * 0.1);
  g.fillStyle = '#2c2638';
  g.fillRect(gx + (f > 0 ? S * 0.02 : -S * 0.46), gy - S * 0.07, S * 0.44, S * 0.13);
  g.fillStyle = '#0e0b14';
  g.fillRect(gx + (f > 0 ? S * 0.44 : -S * 0.7), gy - S * 0.03, S * 0.26, S * 0.05);
  g.fillRect(gx + (f > 0 ? S * 0.14 : -S * 0.26), gy + S * 0.05, S * 0.1, S * 0.12);
  g.fillStyle = accent;
  g.fillRect(gx + (f > 0 ? S * 0.06 : -S * 0.42), gy - S * 0.065, S * 0.3, Math.max(1, S * 0.025));
  // arm over the rifle
  limb(g, x - f * S * 0.02, y - S * 1.12, gx + f * S * 0.2, gy + S * 0.02, Math.max(3, S * 0.12), '#2e263e');
  // muzzle flash
  if (!ghost && p.fireCd > 0.12) {
    const mx = gx + f * S * 0.72;
    g.save();
    g.globalCompositeOperation = 'lighter';
    const fl = g.createRadialGradient(mx, gy, 0, mx, gy, S * 0.45);
    fl.addColorStop(0, 'rgba(255,255,235,1)');
    fl.addColorStop(0.3, 'rgba(255,200,110,0.8)');
    fl.addColorStop(1, 'rgba(255,120,40,0)');
    g.fillStyle = fl;
    g.beginPath();
    g.arc(mx, gy, S * 0.45, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
}

export function drawHero(g, run, v, camX, camY, t, accent, trail) {
  const { S } = v;
  const p = run.player;
  const at = (px, py) => [(px - camX) * S, (py - camY) * S];
  trail.forEach((tp, i) => {
    const [x, y] = at(tp.x, tp.y);
    g.globalAlpha = 0.08 + i * 0.04;
    pilot(g, x, y, S, p.facing, tp.run, p, accent, t, true);
  });
  g.globalAlpha = 1;
  const shielding = p.inv > 0 || p.aegisUntil > run.t;
  const [x, y] = at(p.x, p.y);
  // contact shadow
  if (p.onGround) {
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.beginPath();
    g.ellipse(x, y, S * 0.36, S * 0.07, 0, 0, Math.PI * 2);
    g.fill();
  }
  if (shielding) {
    g.save();
    g.strokeStyle = p.aegisUntil > run.t ? '#a1ffc8' : '#9be5ff';
    g.fillStyle = '#7cf5ff14';
    g.lineWidth = Math.max(1,S*.035);
    g.globalAlpha = .7 + .23*Math.sin(t*9);
    g.beginPath();
    g.ellipse(x,y-S*.82,S*.76,S*.94,0,0,2*Math.PI);
    g.fill();
    g.stroke();
    g.restore();
  }
  pilot(g, x, y, S, p.facing, p.run, p, accent, t, false);
}

/* ---------- enemies ---------- */

function glowDot(g, x, y, r, rgb, a = 1) {
  g.save();
  g.globalCompositeOperation = 'lighter';
  const grad = g.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, `rgba(255,255,255,${a})`);
  grad.addColorStop(0.25, `rgba(${rgb},${a})`);
  grad.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grad;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

function shell(g, x0, y0, x1, y1, light, dark, white) {
  if (white) return '#ffffff';
  const grad = g.createLinearGradient(x0, y0, x1, y1);
  grad.addColorStop(0, light);
  grad.addColorStop(1, dark);
  return grad;
}

export function drawFoes(g, run, v, camX, camY, t) {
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
      const dir = Math.sign(e.vx || face);
      // legs (six, jointed)
      g.strokeStyle = '#120a18';
      g.lineWidth = Math.max(2, S * 0.06);
      g.lineCap = 'round';
      for (let k = -1; k <= 1; k += 1) {
        for (const side of [0, 1]) {
          const ph = t * 14 + k * 2 + side * Math.PI;
          const bx = x + k * S * 0.22;
          const kx = bx + (k * S * 0.18 + Math.cos(ph) * S * 0.06);
          const ky = y - S * 0.42 - Math.max(0, Math.sin(ph)) * S * 0.08;
          g.globalAlpha = side ? 0.6 : 1;
          g.beginPath();
          g.moveTo(bx, y - S * 0.3);
          g.lineTo(kx, ky);
          g.lineTo(kx + k * S * 0.1, y);
          g.stroke();
        }
      }
      g.globalAlpha = 1;
      // segmented carapace
      g.fillStyle = shell(g, x, y - S * 0.8, x, y - S * 0.2, '#5a3a70', '#1c1028', white);
      g.beginPath();
      g.ellipse(x, y - S * 0.42, S * 0.52, S * 0.36, 0, Math.PI, 0);
      g.lineTo(x + S * 0.52, y - S * 0.3);
      g.lineTo(x - S * 0.52, y - S * 0.3);
      g.fill();
      if (!white) {
        g.strokeStyle = 'rgba(0,0,0,0.5)';
        g.lineWidth = 1.5;
        for (const k of [-0.18, 0.1]) {
          g.beginPath();
          g.ellipse(x + k * S, y - S * 0.42, S * 0.08, S * 0.34, 0, Math.PI, 0);
          g.stroke();
        }
        g.fillStyle = 'rgba(255,255,255,0.18)';
        g.beginPath();
        g.ellipse(x - S * 0.12, y - S * 0.66, S * 0.22, S * 0.06, -0.2, 0, Math.PI * 2);
        g.fill();
      }
      // eye cluster
      glowDot(g, x + dir * S * 0.42, y - S * 0.46, S * 0.22, '255,70,50');
      glowDot(g, x + dir * S * 0.32, y - S * 0.54, S * 0.12, '255,70,50', 0.8);
    } else if (e.type === 'drone') {
      g.save();
      g.translate(x, y - S * 0.3);
      g.rotate(Math.sin(t * 3 + e.phase) * 0.2);
      // under-light cone
      g.save();
      g.globalCompositeOperation = 'lighter';
      const cone = g.createLinearGradient(0, 0, 0, S * 1.6);
      cone.addColorStop(0, 'rgba(255,110,80,0.28)');
      cone.addColorStop(1, 'rgba(255,110,80,0)');
      g.fillStyle = cone;
      g.beginPath();
      g.moveTo(-S * 0.12, S * 0.1);
      g.lineTo(S * 0.12, S * 0.1);
      g.lineTo(S * 0.5, S * 1.6);
      g.lineTo(-S * 0.5, S * 1.6);
      g.fill();
      g.restore();
      // arms and rotor discs
      g.strokeStyle = '#1a2030';
      g.lineWidth = Math.max(2, S * 0.07);
      for (const sx of [-1, 1]) {
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(sx * S * 0.52, -S * 0.22);
        g.stroke();
        g.fillStyle = 'rgba(190,210,255,0.18)';
        g.beginPath();
        g.ellipse(sx * S * 0.52, -S * 0.28, S * 0.3 * Math.abs(Math.cos(t * 30 + sx)), S * 0.05, 0, 0, Math.PI * 2);
        g.fill();
      }
      // hull
      g.fillStyle = shell(g, 0, -S * 0.3, 0, S * 0.3, '#5a6a8c', '#151b2a', white);
      g.beginPath();
      g.moveTo(-S * 0.36, -S * 0.12);
      g.lineTo(-S * 0.2, -S * 0.3);
      g.lineTo(S * 0.2, -S * 0.3);
      g.lineTo(S * 0.36, -S * 0.12);
      g.lineTo(S * 0.26, S * 0.2);
      g.lineTo(-S * 0.26, S * 0.2);
      g.closePath();
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.15)';
      g.fillRect(-S * 0.18, -S * 0.26, S * 0.36, S * 0.05);
      g.restore();
      glowDot(g, x, y - S * 0.3, S * 0.26, '255,90,60');
    } else if (e.type === 'turret') {
      // armoured emplacement
      g.fillStyle = shell(g, x, y - S * 0.6, x, y, '#4c4060', '#17121f', white);
      g.beginPath();
      g.moveTo(x - S * 0.55, y);
      g.lineTo(x - S * 0.42, y - S * 0.38);
      g.lineTo(x + S * 0.42, y - S * 0.38);
      g.lineTo(x + S * 0.55, y);
      g.fill();
      g.fillStyle = 'rgba(0,0,0,0.4)';
      for (const k of [-0.25, 0, 0.25]) g.fillRect(x + k * S - 1, y - S * 0.3, 2, S * 0.26);
      const ang = Math.atan2(p.y - 0.7 - (e.y - 0.6), p.x - e.x);
      // turret head
      g.fillStyle = shell(g, x, y - S * 0.8, x, y - S * 0.35, '#6a5c84', '#211a2c', white);
      g.beginPath();
      g.arc(x, y - S * 0.42, S * 0.34, Math.PI, 0);
      g.fill();
      // twin barrels
      g.save();
      g.translate(x, y - S * 0.52);
      g.rotate(ang);
      g.fillStyle = '#0e0b14';
      g.fillRect(0, -S * 0.1, S * 0.72, S * 0.07);
      g.fillRect(0, S * 0.03, S * 0.72, S * 0.07);
      g.fillStyle = '#3a3050';
      g.fillRect(S * 0.05, -S * 0.12, S * 0.22, S * 0.24);
      g.restore();
      glowDot(g, x, y - S * 0.52, S * (e.cd < 0.4 ? 0.34 : 0.2), e.cd < 0.4 ? '255,220,120' : '255,70,50');
    } else if (e.type === 'warden') {
      const bob = Math.sin(t * 2) * S * 0.05;
      const step = Math.sin(t * 2.4);
      // legs
      g.strokeStyle = white ? '#fff' : '#1a1224';
      g.lineCap = 'round';
      g.lineWidth = S * 0.3;
      for (const sx of [-1, 1]) {
        const lift = Math.max(0, step * sx) * S * 0.12;
        g.beginPath();
        g.moveTo(x + sx * S * 0.4, y - S * 1.0 + bob);
        g.lineTo(x + sx * S * 0.62, y - S * 0.5 - lift);
        g.lineTo(x + sx * S * 0.5, y - lift);
        g.stroke();
      }
      // hull
      g.fillStyle = shell(g, x - S, y - S * 2.4, x + S, y - S * 0.9, '#5a4478', '#140c1e', white);
      g.beginPath();
      g.moveTo(x - S * 0.85, y - S * 0.95 + bob);
      g.lineTo(x - S * 1.0, y - S * 1.7 + bob);
      g.lineTo(x - S * 0.45, y - S * 2.35 + bob);
      g.lineTo(x + S * 0.45, y - S * 2.35 + bob);
      g.lineTo(x + S * 1.0, y - S * 1.7 + bob);
      g.lineTo(x + S * 0.85, y - S * 0.95 + bob);
      g.closePath();
      g.fill();
      if (!white) {
        g.strokeStyle = 'rgba(0,0,0,0.5)';
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(x - S * 0.6, y - S * 1.6 + bob);
        g.lineTo(x + S * 0.6, y - S * 1.6 + bob);
        g.moveTo(x, y - S * 2.3 + bob);
        g.lineTo(x, y - S * 1.0 + bob);
        g.stroke();
        g.fillStyle = 'rgba(255,255,255,0.1)';
        g.fillRect(x - S * 0.4, y - S * 2.25 + bob, S * 0.8, S * 0.12);
      }
      // shoulder cannons
      for (const sx of [-1, 1]) {
        g.fillStyle = white ? '#fff' : '#2e2040';
        g.fillRect(x + sx * S * 0.9 - S * 0.25, y - S * 1.95 + bob, S * 0.5, S * 0.34);
        g.fillStyle = '#0d0912';
        g.fillRect(x + sx * S * 0.9 + face * S * 0.2, y - S * 1.86 + bob, S * 0.35 * face, S * 0.12);
      }
      // core and eyes
      glowDot(g, x, y - S * 1.45 + bob, S * 0.55, '255,60,40', 0.9);
      glowDot(g, x + face * S * 0.18, y - S * 2.0 + bob, S * 0.2, '255,90,60');
      const w = S * 2.4;
      g.fillStyle = 'rgba(0,0,0,0.6)';
      g.fillRect(x - w / 2, y - S * 2.8, w, S * 0.16);
      g.fillStyle = '#ff6a4a';
      g.fillRect(x - w / 2, y - S * 2.8, (w * Math.max(0, e.hp)) / e.maxHp, S * 0.16);
    }
  });
}

/* ---------- shots ---------- */

export function drawBolts(g, run, v, camX, camY) {
  const { S } = v;
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.lineCap = 'round';
  run.shots.forEach((s) => {
    const x = (s.x - camX) * S;
    const y = (s.y - camY) * S;
    const tx = x - s.vx * 0.03 * S,
      ty = y - s.vy * 0.03 * S;
    g.strokeStyle = s.kind === 'R' ? '#f67aff' : s.kind === 'A' ? 'rgba(80,228,255,.75)' : 'rgba(255,170,70,0.45)';
    g.lineWidth = Math.max(4, S * 0.22);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(tx, ty);
    g.stroke();
    g.strokeStyle = '#fff6dc';
    g.lineWidth = Math.max(2, S * 0.07);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(tx, ty);
    g.stroke();
  });
  run.foeShots.forEach((s) => glowDot(g, (s.x - camX) * S, (s.y - camY) * S, Math.max(6, S * 0.3), '255,70,60'));
  g.restore();
}

/* ---------- the air: drifting ash/snow/spores, ground fog, vignette ---------- */

const MOTES = Array.from({ length: 46 }, (_, i) => ({ x: hash(i, 1), y: hash(i, 2), s: 0.5 + hash(i, 3), d: 0.3 + hash(i, 4) * 0.9 }));

export function drawAir(g, v, camX, t, stageNo) {
  const { W, playH, S } = v;
  const P = pal(stageNo);
  g.save();
  g.globalCompositeOperation = 'lighter';
  MOTES.forEach((m) => {
    const fall = stageNo === 2 ? 0.05 : -0.02;
    const x = (((m.x * W * 1.4 - camX * S * m.d - t * 12 * m.d) % (W * 1.4)) + W * 1.4) % (W * 1.4) - W * 0.2;
    const y = ((((m.y + t * fall * m.d) % 1) + 1) % 1) * playH;
    g.fillStyle = `rgba(${P.glow},${0.25 * m.d})`;
    const r = Math.max(1, m.s * S * 0.05);
    g.fillRect(x, y + Math.sin(t + m.x * 9) * S * 0.2, r, r);
  });
  g.restore();
  const fog = g.createLinearGradient(0, playH * 0.7, 0, playH);
  fog.addColorStop(0, `rgba(${P.haze},0)`);
  fog.addColorStop(1, `rgba(${P.haze},0.45)`);
  g.fillStyle = fog;
  g.fillRect(0, playH * 0.7, W, playH * 0.3);
  const vig = g.createRadialGradient(W / 2, playH * 0.5, Math.min(W, playH) * 0.45, W / 2, playH * 0.5, Math.max(W, playH) * 0.75);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.5)');
  g.fillStyle = vig;
  g.fillRect(0, 0, W, playH);
}
