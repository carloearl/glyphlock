"""Exercise a fresh local host twice without touching the user's Music folder."""
from pathlib import Path
import io, json, os, re, secrets, subprocess, sys, tempfile, time, wave, urllib.request, urllib.error
base=Path(sys.argv[1]).resolve()
fixture=sys.argv[2:]==['--fixture']
origin='http://127.0.0.1:8797'
net=urllib.request.build_opener(urllib.request.ProxyHandler({}))
def request(path,headers=None,body=None,code=200):
    try:
        res=net.open(urllib.request.Request(origin+path,data=body,headers=headers or {}),timeout=8)
    except urllib.error.HTTPError as e:res=e
    with res:
        assert res.status==code,(path,res.status)
        return res.read()
with io.BytesIO() as f:
    with wave.open(f,'wb') as w:
        w.setparams((1,2,44100,0,'NONE','NONE'))
        w.writeframes(b'\x00\x3a\x00\xb1'*4096)
    clip=f.getvalue()
with tempfile.TemporaryDirectory() as tmp:
    env=dict(os.environ,HOME=tmp,USERPROFILE=tmp)
    for cycle in range(2):
        start=[sys.executable,'-u','-B',str(base/'engine.py')]
        p=subprocess.Popen(start,cwd=base,env=env,stdin=subprocess.PIPE,stdout=subprocess.PIPE)
        try:
            key=secrets.token_hex(32)
            p.stdin.write((key+'\n').encode())
            p.stdin.flush()
            assert p.stdout.readline().strip()==b'READY 7.5'
            request('/',code=403)
            window={'X-Studio-Window':key}
            html=request('/',window)
            assert b'UseDAW Studio 7.5' in html and b'__USEDAW_TOKEN__' not in html
            token=re.search(rb"'X-UseDAW':'([0-9a-f]{48})'",html).group(1).decode()
            assert request('/voice-74.wasm',window)[:4]==b'\x00asm'
            api={'Origin':origin,'X-UseDAW':token}
            assert json.loads(request('/api/status',api))['instrument74']
            request('/api/job',code=403)
            request('/api/status',{'Origin':'https://example.org'},code=403)
            if cycle:
                request('/',{'X-Studio-Window':previous},code=403)
                request('/api/job',old,code=403)
            else:
                dup=subprocess.run(start,cwd=base,env=env,input=(key+'\n').encode(),capture_output=True,timeout=8)
                assert dup.returncode==3 and b'PORT_BUSY' in dup.stdout
            if fixture:
                previous,old=key,api
                continue
            request('/api/packs/list',code=403)
            request('/api/packs/list',{**api,'Origin':'https://example.org'},code=403)
            sample=next((base/'Personal').glob('*.ogg'))
            assert request('/api/packs/built/'+sample.stem,api)==sample.read_bytes()
            if not cycle:
                for _ in range(2):
                    request('/api/packs/import',{**api,'X-File':'session-take.wav','X-Label':'Sessions'},clip)
            else:
                request('/api/packs/list',old,code=403)
            for _ in range(50):
                items=json.loads(request('/api/packs/list',api))['items']
                if items:break
                time.sleep(.1)
            assert len(items)==1,len(items)
            assert request('/api/packs/audio/'+items[0]['id'],api)==clip
            print('PASS launch',cycle+1,'authenticated audio, isolated imports, duplicate prevention')
            old,previous=api,key
        finally:
            p.stdin.close()
            assert p.wait(timeout=7)==0
print('PASS host restart, key rotation and port ownership' if fixture else
      'PASS restart, persisted WAV bytes, key rotation and port ownership')
