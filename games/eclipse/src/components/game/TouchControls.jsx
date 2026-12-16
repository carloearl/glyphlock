import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Bomb, ChevronsDown, ChevronsUp, Crosshair, Repeat2, RotateCcw, Wind } from 'lucide-react';
import CooldownRing, { abilityIcon } from './CooldownRing';

const RADIUS = 42;
/** Left-handed layout: every button's right offset becomes a left offset. */
const MirrorCtx = createContext(false);
const SIZE_MULT = { compact: 0.85, normal: 1, large: 1.2 };

/* The cluster shrinks on small screens so the buttons never cover the fight. */
function useControlScale() {
  const [scale, setScale] = useState(0.9);
  useEffect(() => {
    const measure = () => {
      const { innerWidth: w, innerHeight: h } = window;
      setScale(Math.max(0.58, Math.min(0.92, Math.min(w / 460, h / 440))));
    };
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('orientationchange', measure);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('orientationchange', measure);
    };
  }, []);
  return scale;
}

/* Floating stick: touch anywhere in the lower-left area and the stick appears under your thumb. */
function MoveZone({ onChange, accent, mirror = false }) {
  const zoneRef = useRef(null);
  const activeId = useRef(null);
  const origin = useRef(null);
  const [stick, setStick] = useState(null);

  const update = (event) => {
    const o = origin.current;
    const rect = zoneRef.current.getBoundingClientRect();
    let dx = event.clientX - rect.left - o.x;
    let dy = event.clientY - rect.top - o.y;
    const d = Math.hypot(dx, dy);
    if (d > RADIUS) {
      dx = (dx / d) * RADIUS;
      dy = (dy / d) * RADIUS;
    }
    setStick({ x: o.x, y: o.y, kx: dx, ky: dy });
    onChange({ x: dx / RADIUS, y: -dy / RADIUS });
  };

  const reset = (event) => {
    if (event && activeId.current !== event.pointerId) return;
    activeId.current = null;
    origin.current = null;
    setStick(null);
    onChange({ x: 0, y: 0 });
  };

  return (
    <div
      data-hud="move" ref={zoneRef}
      onPointerDown={(event) => {
        if (activeId.current !== null) return;
        activeId.current = event.pointerId;
        event.currentTarget.setPointerCapture(event.pointerId);
        const rect = zoneRef.current.getBoundingClientRect();
        const pad = RADIUS + 12;
        origin.current = {
          x: Math.max(pad, Math.min(rect.width - pad, event.clientX - rect.left)),
          y: Math.max(pad, Math.min(rect.height - pad, event.clientY - rect.top)),
        };
        update(event);
      }}
      onPointerMove={(event) => {
        if (activeId.current === event.pointerId) update(event);
      }}
      onPointerUp={reset}
      onPointerCancel={reset}
      onContextMenu={(event) => event.preventDefault()}
      className={`pointer-events-auto absolute bottom-0 h-[58%] w-[44%] touch-none ${mirror ? 'right-0' : 'left-0'}`}
    >
      <div
        className={`absolute flex h-[92px] w-[92px] items-center justify-center rounded-full border backdrop-blur-[2px] transition-opacity ${
          stick ? 'border-white/15 bg-black/20 opacity-100' : 'border-white/[0.07] bg-black/10 opacity-40'
        }`}
        style={
          stick
            ? { left: stick.x, top: stick.y, transform: 'translate(-50%, -50%)' }
            : {
                [mirror ? 'right' : 'left']: mirror ? 'calc(14px + env(safe-area-inset-right))' : 'calc(60px + env(safe-area-inset-left))',
                bottom: 'calc(62px + env(safe-area-inset-bottom))',
                transform: 'translate(-50%, 50%)',
              }
        }
      >
        <div className="absolute inset-3 rounded-full border border-white/[0.05]" />
        <div
          className="h-10 w-10 rounded-full border"
          style={{
            borderColor: `${accent}66`,
            backgroundColor: `${accent}26`,
            boxShadow: `0 0 14px ${accent}33`,
            transform: stick ? `translate(${stick.kx}px, ${stick.ky}px)` : undefined,
          }}
        />
      </div>
    </div>
  );
}

