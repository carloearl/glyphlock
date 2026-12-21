from pathlib import Path
import argparse, os, re, shutil, sys, time, json

NAMES = ["LUMEN", "CHEMICAL", "SMARTEQ", "VOXBOT", "LABYRINTH", "DOWNPOUR", "LIVE ROOM", "SPHERE", "VOYAGE", "CARVE", "MIDI Shredder", "DrumPod Lite"]

def patch_html(s):
    if 'id="cymaticsRack81"' in s:
        return s
    anchor = '<option>Other</option></select></label>'
    if s.count(anchor) != 1 or s.count('id="vendor7"') != 1:
        raise ValueError("Unrecognized UseDAW instrument panel; no changes made.")
    options = '<optgroup label="Cymatics">' + ''.join('<option>'+n+'</option>' for n in NAMES) + '</optgroup>'
    s = s.replace(anchor, options + anchor)
    rack = """<details id="cymaticsRack81" style="margin:12px 0;padding:12px;border:1px solid #354454;border-radius:10px"><summary>Cymatics · LUMEN &amp; native plugins</summary><p>Install and activate your products in LUMEN or Cymatics Hub, then scan the native host. The destinations above are shortcuts, not proof of installation. LUMEN's internal modules may not appear as separate VST3s. Use its native editor when available.</p><p>Instrument rendering requires a playable VST3 instrument; effects require an effect-capable engine. MIDI-only plugins and LUMEN-specific routing may require their native host. No vendor binaries are embedded in this page.</p></details>"""
    marker='<p id="guide7"></p>'
    if s.count(marker)!=1: raise ValueError("Missing guide; no changes made.")
    s=s.replace(marker,marker+rack)
    old="txt('niState74',ks.length?ks.map(p=>p.name).join(' · ')+' detected':'Kontakt VST3 was not found');"
    if old in s:
        s=s.replace(old,"txt('niState74',plugins.length?plugins.length+' installed VST3s detected':'No VST3 plugins found');")
    old="n===name||name==='kontakt'"
    if old in s:
        s=s.replace(old,"n===name||n==='cymatics'+name||n===name+'cymatics'||name==='kontakt'")
    return s

def bulk_patch(s):
    if 'id="cymaticsBulk81"' in s: return s
    if s.count('<button id="folder7">＋ Folder</button>') != 1 or 'async function bring7(files)' not in s or "startPacks7();const readyLibrary7=" not in s:
        return s
    ui="""<button id="cymaticsBulk81">Import full sample folder</button><input type="file" id="cymaticsFolder81" multiple webkitdirectory hidden><button id="cymaticsStop81" hidden>Stop after batch</button><span id="cymaticsProgress81" role="status" style="font-size:12px;color:#a8e8d8;flex-basis:100%"></span>"""
    s=s.replace('<button id="folder7">＋ Folder</button>','<button id="folder7">＋ Folder</button>'+ui)
    script=r"""
// Full extracted folders, bounded batches; existing content hashes prevent duplicates.
function startCymaticsBulk81(){
 const button=$('cymaticsBulk81'),input=$('cymaticsFolder81'),stop=$('cymaticsStop81'),status=$('cymaticsProgress81');
 let running=false,cancel=false;
 button.onclick=()=>{if(!running)input.click()};
 stop.onclick=()=>{cancel=true;stop.disabled=true;status.textContent='Stopping after current batch…'};
 input.onchange=async()=>{
  if(running||sourceBusy7){input.value='';return;}
  let all=Array.from(input.files),groups=new Map(),skipped=0,total=0,processed=0,added=0;
  input.value='';
  for(const f of all){
   if(!isAudio7(f.name)||f.size<32||f.size>150*1048576){skipped++;continue;}
   const parts=(f.webkitRelativePath||f.name).split('/'),pack=clean7(parts.length>2?parts[1]:parts[0],50)||'Cymatics';
   if(!groups.has(pack))groups.set(pack,[]);
   groups.get(pack).push(f);total++;
  }
  all=[];if(!total){status.textContent='No supported audio found. Extract ZIPs first.';return;}
  running=true;cancel=false;button.disabled=true;stop.hidden=false;stop.disabled=false;
  const folder=$('folder7'),files=$('files7');const oldFolder=folder.disabled,oldFiles=files.disabled;folder.disabled=files.disabled=true;
  try{
   for(const [pack,entries] of groups){
    let batch=[],bytes=0;
    const flush=async()=>{
     if(!batch.length||cancel)return;
     $('packname7').value=pack;
     const before=local7.length;
     await bring7(batch);
     const delta=Math.max(0,local7.length-before);added+=delta;processed+=batch.length;
     status.textContent=processed+' / '+total+' checked · '+added+' new sounds · '+skipped+' non-audio or oversized files skipped.';
     batch=[];bytes=0;
     if($('importStatus7').textContent.includes('Storage full')){cancel=true;throw Error('Device storage full. Save available browser imports, then resume with smaller folders.');}
     await new Promise(resolve=>setTimeout(resolve,0));
    };
    for(const f of entries){
     if(cancel)break;
     if(batch.length>=250||bytes+f.size>256*1048576)await flush();
     if(cancel)break;
     batch.push(f);bytes+=f.size;
    }
    if(!cancel)await flush();
    if(cancel)break;
   }
   status.textContent=(cancel?'Paused. ':'Complete. ')+processed+' / '+total+' checked · '+added+' added · '+skipped+' skipped. '+(typeof vaultUser7!=='undefined'&&vaultUser7?'Use Save browser imports for the private cloud copy.':'Sign in to the web studio to save browser imports.');
  }catch(e){status.textContent=(e.message||'Import interrupted')+' '+added+' added; original files unchanged.'}
  finally{sourceBusy7=false;running=false;button.disabled=false;stop.hidden=true;folder.disabled=oldFolder;files.disabled=oldFiles;}
 };
}
startCymaticsBulk81();
"""
    # Run after existing initialization, without replacing the original importer.
    end='</script>'
    i=s.rfind(end,0,s.rfind('<script src=') if '<script src=' in s else len(s))
    if i<0: return s
    s=s[:i]+script+s[i:]
    return s

