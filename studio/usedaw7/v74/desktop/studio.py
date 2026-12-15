"""Serve the local editor on loopback. Allow explicitly paired HTTPS origins on local-only AI routes.
Voice inference runs in local subprocesses to isolate the native runtimes."""
from pathlib import Path
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
import native_ni
import json,os,secrets,sys,threading,subprocess,time,urllib.request as net,urllib.parse as up,urllib.error,webbrowser
import native, pairing, packstore
BASE=Path(__file__).resolve().parent
TOKEN=secrets.token_hex(24)
ACE='http://127.0.0.1:8001'
jobs=threading.BoundedSemaphore(1)
def ready_tone():
    if not all((BASE/'models/tone'/f).is_file() for f in ['converter.onnx','ref_encoder.onnx']):return False
    if os.name=='nt':
        import ctypes
        try:
            for dll in ('msvcp140.dll','msvcp140_1.dll'):ctypes.WinDLL(dll)
        except OSError:return False
    return True

class Direct(net.HTTPRedirectHandler):
    def redirect_request(self,*a,**kw):return None
opener=net.build_opener(Direct,net.ProxyHandler({}))
def request(url,data=None,key=None,timeout=35,audio=False):
    head={'Content-Type':'application/json'}
    if key:head['Authorization']=key
    req=net.Request(url,None if data is None else json.dumps(data).encode(),headers=head)
    with opener.open(req,timeout=timeout) as res:
        n=(130 if audio else 4)*1024**2
        buf=res.read(n+1)
        if len(buf)>n:raise ValueError('Response too large. Choose a shorter song.')
        if audio:return buf
        result=json.loads(buf)
        if not isinstance(result,dict):raise ValueError('Unexpected model response')
        return result
def local_api_ready():
    try:
        k=os.environ.get('ACESTEP_API_KEY','')
        r=request(ACE+'/health',key='Bearer '+k if k else None,timeout=1.3)
        return r.get('status') in ('ok','healthy','ready') or r.get('code')==200 or r.get('data',{}).get('status')=='ok'
    except Exception:return False
def song(d):
    lyrics=str(d.get('lyrics','')).strip() or '[Instrumental]'
    prompt=str(d['brief']).strip()
    if len(prompt)>1800 or len(lyrics)>6000:raise ValueError('Shorten the prompt or lyrics.')
    bpm=max(50,min(230,int(d['bpm'])))
    seconds=max(10,min(240,int(d['seconds'])))
    if d.get('engine')=='fal':
        if d.get('allowCharge') is not True:raise ValueError('Approve this paid render first.')
        key=os.environ.get('FAL_KEY','')
        if not key:raise ValueError('FAL_KEY is missing. Choose a local mode.')
        r=request('https://fal.run/fal-ai/ace-step',{'tags':f'{bpm} BPM, {prompt}','duration':seconds,'lyrics':lyrics if lyrics!='[Instrumental]' else ''},'Key '+key,timeout=900)
        url=r['audio']['url']
        dest=up.urlsplit(url)
        if dest.scheme!='https' or not any(dest.hostname==a or dest.hostname.endswith('.'+a) for a in ['fal.media','fal.ai','fal-cdn.com']):
            raise ValueError('Unexpected audio provider. Check your fal account for the result.')
        return request(url,audio=True,timeout=120)
    if not local_api_ready():raise ValueError('Start ACE-Step on 127.0.0.1 port 8001 or choose Studio composer.')
    key=os.environ.get('ACESTEP_API_KEY','')
    auth=('Bearer '+key) if key else None
    r=request(ACE+'/release_task',{'prompt':prompt,'lyrics':lyrics,'bpm':bpm,'audio_duration':seconds,
             'batch_size':1,'audio_format':'wav','inference_steps':8,'thinking':False,'vocal_language':'en'},auth)
    task=r['data']['task_id']
    deadline=time.monotonic()+1800
    while time.monotonic()<deadline:
        time.sleep(2)
        items=request(ACE+'/query_result',{'task_id_list':[task]},auth)['data']
        if not items:continue
        row=items[0]
        if int(row['status'])==2:raise ValueError('ACE-Step failed. See its server window for details.')
        if int(row['status'])!=1:continue
        data=row['result']
        if isinstance(data,str):data=json.loads(data)
        path=data[0]['file']
        if not path.startswith('/v1/audio?'):raise ValueError('ACE-Step must return its local audio download URL.')
        return request(ACE+path,key=auth,audio=True,timeout=120)
    raise ValueError('ACE-Step render timeout. Check the local queue before retrying.')
def voice_job(raw):
    env=os.environ.copy()
    for key in ['FAL_KEY','ACESTEP_API_KEY']:env.pop(key,None)
    p=subprocess.run([sys.executable,str(BASE/'worker.py')],cwd=BASE,input=raw,capture_output=True,env=env,timeout=600)
    if p.returncode or not p.stdout.startswith(b'RIFF'):
        diagnostic=p.stderr.decode(errors='replace').strip().splitlines()
        print('Voice process returned',p.returncode,diagnostic[-1][:150] if diagnostic else '')
        if diagnostic and diagnostic[-1].startswith('ValueError:'):raise ValueError(diagnostic[-1][12:200])
        raise ValueError('Local voice inference failed. Check model files and runtime in the launcher window.')
    return p.stdout
