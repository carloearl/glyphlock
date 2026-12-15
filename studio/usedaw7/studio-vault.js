// Private sound library. The browser database remains independent and is never cleared on sign-in.
let vaultUser7=null,vaultBusy7=false,vaultClient7=null;
const vaultCache7=new Map(),vaultPending7=new Map(),vaultIds7=new Set();
const vaultHash7=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
function vaultCount7(){
  const label=$('vaultTotal7');
  if(label)label.textContent=(bank.length+local7.length).toLocaleString()+' sounds';
}
function vaultMsg7(state,note=''){txt('vaultState7',state);txt('vaultNote7',note)}
function vaultReady7(){
  const pending=local7.filter(s=>!s.cloud && s.file && !vaultIds7.has(s.id));
  const total=vaultIds7.size.toLocaleString();
  const packs=new Set(local7.filter(s=>s.cloud).map(s=>s.pack)).size;
  vaultMsg7(total+' saved sounds · '+packs+' packs',pending.length?pending.length+' browser sounds have no account copy.':'Your private sounds load automatically on sign-in.');
  $('vaultSync7').hidden=!pending.length||vaultUser7?.role!=='admin';
  vaultCount7();
}
function attachVault7(rows){
  const local=local7.filter(s=>!s.cloud || s.localCopy).map(s=>s.cloud?{...s,cloud:null,file:s.localCopy}:s);
  const byId=new Map(local.map(s=>[s.id,s]));
  const remote=[];
  const nextIds=new Set();
  for(const part of rows){
    if(part.owner_id!==vaultUser7.id||!part.file_uri||!part.tracks?.length||part.sample_count!==part.tracks.length)throw Error('Incomplete pack metadata');
    for(const t of part.tracks){
      if(nextIds.has(t.id))continue;
      nextIds.add(t.id);
      const name=clean7(t.name,165)||'Untitled sample',saved=byId.get(t.id);
      const s={id:t.id,key:t.id,name,pack:part.pack.slice(0,90),seconds:t.seconds||0,file:true,cloud:part,entry:t.index,...classify7(name)};
      if(saved?.file){s.localCopy=saved.file;s.bpm=saved.bpm;s.kind=saved.kind}
      try{const changes=JSON.parse(localStorage.getItem('use7-meta-'+vaultUser7.id+'-'+s.id)||'null');if(changes){s.bpm=changes.bpm;s.kind=changes.kind}}catch{}
      remote.push(s);
    }
  }
  vaultIds7.clear();for(const id of nextIds)vaultIds7.add(id);
  remote.sort((a,b)=>a.pack.localeCompare(b.pack)||a.name.localeCompare(b.name));
  const prev=val('sPack'),kit=val('kit7'),selected=sample?.id;
  local7=[...remote,...local.filter(s=>!vaultIds7.has(s.id))];
  const names=new Set(local7.map(s=>s.pack));
  for(const id of ['sPack','kit7'])for(const opt of [...$(id).options])if(opt.dataset.personal&&!names.has(opt.value))opt.remove();
  rebuild7();
  for(const id of ['sPack','kit7'])for(const opt of [...$(id).options])if(names.has(opt.value))opt.dataset.personal='1';
  if(names.has(prev))$('sPack').value=prev;
  if(names.has(kit))$('kit7').value=kit;
  if(sample?.file)sample=local7.find(s=>s.id===selected)||bank[0];
  vaultReady7();
  if($('pSounds').classList.contains('on')){list();detail()}
}
async function readCloud7(s){
  if(s.localCopy){try{return await AC.decodeAudioData(await s.localCopy.arrayBuffer())}catch{}}
  const part=s.cloud;
  if(!vaultUser7||part.owner_id!==vaultUser7.id)throw Error('Open saved sounds and sign in.');
  const key=part.digest;
  if(!vaultCache7.has(key)&&!vaultPending7.has(key)){
    const job=(async()=>{
      const bytes=await vaultClient7.loadChunk(part);
      if(await vaultHash7(bytes)!==key)throw Error('Sound file integrity check failed. Try again.');
      const found=new Map();
      for await(const f of extract7(new File([bytes],'pack.zip'))){
        found.set(Number(f.name.split('.')[0]),f)
      }
      if(found.size!==part.sample_count)throw Error('Pack is incomplete. Refresh your library.');
      if(vaultCache7.size>=4)vaultCache7.delete(vaultCache7.keys().next().value);
      vaultCache7.set(key,found);
      return found;
    })().finally(()=>vaultPending7.delete(key));
    vaultPending7.set(key,job);
  }
  const files=vaultCache7.get(key)||await vaultPending7.get(key);
  const entry=files.get(s.entry);
  if(!entry)throw Error('Sound missing from archive.');
  const data=await entry.arrayBuffer();
  if('private-'+await vaultHash7(data)!==s.id)throw Error('Audio verification failed.');
  return AC.decodeAudioData(data)
}
async function refreshVault7(){
  if(vaultBusy7)return;
  vaultBusy7=true;$('vaultRetry7').disabled=true;
  try{
    vaultClient7??=await import('/studio-account-v1.js');
    const user=await vaultClient7.account();
    if(vaultUser7&&vaultUser7.id!==user?.id){
      vaultCache7.clear();vaultPending7.clear();attachVault7([]);$('vaultSync7').hidden=true;
    }
    vaultUser7=user;
    $('vaultLogin7').hidden=!!vaultUser7;
    $('vaultExit7').hidden=!vaultUser7;
    $('vaultRetry7').hidden=!vaultUser7;
    if(!vaultUser7){
      vaultMsg7('Sign in to restore private packs','Browser imports only stay on this site and device.');
      return;
    }
    vaultMsg7('Loading your private packs…');
    attachVault7(await vaultClient7.library(vaultUser7));
  }catch{
    $('vaultRetry7').hidden=false;
    vaultMsg7('Saved sounds could not load.','Your files were left alone. Refresh the library or sign in again.');
  }finally{vaultBusy7=false;$('vaultRetry7').disabled=false}
}
async function saveVault7(){
  if(vaultBusy7||!vaultUser7)return;
  const pending=local7.filter(s=>!s.cloud&&s.file&&!vaultIds7.has(s.id));
  if(!pending.length)return;
  const user=vaultUser7;vaultBusy7=true;$('vaultSync7').disabled=true;$('vaultRetry7').disabled=true;
  let saved=0,skipped=0;
  try{
    for(const pack of new Set(pending.map(s=>s.pack))){
      let group=[],size=0;
      const flush=async()=>{
        if(!group.length)return;
        const entries=group.map((s,i)=>[i+'.'+(s.file.name.match(/\.([a-z0-9]+)$/i)?.[1]||'wav'),s.file]);
        const blob=await archive(entries);
        const tracks=group.map((s,index)=>({name:s.name,id:s.id,seconds:s.seconds,index,size:s.file.size}));
        const digest=await vaultHash7(await blob.arrayBuffer());
        await vaultClient7.upload(user,'Saved · '+pack.replace(/^Mine · /,''),new File([blob],'Studio-'+digest.slice(0,20)+'.zip',{type:'application/zip'}),digest,tracks);
        saved+=group.length;group=[];size=0;
        vaultMsg7('Saved '+saved+' of '+pending.length+'…','Keep this tab open until the upload finishes.');
      };
      for(const item of pending.filter(s=>s.pack===pack)){
        if(item.file.size>9500000){skipped++;continue}
        if(size+item.file.size>9200000||group.length===40)await flush();
        group.push(item);size+=item.file.size;
      }
      await flush();
    }
    attachVault7(await vaultClient7.library(user));
    if(skipped)txt('vaultNote7',skipped+' files above 9.5 MB remain in this browser.');
  }catch{
    vaultMsg7('Upload paused after '+saved+' sounds.','Browser files are intact. Refresh the library before retrying.');
  }finally{vaultBusy7=false;$('vaultSync7').disabled=false;$('vaultRetry7').disabled=false}
}
function vaultInit7(){
  $('vaultRetry7').onclick=refreshVault7;$('vaultSync7').onclick=saveVault7;
  $('vaultExit7').onclick=()=>{if(confirm('Sign out of saved sounds? Save your project first.'))vaultClient7.logout()};
  vaultCount7();
  return refreshVault7()
}
