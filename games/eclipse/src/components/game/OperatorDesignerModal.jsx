import { useState } from 'react';
import { RotateCcw, X, Check } from 'lucide-react';
import { Image } from '@/components/ui/image';
import { REFERENCE_PORTRAITS } from '@/game/operatorClasses';

export default function OperatorDesignerModal({ operator, onSave, onReset, onClose }) {
  const [codename, setCodename] = useState(operator.codename);
  const [classTitle, setClassTitle] = useState(operator.classTitle);
  const [callsign, setCallsign] = useState(operator.callsign);
  const [weaponName, setWeaponName] = useState(operator.weaponName);
  const [bio, setBio] = useState(operator.bio);
  const [image, setImage] = useState(operator.image);
  const [maxHealth, setMaxHealth] = useState(operator.maxHealth);
  const [speed, setSpeed] = useState(operator.speed);
  const [damage, setDamage] = useState(operator.damage);
  const [maxAmmo, setMaxAmmo] = useState(operator.maxAmmo);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave(operator.id, {
      codename: codename.trim() || operator.codename,
      classTitle: classTitle.trim() || operator.classTitle,
      callsign: callsign.trim() || operator.callsign,
      weaponName: weaponName.trim() || operator.weaponName,
      bio: bio.trim() || operator.bio,
      image: image.trim() || operator.image,
      maxHealth: Number(maxHealth),
      speed: Number(speed),
      damage: Number(damage),
      maxAmmo: Number(maxAmmo),
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
      <form
        onSubmit={handleSubmit}
        className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-white/15 bg-[#070a12] p-5 text-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.26em]" style={{ color: operator.accent }}>
              Class Profile Designer
            </p>
            <h2 className="font-heading text-lg font-bold uppercase tracking-[0.08em]">
              {operator.codename} Dossier
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/10 p-1.5 text-white/50 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex items-center gap-3.5">
          <div
            className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border"
            style={{ borderColor: operator.accent }}
          >
            <Image src={image} alt={codename} className="h-full w-full object-cover" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-white/40">
              Reference Portraits
            </p>
            <div className="mt-1.5 flex gap-1.5">
              {REFERENCE_PORTRAITS.map((preset) => (
                <button
                  key={preset.url}
                  type="button"
                  onClick={() => setImage(preset.url)}
                  className={`relative h-9 w-9 overflow-hidden rounded-lg border transition ${
                    image === preset.url ? 'border-[#ffb254] scale-105' : 'border-white/15 opacity-60 hover:opacity-100'
                  }`}
                  title={preset.label}
                >
                  <Image src={preset.url} alt={preset.label} className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-3">
          <label className="font-mono text-[9px] uppercase tracking-[0.2em] text-white/40">
            Reference Image URL
          </label>
          <input
            value={image}
            onChange={(e) => setImage(e.target.value)}
            placeholder="https://..."
            className="mt-1 w-full rounded-lg border border-white/12 bg-black/50 px-2.5 py-1.5 font-mono text-[11px] text-white/85 focus:border-[#ffb254] focus:outline-none"
          />
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <div>
            <label className="font-mono text-[9px] uppercase tracking-[0.2em] text-white/40">Class Name</label>
            <input
              value={codename}
              onChange={(e) => setCodename(e.target.value.slice(0, 16))}
              className="mt-1 w-full rounded-lg border border-white/12 bg-black/50 px-2.5 py-1.5 font-heading text-xs uppercase tracking-[0.12em] text-white focus:border-[#ffb254] focus:outline-none"
            />
          </div>
          <div>
            <label className="font-mono text-[9px] uppercase tracking-[0.2em] text-white/40">Specialization</label>
            <input
              value={classTitle}
              onChange={(e) => setClassTitle(e.target.value.slice(0, 22))}
              className="mt-1 w-full rounded-lg border border-white/12 bg-black/50 px-2.5 py-1.5 font-mono text-xs text-white focus:border-[#ffb254] focus:outline-none"
            />
          </div>
          <div>
            <label className="font-mono text-[9px] uppercase tracking-[0.2em] text-white/40">Operator ID</label>
            <input
              value={callsign}
              onChange={(e) => setCallsign(e.target.value.slice(0, 16))}
              className="mt-1 w-full rounded-lg border border-white/12 bg-black/50 px-2.5 py-1.5 font-mono text-xs uppercase text-white focus:border-[#ffb254] focus:outline-none"
            />
          </div>
          <div>
            <label className="font-mono text-[9px] uppercase tracking-[0.2em] text-white/40">Primary Weapon</label>
            <input
              value={weaponName}
              onChange={(e) => setWeaponName(e.target.value.slice(0, 22))}
              className="mt-1 w-full rounded-lg border border-white/12 bg-black/50 px-2.5 py-1.5 font-mono text-xs text-white focus:border-[#ffb254] focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-3">
          <label className="font-mono text-[9px] uppercase tracking-[0.2em] text-white/40">Profile Dossier</label>
          <textarea
            rows={2}
            value={bio}
            onChange={(e) => setBio(e.target.value.slice(0, 180))}
            className="mt-1 w-full rounded-lg border border-white/12 bg-black/50 p-2 text-xs leading-relaxed text-white/80 focus:border-[#ffb254] focus:outline-none"
          />
        </div>

        <div className="mt-3 grid grid-cols-2 gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-3">
          <div>
            <div className="flex justify-between font-mono text-[9px] uppercase text-white/50">
              <span>Shield HP</span>
              <span className="text-white">{maxHealth}</span>
            </div>
            <input
              type="range"
              min="70"
              max="160"
              step="5"
              value={maxHealth}
              onChange={(e) => setMaxHealth(e.target.value)}
              className="mt-1 w-full accent-[#ffb254]"
            />
          </div>
          <div>
            <div className="flex justify-between font-mono text-[9px] uppercase text-white/50">
              <span>Move Speed</span>
              <span className="text-white">{Number(speed).toFixed(1)}</span>
            </div>
            <input
              type="range"
              min="4.8"
              max="8.5"
              step="0.1"
              value={speed}
              onChange={(e) => setSpeed(e.target.value)}
              className="mt-1 w-full accent-[#ffb254]"
            />
          </div>
          <div>
            <div className="flex justify-between font-mono text-[9px] uppercase text-white/50">
              <span>Weapon DMG</span>
              <span className="text-white">{damage}</span>
            </div>
            <input
              type="range"
              min="25"
              max="75"
              step="1"
              value={damage}
              onChange={(e) => setDamage(e.target.value)}
              className="mt-1 w-full accent-[#ffb254]"
            />
          </div>
          <div>
            <div className="flex justify-between font-mono text-[9px] uppercase text-white/50">
              <span>Mag Capacity</span>
              <span className="text-white">{maxAmmo}</span>
            </div>
            <input
              type="range"
              min="16"
              max="65"
              step="2"
              value={maxAmmo}
              onChange={(e) => setMaxAmmo(e.target.value)}
              className="mt-1 w-full accent-[#ffb254]"
            />
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              onReset(operator.id);
              onClose();
            }}
            className="flex items-center gap-1.5 rounded-xl border border-white/12 px-3 py-2.5 font-mono text-[10px] uppercase tracking-[0.16em] text-white/55 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </button>
          <button
            type="submit"
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#ffb254] py-2.5 font-heading text-xs font-bold uppercase tracking-[0.2em] text-[#0a0a0a] hover:bg-[#ffc477]"
          >
            <Check className="h-4 w-4" /> Save Class Profile
          </button>
        </div>
      </form>
    </div>
  );
}