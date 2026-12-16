import { useEffect, useRef } from 'react';

/*
 * A small flight you steer while the game loads: your dropship, the Halcyon, runs toward the
 * eclipse through a debris field. Drag (or use arrow keys / WASD) to steer, scoop up the amber
 * light motes and slip past the rocks. Plain 2D canvas with a perspective projection, so it costs
 * almost nothing while the real 3D assets load in the background.
 */

const STAR_COUNT = 140;
const ROCK_COUNT = 9;
const MOTE_COUNT = 7;
const SPREAD = 1.6;

function rand(a, b) {
  return a + Math.random() * (b - a);
}

function makeRock(z = rand(0.3, 1)) {
  const sides = 7 + Math.floor(Math.random() * 4);
  return {
    x: rand(-SPREAD, SPREAD),
    y: rand(-SPREAD * 0.6, SPREAD * 0.6),
    z,
    r: rand(0.07, 0.16),
    spin: rand(-1.4, 1.4),
    rot: rand(0, Math.PI * 2),
    shape: Array.from({ length: sides }, () => rand(0.72, 1.08)),
  };
}

function makeMote(z = rand(0.3, 1)) {
  return { x: rand(-SPREAD * 0.8, SPREAD * 0.8), y: rand(-SPREAD * 0.45, SPREAD * 0.45), z, phase: rand(0, 6.28) };
}

function makeStar(z = rand(0.02, 1)) {
  return { x: rand(-4, 4), y: rand(-2.6, 2.6), z };
}

/** The Halcyon: a swept delta with a raised spine, twin engines and an amber canopy line. */
function drawShip(g, x, y, s, bank, pitch, t, hurt) {
  g.save();
  g.translate(x, y);
  g.rotate(bank * 0.55);
  g.scale(s, s * (1 - Math.abs(bank) * 0.18));
  // engine glow
  const flick = 0.8 + Math.sin(t * 40) * 0.12;
  for (const ex of [-0.34, 0.34]) {
    const glow = g.createRadialGradient(ex, 0.42, 0, ex, 0.42, 0.5 * flick);
    glow.addColorStop(0, 'rgba(255,236,200,0.95)');
    glow.addColorStop(0.3, 'rgba(255,170,80,0.6)');
    glow.addColorStop(1, 'rgba(255,110,30,0)');
    g.fillStyle = glow;
    g.beginPath();
    g.arc(ex, 0.42, 0.5 * flick, 0, Math.PI * 2);
    g.fill();
  }
  // wings
  g.beginPath();
  g.moveTo(0, -0.62 - pitch * 0.08);
  g.lineTo(0.24, -0.1);
  g.lineTo(1.0, 0.34);
  g.lineTo(0.92, 0.44);
  g.lineTo(0.38, 0.36);
  g.lineTo(0.2, 0.46);
  g.lineTo(-0.2, 0.46);
  g.lineTo(-0.38, 0.36);
  g.lineTo(-0.92, 0.44);
  g.lineTo(-1.0, 0.34);
  g.lineTo(-0.24, -0.1);
  g.closePath();
  const hull = g.createLinearGradient(-1, 0, 1, 0);
  hull.addColorStop(0, hurt ? '#5a2020' : '#2b2f3a');
  hull.addColorStop(0.5 + bank * 0.25, hurt ? '#c05050' : '#8a93a6');
  hull.addColorStop(1, hurt ? '#4a1818' : '#232731');
  g.fillStyle = hull;
  g.fill();
  g.lineWidth = 0.025;
  g.strokeStyle = 'rgba(255,200,140,0.55)';
  g.stroke();
  // spine and canopy
  g.beginPath();
  g.moveTo(0, -0.5);
  g.lineTo(0.1, 0.0);
  g.lineTo(0, 0.38);
  g.lineTo(-0.1, 0.0);
  g.closePath();
  g.fillStyle = '#1b1e26';
  g.fill();
  g.beginPath();
  g.moveTo(0, -0.36);
  g.lineTo(0.05, -0.12);
  g.lineTo(-0.05, -0.12);
  g.closePath();
  g.fillStyle = '#ffb254';
  g.fill();
  // wingtip lights
  g.fillStyle = Math.sin(t * 6) > 0 ? '#ff6f4f' : 'rgba(255,111,79,0.3)';
  g.fillRect(-1.0, 0.32, 0.06, 0.06);
  g.fillStyle = Math.sin(t * 6) > 0 ? '#9dff8a' : 'rgba(157,255,138,0.3)';
  g.fillRect(0.94, 0.32, 0.06, 0.06);
  g.restore();
}

