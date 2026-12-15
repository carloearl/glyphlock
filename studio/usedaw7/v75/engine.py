"""UseDAW 7.5 local audio host. Lifetime follows Electron's private stdin pipe."""
import os, sys, threading, secrets
from pathlib import Path
from http.server import ThreadingHTTPServer
HOME=Path(__file__).resolve().parent
os.chdir(HOME)
import studio,packstore
PORT=8797
ORIGIN='http://127.0.0.1:'+str(PORT)

class Engine(studio.Studio):
    def log_message(self,*args):pass
    def do_GET(self):
        if not self.good():return self.send_error(403)
        # The paired web client has its own short-lived, origin-bound API session.
        if not self.path.startswith('/api/') and not secrets.compare_digest(
                self.headers.get('X-Studio-Window','').encode(),self.server.window_key):
            return self.send_error(403)
        if self.path=='/usedaw.ico':return self.reply((HOME/'usedaw.ico').read_bytes(),'image/x-icon')
        return super().do_GET()

class LocalServer(ThreadingHTTPServer):
    allow_reuse_address=(os.name!='nt')
    def server_bind(self):
        if os.name=='nt':
            import socket
            self.socket.setsockopt(socket.SOL_SOCKET,socket.SO_EXCLUSIVEADDRUSE,1)
        super().server_bind()

def main():
    key=sys.stdin.buffer.readline(80).strip()
    if len(key)!=64 or any(x not in b'0123456789abcdef' for x in key):return 2
    try:server=LocalServer(('127.0.0.1',PORT),Engine)
    except OSError:
        print('PORT_BUSY',flush=True);return 3
    server.addr='127.0.0.1:'+str(PORT)
    server.window_key=key
    server.timeout=.4
    try:server.vault=packstore.start(False)
    except (OSError,SystemExit):
        server.server_close()
        print('VAULT_BUSY',flush=True)
        return 4
    closed=threading.Event()
    def owner():
        try:sys.stdin.buffer.read(1)
        finally:closed.set()
    threading.Thread(target=owner,daemon=True).start()
    try:
        print('READY 7.5',flush=True)
        while not closed.is_set():server.handle_request()
    finally:server.server_close()
    return 0
if __name__=='__main__':sys.exit(main())
