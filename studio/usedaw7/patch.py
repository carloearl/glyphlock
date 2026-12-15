from pathlib import Path
import sys
def repl(s,old,new):
 if s.count(old)!=1:raise RuntimeError('Expected one match for '+old[:75]+' found '+str(s.count(old)))
 return s.replace(old,new)
def patch(html,folder):
 s=html
 s=repl(s,'<div class="srcTop7"><div><small>LOCAL AUDIO</small><strong>My sample packs</strong></div>',(folder/'studio-controls.html').read_text())
 s=repl(s,'228 sounds</button>','<span id="vaultTotal7">Checking sounds…</span></button><a id="vaultLink7" class="pack5" target="_blank" rel="noopener noreferrer" href="/library" style="text-decoration:none;color:#92f1d7">Sign in for saved sounds ↗</a>')
 s=repl(s,"Add your Cymatics packs, licensed loops or bounced stems. Files stay in this browser.","ZIP or folder imports stay in this browser. Use Save browser imports for a private account copy.")
 s=repl(s,'<small style="color:#91edca">SAVED SOUNDS</small>','<small style="color:#91edca" id="vaultAccount7">SAVED SOUNDS</small>')
 s=repl(s,'async function decode(s){','async function decode(s){\n if(s.cloud){initAudio();return readCloud7(s)}')
 s=repl(s,'function list(){\n  let count=0;',"""function list(maxRows=200){
  if(typeof maxRows!=='number')maxRows=200;
  let count=0;""")
 s=repl(s,"    const b=el('button');b.innerHTML=icon('play');b.append(el('strong',(favs.has(s.id)","    if(count>=maxRows){count++;continue}\n    const b=el('button');b.innerHTML=icon('play');b.append(el('strong',(favs.has(s.id)")
 s=repl(s,"  txt('sCount',count+", """  if(count>maxRows){const more=el('button','Show more · '+(count-maxRows)+' remaining');more.onclick=()=>{const sc=box.scrollTop;list(maxRows+200);box.scrollTop=sc};box.append(more)}
  vaultCount7();txt('sCount',count+""")
 s=repl(s,"function detail7(){","""function detail7(){
 $('remove7').hidden=!!sample.cloud;""")
 s=repl(s,'  try{await save7([s]);',"""  if(s.cloud){
   try{localStorage.setItem('use7-meta-'+vaultUser7.id+'-'+s.id,JSON.stringify({kind:s.kind,bpm:s.bpm}));txt('importStatus7','Tempo and type saved for this browser. Original sound unchanged.')}
   catch{txt('importStatus7','Tempo and type changed for this tab only.')}return
  }
  try{await save7([s]);""")
 s=repl(s,"const name=sample.pack;if(!sample.file||sourceBusy7","const name=sample.pack;if(sample.cloud||!sample.file||sourceBusy7")
 s=repl(s,'local7.push(...added);rebuild7();','local7.push(...added);rebuild7();if(vaultUser7)vaultReady7();')
 s=repl(s,"local7=local7.filter(x=>x.pack!==name);","local7=local7.filter(x=>x.pack!==name);if(vaultUser7)vaultReady7();")
 s=repl(s,"  yield new File(parts,name.split('/').pop())","  yield new File(parts,name.split(/[\\\\/]/).pop())")
 s=repl(s,"  try{await save7(added)}catch{save=false}","  try{await save7(added);if(navigator.storage?.persist)navigator.storage.persist().catch(()=>{})}catch{save=false}")
 s=repl(s,"(save?'':'Storage full. Tab only. ')","(save?'Saved in this browser. ':'Storage full. Tab only. ')")
 s=repl(s,"startPacks7();const readyLibrary7=library7();",(folder/'studio-vault.js').read_text()+"\nstartPacks7();const readyLibrary7=library7().then(vaultInit7);")
 s=repl(s,'</head>','<style>#vaultStrip7 [hidden], #mine7 #remove7[hidden]{display:none!important} #vaultStrip7 a:focus-visible{outline:2px solid #9ae8cd}</style>\n</head>')
 s=repl(s,'  isReady=true;paintUndo()',"  if(location.hash==='#saved-sounds')view('pSounds');\n  isReady=true;paintUndo()")
 return s
if __name__=='__main__':
 folder=Path(__file__).resolve().parent
 p=Path(sys.argv[1]);dest=Path(sys.argv[2])
 orig=p.read_text()
 if 'vaultStrip7' in orig:raise SystemExit('Already patched')
 text=patch(orig,folder)
 dest.write_text(text)
 print('Patched',len(text),'chars')