import hashlib
PACKS={'/reel-voltage1.json': 'd63bfc46af22a27dfde61698688dca9f900534860ec6bc5ebedd32d7e2889545', '/reel-voltage2.json': '10712e169be0251b53cd0f05b3c1c7c37fec1108beaf2806c4a15177d8546986'}
pack_lock=threading.Lock()
def local_reel(path):
    with pack_lock:
        p=BASE/path[1:]
        if p.exists():
            buf=p.read_bytes()
            if hashlib.sha256(buf).hexdigest()==PACKS[path]:return buf
        with net.urlopen('https://glyph-lock-use-daw-studio-5ccb672e.base44.app'+path,timeout=50) as response:
            buf=response.read(3400000)
        if hashlib.sha256(buf).hexdigest()!=PACKS[path]:raise ValueError('Invalid sound pack.')
        try:
            tmp=p.with_suffix('.download')
            tmp.write_bytes(buf)
            tmp.replace(p)
        except OSError:pass
        return buf
def preload():
    for path in PACKS:
        try:local_reel(path)
        except Exception:print('Connect to the internet to finish downloading Low Voltage.',flush=True)
class Studio(BaseHTTPRequestHandler):
    do_OPTIONS=pairing.preflight
    def reply(self,buf,kind='application/json',code=200):
        if isinstance(buf,dict):buf=json.dumps(buf).encode()
        self.send_response(code)
        pairing.cors(self)
        for k,v in [('Content-Type',kind),('Content-Length',str(len(buf))),('Cache-Control','no-store'),('X-Frame-Options','DENY'),('X-Content-Type-Options','nosniff'),('Referrer-Policy','no-referrer')]:self.send_header(k,v)
        self.end_headers();self.wfile.write(buf)
    def good(self):
        return self.headers.get('Host')==self.server.addr
    def do_GET(self):
        if not self.good():return self.send_error(403)
        if self.path.startswith('/api/packs/'):return packstore.handle(self,TOKEN)
        if not pairing.local(self) and not pairing.authorized(self):return self.reply({'error':'Pair this PC again.'},code=403)
        static={'/voice-74.wasm':'application/wasm','/studio-singer74.js':'text/javascript; charset=utf-8','/voice-credits.txt':'text/plain; charset=utf-8'}
        if self.path in static and pairing.local(self):
            return self.reply((BASE/self.path[1:]).read_bytes(),static[self.path])
        if self.path in PACKS:
            try:return self.reply(local_reel(self.path))
            except Exception:return self.send_error(503)
        if self.path in ('/credits.html', '/reel-voltage0.json', '/reel-voltage1.json', '/reel-voltage2.json', '/potion-2m.json', '/reel-air.json', '/reel-brass.json', '/reel-breaks.json', '/reel-dusk.json', '/reel-nylon.json', '/reel-strings.json', '/reel-neon.json') and pairing.local(self):
            data=(BASE/self.path[1:]).read_bytes()
            return self.reply(data,'text/html; charset=utf-8' if self.path.endswith('.html') else 'application/json')
        if self.path in ('/','/index.html'):
            return self.reply((BASE/'index.html').read_bytes().replace(b'__USEDAW_TOKEN__',TOKEN.encode()).replace(b'__PAIR_PIN__',pairing.PIN.encode()),'text/html; charset=utf-8')
        if self.path in ('/api/job','/api/master'):
            if not pairing.authorized(self) and self.headers.get('X-UseDAW')!=TOKEN:return self.send_error(403)
            if not pairing.local(self) and not native.owned_by(self.headers['X-UseDAW']):
                if self.path=='/api/job':return self.reply({'stage':'idle'})
                return self.send_error(404)
            if self.path=='/api/job':return self.reply(native.state())
            with native.guard:
                active=native.current
                if not active or not active.song or self.headers.get('X-Job')!=active.id:return self.send_error(404)
            return self.reply(active.song,'audio/wav')
        if self.path=='/api/prep':return self.reply(native.prep.copy())
        if self.path=='/api/status':
            return self.reply({'instrument74':True,'access74':bool(native_ni.find_ni('access')),'standalone74':bool(native_ni.find_ni('kontakt')),'native':native.status(),'speech':(BASE/'models/pocket/lm_main.int8.onnx').is_file(),'tone':ready_tone(),'ace':pairing.local(self) and local_api_ready(),'fal':pairing.local(self) and bool(os.environ.get('FAL_KEY'))})
        self.send_error(404)
    def do_POST(self):
        if not self.good():return self.send_error(403)
        if self.path.startswith('/api/packs/'):return packstore.handle(self,TOKEN)
        local_auth=self.headers.get('Origin')=='http://'+self.server.addr and self.headers.get('X-UseDAW')==TOKEN
        if self.path=='/api/native-app':
            if not local_auth:return self.send_error(403)
            try:
                n=int(self.headers.get('Content-Length','0'))
                if not 0<n<=80 or self.headers.get('Transfer-Encoding'):raise ValueError
                return self.reply(native_ni.launch(json.loads(self.rfile.read(n))))
            except (OSError,TypeError,ValueError):return self.reply({'error':'Open Native Access from Windows.'},code=400)
        if self.path=='/api/instrument':
            if not local_auth and not (self.headers.get('Origin')=='https://glyph-lock-use-daw-studio-5ccb672e.base44.app' and pairing.authorized(self)):
                return self.reply({'error':'Pair the installed Windows app to use Kontakt.'},code=403)
            if not jobs.acquire(blocking=False):return self.reply({'error':'Another render is running.'},code=409)
            try:
                import instrument
                n=int(self.headers.get('Content-Length','0'))
                if not 0<n<=131072:raise ValueError('Invalid request length.')
                request=json.loads(self.rfile.read(n))
                instrument.validate(request)
                if not local_auth and request['mode']=='render' and not native_ni.consent():
                    return self.reply({'error':'The local render was declined.'},code=403)
                v=instrument.run(request)
                return self.reply(v,'audio/wav' if isinstance(v,bytes) else 'application/json')
            except ValueError as e:return self.reply({'error':str(e)[:180]},code=400)
            except Exception:return self.reply({'error':'Could not use this plug-in. Try a different instrument.'},code=500)
            finally:jobs.release()
        if self.path=='/api/pair':return pairing.connect(self)
        if not (self.headers.get('Origin')=='http://'+self.server.addr and self.headers.get('X-UseDAW')==TOKEN) and not pairing.authorized(self):
            return self.reply({'error':'Pair this PC again.'},code=403)
        if self.path=='/api/unpair':return pairing.forget(self)
        if self.path in ('/api/render','/api/cancel'):
            try:
                n=int(self.headers.get('Content-Length',0))
                if not 1<=n<=65536:raise ValueError('Request was too large.')
                req=json.loads(self.rfile.read(n))
                if not isinstance(req,dict):raise ValueError('Invalid song.')
                if self.path=='/api/cancel':
                    if not pairing.local(self) and not native.owned_by(self.headers['X-UseDAW']):return self.send_error(403)
                    native.cancel(req.get('job'));return self.reply({'ok':True})
                return self.reply(native.start(req,jobs,self.headers.get("X-UseDAW")))
            except (ValueError,TypeError,KeyError) as e:return self.reply({'error':str(e)[:160]},code=400)
        if self.path not in ('/api/song','/api/voice'):return self.send_error(404)
        if not jobs.acquire(blocking=False):return self.reply({'error':'A model is already rendering.'},code=409)
        try:
            n=int(self.headers.get('Content-Length',0))
            if n<1 or n>18*1024**2:raise ValueError('Check file length. Maximum voice take is four minutes.')
            raw=self.rfile.read(n)
            if self.path=='/api/song':data=song(json.loads(raw))
            else:data=voice_job(raw)
            self.reply(data,'audio/wav' if data[:4]==b'RIFF' else 'application/octet-stream')
        except ValueError as e:self.reply({'error':str(e)[:200]},code=400)
        except urllib.error.HTTPError as e:self.reply({'error':'Model service HTTP '+str(e.code)+'. Check its key, access, and server log.'},code=502)
        except Exception as e:self.reply({'error':'Model could not finish. '+type(e).__name__},code=500)
        finally:jobs.release()
