"""Personal UseDAW cloud VST3 gateway. Bind to loopback behind an HTTPS reverse proxy.
No plugin installers, credentials, licenses, or audio are committed to this repository.
"""
import argparse
import hmac
import json
import math
import os
import re
import subprocess
import sys
import tempfile
import threading
import wave
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HERE = Path(__file__).resolve().parent
NATIVE = HERE.parent / "v74" / "desktop" / "instrument.py"
sys.path.insert(0, str(NATIVE.parent))
import instrument

ORIGIN = "https://glyph-lock-use-daw-studio-5ccb672e.base44.app"
MAX_AUDIO = 24 * 1024 * 1024
MAX_JSON = 128 * 1024
PLUGIN_ID = re.compile(r"^[0-9a-f]{24}$")
LOCK = threading.Lock()


def validate_wav(path):
    with wave.open(str(path), "rb") as w:
        channels, width, sr, frames = w.getnchannels(), w.getsampwidth(), w.getframerate(), w.getnframes()
        if channels not in (1, 2) or width != 2 or not 8000 <= sr <= 96000 or not 0 < frames <= sr * 60:
            raise ValueError("Use PCM16 mono or stereo WAV, at most 60 seconds.")
        return channels, sr, frames


def effect_worker(plugin_id, source, dest):
    import numpy as np
    import pedalboard as pb
    channels, sr, frames = validate_wav(source)
    plugin_path = instrument.available().get(plugin_id)
    if not plugin_path:
        raise ValueError("Plugin no longer installed.")
    plug = pb.load_plugin(plugin_path)
    if plug.is_instrument:
        raise ValueError("This is an instrument. Use Render MIDI instead.")
    state = Path(os.environ.get("LOCALAPPDATA") or str(Path.home() / ".local/share")) / "GlyphLock/UseDAW/Patches" / (plugin_id + ".bin")
    if state.is_file() and 0 < state.stat().st_size <= 64 * 1024 * 1024:
        plug.raw_state = state.read_bytes()
    with wave.open(str(source), "rb") as w:
        raw = w.readframes(frames)
    if len(raw) != frames * channels * 2:
        raise ValueError("Incomplete WAV.")
    x = np.frombuffer(raw, dtype="<i2").reshape(-1, channels).T.astype(np.float32) / 32768
    y = plug(x, sample_rate=sr, buffer_size=512)
    if y.ndim == 1:
        y = y.reshape(1, -1)
    if y.shape[0] not in (1, 2) or y.shape[1] > sr * 60 or not np.isfinite(y).all():
        raise ValueError("Unsupported or invalid effect output.")
    with wave.open(str(dest), "wb") as w:
        w.setparams((y.shape[0], 2, sr, y.shape[1], "NONE", "not compressed"))
        w.writeframes((np.clip(y.T, -1, 32767/32768) * 32768).astype("<i2").tobytes())


def run_native(q=None, plugin_id=None, wav=None):
    with tempfile.TemporaryDirectory(prefix="usedaw-cloud-") as d:
        out = Path(d) / "output.wav"
        if q is not None:
            instrument.validate(q)
            if q["id"] not in instrument.available():
                raise ValueError("Plugin not installed. Rescan.")
            q = {**q, "editor": False, "remember": True}
            args = [sys.executable, "-B", str(NATIVE), str(out)]
            data = json.dumps(q).encode()
        else:
            if not PLUGIN_ID.fullmatch(plugin_id or "") or plugin_id not in instrument.available():
                raise ValueError("Plugin not installed. Rescan.")
            source = Path(d) / "input.wav"
            source.write_bytes(wav)
            validate_wav(source)
            args = [sys.executable, "-B", str(Path(__file__).resolve()), "--effect", plugin_id, str(source), str(out)]
            data = b""
        try:
            result = subprocess.run(args, input=data, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=100, shell=False)
        except subprocess.TimeoutExpired:
            raise ValueError("Native plugin timed out. Verify its license and patch on the host.")
        if result.returncode or not out.is_file():
            raise ValueError("Native plugin failed. Verify license, plugin type and preset on the host.")
        if out.stat().st_size > MAX_AUDIO:
            raise ValueError("Rendered audio too large.")
        with wave.open(str(out), "rb") as w:
            if w.getnchannels() not in (1, 2) or w.getsampwidth() != 2 or w.getnframes() == 0:
                raise ValueError("Invalid rendered WAV.")
        return out.read_bytes()


