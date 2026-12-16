import { useEffect, useRef } from 'react';
import { Skull } from 'lucide-react';

const RANGE = 42;
const KIND_COLOR = { enemy: '#ff5a4d', mini: '#ffa04d', boss: '#ff2a20', rift: '#ffb254' };

/**
 * Helmet visor: a curved faceplate frame, a motion radar that shows every hostile
 * around you (including behind), rear and flank threat warnings, and your kill count.
 * The radar reads the engine every frame so it stays smooth.
 */
export default function Visor({ engine, kills = 0, accent = '#ffb254', mobile, training }) {
  const canvasRef = useRef(null);
  const rearRef = useRef(null);
  const leftRef = useRef(null);
  const rightRef = useRef(null);
  const rearTextRef = useRef(null);
  const size = mobile ? 84 : 120;

  useEffect(() => {
    if (!engine) return undefined;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return undefined;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    const contacts = [];
    let raf = 0;
    let last = 0;

    const draw = (now) => {
      raf = requestAnimationFrame(draw);
      if (now - last < 33) return; // ~30 fps is plenty for a radar
      last = now;
      engine.radarContacts?.(contacts);
      const R = (size / 2 - 3) * dpr;
      const c = (size / 2) * dpr;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Dish
      ctx.fillStyle = 'rgba(4,8,16,0.55)';
      ctx.beginPath();
      ctx.arc(c, c, R, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `${accent}66`;
      ctx.lineWidth = 1.2 * dpr;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      [1 / 3, 2 / 3].forEach((f) => {
        ctx.beginPath();
        ctx.arc(c, c, R * f, 0, Math.PI * 2);
        ctx.stroke();
      });
      // View cone
      const half = 0.62;
      const grd = ctx.createRadialGradient(c, c, 0, c, c, R);
      grd.addColorStop(0, `${accent}55`);
      grd.addColorStop(1, `${accent}08`);
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.moveTo(c, c);
      ctx.arc(c, c, R, -Math.PI / 2 - half, -Math.PI / 2 + half);
      ctx.closePath();
      ctx.fill();
      // Sweep
      const sweep = ((now / 1000) * 1.6) % (Math.PI * 2);
      ctx.strokeStyle = `${accent}40`;
      ctx.beginPath();
      ctx.moveTo(c, c);
      ctx.lineTo(c + Math.cos(sweep) * R, c + Math.sin(sweep) * R);
      ctx.stroke();

      let behind = 0;
      let left = 0;
      let right = 0;
      for (let i = 0; i < contacts.length; i += 1) {
        const k = contacts[i];
        const abs = Math.abs(k.a);
        if (k.d < 16) {
          if (abs > 1.95) behind += k.k === 'enemy' ? 1 : 2;
          else if (abs > 1.05) {
            if (k.a < 0) left += 1;
            else right += 1;
          }
        }
        const far = k.d > RANGE;
        const r = Math.min(1, k.d / RANGE) * (R - 4 * dpr);
        const x = c + Math.sin(k.a) * r;
        const y = c - Math.cos(k.a) * r;
        const blink = k.c && Math.sin(now / 60) > 0;
        ctx.fillStyle = blink ? '#ffffff' : KIND_COLOR[k.k] || KIND_COLOR.enemy;
        const dot = (k.k === 'boss' ? 4.5 : k.k === 'mini' ? 3.6 : 2.4) * dpr;
        ctx.beginPath();
        if (far) {
          ctx.globalAlpha = 0.6;
          ctx.arc(x, y, dot * 0.7, 0, Math.PI * 2);
        } else {
          ctx.arc(x, y, dot, 0, Math.PI * 2);
        }
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      // You
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(c, c - 4 * dpr);
      ctx.lineTo(c - 3 * dpr, c + 3 * dpr);
      ctx.lineTo(c + 3 * dpr, c + 3 * dpr);
      ctx.closePath();
      ctx.fill();

      const pulse = 0.55 + Math.sin(now / 140) * 0.25;
      if (rearRef.current) rearRef.current.style.opacity = behind ? String(Math.min(1, 0.35 + behind * 0.2) * pulse + 0.15) : '0';
      if (rearTextRef.current) rearTextRef.current.style.opacity = behind ? '1' : '0';
      if (leftRef.current) leftRef.current.style.opacity = left ? String(Math.min(0.85, 0.3 + left * 0.15)) : '0';
      if (rightRef.current) rightRef.current.style.opacity = right ? String(Math.min(0.85, 0.3 + right * 0.15)) : '0';
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [engine, accent, size]);

  return (
    <div className="pointer-events-none absolute inset-0 z-[15] select-none">
      {/* Faceplate: curved edges, corner brackets, faint scanlines */}
      <div
        data-hud="visor" className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 125% 105% at 50% 50%, transparent 60%, rgba(6,10,20,0.45) 78%, rgba(2,4,10,0.85) 100%)',
        }}
      />
      <div
        data-hud="visor" className="absolute inset-0 opacity-[0.05]"
        style={{ backgroundImage: 'repeating-linear-gradient(0deg, #fff 0px, #fff 1px, transparent 1px, transparent 4px)' }}
      />
      <svg data-hud="visor" className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <g fill="none" stroke={accent} strokeOpacity="0.45" strokeWidth="0.25" vectorEffect="non-scaling-stroke">
          <path d="M3 14 L3 6 Q3 3 6 3 L16 3" vectorEffect="non-scaling-stroke" />
          <path d="M97 14 L97 6 Q97 3 94 3 L84 3" vectorEffect="non-scaling-stroke" />
          <path d="M3 86 L3 94 Q3 97 6 97 L16 97" vectorEffect="non-scaling-stroke" />
          <path d="M97 86 L97 94 Q97 97 94 97 L84 97" vectorEffect="non-scaling-stroke" />
          <path d="M38 2.2 L44 2.2 L46 3.6 L54 3.6 L56 2.2 L62 2.2" vectorEffect="non-scaling-stroke" />
          <path d="M42 97.8 L58 97.8" strokeOpacity="0.25" vectorEffect="non-scaling-stroke" />
        </g>
      </svg>

      {/* Threat warnings */}
      <div
        data-hud="rear" ref={rearRef}
        className="absolute inset-x-0 bottom-0 h-[22%] opacity-0 transition-opacity duration-100"
        style={{ background: 'linear-gradient(0deg, rgba(255,40,30,0.55), transparent)' }}
      />
      <div
        data-hud="left-threat" ref={leftRef}
        className="absolute inset-y-0 left-0 w-[14%] opacity-0 transition-opacity duration-150"
        style={{ background: 'linear-gradient(90deg, rgba(255,90,60,0.45), transparent)' }}
      />
      <div
        data-hud="right-threat" ref={rightRef}
        className="absolute inset-y-0 right-0 w-[14%] opacity-0 transition-opacity duration-150"
        style={{ background: 'linear-gradient(270deg, rgba(255,90,60,0.45), transparent)' }}
      />
      <div
        data-hud="rear-text" ref={rearTextRef}
        className="absolute bottom-[calc(7.5rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-red-400/50 bg-black/55 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.24em] text-red-300 opacity-0 transition-opacity duration-100"
      >
        ▼ Threat behind{mobile ? ' · tap 180°' : ' · press X'}
      </div>

      {/* Radar + kill counter */}
      <div
        className={`absolute flex flex-col items-center gap-1 ${training ? 'opacity-90' : ''}`}
        style={
          mobile
            ? { left: 'calc(1rem + env(safe-area-inset-left))', top: 'calc(5.3rem + env(safe-area-inset-top))' }
            : { left: '1.5rem', bottom: '1.5rem' }
        }
      >
        <canvas data-hud="radar" ref={canvasRef} style={{ width: size, height: size }} />
        <div data-hud="kills" className="flex items-center gap-1.5 rounded-full border bg-black/55 px-2.5 py-0.5" style={{ borderColor: `${accent}44` }}>
          <Skull className="h-3 w-3" style={{ color: accent }} />
          <span className="font-mono text-[11px] font-bold tabular-nums text-white">{kills}</span>
          <span className="font-mono text-[8px] uppercase tracking-[0.18em] text-white/45">kills</span>
        </div>
      </div>
    </div>
  );
}
