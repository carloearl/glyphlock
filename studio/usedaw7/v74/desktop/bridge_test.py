"""Integration test for the Windows host using only a temporary user directory."""
from pathlib import Path
import subprocess,os,re,sys,time,json,urllib.request as H,urllib.error,io,wave,shutil,tempfile,uuid
base='http://127.0.0.1:8796'
prod='https://glyph-lock-use-daw-studio-5ccb672e.base44.app'
http=H.build_opener(H.ProxyHandler({}))
def call(path,origin=None,token=None,q=None,code=200):
 h={}
 if origin:h['Origin']=origin
 if token:h['X-UseDAW']=token
 if q is not None:h['Content-Type']='application/json'
 try:
  with http.open(H.Request(base+path,headers=h,data=json.dumps(q).encode() if q is not None else None),timeout=120) as r:
   assert r.status==code;return r.read()
 except urllib.error.HTTPError as e:
  assert e.code==code,(path,e.code)
with tempfile.TemporaryDirectory() as home:
 plug=Path(home)/'.vst3'
 if Path('../vocals/qa/.vst3').exists():shutil.copytree('../vocals/qa/.vst3',plug)
 proc=subprocess.Popen([sys.executable,'-B','desktop.pyw','--no-browser'],cwd=Path('unpacked').resolve(),env={**os.environ,'HOME':home})
 try:
  for _ in range(80):
   try:
    if call('/desktop/version')==b'UseDAW Studio desktop 7.4':break
   except OSError:time.sleep(.1)
  start=call('/').decode()
  pin=re.search(r"const localPin=desktop\?location.port\+'-([a-f0-9]+)'",start).group(1)
  token=re.search(r"window:key,closed,token:'([a-f0-9]+)'",start).group(1)
  op='/api/instrument';scan={'mode':'scan'}
  call(op,prod,None,scan,403)
  call(op,prod,token,scan,403)
  call(op,base,'bad',scan,403)
  call('/api/native-app',base,token,{'name':'other'},400)
  call('/api/pair','https://unrelated.invalid',pin,{},403)
  pair=json.loads(call('/api/pair',prod,pin,{}))['session']
  assert json.loads(call('/api/status',prod,pair))['instrument74']
  call('/api/native-app',prod,pair,{'name':'access'},403)
  plugins=json.loads(call(op,prod,pair,scan))['plugins']
  assert plugins==json.loads(call(op,base,token,scan))['plugins']
  call(op,base,token,{'mode':'render','id':'../test'},400)
  print('Invalid locations, anonymous scans, unauthenticated requests and remote launching rejected. Paired and local scans agree.',flush=True)
  if plugins and sys.platform!='win32':
   pick=next(v for v in plugins if v['name']=='Nekobi')
   q={'mode':'render','id':pick['id'],'seconds':2,'events':[[43,114,0,.4],[46,105,.5,.25],[41,111,1,.7]],'editor':False,'remember':True}
   call(op,prod,pair,q,403)
   b=call(op,base,token,q)
   with wave.open(io.BytesIO(b))as w:assert w.getnchannels()==2 and w.getframerate()==48000 and w.getnframes()==96000 and any(w.readframes(96000))
   print('Local VST3 returned stereo 48kHz audio. Paired render refused without Windows confirmation.',flush=True)
  call('/api/unpair',prod,pair,{})
  call(op,prod,pair,scan,403)
  print('Disconnected client denied.')
 finally:proc.terminate();proc.wait(4)