export default function ShipFlight({ progress = 0, className = '' }) {
  const canvasRef = useRef(null);
  const progressRef = useRef(progress);
  progressRef.current = progress;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const g = canvas.getContext('2d');
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let W = 0;
    let H = 0;
    let dpr = 1;
    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = canvas.clientWidth;
      H = canvas.clientHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
    };
    resize();
    window.addEventListener('resize', resize);

    const stars = Array.from({ length: STAR_COUNT }, () => makeStar());
    const rocks = Array.from({ length: ROCK_COUNT }, () => makeRock());
    const motes = Array.from({ length: MOTE_COUNT }, () => makeMote());
    const ship = { x: 0, y: 0, tx: 0, ty: 0, vx: 0 };
    const keys = new Set();
    let drag = null;
    let score = 0;
    let hurtUntil = 0;
    let shake = 0;
    let touched = false;
    let t = 0;
    let last = performance.now();
    let raf = 0;

    const onDown = (e) => {
      touched = true;
      drag = { x: e.clientX, y: e.clientY, sx: ship.tx, sy: ship.ty };
      canvas.setPointerCapture?.(e.pointerId);
    };
    const onMove = (e) => {
      if (!drag) return;
      const k = 2.6 / Math.max(240, Math.min(W, H));
      ship.tx = Math.max(-SPREAD, Math.min(SPREAD, drag.sx + (e.clientX - drag.x) * k * 1.4));
      ship.ty = Math.max(-SPREAD * 0.6, Math.min(SPREAD * 0.6, drag.sy + (e.clientY - drag.y) * k));
    };
    const onUp = () => {
      drag = null;
    };
    const onKey = (e) => {
      const k = e.key.toLowerCase();
      if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'a', 'd', 'w', 's'].includes(k)) {
        touched = true;
        if (e.type === 'keydown') keys.add(k);
        else keys.delete(k);
      }
    };
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);

    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;
      const p = Math.max(0, Math.min(1, progressRef.current || 0));
      const speed = (calm ? 0.16 : 0.32) + p * 0.18;

      // steering
      const kx = (keys.has('arrowright') || keys.has('d') ? 1 : 0) - (keys.has('arrowleft') || keys.has('a') ? 1 : 0);
      const ky = (keys.has('arrowdown') || keys.has('s') ? 1 : 0) - (keys.has('arrowup') || keys.has('w') ? 1 : 0);
      ship.tx = Math.max(-SPREAD, Math.min(SPREAD, ship.tx + kx * dt * 2.2));
      ship.ty = Math.max(-SPREAD * 0.6, Math.min(SPREAD * 0.6, ship.ty + ky * dt * 1.6));
      if (!touched) {
        ship.tx = Math.sin(t * 0.7) * 0.7;
        ship.ty = Math.sin(t * 0.43) * 0.25;
      }
      const prevX = ship.x;
      ship.x += (ship.tx - ship.x) * Math.min(1, dt * 5);
      ship.y += (ship.ty - ship.y) * Math.min(1, dt * 5);
      ship.vx += ((ship.x - prevX) / Math.max(dt, 1e-3) - ship.vx) * Math.min(1, dt * 8);

      // advance the field
      const f = Math.min(W, H) * 0.42;
      const vx = W / 2 - ship.x * f * 0.18;
      const vy = H * 0.44 - ship.y * f * 0.12;
      stars.forEach((s, i) => {
        s.z -= speed * dt * 1.4;
        if (s.z <= 0.02) stars[i] = makeStar(1);
      });
      const near = (o, r) => Math.abs(o.x - ship.x) < r && Math.abs(o.y - ship.y) < r * 0.8;
      rocks.forEach((r, i) => {
        r.z -= speed * dt;
        r.rot += r.spin * dt;
        if (r.z <= 0.06) {
          if (near(r, r.r + 0.18) && now > hurtUntil) {
            hurtUntil = now + 650;
            shake = 1;
            score = Math.max(0, score - 3);
          }
          rocks[i] = makeRock(1);
        }
      });
      motes.forEach((m, i) => {
        m.z -= speed * dt;
        if (m.z <= 0.06) {
          if (near(m, 0.26)) score += 1;
          motes[i] = makeMote(1);
        }
      });
      shake = Math.max(0, shake - dt * 3);

      // draw
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.fillStyle = '#07080a';
      g.fillRect(0, 0, W, H);
      if (shake > 0) g.translate((Math.random() - 0.5) * 10 * shake, (Math.random() - 0.5) * 10 * shake);

      // the eclipse ahead, growing as loading finishes
      const er = Math.min(W, H) * (0.1 + p * 0.07);
      const corona = g.createRadialGradient(vx, vy, er * 0.9, vx, vy, er * 3.2);
      corona.addColorStop(0, 'rgba(255,170,80,0.55)');
      corona.addColorStop(0.25, 'rgba(255,110,40,0.16)');
      corona.addColorStop(1, 'rgba(255,90,30,0)');
      g.fillStyle = corona;
      g.beginPath();
      g.arc(vx, vy, er * 3.2, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#050507';
      g.beginPath();
      g.arc(vx, vy, er, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(255,214,160,0.95)';
      g.lineWidth = 1.5;
      g.stroke();

      // stars as streaks
      stars.forEach((s) => {
        const sx = vx + ((s.x - ship.x * 0.3) * f) / s.z;
        const sy = vy + ((s.y - ship.y * 0.3) * f) / s.z;
        const z2 = s.z + speed * 0.05;
        const px = vx + ((s.x - ship.x * 0.3) * f) / z2;
        const py = vy + ((s.y - ship.y * 0.3) * f) / z2;
        const a = Math.min(1, (1 - s.z) * 1.4);
        g.strokeStyle = `rgba(220,228,255,${a})`;
        g.lineWidth = Math.max(0.6, 1.8 * (1 - s.z));
        g.beginPath();
        g.moveTo(px, py);
        g.lineTo(sx, sy);
        g.stroke();
      });

      // rocks and motes, far to near
      const things = [...rocks.map((r) => ['rock', r]), ...motes.map((m) => ['mote', m])].sort((a, b) => b[1].z - a[1].z);
      things.forEach(([kind, o]) => {
        const sx = vx + ((o.x - ship.x) * f) / o.z;
        const sy = vy + ((o.y - ship.y) * f) / o.z;
        const fade = Math.min(1, (1 - o.z) * 2.2);
        if (kind === 'rock') {
          const rr = (o.r * f) / o.z;
          if (rr > W) return;
          g.save();
          g.translate(sx, sy);
          g.rotate(o.rot);
          g.beginPath();
          o.shape.forEach((k, i) => {
            const ang = (i / o.shape.length) * Math.PI * 2;
            const px = Math.cos(ang) * rr * k;
            const py = Math.sin(ang) * rr * k;
            if (i) g.lineTo(px, py);
            else g.moveTo(px, py);
          });
          g.closePath();
          const lit = g.createLinearGradient(-rr, -rr, rr, rr);
          lit.addColorStop(0, `rgba(120,88,96,${fade})`);
          lit.addColorStop(1, `rgba(24,18,26,${fade})`);
          g.fillStyle = lit;
          g.fill();
          g.strokeStyle = `rgba(255,170,90,${0.45 * fade})`;
          g.lineWidth = 1.2;
          g.stroke();
          g.restore();
        } else {
          const mr = Math.max(1.5, (0.035 * f) / o.z) * (1 + Math.sin(t * 6 + o.phase) * 0.15);
          const glow = g.createRadialGradient(sx, sy, 0, sx, sy, mr * 3);
          glow.addColorStop(0, `rgba(255,240,210,${fade})`);
          glow.addColorStop(0.35, `rgba(255,178,84,${0.7 * fade})`);
          glow.addColorStop(1, 'rgba(255,140,50,0)');
          g.fillStyle = glow;
          g.beginPath();
          g.arc(sx, sy, mr * 3, 0, Math.PI * 2);
          g.fill();
        }
      });

      // the ship
      const bank = Math.max(-1, Math.min(1, -ship.vx * 0.9));
      drawShip(g, W / 2, H * 0.74, Math.min(W, H) * 0.11, bank, ship.y - ship.ty, t, now < hurtUntil);

      // score and hint
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
      g.fillStyle = 'rgba(255,178,84,0.9)';
      g.textAlign = 'left';
      g.fillText(`MOTES ${String(score).padStart(2, '0')}`, 16, H - Math.max(18, H * 0.03));
      if (!touched || t < 3) {
        g.textAlign = 'center';
        g.fillStyle = `rgba(230,236,255,${touched ? Math.max(0, 1 - (t - 2)) : 0.7})`;
        g.fillText('DRAG TO FLY · CATCH THE LIGHT · MISS THE ROCKS', W / 2, H * 0.92);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
    };
  }, []);

  return <canvas ref={canvasRef} className={`touch-none ${className}`} aria-label="Fly the Halcyon while the game loads" />;
}
