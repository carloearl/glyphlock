import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Play, SlidersHorizontal, Shield, Crosshair, GraduationCap, Flag, Lock, Check } from 'lucide-react';
import { MISSION_WAVES, WAVES_PER_LEVEL, worldFor } from '@/game/campaign';
import { Image } from '@/components/ui/image';
import { getOperatorRatings } from '@/game/operatorClasses';
import { getKit } from '@/game/abilities';
import OperatorDesignerModal from './OperatorDesignerModal';
import ProgressPanel from './ProgressPanel';
import ArsenalPicker from './ArsenalPicker';
import { abilityIcon } from './CooldownRing';

const TOUCH_CONTROLS = [
  { keys: 'Move', detail: 'Left side, push to sprint' },
  { keys: 'Look', detail: 'Drag right side, 360°' },
  { keys: 'Dash', detail: 'Dodge, brief immunity' },
  { keys: 'Jump · Crouch', detail: 'Tap crouch while sprinting to slide' },
  { keys: 'Turn', detail: '180° button' },
  { keys: 'Swap gun', detail: 'Pistol button by fire' },
  { keys: 'Grenade', detail: 'Bomb button, chip picks the type' },
  { keys: 'Tripwire', detail: 'Tap twice: one post, then the other' },
];

const DESKTOP_CONTROLS = [
  { keys: 'Move', detail: 'WASD' },
  { keys: 'Fire', detail: 'Hold click' },
  { keys: 'Jump · Crouch', detail: 'Space · C (slide while sprinting)' },
  { keys: 'Dash', detail: 'Shift' },
  { keys: 'Ability', detail: 'Q · Reload R · Turn X' },
  { keys: 'Swap gun', detail: '1 · 2 · mouse wheel' },
  { keys: 'Grenade', detail: 'G throw · T next type' },
  { keys: 'Tripwire', detail: 'F twice: one post, then the other' },
];

