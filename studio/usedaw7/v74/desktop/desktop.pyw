"""UseDAW desktop launcher. One loopback server for the local studio windows."""
import os, sys, threading, time, subprocess, json, webbrowser, urllib.request
from pathlib import Path
from http.server import ThreadingHTTPServer
from urllib.parse import urlparse

HOME=Path(__file__).resolve().parent
os.chdir(HOME)
if sys.stdout is None:sys.stdout=open(os.devnull,'w')
if sys.stderr is None:sys.stderr=open(os.devnull,'w')
import studio, packstore, native
port=8796
origin='http://127.0.0.1:'+str(port)
identity=b'UseDAW Studio desktop 7.4'
def launch():
    if '--no-browser' in sys.argv:return
    page=origin+('/#kontakt' if '--kontakt' in sys.argv else '/#sounds')
    for root,exe in [('ProgramFiles(x86)','Microsoft/Edge/Application/msedge.exe'),('ProgramFiles','Microsoft/Edge/Application/msedge.exe'),('ProgramFiles','Google/Chrome/Application/chrome.exe'),('LOCALAPPDATA','Microsoft/Edge/Application/msedge.exe'),('LOCALAPPDATA','Google/Chrome/Application/chrome.exe')]:
        if not os.environ.get(root):continue
        app=Path(os.environ[root])/exe
        if app.is_file():
            try:
                subprocess.Popen([str(app),'--app='+page],cwd=HOME)
                return
            except OSError:pass
    if not webbrowser.open(page):raise RuntimeError('Open '+page+' in Microsoft Edge or Chrome.')
def running():
    try:
        op=urllib.request.build_opener(urllib.request.ProxyHandler({}),studio.Direct)
        with op.open(origin+'/desktop/version',timeout=1) as f:
            return f.read(80)==identity
    except OSError:return False

class Desktop(studio.Studio):
    def log_message(self,*args):pass
    def do_GET(self):
        if self.good() and self.path=='/desktop/version':
            return self.reply(identity,'text/plain')
        if self.good() and self.path=='/usedaw.ico':
            return self.reply((HOME/'usedaw.ico').read_bytes(),'image/x-icon')
        return super().do_GET()
    def do_POST(self):
        if self.path!='/desktop/window':return super().do_POST()
        if not self.good() or self.headers.get('Origin')!=origin:return self.send_error(403)
        try:
            n=int(self.headers.get('Content-Length',0))
            if not 0<n<220 or self.headers.get('Transfer-Encoding'):raise ValueError
            self.connection.settimeout(3)
            obj=json.loads(self.rfile.read(n))
            if not isinstance(obj,dict) or obj.get('token')!=studio.TOKEN:return self.send_error(403)
            import uuid
            wid=str(uuid.UUID(obj['window']))
            now=time.monotonic()
            with self.server.guard:
                if obj.get('closed') is True:self.server.windows.pop(wid,None)
                else:self.server.windows[wid]=now
                self.server.touched=now
            return self.reply({'ok':True})
        except (OSError,TypeError,ValueError,KeyError,AttributeError):return self.send_error(400)

def main():
    if running():return launch()
    try:srv=ThreadingHTTPServer(('127.0.0.1',port),Desktop)
    except OSError:
        if running():return launch()
        raise RuntimeError('The local studio port 8796 is in use. Close the other studio and reopen this shortcut.')
    srv.addr='127.0.0.1:'+str(port)
    srv.guard=threading.Lock();srv.windows={};srv.touched=time.monotonic()+160
    srv.vault=packstore.start(False)
    srv.timeout=1
    threading.Thread(target=launch,daemon=True).start()
    try:
        while True:
            srv.handle_request()
            now=time.monotonic()
            with srv.guard:
                # Minimized windows may throttle timers. Use an explicit page-close event normally.
                active=any(now-t<3600 for t in srv.windows.values()) or now-srv.touched<15
            if not active and not srv.vault.busy.locked() and native.state()['stage']!='running' and not native.prep['busy']:
                if studio.jobs.acquire(False):
                    studio.jobs.release()
                    break
    finally:srv.server_close()
if __name__=='__main__':
    try:main()
    except (Exception,SystemExit) as e:
        msg=str(e) or type(e).__name__
        if os.name=='nt':
            from ctypes import windll
            windll.user32.MessageBoxW(None,msg,'UseDAW Studio 7.4',16)
        else:raise