/* Two posts joined by a beam: the laser tripwire. */
function WireIcon({ className = '' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M5 19V9M19 19V9" />
      <path d="M5 12h14" strokeWidth="1.6" strokeDasharray="2 2.4" />
      <circle cx="5" cy="7" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="19" cy="7" r="1.6" fill="currentColor" stroke="none" />
    </svg>
  );
}

function RoundButton({ hudId, size, style, onPress, label, children, ring = undefined, ringColor = undefined, glow = undefined, dim = false, className = '' }) {
  const mirror = useContext(MirrorCtx);
  const placed = mirror && style?.right !== undefined ? { ...style, left: style.right, right: undefined } : style;
  return (
    <button
      type="button"
      data-hud={hudId} aria-label={label}
      onPointerDown={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onPress();
      }}
      onContextMenu={(event) => event.preventDefault()}
      className={`pointer-events-auto absolute flex touch-none items-center justify-center rounded-full border backdrop-blur-[2px] transition-transform active:scale-90 ${className}`}
      style={{
        width: size,
        height: size,
        boxShadow: glow ? `0 0 14px ${glow}` : undefined,
        opacity: dim ? 0.5 : 0.92,
        ...placed,
      }}
    >
      {ring !== undefined && <CooldownRing pct={ring} color={ringColor} size={size} stroke={2} />}
      {children}
    </button>
  );
}

