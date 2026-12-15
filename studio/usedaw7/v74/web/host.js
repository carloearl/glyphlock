function hostReady74(){return desktop||!!(wired&&available?.instrument74)}
function updateHost74(auto){
 const ok=hostReady74();
 $('webhost7').hidden=ok;
 $('localhost7').hidden=!ok;
 $('standalone74').hidden=!(desktop&&available?.standalone74);
 txt('access74',desktop&&available?.access74?'Open Native Access':'Native Access ↗');
 if(!ok){
   $('vst7').replaceChildren(new Option('Host disconnected',''));
   txt('niState74',wired?'Update your Windows host to 7.4':'Windows host offline');
   txt('hostMsg7','MIDI export and WAV import work here. Use the desktop host for installed plug-ins.');
   $('print7').disabled=true;
 }else if(auto&&$('vst7').options.length<=1)scanHost74();
 else if($('vst7').options.length<=1)txt('niState74','Ready to scan installed plug-ins');
}
async function scanHost74(){
 if(!hostReady74()||$('scan7').disabled||busy7)return;
 $('scan7').disabled=true;
 txt('niState74','Scanning installed VST3 plug-ins…');
 try{
  const {plugins}=await native7({mode:'scan'});
  if(!hostReady74())return;
  const prior=val('vst7');
  $('vst7').replaceChildren(new Option('Select installed VST3',''));
  for(const p of plugins)$('vst7').add(new Option(p.name,p.id));
  pickVst7();
  if(prior&&plugins.some(p=>p.id===prior)){$('vst7').value=prior;drawPhrase7()}
  const ks=plugins.filter(p=>/^kontakt(?:\s*player)?\s*\d*(?:\s*player)?$/i.test(p.name));
  txt('niState74',ks.length?ks.map(p=>p.name).join(' · ')+' detected':'Kontakt VST3 was not found');
  if(!ks.length&&val('vendor7')==='Kontakt')txt('hostMsg7','Install or repair Kontakt and a library in Native Access. Then choose Scan VST3.');
 }catch(e){txt('niState74','Could not scan');txt('hostMsg7',e.message)}
 finally{$('scan7').disabled=false}
}
async function localApp74(name){
 if(!desktop||!(name==='access'?available?.access74:available?.standalone74)){
  window.open('https://www.native-instruments.com/en/specials/native-access-2/','_blank','noopener,noreferrer');return;
 }
 try{
  const response=await relay('native-app',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name})});
  if(!response.ok)throw Error('Open the installed app from your Start menu.');
  txt('hostMsg7','Opening '+(name==='access'?'Native Access':'Kontakt')+'…');
 }catch(e){txt('hostMsg7',e.message)}
}
