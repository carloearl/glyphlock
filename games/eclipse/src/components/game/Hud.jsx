import { useEffect, useRef, useState } from 'react';
import { GraduationCap, Wind } from 'lucide-react';
import { Image } from '@/components/ui/image';
import CooldownRing, { abilityIcon } from './CooldownRing';
import Visor from './Visor';

// Softer tones: prompts tint the text, they don't shout.
const TONES = { warn: '#fcd34d', danger: '#fca5a5', good: '#86efd8' };
const ARC_POOL = 4;
const DMG_POOL = 8;

function animate(el, frames, options) {
  if (!el || typeof el.animate !== 'function') return;
  el.animate(frames, { fill: 'forwards', ...options });
}

export default function Hud({ stats, engine, mobile }) {
  const {
    health,
    maxHealth = 100,
    ammo,
    maxAmmo,
    reloading,
    reloadPct = 1,
    score,
    wave,
    enemiesLeft,
    operator,
    combo = 0,
    comboMult = 1,
    comboPct = 0,
    boss,
    banner,
    ability,
    dash,
    overdrive,
    kills = 0,
    training,
    weaponTier = 1,
    weaponTierName,
    mode,
    level,
    objective,
    levelNum = 1,
    levelWave = 0,
    levelWaves = 9,
    worldName,
    missionLevel,
    slot = 'primary',
    weaponName,
    otherAmmo,
    primaryName,
    primaryShort,
    primaryId,
    charge = 0,
    holsterPct,
    gadgets,
    wavePlan,
  } = stats;
  let stageLabel = `Wave ${String(wave).padStart(2, '0')}`;
  if (stats.fieldJob) stageLabel = `World ${stats.fieldJob}`;
  else if (mode === 'training') stageLabel = 'Training';
  else if (mode === 'mission') stageLabel = `Mission ${missionLevel || levelNum} · Wave ${Math.max(1, levelWave)}/${levelWaves}`;
  else if (levelWave > 0) stageLabel = `Level ${levelNum} · Wave ${levelWave}/${levelWaves}`;
  if (wavePlan && mode !== 'training' && levelWave > 0 && !boss) stageLabel += ` · ${wavePlan.name}`;
  const beacon = gadgets?.beacon;
  const pct = Math.max(0, Math.min(100, Math.round((health / maxHealth) * 100)));
  const low = pct <= 35;
  const accent = operator?.accent || '#ffb254';
  // Deploy intro: letterbox bars and the level title while the camera drops in.
  const [intro, setIntro] = useState(0);
  useEffect(() => {
    if (!stats.deployId) return undefined;
    setIntro(stats.deployId);
    const id = setTimeout(() => setIntro(0), 2600);
    return () => clearTimeout(id);
  }, [stats.deployId]);
  const gunAccent = stats.weaponAccent || accent;
  const ammoLow = !overdrive && maxAmmo > 0 && ammo <= Math.max(1, Math.floor(maxAmmo * 0.2));

  const hitRef = useRef(null);
  const hurtRef = useRef(null);
  const blockRef = useRef(null);
  const popRef = useRef(null);
  const noteRef = useRef(null);
  const comboRef = useRef(null);
  const bannerRef = useRef(null);
  const arcRefs = useRef([]);
  const dmgRefs = useRef([]);
  const accentRef = useRef(accent);
  accentRef.current = accent;

  useEffect(() => {
    if (!engine) return undefined;
    let arcIndex = 0;
    let dmgIndex = 0;

    const off = engine.on((type, data) => {
      if (type === 'hit') {
        const el = hitRef.current;
        if (!el) return;
        el.style.color = data.armor ? '#7dd3fc' : data.crit ? '#ffffff' : accentRef.current;
        animate(
          el,
          [
            { opacity: 1, transform: `translate(-50%, -50%) rotate(45deg) scale(${data.crit ? 1.5 : 1.15})` },
            { opacity: 0, transform: 'translate(-50%, -50%) rotate(45deg) scale(1)' },
          ],
          { duration: data.crit ? 280 : 170, easing: 'ease-out' }
        );
      } else if (type === 'damage') {
        const el = dmgRefs.current[dmgIndex % DMG_POOL];
        dmgIndex += 1;
        if (!el) return;
        const jitter = (Math.random() - 0.5) * 4;
        el.textContent = data.armor ? 'ARMOR' : data.amount;
        el.style.left = `${Math.max(4, Math.min(96, data.sx * 100 + jitter))}%`;
        el.style.top = `${Math.max(6, Math.min(94, data.sy * 100))}%`;
        el.style.color = data.armor ? '#7dd3fc' : data.crit ? '#ffe36b' : '#ffffff';
        el.style.fontSize = data.armor ? '9px' : data.crit ? '17px' : '12px';
        animate(
          el,
          [
            { opacity: 0, transform: 'translate(-50%, 0) scale(0.7)' },
            { opacity: 1, transform: `translate(-50%, -10px) scale(${data.crit ? 1.25 : 1})`, offset: 0.18 },
            { opacity: 1, transform: 'translate(-50%, -22px) scale(1)', offset: 0.6 },
            { opacity: 0, transform: 'translate(-50%, -34px) scale(0.95)' },
          ],
          { duration: data.crit ? 720 : 520, easing: 'ease-out' }
        );
      } else if (type === 'kill') {
        const el = popRef.current;
        if (!el) return;
        el.textContent = `+${data.score.toLocaleString()}${data.mult > 1 ? `  ×${data.mult}` : ''}`;
        el.style.color = data.crit ? '#ffffff' : accentRef.current;
        animate(
          el,
          [
            { opacity: 0, transform: 'translate(-50%, 6px) scale(0.9)' },
            { opacity: 1, transform: 'translate(-50%, 0) scale(1.05)', offset: 0.15 },
            { opacity: 1, transform: 'translate(-50%, -14px) scale(1)', offset: 0.7 },
            { opacity: 0, transform: 'translate(-50%, -24px) scale(1)' },
          ],
          { duration: data.boss ? 1400 : 750, easing: 'ease-out' }
        );
      } else if (type === 'hurt') {
        animate(hurtRef.current, [{ opacity: 0.6 }, { opacity: 0 }], { duration: 340, easing: 'ease-out' });
        const arc = arcRefs.current[arcIndex % ARC_POOL];
        arcIndex += 1;
        if (arc) {
          const deg = (data.angle * 180) / Math.PI;
          arc.style.transform = `translate(-50%, -50%) rotate(${deg}deg)`;
          animate(arc, [{ opacity: 0.75 }, { opacity: 0 }], { duration: 900, easing: 'ease-in' });
        }
      } else if (type === 'block') {
        animate(blockRef.current, [{ opacity: 0.7 }, { opacity: 0 }], { duration: 260, easing: 'ease-out' });
      } else if (type === 'pickup') {
        const el = noteRef.current;
        if (!el || ['loot', 'cache', 'crate', 'core', 'light', 'stim', 'shard'].includes(data.kind)) return;
        el.textContent = data.kind === 'shield' ? '+22 shield' : 'Flux: ability charged';
        el.style.color = data.kind === 'shield' ? '#86efd8' : '#d8b4fe';
        animate(
          el,
          [
            { opacity: 0, transform: 'translate(-50%, 4px)' },
            { opacity: 1, transform: 'translate(-50%, 0)', offset: 0.2 },
            { opacity: 0, transform: 'translate(-50%, -8px)' },
          ],
          { duration: 900, easing: 'ease-out' }
        );
      } else if (type === 'weaponUp' || type === 'trainingStep' || type === 'note') {
        const el = noteRef.current;
        if (!el) return;
        if (type === 'note') {
          el.textContent = data.text;
          el.style.color = 'rgba(255,255,255,0.85)';
        } else if (type === 'weaponUp') {
          el.textContent = data.crate ? `Equipped: ${data.name}` : data.maxed ? 'Weapon maxed: cache salvaged' : `Weapon upgraded: ${data.name || `Mk ${data.tier}`}`;
          el.style.color = '#ffd36b';
        } else {
          el.textContent = 'Drill cleared';
          el.style.color = '#4fffd0';
        }
        animate(
          el,
          [
            { opacity: 0, transform: 'translate(-50%, 4px) scale(0.97)' },
            { opacity: 0.95, transform: 'translate(-50%, 0) scale(1)', offset: 0.12 },
            { opacity: 0.95, transform: 'translate(-50%, 0) scale(1)', offset: 0.8 },
            { opacity: 0, transform: 'translate(-50%, -6px)' },
          ],
          { duration: 2200, easing: 'ease-out' }
        );
      } else if (type === 'comboUp') {
        animate(
          comboRef.current,
          [{ transform: 'scale(1.45)' }, { transform: 'scale(1)' }],
          { duration: 320, easing: 'cubic-bezier(.2,1.6,.4,1)' }
        );
      }
    });
    return off;
  }, [engine]);

  useEffect(() => {
    if (!banner) return;
    animate(
      bannerRef.current,
      [
        { opacity: 0, transform: 'translate(-50%, -8px)' },
        { opacity: 0.94, transform: 'translate(-50%, 0)', offset: 0.1 },
        { opacity: 0.94, transform: 'translate(-50%, 0)', offset: 0.7 },
        { opacity: 0, transform: 'translate(-50%, -4px)' },
      ],
      { duration: 2700, easing: 'ease-out' }
    );
  }, [banner?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const bannerColor = (banner && TONES[banner.tone]) || accent;
  const AbilityIcon = abilityIcon(ability?.id);
  const bossPct = boss ? Math.max(0, Math.min(100, (boss.hp / boss.maxHp) * 100)) : 0;
  const armorPct = boss && boss.maxArmor > 0 ? Math.max(0, Math.min(100, (boss.armor / boss.maxArmor) * 100)) : 0;
  const shotgunReticle = slot === 'primary' && primaryId === 'breaker';

  return (
    <div className="pointer-events-none absolute inset-0 z-20 select-none">
      <Visor engine={engine} kills={kills} accent={accent} mobile={mobile} training={Boolean(training)} />

      {/* Training drill card */}
      {stats.fieldJob > 0 && training && (
        <div data-hud="training" aria-label={training.title} className="absolute left-1/2 top-[max(0.5rem,env(safe-area-inset-top))] w-max max-w-[min(48vw,19rem)] -translate-x-1/2 rounded-md bg-black/65 px-2.5 py-1.5 text-white">
          <div className="flex items-center gap-2 text-[11px] leading-tight">
            <span className="shrink-0 font-mono tabular-nums" style={{ color: accent }}>{training.step}/{training.total}</span>
            <span>{training.hint}</span>
          </div>
          {training.clue&&<div className="text-center text-[10px] text-amber-200">{training.clue}</div>}
          {training.pct > 0 && <div className="mt-1 h-0.5 rounded bg-white/20"><div className="h-full rounded" style={{ width: `${training.pct * 100}%`, backgroundColor: accent }} /></div>}
        </div>
      )}
      {!stats.fieldJob && training && !training.done && (
        <div data-hud="training" className="absolute left-1/2 top-[calc(0.8rem+env(safe-area-inset-top))] w-[min(78vw,360px)] -translate-x-1/2 rounded-lg border bg-black/60 px-3 py-2 backdrop-blur-sm" style={{ borderColor: `${accent}55` }}>
          <div className="flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.22em]">
            <span className="flex items-center gap-1.5" style={{ color: accent }}>
              <GraduationCap className="h-3 w-3" /> Training {training.step}/{training.total}
            </span>
            <span className={training.cleared ? 'text-emerald-300' : 'text-white/40'}>{training.cleared ? 'Cleared' : 'Drill'}</span>
          </div>
          <p className="mt-1 font-heading text-sm font-bold uppercase tracking-[0.06em] text-white">{training.title}</p>
          <p className="mt-0.5 text-[11px] leading-snug text-white/70">{training.hint}</p>
          {training.pct > 0 && (
            <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full transition-[width] duration-150" style={{ width: `${training.pct * 100}%`, backgroundColor: accent }} />
            </div>
          )}
        </div>
      )}

      {/* Ability-active edge glow */}
      {(ability?.active || overdrive) && (
        <div
          data-hud="power-glow" className="absolute inset-0 animate-pulse"
          style={{ boxShadow: `inset 0 0 90px ${accent}55, inset 0 0 22px ${accent}66` }}
        />
      )}

      {/* Damage flash + dash/phase block flash */}
      <div
        data-hud="hurt" ref={hurtRef}
        className="absolute inset-0 opacity-0"
        style={{ background: 'radial-gradient(circle at 50% 50%, transparent 48%, rgba(200,40,40,0.32))' }}
      />
      <div
        data-hud="block" ref={blockRef}
        className="absolute inset-0 opacity-0"
        style={{ background: 'radial-gradient(circle at 50% 50%, transparent 45%, rgba(120,200,255,0.45))' }}
      />

      {/* Directional damage arcs: they point where the hit came from. */}
      {Array.from({ length: ARC_POOL }).map((_, i) => (
        <div
          data-hud="arcs" key={i}
          ref={(el) => {
            arcRefs.current[i] = el;
          }}
          className="absolute left-1/2 top-1/2 h-[52vmin] w-[52vmin] rounded-full opacity-0"
          style={{
            transform: 'translate(-50%, -50%)',
            borderTop: '4px solid rgba(248,113,113,0.75)',
            borderLeft: '5px solid transparent',
            borderRight: '5px solid transparent',
            borderBottom: '5px solid transparent',
            filter: 'drop-shadow(0 0 5px rgba(248,80,80,0.5))',
          }}
        />
      ))}

      {intro > 0 && !(mobile && stats.fieldJob) && (
        <div data-hud="intro" key={intro} className="pointer-events-none absolute inset-0 z-20">
          <style>{`
            @keyframes ecl-bar { 0% { transform: scaleY(1); } 70% { transform: scaleY(1); } 100% { transform: scaleY(0); } }
            @keyframes ecl-title { 0% { opacity: 0; transform: translateY(8px); } 18% { opacity: 1; transform: none; } 72% { opacity: 1; } 100% { opacity: 0; } }
            @keyframes ecl-line { 0% { transform: scaleX(0); } 30% { transform: scaleX(1); } 100% { transform: scaleX(1); } }
          `}</style>
          <div className="absolute inset-x-0 top-0 h-[11%] origin-top bg-black" style={{ animation: 'ecl-bar 2.4s ease-in forwards' }} />
          <div className="absolute inset-x-0 bottom-0 h-[11%] origin-bottom bg-black" style={{ animation: 'ecl-bar 2.4s ease-in forwards' }} />
          <div className="absolute inset-x-0 top-[30%] text-center" style={{ animation: 'ecl-title 2.4s ease-out forwards' }}>
            <p className="font-mono text-[10px] uppercase tracking-[0.4em]" style={{ color: gunAccent }}>
              {stats.fieldJob ? 'Field assignment' : stats.mode === 'training' ? 'Training' : stats.mode === 'mission' ? `Mission ${stats.missionLevel || 1}` : `Level ${stats.levelNum || 1}`}
            </p>
            <p className="mt-1 font-heading text-[clamp(1.8rem,8vw,3.2rem)] font-bold uppercase leading-none tracking-[-0.03em] text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.8)]">
              {stats.worldName || 'Eclipse Valley'}
            </p>
            <div className="mx-auto mt-3 h-px w-[min(70vw,360px)] bg-white/80" style={{ animation: 'ecl-line 2.4s cubic-bezier(.2,.7,.2,1) both' }} />
            {stats.primaryName && (
              <p className="mt-2 font-mono text-[9px] uppercase tracking-[0.22em] text-white/60">
                {stats.primaryName} · Ember P-9
              </p>
            )}
          </div>
        </div>
      )}

      {/* Crosshair */}
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
        {shotgunReticle && <div data-hud="reticle" className="absolute left-1/2 top-1/2 h-14 w-14 -translate-x-1/2 -translate-y-1/2 rounded-full border opacity-60" style={{ borderColor: gunAccent }} />}
        {charge > 0 && (
          <div data-hud="reticle" className="absolute left-1/2 top-1/2 h-11 w-11 -translate-x-1/2 -translate-y-1/2">
            <CooldownRing pct={charge} color={gunAccent} size={44} stroke={2} />
          </div>
        )}
        {/* Ammo right by the crosshair, so you never look away to check it. */}
        <div data-hud="reticle-ammo" className="absolute left-[30px] top-[14px] whitespace-nowrap font-mono text-[10px] tabular-nums leading-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]" style={{ color: ammo === 0 ? '#fca5a5' : 'rgba(255,255,255,0.7)' }}>
          {overdrive ? '∞' : ammo}
          {reloading && <span className="ml-1 text-[8px] uppercase tracking-[0.14em] text-white/55">reload</span>}
          {!reloading && ammoLow && slot === 'primary' && (
            <span className="ml-1 text-[8px] uppercase tracking-[0.14em]" style={{ color: '#7dd3fc' }}>
              {otherAmmo > 0 ? (mobile ? 'swap: pistol' : '2: pistol') : 'reload'}
            </span>
          )}
        </div>
        <div data-hud="reticle" className="relative h-8 w-8 transition-opacity duration-100" style={{ opacity: stats.aiming ? 0 : 1 }}>
          {[
            'left-1/2 top-0 h-2 w-px -translate-x-1/2',
            'bottom-0 left-1/2 h-2 w-px -translate-x-1/2',
            'left-0 top-1/2 h-px w-2 -translate-y-1/2',
            'right-0 top-1/2 h-px w-2 -translate-y-1/2',
          ].map((cls) => (
            <span key={cls} className={`absolute opacity-85 ${cls}`} style={{ backgroundColor: gunAccent }} />
          ))}
          <span
            className="absolute left-1/2 top-1/2 h-[3px] w-[3px] -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{ backgroundColor: gunAccent }}
          />
        </div>
      </div>

      {/* Floating damage numbers */}
      {Array.from({ length: DMG_POOL }).map((_, i) => (
        <span
          data-hud="damage" key={`dmg-${i}`}
          ref={(el) => {
            dmgRefs.current[i] = el;
          }}
          className="absolute whitespace-nowrap font-mono font-bold tabular-nums opacity-0 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]"
        />
      ))}

      {/* Wave objective */}
      {objective && !training && !boss && (
        <div data-hud="objective" className="absolute left-1/2 top-[calc(3.6rem+env(safe-area-inset-top))] -translate-x-1/2 portrait:top-[calc(4.4rem+env(safe-area-inset-top))]">
          <div
            className={`flex items-center gap-2 rounded-full border bg-black/55 px-3 py-1 font-mono text-[9px] uppercase tracking-[0.16em] backdrop-blur-sm ${
              objective.done ? 'border-emerald-300/50 text-emerald-200' : objective.failed ? 'border-white/10 text-white/35 line-through' : 'border-white/15 text-white/80'
            }`}
          >
            <span style={{ color: objective.done ? undefined : accent }}>{objective.done ? 'Done' : objective.failed ? 'Missed' : 'Objective'}</span>
            <span>{objective.label}</span>
            {!objective.done && !objective.failed && (
              <span className="tabular-nums text-white/55">{objective.count ?? `${objective.secondsLeft}s`}</span>
            )}
            {beacon && !objective.done && (
              <span className={beacon.inside ? 'text-sky-200' : 'text-white/40'}>{beacon.inside ? 'charging' : 'get inside'}</span>
            )}
          </div>
          {beacon && !objective.done && (
            <div className="mx-auto mt-1 h-[3px] w-40 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-sky-300 transition-[width] duration-100" style={{ width: `${Math.round(beacon.pct * 100)}%` }} />
            </div>
          )}
        </div>
      )}

      {/* Hitmarker */}
      <div data-hud="hit" ref={hitRef} className="absolute left-1/2 top-1/2 h-9 w-9 opacity-0" style={{ color: accent }}>
        <span className="absolute left-1/2 top-0 h-2.5 w-[2px] -translate-x-1/2 bg-current" />
        <span className="absolute bottom-0 left-1/2 h-2.5 w-[2px] -translate-x-1/2 bg-current" />
        <span className="absolute left-0 top-1/2 h-[2px] w-2.5 -translate-y-1/2 bg-current" />
        <span className="absolute right-0 top-1/2 h-[2px] w-2.5 -translate-y-1/2 bg-current" />
      </div>

      {/* Kill score pop + pickup note */}
      <div
        data-hud="points" ref={popRef}
        className="absolute left-1/2 top-[calc(50%+30px)] whitespace-nowrap font-mono text-sm font-bold tabular-nums opacity-0 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]"
      />
      <div
        data-hud="note" ref={noteRef}
        className="absolute bottom-[calc(24%+env(safe-area-inset-bottom))] left-1/2 max-w-[80vw] truncate whitespace-nowrap rounded-full bg-black/30 px-3 py-1 font-mono text-[9px] uppercase tracking-[0.16em] opacity-0 backdrop-blur-[2px]"
      />

      {/* Wave / event banner */}
      <div
        data-hud="banner" ref={bannerRef}
        className={`absolute left-1/2 w-auto max-w-[min(86vw,420px)] bg-gradient-to-b from-black/45 to-black/0 px-4 pb-2 pt-2 text-center opacity-0 ${
          boss ? 'top-[calc(6.4rem+env(safe-area-inset-top))] portrait:top-[calc(5.2rem+env(safe-area-inset-top))]' : 'top-[calc(5.4rem+env(safe-area-inset-top))]'
        }`}
        style={{ transform: 'translate(-50%, 0)' }}
      >
        {banner && (
          <>
            {/* The title screen's mark: a dark sun with a hot rim, over a hard horizon line. */}
            <p
              className="flex items-center justify-center gap-2 font-heading text-base font-bold uppercase leading-tight tracking-[0.08em] drop-shadow-[0_1px_6px_rgba(0,0,0,0.7)] sm:text-xl"
              style={{ color: bannerColor }}
            >
              <span
                aria-hidden="true"
                className="inline-block h-3 w-3 shrink-0 rounded-full bg-[#07080a] sm:h-3.5 sm:w-3.5"
                style={{ boxShadow: `0 0 0 1px ${bannerColor}, 0 0 10px 1px ${bannerColor}88` }}
              />
              {banner.title}
            </p>
            <div className="mx-auto mt-1.5 h-px w-full bg-gradient-to-r from-transparent via-white/70 to-transparent" />
            {banner.sub && (
              <p className="mt-1 font-mono text-[9px] uppercase leading-snug tracking-[0.16em] text-white/65">
                {banner.sub}
              </p>
            )}
          </>
        )}
      </div>

      {/* Boss bar */}
      {boss && (
        <div data-hud="boss" className="absolute left-1/2 top-[calc(3.9rem+env(safe-area-inset-top))] w-[min(72vw,380px)] -translate-x-1/2 portrait:bottom-[calc(240px+env(safe-area-inset-bottom))] portrait:top-auto">
          <div className="flex items-baseline justify-between font-mono text-[9px] uppercase tracking-[0.22em]">
            <span className="text-red-200/90">{boss.name}</span>
            <span className={boss.enraged ? 'text-red-300' : 'text-white/50'}>{boss.enraged ? 'Enraged' : `${Math.ceil(bossPct)}%`}</span>
          </div>
          {boss.maxArmor > 0 && (
            <div className="mt-1 flex items-center gap-2">
              <div className="h-1 flex-1 overflow-hidden rounded-full bg-black/40">
                <div className="h-full rounded-full bg-sky-300 transition-[width] duration-150" style={{ width: `${armorPct}%` }} />
              </div>
              <span className="font-mono text-[8px] uppercase tracking-[0.16em] text-sky-200/80">
                {boss.armor > 0 ? 'Armor · pistol cracks it' : 'Armor broken · +25% dmg'}
              </span>
            </div>
          )}
          <div className="mt-1 h-2 w-full overflow-hidden rounded-full border border-red-400/30 bg-black/50">
            <div
              className="h-full rounded-full transition-[width] duration-150"
              style={{
                width: `${bossPct}%`,
                background: 'linear-gradient(90deg, #ff3b2f, #ffb254)',
              }}
            />
          </div>
        </div>
      )}

      {/* Top-left: operator, wave, hostiles, shield */}
      <div className="absolute left-4 top-[max(1rem,env(safe-area-inset-top))] flex max-w-[45vw] flex-wrap items-center gap-1.5">
        {operator && !mobile && (
          <div
            data-hud="operator" className="flex items-center gap-2 rounded-md border bg-black/55 py-1 pl-1 pr-2.5 backdrop-blur-sm"
            style={{ borderColor: `${accent}55` }}
          >
            <div className="h-5 w-5 overflow-hidden rounded">
              <Image src={operator.image} alt={operator.codename} className="h-full w-full object-cover" />
            </div>
            <span className="font-heading text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: accent }}>
              {operator.codename}
            </span>
          </div>
        )}
        <span
          data-hud="wave" className="rounded-md border bg-black/45 px-2.5 py-1.5 font-heading text-[10px] font-bold uppercase tracking-[0.22em] backdrop-blur-sm"
          style={{ borderColor: `${accent}4d`, color: accent }}
        >
          {stageLabel}
        </span>
        {worldName && mode !== 'training' && !mobile && (
          <span data-hud="world" className="rounded-md border border-white/10 bg-black/40 px-2 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-white/60 backdrop-blur-sm">
            {worldName}
          </span>
        )}
        {level > 0 && !mobile && (
          <span data-hud="rank" className="rounded-md border border-white/10 bg-black/40 px-2 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-white/60 backdrop-blur-sm">
            Rank {level}
          </span>
        )}
        <span data-hud="hostiles" className="rounded-md border border-white/10 bg-black/40 px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-white/60 backdrop-blur-sm">
          {enemiesLeft} left
        </span>
      </div>

      <div data-hud="shield" className="absolute left-4 top-[calc(3.6rem+env(safe-area-inset-top))] w-36">
        <div className="flex items-baseline justify-between font-mono text-[9px] uppercase tracking-[0.22em]">
          <span className={low ? 'text-red-400' : 'text-white/40'}>Shield</span>
          <span className={low ? 'text-red-400' : 'text-white/70'}>
            {health}/{maxHealth}
          </span>
        </div>
        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/12">
          <div
            className="h-full rounded-full transition-[width] duration-150"
            style={{ width: `${pct}%`, backgroundColor: low ? '#ef4444' : accent }}
          />
        </div>
      </div>

      {/* Relics: extra lives, continues, socketed shards, running stims */}
      {mode !== 'training' && (
        <div data-hud="relics" className="absolute left-4 top-[calc(5.2rem+env(safe-area-inset-top))] flex max-w-[46vw] flex-wrap items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.14em]">
          <span className="flex items-center gap-1 rounded-md border border-white/10 bg-black/45 px-1.5 py-1 text-[#ffd9a0] backdrop-blur-sm" title="Eclipse Cores: extra lives">
            <EclipseDot color="#ffd9a0" />×{stats.cores || 0}
          </span>
          <span className="flex items-center gap-1 rounded-md border border-white/10 bg-black/45 px-1.5 py-1 text-[#fff3d6] backdrop-blur-sm" title="Last Light: continues">
            <span className="inline-block h-2.5 w-[3px] rounded-full bg-[#fff3d6] shadow-[0_0_6px_#fff3d6]" />×{stats.lights || 0}
          </span>
          {(stats.shards || []).map((sh, i) => (
            <span
              key={`${sh.id}-${i}`}
              title={`${sh.name}: ${sh.text}`}
              className="inline-block h-2.5 w-2.5 rotate-45 border border-black/40"
              style={{ backgroundColor: sh.color, boxShadow: `0 0 7px ${sh.color}` }}
            />
          ))}
          {(stats.stims || []).map((st) => (
            <span key={st.id} className="relative overflow-hidden rounded-md border border-white/10 bg-black/50 px-1.5 py-1 backdrop-blur-sm" style={{ color: st.color }}>
              <span className="absolute inset-y-0 left-0 opacity-25" style={{ width: `${Math.round(st.pct * 100)}%`, backgroundColor: st.color }} />
              <span className="relative">{st.name.replace(' Stim', '')} {st.secondsLeft}s</span>
            </span>
          ))}
          {/* Strike teammates: health, or how far a revive has got while downed */}
          {(stats.allies || []).map((ally) => (
            <span
              key={ally.id}
              data-ally={ally.id}
              title={`${ally.name}, ${ally.role}`}
              className="relative overflow-hidden rounded-md border bg-black/50 px-1.5 py-1 backdrop-blur-sm"
              style={{ color: ally.downed ? '#ff8a7a' : ally.color, borderColor: `${ally.color}66` }}
            >
              <span
                className="absolute inset-y-0 left-0 opacity-25"
                style={{ width: `${Math.round((ally.downed ? ally.revive : ally.hp / Math.max(1, ally.maxHp)) * 100)}%`, backgroundColor: ally.downed ? '#ff8a7a' : ally.color }}
              />
              <span className="relative">{ally.name} {ally.downed ? 'down' : `${Math.round((ally.hp / Math.max(1, ally.maxHp)) * 100)}%`}</span>
            </span>
          ))}
        </div>
      )}

      <Transmission item={stats.transmission} accent={accent} />

      {/* Top-right: score, ammo, combo */}
      <div className="absolute right-4 top-[max(1rem,env(safe-area-inset-top))] flex flex-col items-end text-right">
        <div data-hud="score"><p className="font-mono text-[9px] uppercase tracking-[0.28em] text-white/35">Score</p>
        <p className="font-mono text-2xl leading-none tabular-nums text-white">{score.toLocaleString()}</p></div>
        <div data-hud="ammo" className="flex flex-col items-end">

        <p className="mt-3 font-mono text-[9px] uppercase tracking-[0.28em] text-white/35">
          {overdrive ? 'Overdrive' : reloading ? 'Reloading' : weaponName || primaryName || operator?.weaponName || 'Ammo'}
          {weaponTier > 1 && slot !== 'sidearm' && (
            <span className="ml-1.5 rounded px-1 py-px text-[8px] font-bold" style={{ backgroundColor: weaponTier >= 3 ? '#ffd36b' : `${accent}cc`, color: '#0a0a0a' }}>
              {weaponTierName || `Mk ${weaponTier}`}
            </span>
          )}
        </p>
        <p className="font-mono text-xl leading-none tabular-nums" style={{ color: ammo === 0 ? '#fca5a5' : gunAccent }}>
          {overdrive ? '∞' : String(ammo).padStart(2, '0')}
          <span className="text-sm text-white/30">/{maxAmmo}</span>
        </p>
        {otherAmmo != null && (
          <p className="mt-0.5 font-mono text-[8px] uppercase tracking-[0.16em] text-white/35">
            {slot === 'sidearm' ? primaryShort || 'Main' : 'Pistol'} {otherAmmo}
            {holsterPct !== undefined && slot === 'sidearm' ? ' · reloading' : mobile ? '' : ' · 1 / 2'}
          </p>
        )}
        {reloading && (
          <div className="mt-1 h-1 w-16 overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full" style={{ width: `${reloadPct * 100}%`, backgroundColor: accent }} />
          </div>
        )}

        </div>
        {combo > 0 && (
          <div data-hud="combo" className="mt-3 flex flex-col items-end">
            <div ref={comboRef} className="flex items-baseline gap-1.5" style={{ transformOrigin: 'right center' }}>
              <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-white/45">{combo} chain</span>
              <span
                className="font-heading text-xl font-bold leading-none"
                style={{ color: comboMult > 1 ? accent : 'rgba(255,255,255,0.7)' }}
              >
                ×{comboMult}
              </span>
            </div>
            <div className="mt-1 h-1 w-20 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full"
                style={{ width: `${comboPct * 100}%`, backgroundColor: comboMult > 1 ? accent : 'rgba(255,255,255,0.5)' }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Desktop: dash and ability readouts (phones have these on the touch buttons). */}
      {!mobile && ability && dash && (
        <div className="absolute bottom-6 left-1/2 flex -translate-x-1/2 items-end gap-4">
          <div data-hud="dash" className="flex flex-col items-center gap-1">
            <div className="relative flex h-11 w-11 items-center justify-center rounded-full bg-black/45 text-white/80">
              <CooldownRing pct={dash.pct} color="#e2e8f0" size={44} />
              <Wind className="h-4 w-4" />
            </div>
            <span className="font-mono text-[8px] uppercase tracking-[0.18em] text-white/40">
              Shift{dash.maxCharges > 1 ? ` · ${dash.charges}/${dash.maxCharges}` : ''}
            </span>
          </div>
          <div data-hud="ability" className="flex flex-col items-center gap-1">
            <div
              className="relative flex h-14 w-14 items-center justify-center rounded-full bg-black/45"
              style={{ color: ability.ready || ability.active ? accent : 'rgba(255,255,255,0.5)' }}
            >
              <CooldownRing pct={ability.pct} color={ability.active ? '#ffffff' : accent} size={56} />
              {ability.ready || ability.active ? (
                <AbilityIcon className="h-5 w-5" />
              ) : (
                <span className="font-mono text-sm tabular-nums">{ability.secondsLeft}</span>
              )}
            </div>
            <span className="font-mono text-[8px] uppercase tracking-[0.18em] text-white/40">Q · {ability.name}</span>
          </div>
          {gadgets && (
            <>
              <div data-hud="grenade" className="flex flex-col items-center gap-1">
                <div
                  className="relative flex h-11 w-11 items-center justify-center rounded-full bg-black/45"
                  style={{ color: gadgets.color, opacity: gadgets.count ? 1 : 0.5 }}
                >
                  <CooldownRing pct={gadgets.count < gadgets.max ? gadgets.chargePct : 1} color={gadgets.color} size={44} />
                  <span className="font-mono text-sm font-bold tabular-nums">{gadgets.count}</span>
                </div>
                <span className="font-mono text-[8px] uppercase tracking-[0.18em] text-white/40">G · {gadgets.name} · T</span>
              </div>
              <div data-hud="wire" className="flex flex-col items-center gap-1">
                <div
                  className="relative flex h-11 w-11 items-center justify-center rounded-full bg-black/45 font-mono text-[10px] uppercase"
                  style={{ color: gadgets.wire === 'cooldown' ? 'rgba(255,255,255,0.5)' : '#ff3355' }}
                >
                  <CooldownRing pct={gadgets.wire === 'cooldown' || gadgets.wire === 'live' ? gadgets.wirePct : 1} color="#ff3355" size={44} />
                  {gadgets.wire === 'ready' ? 'Wire' : gadgets.wire === 'anchor' ? '2nd' : `${gadgets.wireSeconds}`}
                </div>
                <span className="font-mono text-[8px] uppercase tracking-[0.18em] text-white/40">F · Tripwire</span>
              </div>
            </>
          )}
        </div>
      )}

      {low && (
        <div data-hud="low-health" className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,transparent_52%,rgba(190,25,25,0.22))]" />
      )}
    </div>
  );
}

function EclipseDot({ color }) {
  return <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#07080a]" style={{ boxShadow: `0 0 0 1.5px ${color}, 0 0 6px ${color}` }} />;
}

/** A lore line from the Corona Watch: types in, holds, then fades. */
function Transmission({ item, accent }) {
  const [shown, setShown] = useState(null);
  useEffect(() => {
    if (!item?.id) return undefined;
    setShown(item);
    const id = setTimeout(() => setShown(null), (item.secs || 7) * 1000);
    return () => clearTimeout(id);
  }, [item]);
  if (!shown) return null;
  return (
    <div
      data-hud="transmission" key={shown.id}
      className="absolute left-4 top-[calc(7.2rem+env(safe-area-inset-top))] w-[min(64vw,320px)] rounded-md border-l-2 bg-gradient-to-r from-black/60 to-black/0 py-1.5 pl-2.5 pr-3"
      style={{ borderColor: accent, animation: `ecl-tx ${(shown.secs || 7)}s ease-out forwards` }}
    >
      <style>{'@keyframes ecl-tx { 0% { opacity: 0; transform: translateX(-6px); } 6% { opacity: 1; transform: none; } 85% { opacity: 1; } 100% { opacity: 0; } }'}</style>
      <p className="font-mono text-[8px] uppercase tracking-[0.26em]" style={{ color: accent }}>
        {shown.title}
      </p>
      <p className="mt-0.5 text-[11px] leading-snug text-white/80">{shown.text}</p>
    </div>
  );
}
