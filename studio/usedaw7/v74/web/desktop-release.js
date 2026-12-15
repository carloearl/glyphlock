// The personal installer is available only to the signed-in owners of a release.
const desktopHash73 = '8e52dfdb20e4382bd413869430bb271da0dab1ac1c8c3c53fc6aa5c839807c4a';
const desktopBytes73 = 249497598;
let releaseGeneration73 = 0;
const originalDownload73 = $('webDownload').onclick;
function resetDesktop73() {
  releaseGeneration73++;
  $('desktopDownload73').hidden = true;
  $('desktopDownload73').disabled = false;
  $('webDownload').disabled = false;
  $('webDownload').onclick = originalDownload73;
  txt('webDownload','Windows setup');
  txt('desktopStatus73','');
  $('desktopStatus73').hidden = true;
}
async function loadDesktop73(user, client) {
  resetDesktop73();
  if (!user) return;
  const generation = releaseGeneration73;
  try {
    const version = await client.windowsRelease(user);
    if (!version || generation!==releaseGeneration73 || version.digest!==desktopHash73 ||
        version.size!==desktopBytes73 || version.parts?.length!==28) return;
    const parts = version.parts.slice().sort((a,b)=>a.index-b.index);
    if (parts.some((p,i)=>p.index!==i || !Number.isSafeInteger(p.offset) || p.offset<30 ||
      !Number.isSafeInteger(p.length) || p.length<1 || p.length>9200000 ||
      !p.file_uri.startsWith('mp/private/')) ||
      parts.reduce((total,p)=>total+p.length,0)!==desktopBytes73) return;
    const button=$('desktopDownload73'), web=$('webDownload');
    button.hidden=false;
    txt('desktopDownload73','Windows 7.4 · 238 MB');
    txt('webDownload','Windows 7.4 · Offline');
    $('desktopStatus73').hidden=false;
    txt('desktopStatus73','Personal Windows edition · 1,544 sounds and 209 MIDI files · No sign-in needed after installation.');
    web.onclick=button.onclick=async()=>{
      if (generation!==releaseGeneration73 || button.disabled)return;
      web.disabled=button.disabled=true;
      const data=new Uint8Array(desktopBytes73);
      const progress=message=>{txt('webDownload',message);txt('desktopDownload73',message)};
      progress('Preparing…');
      let next=0, loaded=0, failed=false;
      const offsets=parts.map((part,i)=>parts.slice(0,i).reduce((a,p)=>a+p.length,0));
      async function worker(){
        try {
          while(next<parts.length && !failed && generation===releaseGeneration73){
            const i=next++, p=parts[i];
            let bytes;
            for(let attempt=0;attempt<2;attempt++){
              try {
                bytes=await client.loadChunk(p);
                if(bytes.byteLength<p.offset+p.length || await vaultHash7(bytes)!==p.sha)throw Error('Integrity check failed');
                break;
              }catch(err){if(attempt===1||generation!==releaseGeneration73)throw err}
            }
            if(generation!==releaseGeneration73 || failed)return;
            data.set(new Uint8Array(bytes,p.offset,p.length),offsets[i]);
            loaded+=p.length;
            progress('Windows · '+Math.round(loaded*100/data.length)+'%');
          }
        }catch(e){failed=true;throw e}
      }
      try {
        await Promise.all([worker(),worker(),worker()]);
        if(generation!==releaseGeneration73)return;
        progress('Verifying…');
        if(loaded!==data.length || await vaultHash7(data)!==desktopHash73)throw Error('Archive integrity failed');
        if(generation!==releaseGeneration73)return;
        const url=URL.createObjectURL(new Blob([data],{type:'application/zip'}));
        const link=document.createElement('a');
        link.download='UseDAW-7.4-Windows.zip';link.href=url;
        document.body.appendChild(link);link.click();link.remove();
        setTimeout(()=>URL.revokeObjectURL(url),120000);
        txt('desktopStatus73','Verified. Extract the ZIP, run UseDAW-7.4-Setup.exe, then open UseDAW Studio 7.4 on your desktop.');
        progress('Windows 7.4 · Download again');
      }catch{
        if(generation!==releaseGeneration73)return;
        txt('desktopStatus73','Download interrupted. Check your connection and try again. Your library is unchanged.');
        progress('Retry Windows 7.4');
      }finally{
        if(generation===releaseGeneration73)web.disabled=button.disabled=false;
      }
    };
  }catch{/* A missing download must never interrupt access to saved audio. */}
}