if __name__=='__main__':
    port=int(os.getenv('USEDAW_PORT','8794'))
    try:server=ThreadingHTTPServer(('127.0.0.1',port),Studio)
    except OSError:server=ThreadingHTTPServer(('127.0.0.1',0),Studio)
    server.addr='127.0.0.1:'+str(server.server_port)
    try:server.vault=packstore.start('--offline' not in sys.argv)
    except OSError:print('Check access to your Music folder. The disk library could not start.')
    if '--offline' not in sys.argv:threading.Thread(target=preload,daemon=True).start()
    url='http://'+server.addr+'/'
    print('UseDAW Studio 7.4    '+url+'\nKeep this window open. Ctrl+C closes the server.',flush=True)
    print('GlyphLock pairing code (private, expires on restart): '+str(server.server_port)+'-'+pairing.PIN,flush=True)
    if not ready_tone():print('Voice conversion can use the browser models. First use needs an internet connection.')
    if sys.stdout and hasattr(sys.stdout,'reconfigure'):sys.stdout.reconfigure(errors='replace')
    if '--prepare' in sys.argv:native.prepare(jobs)
    if '--no-browser' not in sys.argv:webbrowser.open(url)
    try:server.serve_forever()
    except KeyboardInterrupt:native.cancel(native.state().get("job"))
