import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import QRCode from 'qrcode';
import { ArrowRight, ArrowUpRight, ScanLine, Layers, Bot } from 'lucide-react';

// Render the actual destination matrix. Flatten the plate on demand for scanning.
export const destinations = [
  ['GlyphBot','/GlyphBot'], ['Images','/InteractiveImageStudio'], ['QR Studio','/SecureQRStudio'],
  ['NUPS','/NUPSLanding'], ['DCE','/DCE']
];

export function GlyphPlate({ path }) {
  const { size, drawing } = useMemo(() => {
    const { modules } = QRCode.create('https://glyphlock.io' + path, { errorCorrectionLevel: 'M' });
    let drawing = '';
    modules.data.forEach((dark, i) => {
      if (dark) drawing += 'M'+(4+i%modules.size)+' '+(4+Math.floor(i/modules.size))+'h1v1h-1Z';
    });
    return { size: modules.size+8, drawing };
  }, [path]);
  return <svg viewBox={'0 0 '+size+' '+size} aria-label={'QR code for glyphlock.io'+path} role="img">
    <path fill="currentColor" d={drawing} shapeRendering="crispEdges"/>
  </svg>;
}

export default function ScanShowcase() {
  const [selected, select] = useState(0);
  const [flat, setFlat] = useState(false);
  const [name, path] = destinations[selected];
  return (
    <section id="scan" className="gl-home-section gl-products gp-hero" aria-labelledby="scan-title">
      <div className="gp-wrap gp-hero-inner">
        <div className="gp-copy">
          <div className="gp-kicker">Interactive QR demo</div>
          <h2 id="scan-title" className="text-5xl md:text-7xl font-black leading-none my-5">Make every<br/><em>scan count.</em></h2>
          <p>Pick a destination, select Scan view, then point your phone at the code. On the same device, open the link below it.</p>
          <div className="gp-buttons">
            <Link to="/GlyphBot"><Bot size={19}/> Ask GlyphBot</Link>
            <a href="#platform-universe">Explore tools <ArrowRight size={17}/></a>
            <Link to="/SecureQRStudio">Create a QR code <ArrowRight size={17}/></Link>
          </div>
          <Link className="gp-link" to="/Roadmap">Product timeline <ArrowUpRight size={16}/></Link>
        </div>
        <div className="gp-demo" role="group" aria-label="Interactive QR sample">
          <button type="button" className="gp-scene" aria-pressed={flat} aria-label={flat ? 'Return to layered view' : 'Show flat QR code to scan'} onClick={()=>setFlat(!flat)}>
            <span className="gp-orbit" aria-hidden="true"/>
            <span className="gp-layer gp-low" aria-hidden="true" />
            <span className="gp-layer gp-mid" aria-hidden="true" />
            <span className="gp-layer gp-top"><GlyphPlate path={path}/></span>
            <span className="gp-mode">{flat ? <Layers size={15}/> : <ScanLine size={15}/>}{flat ? 'Layer view' : 'Scan view'}</span>
          </button>
          <div className="gp-options" aria-label="Choose a QR destination" role="group">
            {destinations.map(([title],i)=><button type="button" key={title} onClick={()=>select(i)} aria-pressed={i===selected}>{title}</button>)}
          </div>
          <Link to={path} className="gp-target" aria-live="polite" aria-label={'Open '+name}>glyphlock.io{path} <ArrowUpRight size={14}/></Link>
        </div>
      </div>
    </section>
  );
}
