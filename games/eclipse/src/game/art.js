import * as THREE from 'three';

/*
 * Procedural art for Project Eclipse. Every texture is painted once on a canvas,
 * cached, and shared, so the game gets real surface detail without loading any
 * image files and without extra draw calls on phones.
 */

export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const cache = new Map();
function cached(key, make) {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
}

function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return [canvas, canvas.getContext('2d')];
}

function toTexture(canvas, { repeat = null, srgb = true, mipmaps = true } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
  }
  if (!mipmaps) {
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
  }
  tex.anisotropy = 4;
  return tex;
}

function radial(ctx, x, y, r, stops) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  stops.forEach(([p, c]) => g.addColorStop(p, c));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

function grime(ctx, w, h, rand, amount, dark = true) {
  for (let i = 0; i < amount; i += 1) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 2 + rand() * (w / 18);
    const a = 0.02 + rand() * 0.06;
    radial(ctx, x, y, r, [
      [0, dark ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a * 0.6})`],
      [1, 'rgba(0,0,0,0)'],
    ]);
  }
}

function scratches(ctx, w, h, rand, amount) {
  ctx.lineWidth = 1;
  for (let i = 0; i < amount; i += 1) {
    const x = rand() * w;
    const y = rand() * h;
    const len = 4 + rand() * 26;
    const ang = rand() * Math.PI;
    ctx.strokeStyle = `rgba(255,255,255,${0.03 + rand() * 0.08})`;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }
}

function hazard(ctx, x, y, w, h, color = 'rgba(255,178,84,0.55)') {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = 'rgba(10,12,18,0.85)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  const step = Math.max(6, h * 1.1);
  for (let i = -h * 2; i < w + h * 2; i += step * 2) {
    ctx.beginPath();
    ctx.moveTo(x + i, y + h);
    ctx.lineTo(x + i + step, y + h);
    ctx.lineTo(x + i + step + h, y);
    ctx.lineTo(x + i + h, y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/* ---------- small shared sprites ---------- */

export function glowTexture() {
  return cached('glow', () => {
    const [c, ctx] = makeCanvas(128, 128);
    radial(ctx, 64, 64, 64, [
      [0, 'rgba(255,255,255,1)'],
      [0.12, 'rgba(255,255,255,0.85)'],
      [0.3, 'rgba(255,255,255,0.32)'],
      [0.6, 'rgba(255,255,255,0.08)'],
      [1, 'rgba(255,255,255,0)'],
    ]);
    return toTexture(c);
  });
}

export function sparkTexture() {
  return cached('spark', () => {
    const [c, ctx] = makeCanvas(32, 32);
    radial(ctx, 16, 16, 16, [
      [0, 'rgba(255,255,255,1)'],
      [0.25, 'rgba(255,255,255,0.9)'],
      [0.55, 'rgba(255,255,255,0.25)'],
      [1, 'rgba(255,255,255,0)'],
    ]);
    return toTexture(c);
  });
}

export function shadowTexture() {
  return cached('shadow', () => {
    const [c, ctx] = makeCanvas(128, 128);
    radial(ctx, 64, 64, 64, [
      [0, 'rgba(0,0,0,0.85)'],
      [0.45, 'rgba(0,0,0,0.5)'],
      [1, 'rgba(0,0,0,0)'],
    ]);
    return toTexture(c, { srgb: false });
  });
}

/** Engine exhaust: bright at the nozzle (top of the texture), fading to nothing. */
export function plumeTexture() {
  return cached('plume', () => {
    const [c, ctx] = makeCanvas(64, 256);
    const v = ctx.createLinearGradient(0, 0, 0, 256);
    v.addColorStop(0, 'rgba(255,255,255,1)');
    v.addColorStop(0.12, 'rgba(255,255,255,0.85)');
    v.addColorStop(0.45, 'rgba(255,255,255,0.3)');
    v.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, 64, 256);
    ctx.globalCompositeOperation = 'destination-in';
    const hz = ctx.createLinearGradient(0, 0, 64, 0);
    hz.addColorStop(0, 'rgba(0,0,0,0)');
    hz.addColorStop(0.5, 'rgba(0,0,0,1)');
    hz.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = hz;
    ctx.fillRect(0, 0, 64, 256);
    return toTexture(c);
  });
}

/** A soft ring, used for halos, shields and the eclipse corona. */
export function ringTexture() {
  return cached('ring', () => {
    const [c, ctx] = makeCanvas(256, 256);
    radial(ctx, 128, 128, 128, [
      [0, 'rgba(255,255,255,0)'],
      [0.5, 'rgba(255,255,255,0)'],
      [0.6, 'rgba(255,255,255,0.9)'],
      [0.66, 'rgba(255,255,255,0.45)'],
      [0.8, 'rgba(255,255,255,0.1)'],
      [1, 'rgba(255,255,255,0)'],
    ]);
    return toTexture(c);
  });
}

/* ---------- armour plating for ships, crates and weapons ---------- */

/**
 * Light grey panelled armour (the material colour tints it) plus a matching
 * emissive map with glowing seams and status lights.
 */
export function hullTextures(variant = 0) {
  return cached(`hull${variant}`, () => {
    const size = 256;
    const rand = rng(91 + variant * 17);
    const [c, ctx] = makeCanvas(size, size);
    const [e, ex] = makeCanvas(size, size);

    ctx.fillStyle = '#8b93a3';
    ctx.fillRect(0, 0, size, size);
    ex.fillStyle = '#000';
    ex.fillRect(0, 0, size, size);

    const panels = [];
    const split = (x, y, w, h, depth) => {
      if (depth > 3 || (depth > 1 && rand() < 0.3) || w < 28 || h < 28) {
        panels.push([x, y, w, h]);
        return;
      }
      if (w > h ? rand() < 0.75 : rand() < 0.25) {
        const cut = Math.round(w * (0.3 + rand() * 0.4));
        split(x, y, cut, h, depth + 1);
        split(x + cut, y, w - cut, h, depth + 1);
      } else {
        const cut = Math.round(h * (0.3 + rand() * 0.4));
        split(x, y, w, cut, depth + 1);
        split(x, y + cut, w, h - cut, depth + 1);
      }
    };
    split(0, 0, size, size, 0);

    panels.forEach(([x, y, w, h], index) => {
      const shade = 118 + Math.floor(rand() * 46);
      ctx.fillStyle = `rgb(${shade},${shade + 6},${shade + 16})`;
      ctx.fillRect(x + 2, y + 2, w - 4, h - 4);

      const g = ctx.createLinearGradient(x, y, x + w, y + h);
      g.addColorStop(0, 'rgba(255,255,255,0.14)');
      g.addColorStop(1, 'rgba(0,0,0,0.18)');
      ctx.fillStyle = g;
      ctx.fillRect(x + 2, y + 2, w - 4, h - 4);

      // panel gap + bevel
      ctx.strokeStyle = 'rgba(12,14,20,0.95)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + 3, y + h - 3);
      ctx.lineTo(x + 3, y + 3);
      ctx.lineTo(x + w - 3, y + 3);
      ctx.stroke();

      // rivets
      ctx.fillStyle = 'rgba(30,34,44,0.9)';
      [[x + 6, y + 6], [x + w - 6, y + 6], [x + 6, y + h - 6], [x + w - 6, y + h - 6]].forEach(([rx, ry]) => {
        ctx.beginPath();
        ctx.arc(rx, ry, 1.6, 0, Math.PI * 2);
        ctx.fill();
      });

      const roll = rand();
      if (roll < 0.18 && w > 40) {
        // vent slats
        ctx.fillStyle = 'rgba(14,16,24,0.85)';
        for (let s = y + 8; s < y + h - 8; s += 5) ctx.fillRect(x + 8, s, w - 16, 2);
      } else if (roll < 0.27 && h > 18) {
        hazard(ctx, x + 4, y + h - 12, w - 8, 8);
      } else if (roll < 0.36) {
        ctx.fillStyle = 'rgba(20,24,34,0.75)';
        ctx.font = 'bold 10px monospace';
        ctx.fillText(`E${(index * 37) % 99}`, x + 7, y + 17);
      }

      // emissive seams and status lights
      if (rand() < 0.35) {
        ex.strokeStyle = 'rgba(255,255,255,0.95)';
        ex.lineWidth = 1.5;
        ex.beginPath();
        if (rand() < 0.5) {
          ex.moveTo(x + 2, y + h - 1);
          ex.lineTo(x + w - 2, y + h - 1);
        } else {
          ex.moveTo(x + w - 1, y + 2);
          ex.lineTo(x + w - 1, y + h - 2);
        }
        ex.stroke();
      }
      if (rand() < 0.4) {
        ex.fillStyle = 'rgba(255,255,255,1)';
        ex.fillRect(x + w - 12, y + 9, 4, 2);
        if (rand() < 0.5) ex.fillRect(x + w - 18, y + 9, 4, 2);
      }
    });

    grime(ctx, size, size, rand, 90);
    scratches(ctx, size, size, rand, 120);

    const map = toTexture(c);
    const emissiveMap = toTexture(e);
    return { map, emissiveMap };
  });
}

/* ---------- arena ---------- */

export function floorTextures() {
  return cached('floor', () => {
    const size = 512;
    const rand = rng(7);
    const [c, ctx] = makeCanvas(size, size);
    const [e, ex] = makeCanvas(size, size);
    ex.fillStyle = '#000';
    ex.fillRect(0, 0, size, size);

    ctx.fillStyle = '#121824';
    ctx.fillRect(0, 0, size, size);

    const cell = size / 4;
    for (let gx = 0; gx < 4; gx += 1) {
      for (let gy = 0; gy < 4; gy += 1) {
        const x = gx * cell;
        const y = gy * cell;
        const shade = 22 + Math.floor(rand() * 10);
        ctx.fillStyle = `rgb(${shade},${shade + 5},${shade + 14})`;
        ctx.fillRect(x + 3, y + 3, cell - 6, cell - 6);

        // bevel
        ctx.fillStyle = 'rgba(255,255,255,0.07)';
        ctx.fillRect(x + 3, y + 3, cell - 6, 2);
        ctx.fillRect(x + 3, y + 3, 2, cell - 6);
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(x + 3, y + cell - 5, cell - 6, 2);
        ctx.fillRect(x + cell - 5, y + 3, 2, cell - 6);

        const kind = rand();
        if (kind < 0.25) {
          // tread plate
          ctx.strokeStyle = 'rgba(255,255,255,0.05)';
          ctx.lineWidth = 2;
          for (let i = 10; i < cell - 6; i += 10) {
            for (let j = 10; j < cell - 6; j += 10) {
              ctx.beginPath();
              const flip = (i + j) % 20 === 0;
              ctx.moveTo(x + i - 3, y + j + (flip ? 3 : -3));
              ctx.lineTo(x + i + 3, y + j + (flip ? -3 : 3));
              ctx.stroke();
            }
          }
        } else if (kind < 0.4) {
          // grate with glow underneath
          ctx.fillStyle = 'rgba(0,0,0,0.6)';
          for (let i = y + 16; i < y + cell - 16; i += 7) ctx.fillRect(x + 16, i, cell - 32, 3);
          ex.fillStyle = 'rgba(255,150,70,0.35)';
          for (let i = y + 16; i < y + cell - 16; i += 7) ex.fillRect(x + 16, i, cell - 32, 3);
        } else if (kind < 0.5) {
          hazard(ctx, x + 10, y + cell - 22, cell - 20, 10, 'rgba(255,178,84,0.4)');
        } else if (kind < 0.62) {
          ctx.fillStyle = 'rgba(255,190,120,0.16)';
          ctx.font = 'bold 22px monospace';
          ctx.fillText(`${String.fromCharCode(65 + gx)}-${gy + 1}${Math.floor(rand() * 9)}`, x + 14, y + 34);
        } else {
          // sub-panels
          ctx.strokeStyle = 'rgba(0,0,0,0.5)';
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 14, y + 14, cell - 28, cell - 28);
          ctx.strokeStyle = 'rgba(255,255,255,0.04)';
          ctx.strokeRect(x + 16, y + 16, cell - 32, cell - 32);
        }

        // bolts
        ctx.fillStyle = 'rgba(60,68,84,0.9)';
        [[8, 8], [cell - 8, 8], [8, cell - 8], [cell - 8, cell - 8]].forEach(([bx, by]) => {
          ctx.beginPath();
          ctx.arc(x + bx, y + by, 2.4, 0, Math.PI * 2);
          ctx.fill();
        });

        // seam lights
        if (rand() < 0.5) {
          ex.fillStyle = 'rgba(255,178,84,0.8)';
          ex.fillRect(x + cell * 0.3, y + 1, cell * 0.4, 2);
        }
        if (rand() < 0.25) {
          ex.fillStyle = 'rgba(90,170,255,0.9)';
          ex.fillRect(x + 1, y + cell * 0.45, 2, cell * 0.1);
        }
      }
    }

    grime(ctx, size, size, rand, 160);
    scratches(ctx, size, size, rand, 380);

    // tyre-like scuffs
    for (let i = 0; i < 14; i += 1) {
      ctx.strokeStyle = `rgba(0,0,0,${0.08 + rand() * 0.1})`;
      ctx.lineWidth = 3 + rand() * 6;
      ctx.beginPath();
      const sx = rand() * size;
      const sy = rand() * size;
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(sx + rand() * 80 - 40, sy + rand() * 80 - 40, sx + rand() * 120 - 60, sy + rand() * 120 - 60);
      ctx.stroke();
    }

    return { map: toTexture(c, { repeat: [6, 6] }), emissiveMap: toTexture(e, { repeat: [6, 6] }) };
  });
}

export function padTexture() {
  return cached('pad', () => {
    const size = 512;
    const [c, ctx] = makeCanvas(size, size);
    const m = size / 2;
    ctx.clearRect(0, 0, size, size);

    const ring = (r, w, color) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.arc(m, m, r, 0, Math.PI * 2);
      ctx.stroke();
    };
    ring(246, 4, 'rgba(255,178,84,0.75)');
    ring(232, 1.5, 'rgba(255,178,84,0.35)');
    ring(150, 3, 'rgba(255,178,84,0.55)');
    ring(70, 10, 'rgba(255,178,84,0.18)');

    // tick marks
    for (let i = 0; i < 72; i += 1) {
      const a = (i / 72) * Math.PI * 2;
      const long = i % 6 === 0;
      ctx.strokeStyle = long ? 'rgba(255,178,84,0.8)' : 'rgba(255,178,84,0.35)';
      ctx.lineWidth = long ? 3 : 1.5;
      ctx.beginPath();
      ctx.moveTo(m + Math.cos(a) * (long ? 200 : 214), m + Math.sin(a) * (long ? 200 : 214));
      ctx.lineTo(m + Math.cos(a) * 228, m + Math.sin(a) * 228);
      ctx.stroke();
    }

    // eclipse emblem
    radial(ctx, m, m, 120, [
      [0, 'rgba(0,0,0,0)'],
      [0.48, 'rgba(0,0,0,0)'],
      [0.52, 'rgba(255,196,120,0.85)'],
      [0.62, 'rgba(255,120,50,0.25)'],
      [1, 'rgba(255,100,40,0)'],
    ]);

    ctx.fillStyle = 'rgba(255,190,120,0.7)';
    ctx.font = 'bold 22px monospace';
    ctx.textAlign = 'center';
    const label = 'PROJECT ECLIPSE  //  ORBITAL ARENA  //  ';
    for (let i = 0; i < label.length; i += 1) {
      const a = (i / label.length) * Math.PI * 2 - Math.PI / 2;
      ctx.save();
      ctx.translate(m + Math.cos(a) * 180, m + Math.sin(a) * 180);
      ctx.rotate(a + Math.PI / 2);
      ctx.fillText(label[i], 0, 0);
      ctx.restore();
    }
    return toTexture(c);
  });
}

export function wallTextures() {
  return cached('wall', () => {
    const w = 1024;
    const h = 256;
    const rand = rng(23);
    const [c, ctx] = makeCanvas(w, h);
    const [e, ex] = makeCanvas(w, h);
    ex.fillStyle = '#000';
    ex.fillRect(0, 0, w, h);

    ctx.fillStyle = '#0d1320';
    ctx.fillRect(0, 0, w, h);

    const bay = w / 8;
    for (let i = 0; i < 8; i += 1) {
      const x = i * bay;
      const shade = 18 + Math.floor(rand() * 8);
      ctx.fillStyle = `rgb(${shade},${shade + 6},${shade + 16})`;
      ctx.fillRect(x + 4, 6, bay - 8, h - 12);

      // ribs
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(x, 0, 6, h);
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(x + 6, 0, 2, h);

      // horizontal panel breaks
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(x + 4, h * 0.36, bay - 8, 3);
      ctx.fillRect(x + 4, h * 0.72, bay - 8, 3);

      // vents
      if (rand() < 0.5) {
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        for (let v = h * 0.42; v < h * 0.66; v += 6) ctx.fillRect(x + 18, v, bay - 36, 3);
      } else {
        ctx.fillStyle = 'rgba(255,190,120,0.12)';
        ctx.font = 'bold 26px monospace';
        ctx.fillText(`SECTOR ${String.fromCharCode(65 + i)}`, x + 12, h * 0.6);
      }

      hazard(ctx, x + 4, h - 22, bay - 8, 14, 'rgba(255,178,84,0.35)');

      // light strips
      ex.fillStyle = 'rgba(255,170,80,1)';
      ex.fillRect(x + 10, h * 0.3, bay - 20, 4);
      ex.fillStyle = 'rgba(255,170,80,0.55)';
      ex.fillRect(x + 10, 10, bay - 20, 2);
      ex.fillStyle = 'rgba(90,160,255,0.9)';
      for (let d = 0; d < 3; d += 1) {
        if (rand() < 0.6) ex.fillRect(x + 16 + d * 10, h * 0.78, 5, 5);
      }
    }
    grime(ctx, w, h, rand, 140);
    scratches(ctx, w, h, rand, 200);

    return {
      map: toTexture(c, { repeat: [6, 1] }),
      emissiveMap: toTexture(e, { repeat: [6, 1] }),
    };
  });
}

/** Night-time tower facade: dark glass with scattered lit windows. */
export function towerTextures() {
  return cached('tower', () => {
    const w = 128;
    const h = 512;
    const rand = rng(41);
    const [c, ctx] = makeCanvas(w, h);
    const [e, ex] = makeCanvas(w, h);
    ctx.fillStyle = '#0b0f19';
    ctx.fillRect(0, 0, w, h);
    ex.fillStyle = '#000';
    ex.fillRect(0, 0, w, h);

    for (let y = 6; y < h - 6; y += 8) {
      for (let x = 6; x < w - 6; x += 7) {
        ctx.fillStyle = 'rgba(30,38,56,0.9)';
        ctx.fillRect(x, y, 4, 4);
        const roll = rand();
        if (roll < 0.14) {
          const tint = rand();
          ex.fillStyle = tint < 0.6 ? 'rgba(255,190,120,0.95)' : tint < 0.85 ? 'rgba(220,235,255,0.9)' : 'rgba(80,200,255,0.9)';
          ex.fillRect(x, y, 4, 4);
        }
      }
    }
    // vertical light spines and a roof beacon band
    ex.fillStyle = 'rgba(255,150,60,0.9)';
    ex.fillRect(w / 2 - 1, 0, 2, h);
    ex.fillStyle = 'rgba(255,60,50,1)';
    ex.fillRect(0, 0, w, 3);
    return { map: toTexture(c), emissiveMap: toTexture(e) };
  });
}

/** Equirectangular nebula sky with stars and a skyline band on the horizon. */
export function skyTexture(mobile = false) {
  return cached(`sky${mobile ? 'm' : ''}`, () => {
    const w = mobile ? 1024 : 2048;
    const h = w / 2;
    const rand = rng(1337);
    const [c, ctx] = makeCanvas(w, h);

    const base = ctx.createLinearGradient(0, 0, 0, h);
    base.addColorStop(0, '#010208');
    base.addColorStop(0.35, '#050716');
    base.addColorStop(0.5, '#120d24');
    base.addColorStop(0.56, '#07060f');
    base.addColorStop(1, '#010103');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);

    // nebula clouds
    ctx.globalCompositeOperation = 'lighter';
    const palette = [
      [120, 60, 200],
      [255, 90, 60],
      [60, 140, 255],
      [200, 60, 160],
      [255, 160, 80],
    ];
    for (let i = 0; i < 70; i += 1) {
      const [r, g, b] = palette[Math.floor(rand() * palette.length)];
      // keep most clouds in a band that wraps the sky
      const x = rand() * w;
      const y = h * (0.12 + rand() * 0.34) + Math.sin((x / w) * Math.PI * 4) * h * 0.06;
      const rad = (0.04 + rand() * 0.12) * w;
      const a = 0.02 + rand() * 0.05;
      radial(ctx, x, y, rad, [
        [0, `rgba(${r},${g},${b},${a})`],
        [1, 'rgba(0,0,0,0)'],
      ]);
      if (x < rad) radial(ctx, x + w, y, rad, [[0, `rgba(${r},${g},${b},${a})`], [1, 'rgba(0,0,0,0)']]);
      if (x > w - rad) radial(ctx, x - w, y, rad, [[0, `rgba(${r},${g},${b},${a})`], [1, 'rgba(0,0,0,0)']]);
    }

    // stars
    for (let i = 0; i < (mobile ? 1400 : 2600); i += 1) {
      const x = rand() * w;
      const y = rand() * h * 0.55;
      const s = rand();
      ctx.fillStyle = `rgba(${200 + rand() * 55},${210 + rand() * 45},255,${0.25 + s * 0.6})`;
      ctx.fillRect(x, y, s > 0.97 ? 2 : 1, s > 0.97 ? 2 : 1);
    }
    ctx.globalCompositeOperation = 'source-over';

    // dark dust lanes
    for (let i = 0; i < 26; i += 1) {
      const x = rand() * w;
      const y = h * (0.2 + rand() * 0.25);
      radial(ctx, x, y, (0.03 + rand() * 0.07) * w, [
        [0, 'rgba(0,0,0,0.35)'],
        [1, 'rgba(0,0,0,0)'],
      ]);
    }

    // distant megacity silhouette on the horizon
    const horizon = h * 0.5;
    ctx.fillStyle = '#04050b';
    let x = 0;
    while (x < w) {
      const bw = 6 + rand() * 30;
      const bh = 6 + rand() * rand() * h * 0.09;
      ctx.fillRect(x, horizon - bh, bw, bh + h * 0.06);
      if (rand() < 0.5) {
        ctx.fillStyle = 'rgba(255,170,90,0.5)';
        for (let k = 0; k < bh / 6; k += 1) {
          if (rand() < 0.2) ctx.fillRect(x + 2 + rand() * (bw - 4), horizon - bh + k * 6, 1.5, 1.5);
        }
        ctx.fillStyle = '#04050b';
      }
      if (rand() < 0.08) {
        ctx.fillRect(x + bw / 2 - 1, horizon - bh - 18, 2, 18);
        ctx.fillStyle = 'rgba(255,60,50,0.9)';
        ctx.fillRect(x + bw / 2 - 1.5, horizon - bh - 20, 3, 3);
        ctx.fillStyle = '#04050b';
      }
      x += bw;
    }
    // horizon haze
    const haze = ctx.createLinearGradient(0, horizon - h * 0.08, 0, horizon + h * 0.02);
    haze.addColorStop(0, 'rgba(255,120,60,0)');
    haze.addColorStop(0.7, 'rgba(255,120,60,0.1)');
    haze.addColorStop(1, 'rgba(255,120,60,0)');
    ctx.fillStyle = haze;
    ctx.fillRect(0, horizon - h * 0.08, w, h * 0.1);

    return toTexture(c, { mipmaps: false });
  });
}

/** Volumetric-looking light beam (a gradient that fades with height and at the edges). */
export function beamTexture() {
  return cached('beam', () => {
    const [c, ctx] = makeCanvas(64, 256);
    const v = ctx.createLinearGradient(0, 0, 0, 256);
    v.addColorStop(0, 'rgba(255,255,255,0)');
    v.addColorStop(0.25, 'rgba(255,255,255,0.35)');
    v.addColorStop(1, 'rgba(255,255,255,0.9)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, 64, 256);
    ctx.globalCompositeOperation = 'destination-in';
    const hz = ctx.createLinearGradient(0, 0, 64, 0);
    hz.addColorStop(0, 'rgba(0,0,0,0)');
    hz.addColorStop(0.5, 'rgba(0,0,0,1)');
    hz.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = hz;
    ctx.fillRect(0, 0, 64, 256);
    return toTexture(c);
  });
}

/* ---------- shared material helpers ---------- */

export function additive(color, map, opacity = 1) {
  return new THREE.MeshBasicMaterial({
    color,
    map,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  });
}

export function glowSprite(color, scale = 1, opacity = 0.9) {
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture(),
      color,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
  );
  sprite.scale.setScalar(scale);
  return sprite;
}

/** Cheap rim-light shield bubble (one shared shader per colour). */
export function shieldMaterial(color, strength = 1) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uStrength: { value: strength },
    },
    vertexShader: /* glsl */ `
      varying float vRim;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vec3 n = normalize(normalMatrix * normal);
        vRim = 1.0 - abs(dot(n, normalize(-mv.xyz)));
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uStrength;
      varying float vRim;
      void main() {
        float a = pow(vRim, 2.6) * uStrength;
        gl_FragColor = vec4(uColor * a, a);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
}
