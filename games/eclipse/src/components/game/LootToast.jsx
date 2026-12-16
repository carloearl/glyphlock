import { useEffect, useRef, useState } from 'react';

/** Shows each gear pickup: rarity, name, perks, and whether it was equipped or salvaged. */
export default function LootToast({ engine }) {
  const [drop, setDrop] = useState(null);
  const timer = useRef(null);

  useEffect(() => {
    if (!engine) return undefined;
    const off = engine.on((type, data) => {
      if (type !== 'loot') return;
      setDrop({ ...data, key: data.item.id });
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setDrop(null), 3000);
    });
    return () => {
      off();
      clearTimeout(timer.current);
    };
  }, [engine]);

  if (!drop) return null;
  const { item, equipped, salvage, replaced } = drop;

  return (
    <div
      key={drop.key}
      data-hud="loot" className="pointer-events-none absolute left-1/2 top-[24%] z-30 w-[min(84vw,300px)] -translate-x-1/2 animate-in fade-in slide-in-from-top-2 duration-300"
    >
      <div
        className="overflow-hidden rounded-xl border bg-[#05070d]/85 backdrop-blur-md"
        style={{ borderColor: `${item.color}88`, boxShadow: `0 0 28px ${item.color}33, inset 0 0 18px ${item.color}1a` }}
      >
        <div className="h-[3px] w-full" style={{ background: item.color }} />
        <div className="px-3.5 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <p className="font-mono text-[9px] uppercase tracking-[0.24em]" style={{ color: item.color }}>
              {item.rarityName} · {item.slotName}
            </p>
            <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-white/55">
              {equipped ? 'Equipped' : `Salvaged +${salvage}`}
            </p>
          </div>
          <p className="mt-1 font-heading text-base font-bold uppercase tracking-[0.06em] text-white">{item.name}</p>
          <ul className="mt-1 space-y-0.5">
            {item.perks.map((perk) => (
              <li key={perk.stat} className="font-mono text-[10px] text-white/70">
                {perk.text}
              </li>
            ))}
          </ul>
          {equipped && replaced && (
            <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.16em] text-white/35">Replaced {replaced}</p>
          )}
        </div>
      </div>
    </div>
  );
}
