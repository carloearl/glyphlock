"""Per-launch opt-in bridge for the web editions. Never listen on the LAN."""
import secrets, time, threading
ORIGINS=frozenset({'https://glyphlock.io','https://www.glyphlock.io','https://glyphlock-usedaw.cdashlo.chatgpt.site','https://glyph-lock-use-daw-studio-5ccb672e.base44.app'})
PATHS={'/api/instrument':'POST','/api/prep':'GET','/api/status':'GET','/api/master':'GET','/api/job':'GET','/api/render':'POST','/api/voice':'POST','/api/cancel':'POST','/api/pair':'POST','/api/unpair':'POST'}
PIN=secrets.token_hex(12)
lock=threading.RLock()
tokens={}
def local(s):
    return s.headers.get('Origin') in (None,'http://'+s.server.addr)
def cors(s):
    origin=s.headers.get('Origin','')
    if origin in ORIGINS and s.path in PATHS:
        s.send_header('Access-Control-Allow-Origin',origin)
        s.send_header('Vary','Origin')
def preflight(s):
    if not s.good() or s.headers.get('Origin') not in ORIGINS or s.path not in PATHS or s.headers.get('Access-Control-Request-Method')!=PATHS[s.path]:
        return s.send_error(403)
    s.send_response(204)
    cors(s)
    s.send_header('Access-Control-Allow-Methods',PATHS[s.path])
    s.send_header('Access-Control-Allow-Headers','Content-Type, X-UseDAW, X-Job')
    s.send_header('Access-Control-Allow-Private-Network','true')
    s.send_header('Access-Control-Max-Age','300')
    s.end_headers()
def connect(s):
    origin=s.headers.get('Origin')
    if origin not in ORIGINS or not secrets.compare_digest(PIN.encode(),s.headers.get('X-UseDAW','').encode()):
        return s.reply({'error':'Check the pairing code on this PC.'},code=403)
    key=secrets.token_hex(24)
    with lock:
        now=time.monotonic()
        for k,(o,t) in list(tokens.items()):
            if now>t or o==origin:tokens.pop(k,None)
        tokens[key]=(origin,now+43200)
    return s.reply({'session':key})
def authorized(s):
    origin=s.headers.get('Origin')
    if origin not in ORIGINS or s.path not in PATHS:return False
    with lock:
        o,until=tokens.get(s.headers.get('X-UseDAW'),('',0))
        return o==origin and time.monotonic()<until
def forget(s):
    with lock:tokens.pop(s.headers.get('X-UseDAW'),None)
    return s.reply({'ok':True})
