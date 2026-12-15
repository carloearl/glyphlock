"""UseDAW loopback-only instrument host. Never accept a path or binary from a page."""
import hashlib,io,json,math,os,subprocess,sys,tempfile,wave
from pathlib import Path
def roots():
    if os.name=='nt':
        return [Path(os.environ.get('CommonProgramFiles',r'C:\Program Files\Common Files'))/'VST3',
                Path(os.environ.get('LOCALAPPDATA',str(Path.home())))/'Programs/Common/VST3']
    return [Path.home()/'.vst3',Path('/usr/lib/vst3'),Path('/usr/local/lib/vst3')]
def available():
    results={}
    for root in roots():
        if not root.is_dir():continue
        root=root.resolve()
        for parent,dirs,files in os.walk(root,followlinks=False):
            for name in dirs+files:
                if not name.lower().endswith('.vst3'):continue
                item=Path(parent)/name
                try:real=item.resolve(strict=True)
                except (ValueError,RuntimeError,OSError):continue
                if not real.is_relative_to(root) or real.suffix.lower()!='.vst3':continue
                k=hashlib.sha256(str(real).encode()).hexdigest()[:24]
                results[k]=str(real)
            dirs[:]=[d for d in dirs if not d.lower().endswith('.vst3')]
    return results
def validate(q):
    if not isinstance(q,dict) or q.get('mode') not in ('scan','render'):raise ValueError('Unknown operation.')
    if q['mode']=='scan':return
    for field in ('editor','remember'):
        if field in q and type(q[field])!=bool:raise ValueError('Invalid editor setting.')
    if not isinstance(q.get('id'),str) or len(q['id'])!=24:raise ValueError('Select an installed instrument.')
    events=q.get('events')
    if not isinstance(events,list) or not 1<=len(events)<=1024:raise ValueError('Choose a phrase with 1–1024 notes.')
    def number(v,a,b):return type(v) in (float,int) and math.isfinite(v) and a<=v<=b
    if not number(q.get('seconds'),.2,70):raise ValueError('Choose a shorter phrase.')
    for ev in events:
        if not isinstance(ev,list) or len(ev)!=4 or not all(number(v,a,b) for v,a,b in zip(ev,[0,1,0,.005],[127,127,70,70])) or ev[2]+ev[3]>q['seconds']+.001:
            raise ValueError('Invalid MIDI note.')
def run(q):
    validate(q);choices=available()
    if q['mode']=='scan':return {'plugins':[{'id':k,'name':Path(v).stem}for k,v in sorted(choices.items(),key=lambda x:x[1].lower())]}
    if q['id'] not in choices:raise ValueError('Instrument no longer found. Rescan.')
    with tempfile.TemporaryDirectory(prefix='usedaw-instrument-')as tmp:
        wav=Path(tmp)/'print.wav'
        try:
            runtime=Path(sys.executable)
            if os.name=='nt' and runtime.name.lower()=='pythonw.exe':runtime=runtime.with_name('python.exe')
            r=subprocess.run([str(runtime),'-B',str(Path(__file__).resolve()),str(wav)],input=json.dumps(q).encode(),timeout=900,creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0),stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        except subprocess.TimeoutExpired:raise ValueError('Editor timeout. Choose a sound and close the editor within 15 minutes.')
        if r.returncode or not wav.is_file():
            reason=wav.with_suffix('.txt')
            raise ValueError(reason.read_text('utf-8')[:180] if reason.is_file() else 'The plug-in stopped. Try another VST3 or export the MIDI phrase.')
        return wav.read_bytes()
def print_audio(q,dest):
    validate(q)
    path=available().get(q['id'])
    if not path:raise ValueError('Instrument not installed.')
    try:
        import numpy as np
        import pedalboard as pb
    except ImportError:raise ValueError('The VST3 runtime is missing. Run INSTALL-AI.cmd from the new folder.')
    plug=pb.load_plugin(path)
    if not plug.is_instrument:raise ValueError('This is an effect. Choose a VST3 instrument.')
    # Store the instrument's own preset bytes locally. No preset data crosses the bridge.
    state=(Path(os.environ['LOCALAPPDATA']) if os.environ.get('LOCALAPPDATA') else Path.home()/'.local/share')/'GlyphLock/UseDAW/Patches'/(q['id']+'.bin')
    if q.get('remember') and state.is_file() and 0<state.stat().st_size<=64*1024*1024:
        try:plug.raw_state=state.read_bytes()
        except Exception:
            if not q.get('editor',True):raise ValueError('Reopen the editor to choose a compatible patch.')
    if q.get('editor') is not False:
        plug.show_editor()
    msgs=[]
    for k,v,t,d in q['events']:
        msgs.extend([(bytes([0x90,int(k),int(v)]),float(t)),(bytes([0x80,int(k),0]),float(t+d))])
    msgs.sort(key=lambda a:(a[1],a[0][0]))
    sr=48000
    def synth(channels):
        return plug(msgs,sample_rate=sr,duration=float(q['seconds']),num_channels=channels,buffer_size=512)
    try:x=synth(2)
    except ValueError as e:
        import re
        m=re.search(r'and (\d+) output channels?',str(e))
        if not m:raise
        channels=int(m.group(1))
        if channels==2 or not 1<=channels<=64 or channels*q['seconds']*sr>40_000_000:raise ValueError('Choose the stereo output in Kontakt, or shorten the phrase.')
        x=synth(channels)
    if x.ndim==1:x=x.reshape(1,-1)
    if x.shape[0]==1:x=np.repeat(x,2,axis=0)
    elif x.shape[0]>2:
        # Preserve separate left/right channels for automatically routed instrument outputs.
        x=np.stack((x[::2].sum(axis=0),x[1::2].sum(axis=0)))
    if not np.isfinite(x).all() or np.max(np.abs(x))<.00008:raise ValueError('Instrument is silent. Open the editor and load a playable preset or a Kontakt instrument.')
    if q.get('remember') and q.get('editor',True):
        try:
            snapshot=plug.raw_state
            if snapshot and len(snapshot)<=64*1024*1024:
                state.parent.mkdir(parents=True,exist_ok=True)
                with tempfile.NamedTemporaryFile(dir=state.parent,delete=False) as f:f.write(snapshot)
                os.replace(f.name,state)
        except (RuntimeError,ValueError,OSError,AttributeError):pass
    x*=min(1,.948/np.max(np.abs(x)));x[:,-480:]*=np.linspace(1,0,480)
    with wave.open(str(dest),'wb')as w:
        w.setparams((2,2,sr,x.shape[1],'NONE','not compressed'))
        w.writeframes((x.T*32767).astype('<i2').tobytes())
if __name__=='__main__':
    dest=Path(sys.argv[1])
    try:print_audio(json.load(sys.stdin),dest)
    except Exception as e:
        dest.with_suffix('.txt').write_text(str(e) if type(e)==ValueError else 'This instrument did not load. Check its license and preset in its own app. Use MIDI export for legacy instruments.','utf-8')
        sys.exit(1)