def desktop():
    if os.name!="nt":raise ValueError("Run this updater on your Windows PC.")
    root=Path(os.environ["LOCALAPPDATA"])/"GlyphLock"
    candidates=sorted(root.glob("UseDAW-7.5*"),key=lambda p:p.name,reverse=True)
    valid=[p for p in candidates if (p/"resources/Studio/index.html").is_file() and (p/"UseDAW.exe").is_file()]
    if len(valid)!=1:
        raise ValueError("Expected one UseDAW 7.5 installation. Found "+str(len(valid))+". Run with --html pointing to your exact installed index.html.")
    return valid[0]/"resources/Studio/index.html"

def apply(p):
    p=Path(p).resolve()
    original=p.read_text(encoding="utf-8")
    updated=bulk_patch(patch_html(original))
    if updated==original:return False
    backup=p.with_name(p.name+".before-cymatics-"+time.strftime("%Y%m%d-%H%M%S")+".bak")
    shutil.copy2(p,backup)
    temp=p.with_name(p.name+".cymatics.tmp")
    temp.write_text(updated,encoding="utf-8")
    os.replace(temp,p)
    print("Backup:",backup)
    return True

def inventory():
    roots=[]
    for key in ("CommonProgramFiles","CommonProgramW6432"):
        if os.environ.get(key):roots.append(Path(os.environ[key])/"VST3")
    if os.environ.get("LOCALAPPDATA"):
        roots.append(Path(os.environ["LOCALAPPDATA"])/"Programs/Common/VST3")
    names=set()
    for root in set(roots):
        if root.is_dir():
            for base,dirs,files in os.walk(root,followlinks=False):
                for n in dirs+files:
                    if n.lower().endswith(".vst3"):names.add(n)
                dirs[:]=[d for d in dirs if not d.lower().endswith(".vst3")]
    print("\nDetected VST3 files/bundles (not activation verification):")
    for n in sorted(names,key=str.lower):print("  "+n)
    print("\nCymatics targets:")
    normalized=lambda n:re.sub(r"[^a-z0-9]","",n.lower().removesuffix(".vst3"))
    for n in NAMES:
        print("  "+n+": "+("detected" if any(normalized(n) in normalized(x) for x in names) else "not individually detected"))
    print("\nOpen UseDAW, select VST & MIDI, scan VST3, choose LUMEN if detected.")
    print("Use Cymatics Hub for sample downloads; extract and import full sample folders.")
    print("A plugin listed in a scan is not necessarily licensed, activated, or renderable.")

if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--html",type=Path)
    parser.add_argument("--web",action="store_true")
    args=parser.parse_args()
    try:
        path=args.html or desktop()
        print("Updated" if apply(path) else "Already updated",path)
        if not args.web:inventory()
    except (OSError,ValueError) as e:
        print("STOP:",e,file=sys.stderr);sys.exit(1)
