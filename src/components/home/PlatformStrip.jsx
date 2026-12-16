import React, { useState } from 'react';
import { Pause, Play } from 'lucide-react';
import './strip.css';

export default function PlatformStrip({ label, items, reverse = false }) {
  const [paused, pause] = useState(false);
  return <section className="gl-strip" aria-label={label}>
    <div className="gs-name">{label}
      <button type="button" aria-label={(paused ? 'Play ' : 'Pause ')+label} onClick={()=>pause(!paused)}>
        {paused ? <Play size={14}/> : <Pause size={14}/>}
      </button>
    </div>
    <div className="gs-window">
      <div className="gs-belt" style={{ animationPlayState: paused ? 'paused' : undefined, animationDirection: reverse ? 'reverse' : 'normal' }}>
        {[0,1].map(copy=><ul key={copy} aria-hidden={copy===1}>
          {items.map(([Icon,title])=><li key={title}><Icon aria-hidden="true" size={22} strokeWidth={1.6}/>{title}</li>)}
        </ul>)}
      </div>
    </div>
  </section>;
}
