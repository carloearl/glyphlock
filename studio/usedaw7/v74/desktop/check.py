import os,sys,zipfile,io,time,subprocess,hashlib,threading,json,urllib.request,urllib.error,uuid,re
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import soundfile as sf
app=Path("unpacked").absolute()
src=Path('/tmp/us7work/UseDAW-7.2/Studio')
for f in app.rglob('*'):
 if f.is_file() and '$PLUGINSDIR' not in f.parts and f.name not in ('Read-Me.txt','Uninstall.exe'):
  assert f.read_bytes()==(src/f.relative_to(app)).read_bytes(),f.name
print('Extracted application, components, audio and MIDI match the intended source.')
assert (app/'runtime/pythonw.exe').read_bytes()[:2]==b'MZ'
assert (app/'runtime/Lib/site-packages/pedalboard').is_dir()
site='http://127.0.0.1:8796'
op=urllib.request.build_opener(urllib.request.ProxyHandler({}))
def get(path,headers={},data=None):
 with op.open(urllib.request.Request(site+path,data=data,headers=headers),timeout=8)as r:return r.read()
def check_audio(f):
 path='/api/packs/built/'+f.stem
 buf=get(path,h)
 assert buf==f.read_bytes()
 if f.suffix=='.ogg':
  a,sr=sf.read(io.BytesIO(buf),dtype='float32')
  assert sr>0 and len(a)>0 and a.max()>0,f
 return f.suffix
for attempt in [1,2]:
 home=Path('clean-profile').absolute();home.mkdir(exist_ok=True)
 proc=subprocess.Popen([sys.executable,'-B','desktop.pyw','--no-browser'],cwd=app,env={**os.environ,'HOME':str(home)})
 try:
  for _ in range(90):
   try:
    if get('/desktop/version')==b'UseDAW Studio desktop 7.4':break
   except OSError:time.sleep(.1)
  page=get('/').decode()
  assert '1,316' in page or 'stats72' in page
  assert "if(location.hash==='#sounds')view('pSounds')" in page
  token=re.search(r"window:key,closed,token:'([a-f0-9]+)'",page).group(1)
  h={'X-UseDAW':token,'Origin':site}
  def window(closed):return json.loads(get('/desktop/window',{'Origin':site},json.dumps(dict(window=wid,closed=closed,token=token)).encode()))['ok']
  wid=str(uuid.uuid4());assert window(False)
  assert not json.loads(get('/api/packs/status',h))['busy']
  sample=next((app/'Personal').glob('*.ogg'))
  try:get('/api/packs/built/'+sample.stem);raise AssertionError
  except urllib.error.HTTPError as e:assert e.code==403
  if attempt==1:
   with ThreadPoolExecutor(4) as pool:out=list(pool.map(check_audio,(app/'Personal').iterdir()))
   print('Loaded and decoded',out.count('.ogg'),'OGGs and read',out.count('.mid'),'MIDI files. Guest access denied.')
   assert out.count('.ogg')==1316 and out.count('.mid')==209
   assert len(json.loads(re.search(r'id="bankData">(.*?)</script>',page).group(1)))<=228
  else:assert check_audio(sample)=='.ogg'
  assert window(True)
  if attempt==1:assert proc.wait(22)==0
  print('Session',attempt,'passed.')
 finally:
  if proc.poll() is None:proc.terminate();proc.wait(3)
