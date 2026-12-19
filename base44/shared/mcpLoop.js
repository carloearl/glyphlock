// One bar in 4/4. Calculate each onset from the absolute grid to avoid rounding drift.
export function renderLoop({bpm,kick,snare,hat}) {
  const rate=44100, frames=Math.round(rate*240/bpm);
  const samples=new Float32Array(frames);
  let seed=139;
  for(let step=0;step<16;step++) {
    const start=Math.round(step*frames/16);
    for(let i=0;i<rate*0.4;i++) {
      const t=i/rate;
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const noise=seed/2147483648-1;
      let v=0;
      if(kick[step]==='x') v+=0.86*Math.sin(2*Math.PI*(50*t+2.6*(1-Math.exp(-t*48))))*Math.exp(-t*14);
      if(snare[step]==='x') v+=(0.42*noise+0.22*Math.sin(2*Math.PI*188*t))*Math.exp(-t*22);
      if(hat[step]==='x') v+=0.24*noise*Math.exp(-t*83);
      samples[(start+i)%frames]+=v;
    }
  }
  const wav=new DataView(new ArrayBuffer(44+2*frames));
  for(const [offset,label] of [[0,'RIFF'],[8,'WAVEfmt '],[36,'data']]) {
    for(let i=0;i<label.length;i++) wav.setUint8(offset+i,label.charCodeAt(i));
  }
  for(const [offset,value] of [[4,36+2*frames],[16,16],[24,rate],[28,rate*2],[40,frames*2]]) wav.setUint32(offset,value,true);
  for(const [offset,value] of [[20,1],[22,1],[32,2],[34,16]]) wav.setUint16(offset,value,true);
  for(let i=0;i<frames;i++) wav.setInt16(44+i*2,Math.round(32000*Math.tanh(samples[i])),true);
  return wav.buffer;
}
