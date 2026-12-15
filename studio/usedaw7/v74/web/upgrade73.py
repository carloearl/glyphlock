from pathlib import Path
from hashlib import sha256
here=Path(__file__).resolve().parent
def change(html):
 def swap(a,b):
  nonlocal html
  assert html.count(a)==1,a[:65]
  html=html.replace(a,b)
 swap('<button id="vaultSync7" hidden>', '<button id="desktopDownload73" hidden style="color:#10121d;background:#8defd3;font-weight:700">Windows 7.3</button><button id="vaultSync7" hidden>')
 swap('<button id="vaultExit7" hidden>Sign out</button>','<button id="vaultExit7" hidden>Sign out</button><span id="desktopStatus73" role="status" style="flex-basis:100%;font-size:12px;line-height:1.5;color:#b8ded7" hidden></span>')
 swap("await import('/studio-account-v1.js?library='+generation)","await import('/studio-account-v1.js?library=73-'+generation)")
 swap('    vaultUser7=user;', '    vaultUser7=user;\n    loadDesktop73(user,client);')
 swap("    vaultSession7++;vaultChecked7=false;vaultUser7=null;", "    vaultSession7++;vaultChecked7=false;vaultUser7=null;resetDesktop73();")
 swap('function vaultInit7(){',(here/'desktop-previous.js').read_text().rstrip()+'\nfunction vaultInit7(){')
 return html
if __name__=='__main__':
 p=Path('public/usedaw-studio.html')
 assert sha256(p.read_bytes()).hexdigest()=='45bdf40588ff903941f0f571ef7b0020227db0d0e29a031166f9008f7deda034'
 s=change(p.read_text())
 c=Path('src/lib/studio-client.js')
 assert (here/'account.js').read_text().startswith(c.read_text().rstrip())
 c.write_text((here/'account.js').read_text())
 p.write_text(s)
