import { useState } from 'react';
import { CONTENT_ID } from '@/game/release';
import { CHASSIS, MOUNTS, MODULES, loadTitan } from '@/game/titans';

export function TitanHangar({ value, presets, onChange, featured = false, startOpen = false }) {
  const [open,setOpen] = useState(startOpen);
  const config = loadTitan(value),
    spec = CHASSIS[config.frame];
  return (
    <details open={open} onToggle={ev=>setOpen(ev.currentTarget.open)} className="w-full rounded-xl border border-white/15 bg-[#10191e] px-3 py-2 text-left text-white">
      <summary className="flex cursor-pointer list-none items-center gap-3 font-heading font-bold">
        {featured && <img src={'/titans/'+config.frame+'.png?v='+CONTENT_ID} width="80" height="54" alt="" className="h-14 w-20 object-contain"/>}
        <span className="min-w-0 flex-1">Titan hangar · {spec.name}
          {featured && <small className="block font-mono text-[10px] font-normal text-white/65">{MOUNTS[config.mount].name} · {MODULES[config.module]}</small>}
        </span>
        <span aria-hidden="true" className="px-2 text-amber-300">{open?'−':'+'}</span>
      </summary>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {Object.entries(CHASSIS).map(([id, frame]) => (
          <button
            type="button"
            key={id}
            aria-pressed={id === config.frame}
            className="rounded border p-2 text-left text-sm"
            style={{ borderColor: id === config.frame ? '#' + frame.color.toString(16) : '#39404b' }}
            onClick={() => onChange(presets?.[id] || { ...config, frame: id })}
          >
            <img
              src={'/titans/' + id + '.png?v='+CONTENT_ID}
              alt=""
              width="240"
              height="160"
              className="mx-auto h-20 w-full object-contain"
            />
            {frame.name}
            <small className="block text-white/60">
              {frame.role} · {frame.hull} hull
            </small>
          </button>
        ))}
      </div>
      <p className="my-2 text-xs text-white/70">
        {spec.system} · {spec.speed}× stride
      </p>
      {[
        { key: 'mount', label: 'Weapon', items: MOUNTS },
        { key: 'module', label: 'Module', items: MODULES },
      ].map(({ key, label, items }) => (
        <label key={key} className="mr-3 inline-flex flex-col gap-1 text-xs">
          {label}
          <select
            aria-label={label}
            className="rounded bg-slate-800 p-2 text-white"
            value={config[key]}
            onChange={(ev) => onChange({ ...config, [key]: ev.target.value })}
          >
            {Object.entries(items).map(([id, item]) => (
              <option value={id} key={id}>
                {typeof item === 'string' ? item : item.name}
              </option>
            ))}
          </select>
        </label>
      ))}
    </details>
  );
}
export function TitanPanel({ t, engine }) {
  if (!t?.hull) return null;
  return (
    <div
      data-hud="titan"
      className="absolute bottom-[19%] left-1/2 z-30 -translate-x-1/2 rounded-lg border border-amber-300/40 bg-black/75 px-3 py-2 text-center text-xs text-amber-100"
    >
      <b>{t.name}</b> · {t.piloted ? t.gun : 'Titan drop'}
      {t.piloted && (
        <div className="mt-1.5 space-y-1 text-left tabular-nums">
          <div className="flex justify-between gap-4">
            <span>Hull {t.hull}/{t.maxHull}</span>
            <span className={t.locked || t.heat >= 75 ? 'text-orange-300' : 'text-slate-200'}>
              {t.locked ? 'Venting' : 'Heat'} {t.heat}%
            </span>
          </div>
          <div
            role="meter"
            aria-label="Cannon heat"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={t.heat}
            className="h-1 overflow-hidden rounded-full bg-slate-700"
          >
            <div className={t.heat >= 75 || t.locked ? 'h-full bg-orange-400' : 'h-full bg-amber-200'} style={{ width: t.heat + '%' }} />
          </div>
        </div>
      )}
      <div className="mt-1 flex justify-center gap-2">
        <button
          type="button"
          disabled={!t.piloted && !t.canBoard}
          className="rounded bg-amber-200 px-3 py-2 font-bold text-black disabled:bg-slate-500"
          onClick={() => engine.titan?.toggle()}
        >
          {t.piloted ? 'Exit' : t.canBoard ? 'Board Titan' : 'Approach · ' + t.distance + ' m'}
        </button>
        {t.piloted && (
          <button
            type="button"
            disabled={t.wait > 0}
            className="rounded border border-amber-200/60 px-2 disabled:opacity-50"
            onClick={() => engine.titan?.activate()}
          >
            {t.system}
            {t.wait ? ' · ' + t.wait + 's' : ''}
          </button>
        )}
      </div>
    </div>
  );
}