export default function TouchControls({ engine, stats }) {
  const [gear,setGear]=useState(false);
  const [firing, setFiring] = useState(false);
  const fireTouch = useRef(null);
  const fitScale = useControlScale();
  const settings = engine?.settings || {};
  const mirror = Boolean(settings.leftHanded);
  const scale = Math.min(1.15, fitScale * (SIZE_MULT[settings.buttonSize] || 1));
  const accent = stats?.weaponAccent || stats?.operator?.accent || '#ffb254';
  const dash = stats?.dash || { ready: true, pct: 1 };
  const charges = dash.maxCharges > 1 ? dash.charges : null;
  const ability = stats?.ability || { ready: true, pct: 1, active: false, secondsLeft: 0 };
  const AbilityIcon = abilityIcon(ability.id);
  const onPistol = stats?.slot === 'sidearm';
  const charge = stats?.charge || 0;
  const gad = stats?.gadgets;
  const nade = gad ? gad.color : '#ffa040';
  const wire = gad?.wire || 'ready';
  const wireColor = '#ff3355';

  const stopFire = (event) => {
    if (fireTouch.current && event && fireTouch.current.id !== event.pointerId) return;
    fireTouch.current = null;
    setFiring(false);
    engine.setFiring(false);
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-30 select-none">
      <MoveZone accent={accent} mirror={mirror} onChange={(value) => engine.setMove(value)} />

      <MirrorCtx.Provider value={mirror}>
      <div
        data-gear={gear?'open':'closed'} data-mirror={mirror?'yes':'no'}
        className={`pointer-events-none absolute bottom-0 h-[184px] w-[192px] ${mirror ? 'left-0' : 'right-0'}`}
        style={{
          transform: `scale(${scale})`,
          transformOrigin: mirror ? '0% 100%' : '100% 100%',
          marginBottom: 'env(safe-area-inset-bottom)',
          [mirror ? 'marginLeft' : 'marginRight']: mirror ? 'env(safe-area-inset-left)' : 'env(safe-area-inset-right)',
        }}
      >
        <button className="gear-toggle" data-hud="gear" aria-label="Equipment" aria-expanded={gear} onClick={()=>setGear(!gear)}>{gear?'Close':'Gear'}</button>
        {/* Ability */}
        <RoundButton hudId="ability"
          size={46}
          label={ability.name || 'Ability'}
          onPress={() => engine.useAbility()}
          ring={ability.pct}
          ringColor={ability.active ? '#ffffff' : accent}
          glow={ability.ready || ability.active ? `${accent}44` : undefined}
          dim={!ability.ready && !ability.active}
          className="border-white/10 bg-black/25"
          style={{ right: 12, bottom: 86, color: ability.ready || ability.active ? accent : 'rgba(255,255,255,0.5)' }}
        >
          {ability.ready || ability.active ? (
            <AbilityIcon className="h-[18px] w-[18px]" />
          ) : (
            <span className="font-mono text-[11px] tabular-nums">{ability.secondsLeft}</span>
          )}
        </RoundButton>

        {/* Dash */}
        <RoundButton hudId="dash"
          size={42}
          label="Dash"
          onPress={() => engine.dash()}
          ring={dash.pct}
          ringColor="#e2e8f0"
          dim={!dash.ready}
          className="border-white/10 bg-black/25 text-white/75"
          style={{ right: 86, bottom: 10 }}
        >
          <Wind className="h-4 w-4" />
          {charges !== null && (
            <span className="absolute -right-1 -top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-white font-mono text-[8px] font-bold text-black">
              {charges}
            </span>
          )}
        </RoundButton>

        {/* Jump */}
        <RoundButton hudId="jump"
          size={40}
          label="Jump"
          onPress={() => engine.jump()}
          className="border-white/10 bg-black/25 text-white/75"
          style={{ right: 88, bottom: 60 }}
        >
          <ChevronsUp className="h-[18px] w-[18px]" />
        </RoundButton>

        {/* Crouch: tap to crouch, tap again to stand. Tap while sprinting to slide. */}
        <RoundButton hudId="crouch"
          size={32}
          label="Crouch or slide"
          onPress={() => engine.toggleCrouch()}
          className={`border-white/10 ${stats?.crouched ? 'bg-white/75 text-black' : 'bg-black/22 text-white/60'}`}
          style={{ right: 14, bottom: 140 }}
        >
          <ChevronsDown className="h-3.5 w-3.5" />
        </RoundButton>

        {/* Quick 180° turn: check behind you in one tap */}
        <RoundButton hudId="turn"
          size={34}
          label="Turn around"
          onPress={() => engine.turnAround()}
          className="border-white/10 bg-black/22 text-white/70"
          style={{ right: 56, bottom: 136 }}
        >
          <Repeat2 className="h-3.5 w-3.5" />
        </RoundButton>

        {/* Aim down the Eclipse sight: tap to raise, tap again to lower. */}
        <RoundButton hudId="aim"
          size={40}
          label={stats?.aiming ? 'Lower sight' : 'Aim'}
          onPress={() => engine.toggleAim()}
          glow={stats?.aiming ? `${accent}88` : undefined}
          className="border-white/10 bg-black/22"
          style={{ right: 184, bottom: 52, color: stats?.aiming ? accent : 'rgba(255,255,255,0.7)' }}
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="7.5" stroke="currentColor" strokeWidth="1.6" />
            <circle cx="12" cy="12" r="1.4" fill="currentColor" />
            <circle cx="17.3" cy="6.7" r="2" fill="currentColor" />
          </svg>
        </RoundButton>

        {/* Reload */}
        <RoundButton hudId="reload"
          size={32}
          label="Reload"
          onPress={() => engine.reload()}
          ring={stats?.reloading ? stats.reloadPct : undefined}
          ringColor={accent}
          className={`border-white/10 bg-black/22 ${stats?.ammo === 0 ? 'text-red-300' : 'text-white/65'}`}
          style={{ right: 140, bottom: 12 }}
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </RoundButton>

        {/* Swap between the main gun and the pistol. Shows what you swap to. */}
        <RoundButton hudId="swap"
          size={40}
          label={onPistol ? 'Swap to main gun' : 'Swap to pistol'}
          onPress={() => engine.toggleWeapon()}
          ring={stats?.holsterPct}
          ringColor="#7dd3fc"
          className={`border-white/12 ${onPistol ? 'bg-white/70 text-black' : 'bg-black/25 text-white/80'}`}
          style={{ right: 138, bottom: 54 }}
        >
          <span className="flex flex-col items-center leading-none">
            <span className="font-heading text-[8px] font-bold uppercase tracking-[0.12em]">{onPistol ? stats?.primaryShort || 'Main' : 'Pistol'}</span>
            <span className="mt-0.5 font-mono text-[9px] tabular-nums opacity-80">{stats?.otherAmmo ?? ''}</span>
          </span>
        </RoundButton>

        {/* Grenade: tap to throw where you look. The small chip beside it picks the type. */}
        {gad && (
          <>
            <RoundButton hudId="grenade"
              size={38}
              label={`Throw ${gad.name} grenade`}
              onPress={() => engine.throwGrenade()}
              ring={gad.count < gad.max ? gad.chargePct : undefined}
              ringColor={nade}
              dim={gad.count === 0}
              glow={gad.count > 0 ? `${nade}40` : undefined}
              className="border-white/12 bg-black/25"
              style={{ right: 138, bottom: 100, color: nade }}
            >
              <Bomb className="h-4 w-4" />
              <span
                className="absolute -right-1 -top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full font-mono text-[8px] font-bold text-black"
                style={{ backgroundColor: nade }}
              >
                {gad.count}
              </span>
            </RoundButton>
            <RoundButton hudId="grenade-type"
              size={24}
              label="Next grenade type"
              onPress={() => engine.cycleGrenade()}
              className="border-white/10 bg-black/30"
              style={{ right: 152, bottom: 144, color: nade }}
            >
              <span className="font-heading text-[7px] font-bold uppercase tracking-[0.08em]">{gad.name.slice(0, 4)}</span>
            </RoundButton>

            {/* Tripwire: first tap drops a post where you look, second tap drops the other and arms the beam. */}
            <RoundButton hudId="wire"
              size={32}
              label={wire === 'anchor' ? 'Place second post' : 'Place tripwire post'}
              onPress={() => engine.placeWire()}
              ring={wire === 'cooldown' || wire === 'live' ? gad.wirePct : undefined}
              ringColor={wireColor}
              dim={wire === 'cooldown'}
              glow={wire === 'anchor' ? `${wireColor}66` : undefined}
              className={`border-white/10 ${wire === 'anchor' ? 'bg-[#ff3355]/30' : 'bg-black/25'}`}
              style={{ right: 98, bottom: 104, color: wire === 'cooldown' ? 'rgba(255,255,255,0.5)' : wireColor }}
            >
              {wire === 'cooldown' ? (
                <span className="font-mono text-[10px] tabular-nums">{gad.wireSeconds}</span>
              ) : (
                <WireIcon className="h-4 w-4" />
              )}
            </RoundButton>
          </>
        )}

        {/* Fire: hold to shoot, slide your thumb on it to aim at the same time. */}
        <button
          type="button"
          data-hud="fire" aria-label="Fire"
          onPointerDown={(event) => {
            event.preventDefault();
            event.currentTarget.setPointerCapture(event.pointerId);
            fireTouch.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
            setFiring(true);
            engine.setFiring(true);
          }}
          onPointerMove={(event) => {
            const t = fireTouch.current;
            if (!t || t.id !== event.pointerId) return;
            engine.touchLook(event.clientX - t.x, event.clientY - t.y);
            t.x = event.clientX;
            t.y = event.clientY;
          }}
          onPointerUp={stopFire}
          onPointerCancel={stopFire}
          onContextMenu={(event) => event.preventDefault()}
          className="pointer-events-auto absolute flex h-[68px] w-[68px] touch-none items-center justify-center rounded-full border-2 backdrop-blur-[2px] transition-transform"
          style={{
            [mirror ? 'left' : 'right']: 10,
            bottom: 10,
            borderColor: firing || stats?.autoFiring ? '#ffffffbb' : `${accent}80`,
            backgroundColor: firing ? `${accent}55` : `${accent}1a`,
            color: firing ? '#0a0a0a' : accent,
            transform: firing ? 'scale(0.94)' : undefined,
            boxShadow: `0 0 16px ${accent}2a`,
          }}
        >
          {charge > 0 && <CooldownRing pct={charge} color="#ffffff" size={68} stroke={3} />}
          <Crosshair className="h-5 w-5" />
          {settings.autoFire && (
            <span className="absolute -top-4 font-mono text-[8px] uppercase tracking-[0.2em]" style={{ color: stats?.autoFiring ? '#ffffff' : `${accent}aa` }}>
              Auto
            </span>
          )}
        </button>
      </div>
      </MirrorCtx.Provider>
    </div>
  );
}