export default function ReadyOverlay({
  playerSlot = null,
  hangar = null,
  mobile,
  operators,
  selectedOperator,
  onSelectOperator,
  onSaveOperator,
  onResetOperator,
  onStart,
  onTraining,
  onTrial,
  onParty,
  onHub = null,
  campaign = null,
  onMission,
  onBack,
  progressData,
  onSpend,
  onEquip,
  loadout = null,
  onLoadout,
}) {
  const [editing, setEditing] = useState(false);
  // Start the run at the furthest world reached, unless the player picks another.
  const reached = Math.min(Math.max((campaign?.levelsCleared || 0) + 1, 1), 10);
  const [startLevel, setStartLevel] = useState(reached);
  useEffect(() => setStartLevel(reached), [reached]);
  const startAt = Math.min(startLevel, reached);
  const ratings = getOperatorRatings(selectedOperator);
  const kit = getKit(selectedOperator);
  const AbilityIcon = abilityIcon(kit.ability.id);
  const CONTROLS = mobile ? TOUCH_CONTROLS : DESKTOP_CONTROLS;

  return (
    <div className="absolute inset-0 z-40 flex flex-col justify-between overflow-y-auto bg-[#04060b]/90 px-4 py-5 backdrop-blur-md sm:px-6 sm:py-7">
      <div className="mx-auto flex w-full max-w-md items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-2 font-heading text-[10px] uppercase tracking-[0.24em] text-white/45 transition hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Deck
        </button>
        {playerSlot || (
          <span className="font-mono text-[9px] uppercase tracking-[0.24em] text-white/30">
            Pre-Mission Briefing · Eclipse Valley
          </span>
        )}
      </div>

      <section className="mx-auto mb-3 mt-3 w-full max-w-md shrink-0 space-y-2">
        <div className="flex items-baseline justify-between gap-3">
          <h1 className="font-heading text-2xl font-bold tracking-tight text-white">{worldFor(startAt).name}</h1>
          <span className="font-mono text-[10px] uppercase text-amber-200">World {startAt} · {WAVES_PER_LEVEL} waves</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onStart(startAt)}
            className="group flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-3 font-heading text-xs font-bold uppercase tracking-[0.06em] text-[#0a0a0a] transition hover:brightness-110 active:scale-[0.98]"
            style={{ backgroundColor: selectedOperator.accent }}
          >
            <Play className="h-4 w-4" />
            {startAt > 1 ? `Deploy to ${worldFor(startAt).name}` : `Deploy as ${selectedOperator.codename}`}
          </button>
          <button type="button" className="rounded-lg border border-[#8fd3d5]/60 bg-[#142427] px-3 py-3 font-heading text-xs font-bold uppercase tracking-wide text-[#b7f5ef]" onClick={onTrial}>Pilot a Titan</button>
        </div>
        <button type="button" onClick={onParty} className="flex min-h-[42px] w-full items-center justify-between rounded-lg border border-[#bcd6a5]/60 bg-[#1c2d26] px-3 py-2 text-left text-[#dcf2cb]"><strong className="font-heading text-sm">Story campaign</strong><span className="font-mono text-[10px]">The Ninth Car · field missions and squad tactics</span></button>
        {onHub && <button type="button" onClick={onHub} className="flex min-h-[42px] w-full items-center justify-between rounded-lg border border-[#6fd7ff]/60 bg-[#14283a] px-3 py-2 text-left text-[#d4f1ff]"><strong className="font-heading text-sm">Meridian Deck</strong><span className="font-mono text-[10px]">Trade · Forge · GlyphBot card</span></button>}
        {hangar}
      </section>

      <div className="mx-auto my-4 w-full max-w-md">
        <div className="flex items-baseline justify-between">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.32em] text-[#ffb254]/85">
              Select Operator Class
            </p>
            <h2 className="mt-1 font-heading text-2xl font-bold uppercase leading-tight text-white sm:text-3xl">
              Hold the <span className="text-[#ffb254]">line</span>
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.16em] text-white/75 transition hover:border-[#ffb254]/60 hover:text-white"
          >
            <SlidersHorizontal className="h-3 w-3 text-[#ffb254]" />
            Edit Class
          </button>
        </div>

        {/* Class Roster Selector */}
        <div className="mt-3.5 grid grid-cols-4 gap-2">
          {operators.map((op) => {
            const active = op.id === selectedOperator.id;
            return (
              <button
                key={op.id}
                type="button"
                onClick={() => onSelectOperator(op.id)}
                className={`group relative flex flex-col overflow-hidden rounded-xl border text-left transition ${
                  active
                    ? 'bg-white/[0.08] shadow-[0_0_20px_rgba(255,178,84,0.18)]'
                    : 'border-white/10 bg-white/[0.02] opacity-65 hover:opacity-100'
                }`}
                style={{ borderColor: active ? op.accent : undefined }}
              >
                <div className="relative aspect-square w-full overflow-hidden bg-black/60">
                  <Image
                    src={op.image}
                    alt={op.codename}
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                  <div className=" inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[#04060b] to-transparent absolute" />
                </div>
                <div className="px-2 py-1.5">
                  <p
                    className="truncate font-heading text-[10px] font-bold uppercase tracking-[0.12em]"
                    style={{ color: active ? op.accent : '#ffffff' }}
                  >
                    {op.codename}
                  </p>
                  <p className="truncate font-mono text-[8px] uppercase tracking-[0.08em] text-white/40">
                    {op.classTitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Operator Profile Dossier */}
        <div
          className="mt-3.5 rounded-2xl border bg-[#070b14]/90 p-4 shadow-xl"
          style={{ borderColor: `${selectedOperator.accent}44` }}
        >
          <div className="flex gap-3.5">
            <div
              className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl border bg-black/50 sm:h-28 sm:w-28"
              style={{ borderColor: selectedOperator.accent }}
            >
              <Image
                src={selectedOperator.image}
                alt={selectedOperator.codename}
                className="h-full w-full object-cover"
              />
              <span
                className="absolute bottom-1.5 left-1.5 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-[0.14em]"
                style={{ color: selectedOperator.accent }}
              >
                {selectedOperator.callsign}
              </span>
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span
                  className="font-mono text-[9px] uppercase tracking-[0.22em]"
                  style={{ color: selectedOperator.accent }}
                >
                  {selectedOperator.classTitle}
                </span>
                <span className="truncate font-mono text-[8px] uppercase tracking-[0.14em] text-white/35">
                  {selectedOperator.origin}
                </span>
              </div>

              <h2 className="mt-0.5 font-heading text-xl font-bold uppercase tracking-[0.06em] text-white">
                {selectedOperator.codename}
              </h2>

              <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-white/60">
                {selectedOperator.bio}
              </p>
            </div>
          </div>

          {/* Loadout & Passive */}
          <div className="mt-3 grid grid-cols-2 gap-2 border-t border-white/[0.07] pt-3">
            <div className="flex items-center gap-2 rounded-lg bg-white/[0.03] px-2.5 py-1.5">
              <Crosshair className="h-3.5 w-3.5 shrink-0" style={{ color: selectedOperator.accent }} />
              <div className="min-w-0">
                <p className="font-mono text-[8px] uppercase tracking-[0.16em] text-white/35">Primary Armament</p>
                <p className="truncate font-heading text-[11px] font-semibold uppercase tracking-[0.08em] text-white">
                  {selectedOperator.weaponName}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 rounded-lg bg-white/[0.03] px-2.5 py-1.5">
              <Shield className="h-3.5 w-3.5 shrink-0" style={{ color: selectedOperator.accent }} />
              <div className="min-w-0">
                <p className="font-mono text-[8px] uppercase tracking-[0.16em] text-white/35">Class Module</p>
                <p className="truncate font-heading text-[11px] font-semibold uppercase tracking-[0.08em] text-white">
                  {selectedOperator.passiveName}
                </p>
              </div>
            </div>
          </div>

          {/* Class ability + what the module actually does */}
          <div className="mt-2 flex items-start gap-2.5 rounded-lg bg-white/[0.03] px-2.5 py-2">
            <div
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border"
              style={{ borderColor: `${selectedOperator.accent}66`, color: selectedOperator.accent }}
            >
              <AbilityIcon className="h-4 w-4" />
            </div>
            <div className="min-w-0 text-[11px] leading-snug">
              <p className="text-white/85">
                <span className="font-heading font-semibold uppercase tracking-[0.08em]" style={{ color: selectedOperator.accent }}>
                  {kit.ability.name}
                </span>{' '}
                <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-white/35">
                  {kit.ability.cooldown}s
                </span>
                <span className="block text-white/60">{kit.ability.desc}</span>
              </p>
              <p className="mt-1 text-white/45">Module: {kit.passiveDesc}</p>
            </div>
          </div>

          {/* Combat Stat Bars */}
          <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-white/[0.07] pt-3">
            {ratings.map((stat) => (
              <div key={stat.label}>
                <div className="flex items-baseline justify-between font-mono text-[9px] uppercase tracking-[0.16em]">
                  <span className="text-white/45">{stat.label}</span>
                  <span className="text-white/85">{stat.display}</span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${stat.value}%`,
                      backgroundColor: selectedOperator.accent,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {loadout && onLoadout && (
          <ArsenalPicker
            operator={selectedOperator}
            levelsCleared={campaign?.levelsCleared || 0}
            rank={selectedOperator?.progress?.level || 1}
            value={loadout}
            onChange={onLoadout}
          />
        )}

        {progressData && (
          <ProgressPanel operator={selectedOperator} progressData={progressData} onSpend={onSpend} onEquip={onEquip} />
        )}

        {/* Compact Controls Summary */}
        <div className="mt-3 grid grid-cols-4 gap-1.5">
          {CONTROLS.map((item) => (
            <div key={item.keys} className="rounded-lg border border-white/[0.07] bg-white/[0.02] px-2 py-1.5">
              <p className="font-heading text-[9px] uppercase tracking-[0.14em] text-white/75">{item.keys}</p>
              <p className="mt-0.5 truncate font-mono text-[8px] uppercase tracking-[0.08em] text-white/35">
                {item.detail}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="mx-auto flex w-full max-w-md flex-col items-center gap-2.5">
        <p className="text-center font-mono text-[8px] uppercase tracking-[0.16em] text-white/35">
          {WAVES_PER_LEVEL - 1} waves, then the Warden · Underbosses on waves 3 and 5 · Each world plays its own waves
        </p>
        {reached > 1 && <StartRow reached={reached} value={startAt} onChange={setStartLevel} />}
        {campaign && onMission && <MissionRow campaign={campaign} onMission={onMission} />}
        {onTraining && (
          <button
            type="button"
            onClick={onTraining}
            className={`flex w-full items-center justify-center gap-2.5 rounded-full border px-6 py-3 font-heading text-[11px] font-bold uppercase tracking-[0.22em] transition active:scale-[0.98] ${
              progressData && !progressData.trainingDone ? 'border-white/60 bg-white/10 text-white' : 'border-white/15 text-white/60'
            }`}
          >
            <GraduationCap className="h-4 w-4" />
            {progressData && !progressData.trainingDone ? 'Start here: training (3 min)' : 'Replay training'}
          </button>
        )}
        <Link
          to="/leaderboard"
          className="font-mono text-[9px] uppercase tracking-[0.22em] text-white/30 transition hover:text-white/65"
        >
          View leaderboard
        </Link>
      </div>

      {editing && (
        <OperatorDesignerModal
          operator={selectedOperator}
          onSave={onSaveOperator}
          onReset={onResetOperator}
          onClose={() => setEditing(false)}
        />
      )}
    </div>
  );
}
/** Where a run starts: world 1, or any world the player has already reached. */
function StartRow({ reached, value, onChange }) {
  const levels = Array.from({ length: reached }, (_, i) => i + 1);
  return (
    <div className="w-full">
      <p className="mb-1.5 font-heading text-[9px] uppercase tracking-[0.2em] text-white/50">Start the run at</p>
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {levels.map((level) => {
          const world = worldFor(level);
          const on = level === value;
          return (
            <button
              key={level}
              type="button"
              onClick={() => onChange(level)}
              className={`flex min-w-[7rem] shrink-0 flex-col items-start rounded-xl border px-3 py-2 text-left transition active:scale-[0.98] ${
                on ? 'border-white/70 bg-white/10 text-white' : 'border-white/10 bg-white/[0.02] text-white/55'
              }`}
            >
              <span className="font-heading text-[10px] font-bold uppercase tracking-[0.16em]">World {level}</span>
              <span className="mt-0.5 font-mono text-[8px] uppercase tracking-[0.1em] text-white/45">{world.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Campaign missions: one for each level beaten in a run. A mission is that world's
 * MISSION_WAVES waves, with underbosses on waves 3 and 5, then its level boss. The next one shows locked.
 */
function MissionRow({ campaign, onMission }) {
  const beaten = campaign.levelsCleared || 0;
  const shown = Math.min(Math.max(beaten + 1, 1), 10);
  const levels = Array.from({ length: shown }, (_, i) => i + 1);
  return (
    <div className="w-full">
      <p className="mb-1.5 flex items-center gap-1.5 font-heading text-[9px] uppercase tracking-[0.2em] text-white/50">
        <Flag className="h-3 w-3" /> Skirmish replays · {MISSION_WAVES} waves, then the level boss
      </p>
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {levels.map((level) => {
          const open = level <= beaten;
          const done = Boolean(campaign.missions?.[level]);
          const world = worldFor(level);
          return (
            <button
              key={level}
              type="button"
              disabled={!open}
              onClick={() => onMission(level)}
              className={`flex min-w-[7.5rem] shrink-0 flex-col items-start rounded-xl border px-3 py-2 text-left transition active:scale-[0.98] ${
                open ? 'border-[#ffb254]/45 bg-[#ffb254]/10 text-white' : 'border-white/10 bg-white/[0.02] text-white/35'
              }`}
            >
              <span className="flex items-center gap-1 font-heading text-[10px] font-bold uppercase tracking-[0.16em]">
                {open ? done ? <Check className="h-3 w-3 text-emerald-300" /> : <Play className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                Mission {level}
              </span>
              <span className="mt-0.5 font-mono text-[8px] uppercase tracking-[0.1em] text-white/45">
                {open ? world.name : `Beat level ${level} to unlock`}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
