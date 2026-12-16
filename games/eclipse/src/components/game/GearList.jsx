/** The three gear slots of the current build, coloured by rarity. */
export default function GearList({ gear, compact = false }) {
  if (!gear?.length) return null;
  return (
    <div className="grid gap-1.5">
      {gear.map((slot) => (
        <div
          key={slot.slot}
          className="flex items-start gap-2.5 rounded-lg border bg-black/35 px-2.5 py-1.5"
          style={{ borderColor: slot.name ? `${slot.color}55` : 'rgba(255,255,255,0.07)' }}
        >
          <span
            className="mt-1 h-2 w-2 shrink-0 rotate-45 rounded-[2px]"
            style={{ background: slot.name ? slot.color : 'rgba(255,255,255,0.15)' }}
          />
          <div className="min-w-0 flex-1">
            <p className="font-mono text-[8px] uppercase tracking-[0.2em] text-white/35">{slot.slotName}</p>
            {slot.name ? (
              <>
                <p className="truncate font-heading text-xs font-semibold uppercase tracking-[0.08em]" style={{ color: slot.color }}>
                  {slot.name}
                </p>
                {!compact && <p className="truncate font-mono text-[9px] text-white/55">{slot.perks.join(' · ')}</p>}
              </>
            ) : (
              <p className="font-mono text-[10px] text-white/30">Empty, gear drops from kills</p>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
