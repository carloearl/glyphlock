set -eu
d=/tmp/us7work
cp Read-Me.txt "$d/"
python - <<'PY'
from pathlib import Path
p=Path('/tmp/us7work/UseDAW-7.2/Studio')
with open('/tmp/us7work/remove.nsh','w') as o:
 for f in sorted(p.rglob('*'),key=lambda a:-len(a.parts)):
  if {'__pycache__','START-USEDAW.cmd','START-PLUGINS.cmd','setup-cache','python-3.12.10-embed-amd64.zip','START-HERE.txt'}.intersection(f.parts):continue
  rel=str(f.relative_to(p)).replace('/',chr(92));assert '"' not in rel and '$' not in rel
  print(('RMDir' if f.is_dir() else 'Delete')+' "$INSTDIR'+chr(92)+rel+'"',file=o)
 print('Delete "$INSTDIR'+chr(92)+'Read-Me.txt"',file=o)
PY
NSISDIR=$d/ns/usr/share/nsis "$d/ns/usr/bin/makensis" -INPUTCHARSET UTF8 -V2 installer.nsi
"$d/seven/usr/lib/7zip/7z" t "$d/UseDAW-7.4-Setup.exe" |tail -15
ls -lh "$d/UseDAW-7.4-Setup.exe"
