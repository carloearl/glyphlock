"""Public UseDAW regression checks. No private installer, audio or account required."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1] / "studio/usedaw7"
APP = ROOT / "v75"
ARCHIVE = "electron-v45.7.0-linux-x64.zip"
DIGEST = "12d485d751fd7b301898d7186704f8826e639d9d246be12edc7f3bb0090e768d"


def run(*args, **kwargs):
    return subprocess.run(args, check=True, timeout=120, **kwargs)


def stage(host):
    host.mkdir(parents=True)
    shutil.copy(APP / "engine.py", host)
    for name in ("studio.py", "pairing.py", "native_ni.py"):
        shutil.copy(ROOT / "v74/desktop" / name, host)
    # Fail on unexpected calls into the proprietary runtime.
    (host / "native.py").write_text("def status(): return {}\n")
    (host / "packstore.py").write_text("def start(online): return None\n")
    (host / "voice-74.wasm").write_bytes(b"\0asm\1\0\0\0")
    (host / "index.html").write_text("""
    <title>UseDAW Studio 7.5</title><div id="localSounds73">CI fixture</div>
    <nav id="nav"></nav>
    <script>
    const headers = {'X-UseDAW':'__USEDAW_TOKEN__'};
    for (const id of ['pSounds','pPlug','pArr','pMix','pCreate']) {
      const button = document.createElement('button');
      button.dataset.go = id;
      document.querySelector('#nav').append(button);
      const pane = document.createElement('section');
      pane.id = id; pane.className = 'pane';
      document.body.append(pane);
      button.onclick = () => {
        document.querySelector('.pane.on')?.classList.remove('on');
        pane.classList.add('on');
      };
    }
    document.querySelector('button').click();
    </script>""")


def check_verifier(tmp):
    # Drive the release verifier unchanged, including its payload-size floor.
    src, dest = tmp / "windows", tmp / "extracted"
    src.mkdir()
    for i in range(2500):
        (src / str(i)).touch()
    header = b"MZ".ljust(60, b"\0") + (64).to_bytes(4, "little") + b"PE\0\0\x64\x86"
    for name in ("UseDAW.exe", "resources/Studio/runtime/python.exe"):
        path = src / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(header)
    shutil.copytree(src, dest)
    cmd = [sys.executable, APP / "verify.py", dest]
    run(*cmd, cwd=tmp)

    def expect_rejection():
        result = subprocess.run(cmd, cwd=tmp, capture_output=True, timeout=30)
        if not result.returncode or b"AssertionError" not in result.stderr:
            raise RuntimeError("Expected verifier to reject invalid payload")

    (dest / "0").write_bytes(b"changed")
    expect_rejection()
    (dest / "0").write_bytes(b"")
    for folder in (src, dest):
        (folder / "UseDAW.exe").write_bytes(header[:-2] + b"\x4c\x01")
    expect_rejection()
    print("PASS verifier fixtures: matching payload, altered bytes, wrong architecture")


def electron(tmp, resources):
    archive = tmp / ARCHIVE
    run("curl", "-fsSL", "--retry", "2", "--proto", "=https", "-o", archive,
        "https://github.com/electron/electron/releases/download/v45.7.0/" + ARCHIVE)
    with archive.open("rb") as stream:
        if hashlib.file_digest(stream, "sha256").hexdigest() != DIGEST:
            raise RuntimeError("Unexpected Electron archive digest")
    run("unzip", "-q", archive, "-d", resources.parent)
    app = resources / "app"
    shutil.copytree(APP / "app", app)
    shutil.copy(APP / "smoke.cjs", app)
    manifest = app / "package.json"
    package = json.loads(manifest.read_text())
    if package["main"] != "main.cjs":
        raise RuntimeError("Smoke harness must load the production entry point")
    manifest.write_text(json.dumps({**package, "main": "smoke.cjs"}))
    env = dict(os.environ, HOME=str(tmp), XDG_CONFIG_HOME=str(tmp / "config"))
    # Chromium looks beside the executable first. Reuse a system-managed
    # helper; never elevate files from the downloaded archive or change sysctls.
    for sandbox in (Path("/opt/google/chrome/chrome-sandbox"), Path("/usr/lib/chromium/chrome-sandbox"),
                    Path("/opt/microsoft/msedge/msedge-sandbox"), Path("/opt/google/chrome/chrome_sandbox")):
        if not sandbox.is_file():
            print("No system helper at", sandbox)
            continue
        print("System helper:", sandbox, oct(sandbox.stat().st_mode), sandbox.stat().st_uid)
        if sandbox.stat().st_uid == 0 and sandbox.stat().st_mode & 0o7777 == 0o4755:
            bundled = resources.parent / "chrome-sandbox"
            bundled.unlink()
            env["CHROME_DEVEL_SANDBOX"] = str(sandbox)
            break
    result = run("xvfb-run", "-a", resources.parent / "electron",
                 "--fixture", env=env, stdout=subprocess.PIPE, text=True)
    print(result.stdout)
    if "PASS Electron shell" not in result.stdout:
        raise RuntimeError("Electron exited before completing smoke checks")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--offline", action="store_true", help="local subset without Electron")
    args = parser.parse_args()
    if not __debug__ or (args.offline and os.getenv("CI")):
        sys.exit("CI requires assertions and the full Electron check")
    for path in [*sorted((APP / "app").glob("*.cjs")), APP / "smoke.cjs"]:
        run("node", "--check", path)
    with tempfile.TemporaryDirectory() as work:
        tmp = Path(work)
        resources = tmp / "runtime/resources"
        host = resources / "Studio"
        stage(host)
        run(sys.executable, APP / "test_host.py", host, "--fixture")
        check_verifier(tmp)
        if not args.offline:
            electron(tmp, resources)
