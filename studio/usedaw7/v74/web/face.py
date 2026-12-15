from pathlib import Path
import re
here=Path(__file__).resolve().parent
def apply(src,desk=False):
 s=src
 def swap(a,b):
  nonlocal s
  assert s.count(a)==1 or a=='<div class="duo">',(a[:90],s.count(a));s=s.replace(a,b,1)
 def chunk(a,b,rep):
  nonlocal s
  i=s.index(a);j=s.index(b,i);s=s[:i]+rep+s[j:]
 swap('</head>','<style id="use74">\n'+(here/'mix.css').read_text()+'</style>\n</head>')
 swap('<h1>AI song generator</h1>','<h1>Song studio</h1>')
 s=s.replace('GLYPHLOCK &nbsp; / &nbsp; USEDAW 7</small>','GLYPHLOCK &nbsp; / &nbsp; USEDAW 7.4</small>')
 swap('<div class="duo">','''<div id="bar74"><div class="eng74"><i></i>'''+('LOCAL STUDIO' if desk else 'WEB STUDIO')+'''</div>
 <button id="niJump74"><b class="ni74">NI</b> Kontakt</button><button id="cloud74">'''+('Open cloud library ↗' if desk else 'Windows app')+'''</button>
 <button data-pc id="pair74">Pair</button></div>
 <div class="duo">''')
 swap('<label>Output<select id="nxEngine">','''<div id="mode74"><div class="switch74" role="group" aria-label="Song type"><button id="song74" aria-pressed="true">Sing my lyrics</button><button id="music74" aria-pressed="false">Instrumental</button></div>
 <label>Output<select id="nxEngine"><option value="sing74" selected>Full song with vocals · Browser</option>''')
 swap('</select></label>   <label id="vocalBox">','''</select></label>
 <label id="vox74">Voice<select id="range74"><option value="low">Baritone</option><option value="high">Upper register</option></select></label></div>   <label id="vocalBox">''')
 swap('<button class="primary nxGo" id="nxMake"></button>','<button class="primary nxGo" id="nxMake"></button>')
 swap('<a href="http://127.0.0.1:8794/" class="pcJump6"','<a hidden href="http://127.0.0.1:8794/" class="pcJump6"')
 s=s.replace('Singing from lyrics and spoken lines use Windows.','ACE-Step and cloned hooks use the Windows studio.')
 s=re.sub(r'<p>For singing from lyrics or spoken lines,.*?</p>', '<p>Browser vocals use a synthetic English voice. The optional ACE-Step and cloning engines run in the Windows app.</p>',s)
 swap('<details id="lyrics5"><summary>Lyrics &amp; voice</summary>', '<details id="lyrics5"><summary>Lyrics &amp; voice</summary>')
 swap('function nativeOptions(){',"""function nativeOptions(){
 if(val('nxEngine')==='sing74'){
  $('seedControl').hidden=$('vocalBox').hidden=$('runtimeHelp').hidden=true;
  $('nxLyrics').disabled=false;$('nxLyrics').placeholder='[Verse]\\nWrite or paste your lyrics…\\n\\n[Chorus]';
  txt('lyricsHint','· English · [Verse] and [Chorus]');
  return;
 }""")
 swap("['studio','hook'].includes(val('nxEngine'))","['studio','hook','sing74'].includes(val('nxEngine'))")
 swap("$('vocalMode').value='lyrics';$('nxEngine').value='native';options();layout()", "$('vocalMode').value='lyrics';$('nxEngine').value='sing74';$('nxBars').value='32 bars';options();layout()")
 swap("local=m==='studio'||hook,paid=", "local=m==='studio'||hook||m==='sing74',paid=")
 chunk("  if(unpaired()&&m!=='studio'){","$('nxRef').onclick", """  const sung=m==='sing74';
  $('song74').setAttribute('aria-pressed',String(sung));
  $('music74').setAttribute('aria-pressed',String(m==='studio'));
  $('vox74').hidden=!sung;
  $('lyrics5').classList.toggle('active74',sung);
  $('pcMode5').hidden=local||desktop;
  $('localLaunch6').hidden=true;
  if(sung){
    $('lyrics5').open=true;
    txt('nxStatus',desktop?'Local voice':'Browser voice');
    txt('nxMake',modelBusy?'Rendering…':'Generate with vocals');
    txt('nxExplain','Your lyrics become a separate, pitched vocal track. Adjust the key, tempo and length before rendering.');
    if(!modelBusy)txt('nxNote','Synthetic English lead · No pairing or API key');
  }else if(unpaired()&&m!=='studio'){
    txt('nxStatus','Optional Windows engine');
    txt('nxExplain','Choose Sing my lyrics for an English synth vocal here, or pair for ACE-Step and cloned hooks.');
    txt('nxMake','Pair for '+(hook?'voice cloning':'ACE-Step'));$('nxMake').disabled=false;
    txt('nxNote','The browser voice works without pairing.');
  }
}
$('song74').onclick=()=>{$('nxEngine').value='sing74';options();$('nxLyrics').focus()};
$('music74').onclick=()=>{$('nxEngine').value='studio';$('lyrics5').open=false;options()};
$('side5').querySelector('.keys5').after($('choices7'));
$('lyrics5').after($('nxMake'),$('jobProgress'),$('nxNote'),$('nxSongResult'));
$('side5').querySelector('details').insertAdjacentHTML('beforeend','<a class="credits74" style="color:#a6ebec" href="/voice-credits.txt" target="_blank" rel="noopener">Voice credits ↗</a>');
$('cloud74').onclick=()=>{
  if(desktop){window.open('https://glyph-lock-use-daw-studio-5ccb672e.base44.app/library','_blank','noopener,noreferrer');return}
  if($('desktopDownload73')&&!$('desktopDownload73').hidden){view('pSounds');$('desktopDownload73').focus();return}
  window.open('/library','_blank','noopener,noreferrer');
};
""")
 swap("if(unpaired()&&engine!=='studio')","if(unpaired()&&engine!=='studio'&&engine!=='sing74')")
 swap("if(engine==='studio'||engine==='hook'){","""if(engine==='studio'||engine==='hook'||engine==='sing74'){
      if(engine==='sing74'){
        if(!val('nxLyrics').trim()){$('nxLyrics').focus();throw Error('Enter lyrics or use Load example lyrics.')}
        if(!val('nxBrief').trim())$('nxBrief').value='Half-time hip hop, warm electric piano, deep sub bass and crisp drums';
      }""")
 swap(" if(!layers.length&&!plan.drums)throw", """ let vocal74=null;
 if(val('nxEngine')==='sing74'){
   const {singLyrics}=await import('/studio-singer74.js');
   vocal74=await singLyrics({text:val('nxLyrics'),progress,scale,key,bpm,bars,parts,high:val('range74')==='high',seed:num('nxSeed',1,999999)},s=>txt('nxNote',s));
 }
 if(!layers.length&&!plan.drums)throw""")
 swap(" sessionSlots.liveRows=markers.length;", """ if(vocal74){
  const index=tracks.length;
  tracks.push({...baseTrack('Lead vocal · '+(val('range74')==='high'?'High':'Baritone'),vocal74.buffer),ic:'wave',gain:.88});
  for(const p of vocal74.clips)addPiece(index,p.start,p.len,'A',{offset:p.offset,gain:p.gain,fadeIn:.001,fadeOut:.004});
 }
 sessionSlots.liveRows=markers.length;""")
 swap("['pPlug','plug','Plugins']","['pPlug','plug','Kontakt']")
 swap('<strong>Play a plug-in</strong>', '<strong>Kontakt &amp; VST3</strong>')
 swap('<select id="vendor7"><option>Omnisphere</option><option>Kontakt</option>', '<select id="vendor7"><option selected>Kontakt</option><option>Omnisphere</option>')
 chunk('<div id="webhost7">','<div id="localhost7"',"""<div id="niPanel74">
 <div class="niBrand74"><b class="ni74">NI</b><div><strong>Native Instruments</strong><span id="niState74" role="status">Checking host…</span></div></div>
 <div class="niLinks74"><button id="access74">Native Access ↗</button><button id="standalone74" hidden>Open Kontakt</button><button data-pc>Pair</button></div>
 <div id="webhost7"><p>Use Kontakt in the Windows app, or pair once for this session to render here.</p><div class="niLinks74"><a class="launch74" href="usedaw-studio://kontakt">Open desktop</a><button id="get74">Windows app</button></div></div>
 </div>
 """)
 swap('<label class="edit7"><input type="checkbox" id="gui7" checked> Choose a patch in the plug-in editor</label>', '''<label class="edit7 toggle74"><input type="checkbox" role="switch" id="gui7" checked> Open plug-in editor</label>
 <label class="edit7 toggle74"><input type="checkbox" role="switch" id="savePatch74" checked> Remember this sound on this PC</label>''')
 swap("$('print7').disabled=!desktop||", "$('print7').disabled=!hostReady74()||")
 swap("if(!desktop||busy7||!val('vst7'))return;", "if(!hostReady74()||busy7||!val('vst7'))return;")
 swap("events,seconds,editor:$('gui7').checked", "events,seconds,editor:$('gui7').checked,remember:$('savePatch74').checked")
 swap("const item=[...$('vst7').options].find", """const version=o=>+(o.text.match(/kontakt\\s*(\\d+)/i)?.[1]||0);
 const item=[...$('vst7').options].sort((a,b)=>version(b)-version(a)).find""")
 swap("name==='kontakt'&&/^kontakt\\d+$/.test(n)", "name==='kontakt'&&/^kontakt(?:player)?\\d*(?:player)?$/.test(n)")
 swap(" $('webhost7').hidden=desktop;$('localhost7').hidden=!desktop;", """ $('niJump74').onclick=()=>{$('vendor7').value='Kontakt';view('pPlug');pickVst7()};
 $('get74').onclick=()=>$('cloud74').click();
 $('access74').onclick=()=>localApp74('access');
 $('standalone74').onclick=()=>localApp74('kontakt');""")
 chunk(" $('scan7').onclick=async()=>{"," $('print7').onclick", """ $('scan7').onclick=scanHost74;
 updateHost74(false);
""")
 swap('function startHost7(){',(here/'host.js').read_text()+'\nfunction startHost7(){')
 swap("for(const b of pairButtons)b.textContent=desktop?'Pair with GlyphLock':wired?'PC connected':'Connect PC';", """for(const b of pairButtons)b.textContent=desktop?'Pair web studio':wired?'Paired':'Pair Windows';
 updateHost74(false);""")
 swap("if(val('nxEngine')!=='hook')$('nxEngine').value='native';","if(hostReady74())scanHost74();")
 swap("if(id==='pPlug'){$('tempo7').value=beat.bpm;drawPhrase7()}","if(id==='pPlug'){$('tempo7').value=beat.bpm;updateHost74(true);drawPhrase7()}")
 swap('isReady=true;paintUndo()', """isReady=true;paintUndo()
  if(location.hash==='#kontakt')view('pPlug');
  if(location.hash==='#sing'){view('pCreate');$('nxEngine').value='sing74';$('nxEngine').dispatchEvent(new Event('change'))}""")
 swap("peerButton();\nlet available={},vMode='speech',vBusy=false,modelBusy=false;", "let available={},vMode='speech',vBusy=false,modelBusy=false;\npeerButton();")
 s=s.replace("Open the Windows studio ↗","Open the Windows studio").replace("Native Access ↗","Native Access").replace("Open cloud library ↗","Cloud library").replace("VST & MIDI ↗","VST & MIDI").replace("My packs ↗","My packs")
 swap(" for(const {name:label,role,level,notes} of events){", " let rendered74=0;\n for(const {name:label,role,level,notes} of events){")
 swap("+(layers.length+1)+' of '+events.length","+(++rendered74)+' of '+events.length")
 s=s.replace('Keep this launcher open for singing or spoken lines. The music models need 2.57–3.28 GB on first use.','The built-in English voice needs no additional downloads. ACE-Step and cloned hooks use optional models.')
 s=s.replace('Use version 6 from the download above.', 'Use the 7.4 Windows app.')
 s=s.replace('UseDAW Studio 7.3','UseDAW Studio 7.4').replace('USEDAW 7.3','USEDAW 7.4')
 return s
if __name__=='__main__':
 import sys
 if len(sys.argv)>1:
  p=Path('public/usedaw-studio.html')
  from hashlib import sha256
  assert sha256(p.read_bytes()).hexdigest()=='0fe93d566761746f7f06b82dc9259ca27bd2d723bcb780d0820b3e1ecdd33d73'
  p.write_text(apply(p.read_text()))
 else:
  for src,dest,desk in [('base.html','web.html',False),('desktop-base.html','local.html',True)]:
   Path(dest).write_text(apply(Path(src).read_text(),desk))
