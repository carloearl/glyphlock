"""Stage a verified, privately licensed 7.4 installation. Never add the tree to git."""
from pathlib import Path
import hashlib, shutil, sys, zipfile
from workflow import apply_workflow
src=Path(sys.argv[1]).resolve()
archive=Path(sys.argv[2])
base=Path('windows')
if base.exists():raise SystemExit('Build in a new staging directory')
def digest(path):
    with path.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
if digest(archive)!='911cf1d9f6f0af55971f53a3e316b5c22706eaba6c54095f976446932c3cfd82':
    raise SystemExit('Expected the official Electron 45.7.0 win32-x64 archive')
with zipfile.ZipFile(archive) as z:z.extractall(base)
(base/'electron.exe').rename(base/'UseDAW.exe')
r=base/'resources'
(r/'default_app.asar').unlink()
shutil.copytree('app',r/'app')
studio=r/'Studio'
skip=shutil.ignore_patterns('$PLUGINSDIR','__pycache__','*.pyc','desktop.pyw','Uninstall.exe')
if any(f.is_symlink() for f in src.rglob('*')):raise SystemExit('Use a fresh, unmodified setup extraction')
shutil.copytree(src,studio,ignore=skip)
shutil.copyfile('engine.py',studio/'engine.py')
page=studio/'index.html'
s=page.read_text(encoding='utf8')
s,marker,_=s.rpartition("<script>\nif(location.hostname==='127.0.0.1'&&location.port==='8796'){")
if not marker:raise ValueError('7.4 launcher missing')
s=s.replace('UseDAW Studio 7.4','UseDAW Studio 7.5.1').replace('USEDAW 7.4','USEDAW 7.5.1')
s=s.replace('Use the 7.4 Windows app','Open the Electron app').replace('LOCAL STUDIO','ELECTRON · LOCAL')
page.write_text(apply_workflow(s)+'</body>\n</html>\n',encoding='utf8')
guide=studio/'Read-Me.txt'
old=guide.read_text(encoding='utf8')
guide.write_text("""USEDAW STUDIO 7.5    /    GLYPHLOCK

Open UseDAW Studio 7.5 from the Windows desktop or Start menu.
Electron starts the audio host on this PC. No pairing or cloud login
is required. The host uses loopback port 8797 and ends when you quit.
Close older UseDAW servers first. Save your song before quitting.
Use Studio in the menu bar to switch workspaces. Ctrl+Alt+3 opens Kontakt.
Use File to open or save a portable project, bring in audio or export a mix.
For another DAW, choose Song and export WAV tracks. Extract the ZIP and
place all WAVs at the same starting point with tempo stretching disabled.

"""+old[old.index('Sounds opens first.'):],encoding='utf8')
for ext,count,magic in [('ogg',1316,b'OggS'),('mid',209,b'MThd')]:
    paths=list((studio/'Personal').glob('*.'+ext))
    assert len(paths)==count
    for path in paths:
        with path.open('rb') as f:assert f.read(4)==magic
    print('Validated',count,ext)
for name in ['runtime/python.exe','studio.py','engine.py','native_ni.py','instrument.py','usedaw.ico','voice-74.wasm']:
    assert (studio/name).is_file()
with open('remove.nsh','w',encoding='utf8') as script:
    for path in sorted(base.rglob('*'),key=lambda p:(-len(p.parts),str(p))):
        rel=str(path.relative_to(base)).replace('/','\\').replace('$','$$')
        assert '"' not in rel and '\n' not in rel
        command='RMDir' if path.is_dir() else 'Delete'
        print(command+' "$INSTDIR\\'+rel+'"',file=script)