class Handler(BaseHTTPRequestHandler):
    server_version = "UseDAWCloud/1"
    sys_version = ""

    def log_message(self, *_):
        pass  # no bearer tokens, URLs or project metadata in access logs

    def setup(self):
        super().setup()
        self.connection.settimeout(15)

    def origin_ok(self):
        origin = self.headers.get("Origin")
        return origin is None or origin == self.server.allowed_origin

    def authorized(self):
        supplied = self.headers.get("Authorization", "")
        return hmac.compare_digest(supplied.encode(), ("Bearer " + self.server.token).encode())

    def send(self, code, data=b"", mime="application/json"):
        if isinstance(data, dict):
            data = json.dumps(data).encode()
        self.send_response(code)
        if self.headers.get("Origin") == self.server.allowed_origin:
            self.send_header("Access-Control-Allow-Origin", self.server.allowed_origin)
        self.send_header("Vary", "Origin")
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        if data:
            self.wfile.write(data)

    def reject(self, code, message):
        self.send(code, {"error": message})

    def do_OPTIONS(self):
        if not self.origin_ok() or not (self.path == "/v1/instrument" or self.path == "/v1/status" or re.fullmatch(r"/v1/effect/[0-9a-f]{24}", self.path)):
            return self.reject(403, "Origin or route denied.")
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", self.server.allowed_origin)
        self.send_header("Vary", "Origin")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Authorization, Content-Type")
        self.send_header("Access-Control-Max-Age", "300")
        self.send_header("Content-Length", "0")
        self.end_headers()

    def gate(self):
        if not self.origin_ok():
            self.reject(403, "Origin denied.")
            return False
        if not self.authorized():
            self.reject(401, "Invalid engine key.")
            return False
        return True

    def do_GET(self):
        if not self.gate():
            return
        if self.path != "/v1/status":
            return self.reject(404, "Unknown route.")
        self.send(200, {"protocol": 1, "native": os.name == "nt", "instrument": True, "effect": True, "busy": LOCK.locked()})

    def do_POST(self):
        if not self.gate():
            return
        effect_match = re.fullmatch(r"/v1/effect/([0-9a-f]{24})", self.path)
        if self.path != "/v1/instrument" and not effect_match:
            return self.reject(404, "Unknown route.")
        maximum = MAX_AUDIO if effect_match else MAX_JSON
        try:
            if self.headers.get("Transfer-Encoding"):
                raise ValueError()
            n = int(self.headers.get("Content-Length", "0"))
            if not 0 < n <= maximum:
                raise ValueError()
        except ValueError:
            return self.reject(413, "Invalid or oversized request.")
        if not LOCK.acquire(blocking=False):
            return self.reject(409, "Engine busy.")
        try:
            raw = self.rfile.read(n)
            if len(raw) != n:
                raise ValueError("Incomplete request.")
            if effect_match:
                if self.headers.get_content_type() != "audio/wav":
                    raise ValueError("Expected audio/wav.")
                audio = run_native(plugin_id=effect_match.group(1), wav=raw)
                self.send(200, audio, "audio/wav")
            else:
                if self.headers.get_content_type() != "application/json":
                    raise ValueError("Expected JSON.")
                q = json.loads(raw)
                instrument.validate(q)
                if q["mode"] == "scan":
                    self.send(200, instrument.run(q))
                else:
                    self.send(200, run_native(q=q), "audio/wav")
        except (ValueError, wave.Error, EOFError):
            self.reject(422, "Invalid request or native plugin failed; check license, plugin type and host preset.")
        except (OSError, TimeoutError):
            self.reject(502, "Native engine unavailable.")
        finally:
            LOCK.release()


def main():
    if len(sys.argv) == 5 and sys.argv[1] == "--effect":
        effect_worker(sys.argv[2], Path(sys.argv[3]), Path(sys.argv[4]))
        return
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=8798)
    args = parser.parse_args()
    token = os.environ.get("USEDAW_CLOUD_KEY", "")
    if not re.fullmatch(r"[0-9a-fA-F]{64}", token):
        parser.error("Set USEDAW_CLOUD_KEY to a privately generated 32-byte hex key.")
    if os.name != "nt":
        parser.error("This personal gateway is intended for a Windows VST3 host.")
    server = ThreadingHTTPServer(("127.0.0.1", args.port), Handler)
    server.token = token
    server.allowed_origin = ORIGIN
    print("UseDAW cloud engine listening on loopback; HTTPS proxy required.", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
