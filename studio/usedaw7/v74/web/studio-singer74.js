// UseDAW sung English lead. Flite 2.2, Kal16 and runtime notices are in voice-credits.txt.
// The module receives one sanitized lyric line at a time. It has no host I/O.
const RATE=16000;
const NOTE='a12ca49f5d74aee781d2f602eba7b81ae581731fdc165871c28286c3e9581f28';
async function voice(){
  const deny=()=>8;
  const wasi_snapshot_preview1={fd_close:deny,fd_fdstat_get:deny,fd_prestat_get:deny,
    fd_prestat_dir_name:deny,fd_read:deny,fd_seek:deny,fd_write:deny,
    proc_exit(){throw Error('Try splitting the longest lyric line.')}};
  const res=await fetch('/voice-74.wasm',{credentials:'omit',referrerPolicy:'no-referrer'});
  if(!res.ok)throw Error('The browser voice needs to load once. Reconnect and try again.');
  const binary=await res.arrayBuffer();
  const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',binary));
  if(Array.from(digest,x=>x.toString(16).padStart(2,'0')).join('')!==NOTE)
    throw Error('The browser voice file is incomplete. Refresh the studio and retry.');
  const {instance}=await WebAssembly.instantiate(binary,{wasi_snapshot_preview1});
  const api=instance.exports;
  api._initialize();
  return api;
}
function lines(text){
  const rows=[];
  let section='verse',group=0;
  // Tags define sections, never spoken text. Keep apostrophes inside contractions.
  for(let raw of text.replace(/\[([^\]\r\n]{1,70})\]/g,'\n[$1]\n').split(/\r?\n/)){
    raw=raw.trim();
    if(!raw)continue;
    if(/^\[.*\]$/.test(raw)){
      section=/chorus|hook|refrain|drop/i.test(raw)&&!/pre[- ]?chorus/i.test(raw)?'hook':'verse';
      group++;
      continue;
    }
    const simple=raw.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[’‘]/g,"'").replace(/&/g,' and ');
    const words=simple.toLowerCase().match(/[a-z]+(?:'[a-z]+)*|[0-9]{1,5}/g);
    if(!words)continue;
    if(words.some(w=>w.length>36))throw Error('Break the long word into shorter sounds with spaces.');
    let chunk=[];
    for(const word of words){
      if(chunk.length>=11||chunk.join(' ').length+word.length>=86){
        rows.push({text:chunk.join(' '),section,group});chunk=[];
      }
      chunk.push(word);
    }
    if(chunk.length)rows.push({text:chunk.join(' '),section,group});
  }
  if(!rows.length)throw Error('Type a line of English lyrics or load the example.');
  if(rows.length>190)throw Error('Use a shorter lyric or render one section at a time.');
  return rows;
}
function load(api,word){
  const ptr=api.lyrics();
  const input=new TextEncoder().encode(word+'\0');
  if(input.length>380)throw Error('Split the longest line and try again.');
  new Uint8Array(api.memory.buffer,ptr,input.length).set(input);
  const n=api.analyze();
  if(n<=0||n>180)throw Error('Could not pronounce one of the lines. Try shorter words in English.');
  return n;
}
function fit(rows,bars,bpm,parts){
  const step=15/bpm;
  const total=bars*16;
  const need=(r,speed)=>Math.max(4,4*Math.ceil((r.n*speed+.075)/(4*step)));
  const first=parts[0]?.[0]==='Intro'?parts[0][1]*16:0;
  const last=parts.at(-1)?.[0]==='Outro'?parts.at(-1)[1]*16:0;
  const slots=[];
  let t=0;
  for(const [name,len] of parts){
    if(/Hook|Drop/.test(name))slots.push({start:t,len:len*16});
    t+=len*16;
  }
  for(const speed of [.202,.166,.139,.116]){
    const size=rows.map(r=>need(r,speed)),sum=size.reduce((a,b)=>a+b,0);
    if(sum>total)continue;
    const start=sum<=total-first-last?first:sum<=total-4?4:0;
    let at=start;
    const out=[];
    let left=sum;
    for(let i=0;i<rows.length;i++){
      const r=rows[i],hook=r.section==='hook';
      if(hook&&r.group!==rows[i-1]?.group){
        const h=slots.find(x=>x.start>=at&&x.start+left<=total);
        if(h)at=h.start;
      }
      let length=size[i];
      const spare=total-at-left;
      if(r.n>2&&length%8===4&&spare>=4)length+=4;
      out.push({...r,at,len:length});at+=length;left-=size[i];
    }
    // Repeat a single marked refrain only when it fits a later hook in full.
    const chorus=out.filter(x=>x.section==='hook');
    if(chorus.length&&chorus.every(x=>x.group===chorus[0].group)){
      const span=chorus.at(-1).at+chorus.at(-1).len-chorus[0].at;
      for(const slot of slots)if(slot.start>=at&&slot.len>=span)
        for(const r of chorus)out.push({...r,at:slot.start+r.at-chorus[0].at});
    }
    return out;
  }
  throw Error('These lyrics need more time. Increase Length or split the song into sections. No lyrics were cut.');
}
function melody(api,row,i,opts){
  const {bpm,progress,scale,key,high,seed}=opts;
  const n=load(api,row.text);
  const score=new Float32Array(api.memory.buffer,api.sheet(),n*3);
  const beat=60/bpm,sec=beat/4;
  const hook=row.section==='hook';
  const motif=hook?[2,4,4,3,2,1,2,4]:[[0,2,1,0,2,3,2,1],[2,2,1,0,1,0,-1,0],[0,1,2,4,3,2,1,2]][(i+seed)%3];
  const duration=Math.min(row.len*sec-.075,n*.42+.46);
  let weights=Array.from({length:n},(_,k)=> k===n-1?2.05:score[k*3+2]?1.23:.86);
  const sum=weights.reduce((a,b)=>a+b,0);
  const short=Math.min(duration/n*.8,.096);
  let elapsed=0;
  for(let k=0;k<n;k++){
    const len=(duration-n*short)*weights[k]/sum+short;
    const b=Math.floor((row.at+elapsed/sec)/16)%progress.length;
    const deg=progress[b]+(k===n-1?(hook?2:0):motif[k%motif.length]);
    let midi=48+key+scale[((deg%7)+7)%7]+12*Math.floor(deg/7);
    while(midi>56)midi-=12;
    while(midi<43)midi+=12;
    if(high)midi+=12;
    score[k*3]=Math.min(2.45,len);
    score[k*3+1]=440*2**((midi-69)/12);
    elapsed+=len;
  }
  const count=api.sing();
  if(!count)throw Error('Split one of the longer lines and render again.');
  const raw=new Int16Array(api.memory.buffer,api.pcm(),count);
  const wave=new Float32Array(count);
  let low=0,avg=0;
  for(let j=0;j<count;j++){
    const x=raw[j]/32768;
    low+=.023*(x-low);
    const v=x-low;
    avg+=v*v;
    wave[j]=v;
  }
  const gain=Math.min(6,.195/Math.max(.002,Math.sqrt(avg/count)));
  for(let j=0;j<count;j++){
    const fade=Math.min(1,j/65,(count-j-1)/170);
    wave[j]=Math.tanh(wave[j]*gain)*.91*fade;
  }
  api.clear_line();
  return wave;
}
export async function singLyrics(opts,status){
  const input=lines(opts.text);
  status('Loading the English voice…');
  const api=await voice();
  status('Fitting lyrics to the arrangement…');
  const size=240/opts.bpm;
  for(const r of input){r.n=load(api,r.text);api.clear_line()}
  const plan=fit(input,opts.bars,opts.bpm,opts.parts);
  const end=plan.at(-1).at+plan.at(-1).len;
  const length=Math.ceil(end*size/16*RATE);
  const buffer=new AudioBuffer({numberOfChannels:1,length,sampleRate:RATE});
  const audio=buffer.getChannelData(0),clips=[];
  for(const [i,r] of plan.entries()){
    status('Singing line '+(i+1)+' of '+plan.length+'…');
    if(i%3===0)await new Promise(done=>setTimeout(done,0));
    const signal=melody(api,r,i,opts);
    const offset=Math.round(r.at/16*size*RATE);
    if(signal.length>Math.round(r.len/16*size*RATE)+1)throw Error('Please split the longest line to fit the melody.');
    audio.set(signal,offset);
    clips.push({start:r.at/16,len:r.len/16,offset:offset/RATE,gain:r.section==='hook'?1:.93});
  }
  return {buffer,clips};
}
