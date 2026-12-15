"""Run against a patched studio from the standalone app root with Python Playwright and Chromium.
All HTTP requests are intercepted in an isolated context. No Base44 account or private files are used.
"""
from pathlib import Path
from urllib.parse import urlparse,parse_qs
from playwright.sync_api import sync_playwright,expect
import os,re,hashlib,json,zipfile,io,wave,math,struct
src=Path('public')
def wav():
 b=io.BytesIO()
 with wave.open(b,'wb') as w:
  w.setnchannels(1);w.setsampwidth(2);w.setframerate(44100)
  w.writeframes(b''.join(struct.pack('<h',int(2500*math.sin(i/16))) for i in range(16000)))
 return b.getvalue()
infile=src/'usedaw-studio.html'
files=[]
data={}
def make_library():
 audio=wav()
 for part in range(187):
  count=7 if part<133 else 6
  tracks=[]
  buf=io.BytesIO()
  with zipfile.ZipFile(buf,'w',zipfile.ZIP_DEFLATED) as z:
   for index in range(count):
    uid=part*7+index
    sound=audio[:-4]+struct.pack('<I',uid)
    tracks.append({'name':f'Test {uid} Kick','seconds':16000/44100,'index':index,
                   'id':'private-'+hashlib.sha256(sound).hexdigest()})
    z.writestr(f'{index}.wav',sound)
  blob=buf.getvalue()
  uri=f'mp/private/test/{part}'
  data[uri]=blob
  files.append({'id':str(part),'part':str(part),'owner_id':'isolated-user',
                'file_uri':uri,'pack':f'Test pack {part%9}','tracks':tracks,
                'digest':hashlib.sha256(blob).hexdigest(),'sample_count':len(tracks)})
