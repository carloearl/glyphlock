from pathlib import Path
import hashlib,sys
h=Path('public/usedaw-studio.html')
c=Path('src/lib/studio-client.js')
for p in (h,c):
 s=p.read_text()
 if p==h:
  assert 'version.size!==desktopBytes73' in s and 'length!==27' in s and 'desktopDownload73' in s
  for old,new in [('length!==27) return;', 'length!==28) return;'),('dbe34cf0884234a6452b9906ec1be87d5e150b4f208efca2bae89f5243364bf1','8e52dfdb20e4382bd413869430bb271da0dab1ac1c8c3c53fc6aa5c839807c4a'),('246305393','249497598'),('Windows 7.3','Windows 7.4'),('235 MB','238 MB'),('UseDAW-7.3-','UseDAW-7.4-'),('library=73-','library=74-')]:
   assert s.count(old)>=1,old
   s=s.replace(old,new)
  s=s.replace('UseDAW Studio 7.3','UseDAW Studio 7.4')
  assert 'length!==28) return;' in s
 else:
  assert s.count("'7.3'")==2
  s=s.replace("'7.3'","'7.4'")
 p.write_text(s)
