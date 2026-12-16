import { useState } from 'react';
import { CONTENT_ID } from '@/game/release';
import WalkerPreview from './WalkerPreview';
import './walker.css';
import { FINISHES, CHASSIS, MOUNTS, MODULES, loadTitan } from '@/game/titans';

export function TitanHangar({ value, presets, onChange, featured = false, startOpen = false }) {
  const [open,setOpen] = useState(startOpen);
  const config = loadTitan(value),
    spec = CHASSIS[config.frame];
  const choices={mount:MOUNTS,module:MODULES,finish:FINISHES};
  const labels={mount:'Mount',module:'Module',finish:'Finish'};
  return (
    <details open={open} onToggle={ev=>setOpen(ev.currentTarget.open)} className="walker-workshop" style={/** @type {import('react').CSSProperties} */ ({'--frame':'#'+spec.color.toString(16)})}>
      <summary>
        {featured && !open && <img src={'/titans/'+config.frame+'.png?v='+CONTENT_ID} alt=""/>}
        <span>Titan hangar · {spec.name}
          <small>{MOUNTS[config.mount].name} · {MODULES[config.module]}</small>
        </span><span aria-hidden="true">{open?'−':'+'}</span>
      </summary>
      <div className="walker-bay">
      {open && <WalkerPreview config={config}/>}
      <div className="walker-fit">
      <div className="walker-frames">
        {Object.entries(CHASSIS).map(([id,f])=><button type="button" key={id} aria-pressed={id===config.frame}
          onClick={()=>onChange(presets?.[id] || {...config,frame:id})}>{f.name}<br/>{f.role}</button>)}
      </div>
      <div className="walker-stats"><b>{spec.system}</b><span>{Math.round(spec.hull*(config.module==='plating'?1.35:1))} hull · {(spec.speed*(config.module==='servo'?1.18:1)).toFixed(2)}× stride · {Math.round(spec.cool*(config.module==='fins'?1.4:1))} cooling/s</span></div>
      {Object.entries(choices).map(([id,items])=>
        <fieldset key={id}><legend>{labels[id]}</legend><div className="walker-switch">
          {Object.entries(items).map(([key,item])=><button type="button" key={key} aria-pressed={key===config[id]}
            onClick={()=>onChange({...config,[id]:key})}>
            {id==='finish'&&<i style={{background:FINISHES[key].color}}/>}{typeof item==="string"?item:item.name}
          </button>)}
        </div></fieldset>)}
      </div></div>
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