make_library()
testrow=files[0]
sample=testrow['tracks'][0]
assert sum(row['sample_count'] for row in files)==1255
def check(p,n):
 b=p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"),args=['--mute-audio'])
 pg=b.new_context(viewport={'width':1440,'height':945}).new_page()
 issues=[];signed=[];pages=[];fixture='http://127.0.0.1:8177/'
 def mock(r):
  req=r.request; u=urlparse(req.url); path=u.path; q=parse_qs(u.query)
  if u.netloc!='127.0.0.1:8177':return r.abort()
  if path=='/usedaw-studio.html':return r.fulfill(path=infile,content_type='text/html')
  if path=='/studio-account-v1.js':return r.fulfill(path=src/'studio-account-v1.js',content_type='text/javascript')
  if path.endswith('.json') and (src/Path(path).name).is_file():return r.fulfill(path=src/Path(path).name,content_type='application/json')
  if path.endswith('/entities/User/me'):return r.fulfill(json={'id':'isolated-user','email':'producer@example.test','role':'user' if n in (0,1) else 'admin'})
  if path.endswith('/entities/StudioSoundPack'):
   if req.method=='POST':
    d=req.post_data_json;d['id']=d['part'];files.append(d);return r.fulfill(json=d)
   off=int(q.get('skip',[0])[0]);size=int(q.get('limit',[40])[0]);filters=json.loads(q.get('q',['{}'])[0]);pages.append(off)
   return r.fulfill(json=[row for row in files if all(row.get(k)==v for k,v in filters.items())][off:off+size])
  if path.endswith('/CreateFileSignedUrl'):
   uri=req.post_data_json['file_uri'];signed.append(uri)
   return r.fulfill(json={'signed_url':fixture+'private/'+uri.split('/')[-1]})
  if path.endswith('/UploadPrivateFile'):
   blob=req.post_data_buffer.split(b'\r\n\r\n',1)[1].rsplit(b'\r\n--',1)[0]
   with zipfile.ZipFile(io.BytesIO(blob)) as z:assert z.read('0.wav')==wav()
   data['mp/private/test/new']=blob
   return r.fulfill(json={'file_uri':'mp/private/test/new'})
  if path.startswith('/private/'):
   audio=data.get('mp/private/test/'+path.split('/')[-1])
   if audio:return r.fulfill(body=audio,content_type='application/zip')
  if '/analytics/' in path:return r.fulfill(json={})
  return r.abort()
 pg.route('**/*',mock)
 pg.on('pageerror',lambda e:issues.append(str(e)[:155]))
 pg.set_default_timeout(8500)
 if n:pg.add_init_script("localStorage.setItem('base44_access_token','isolated-browser-test')")
 try:
  pg.goto(fixture+'usedaw-studio.html#saved-sounds',wait_until='domcontentloaded')
  expect(pg.locator('#pSounds')).to_have_class(re.compile(r'\bon\b'))
  if not n:
   expect(pg.locator('#vaultState7')).to_contain_text('Sign in')
   expect(pg.locator('#sCount')).to_have_text('228 of 228')
   assert not pages and not signed
   print('Guest sees 228 built-ins, no owner requests')
   expect(pg.locator('#vaultTotal7')).to_have_text('228 built-in sounds')
   other=pg.context.new_page()
   other.route('**/*',lambda r:r.fulfill(body='<html></html>',content_type='text/html'))
   other.goto(fixture+'account')
   other.evaluate("localStorage.setItem('base44_access_token','isolated-sign-in')")
   expect(pg.locator('#sCount')).to_have_text('1483 of 1483')
   expect(pg.locator('#vaultTotal7')).to_have_text('1,483 sounds')
   expect(pg.locator('#vaultAccount7')).to_contain_text('producer@example.test')
   other.evaluate("localStorage.removeItem('base44_access_token')")
   expect(pg.locator('#sCount')).to_have_text('228 of 228')
   expect(pg.locator('#vaultAccount7')).to_have_text('SAVED SOUNDS')
   assert pg.locator('#sPack option').filter(has_text='Test pack ').count()==0
   print('Second tab sign-in restored all 1,255 private sounds and logout removed them')
   return
  total='1484' if n==3 else '1483'
  expect(pg.locator('#sCount')).to_have_text(total+' of '+total)
  print('New profile',n,pg.locator('#vaultState7').inner_text(),pages[:5])
  assert pages[:5]==[0,40,80,120,160] and not signed
  assert pg.locator('#sPack option').filter(has_text='Test pack ').count()==9
  pg.select_option('#sPack',label=testrow['pack'])
  expect(pg.locator('#sCount')).to_have_text(str(sum(row['sample_count'] for row in files if row['pack']==testrow['pack']))+' of '+total)
  pg.locator('#sList button').filter(has_text=sample['name']).first.click()
  pg.click('#sAdd')
  expect(pg.locator('#pArr')).to_have_class(re.compile(r'\bon\b'))
  assert signed==[testrow['file_uri']]
  print('Decoded synthetic sample, verified SHA-256 and added a track with a single download')
  if n==1:
   pg.locator('nav [data-go="pSounds"]').first.click()
   pg.select_option('#sPack',value='')
   pg.locator('#sList button').last.click()
   assert pg.locator('#sList button').count()==401
   pg.click('#vaultRetry7')
   expect(pg.locator('#vaultState7')).to_contain_text('1,255 saved')
   expect(pg.locator('#sCount')).to_have_text('1483 of 1483')
  if n==2:
   pg.locator('nav [data-go="pSounds"]').first.click()
   pg.locator('#inAudio7').set_input_files({'name':'Upload-Synth.wav','mimeType':'audio/wav','buffer':wav()})
   expect(pg.locator('#vaultSync7')).to_be_visible()
   pg.click('#vaultSync7')
   expect(pg.locator('#vaultState7')).to_contain_text('1,256 saved')
   print('Saved new 16-bit WAV to simulated storage, verified original bytes in archive')
  if n==3:
   pg.locator('nav [data-go="pSounds"]').first.click()
   pg.select_option('#sPack',label=files[-1]['pack'])
   pg.locator('#sList button').first.click()
   pg.click('#sAdd')
   expect(pg.locator('#pArr')).to_have_class(re.compile(r'\bon\b'))
   assert signed[-1]=='mp/private/test/new'
   print('Fresh profile played the additional saved import')
 except Exception as e:
  print('Error',str(e)[:480], 'state',pg.locator('#vaultState7').text_content(timeout=1000),pages[:6],'signed',len(signed))
  print('Inspect the account controls and page errors above.')
  raise
 finally:
  b.close()
  assert not issues,issues[:4]
with sync_playwright() as p:
 for n in [0,1,2,3]:check(p,n)
