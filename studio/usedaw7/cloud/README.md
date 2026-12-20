# UseDAW private cloud VST3 gateway

This is an opt-in, single-owner render gateway for a **licensed Windows x64 VM**. It is not a VST installer, a cloud license, a real-time audio stream, or a replacement for the Cymatics Hub. Verify that the vendor permits installation and activation on the chosen VM. Do not deploy a publicly shared plugin service.

1. Provision a private Windows x64 machine with sufficient storage for your licensed content. Use a private remote desktop connection; do not expose RDP to the internet. Install Python 3.11 x64, Cymatics Hub, and the licensed VST3 products. Activate them under your own account. Open each plugin in a compatible local host, choose a playable patch, and verify audio.
2. Check out this branch and install the native host dependencies using the VM's Python: `python -m pip install pedalboard numpy`. The host reuses the existing `v74/desktop/instrument.py` renderer and its local saved patch store.
3. Generate a 32-byte random key in PowerShell and keep it in a password manager. The following starts the gateway in the current session without writing the key into source code:

```powershell
$env:USEDAW_CLOUD_KEY = python -c "import secrets; print(secrets.token_hex(32))"
# Save the generated value privately in your password manager, then use it in the studio.
python studio/usedaw7/cloud/host.py
```

4. Configure an HTTPS reverse proxy for a domain you control. Example Caddyfile (replace the example hostname; do not expose port 8798):

```
audio.example.com {
    reverse_proxy 127.0.0.1:8798
}
```

The gateway only binds to loopback. Permit TLS on the reverse proxy, use a valid certificate, and restrict access at the firewall where possible. Keep the key private; rotate it by restarting the worker with a new key. Do not use HTTP, send credentials in a URL, or disable TLS verification. The browser origin is fixed to the published UseDAW Base44 origin.

5. In UseDAW's Cloud VST panel, enter the HTTPS origin and the engine key, then connect, scan, and select an actually discovered plugin. Render a phrase for instruments or process a selected audio clip for effects. A render adds a new track, leaving the original unchanged. The browser keeps the key only in tab memory; disconnect or close the tab to discard it.
6. Verify a real CHEMICAL instrument render and SMARTEQ effect render. LUMEN's entitlement, native format and host compatibility must be checked on the licensed VM; being listed in a scan does not prove successful loading or audio. The gateway does not offer remote plugin GUI editing: select and save patches on the host. If a plugin is silent, needs activation, or cannot load headlessly, use its native GUI on the host and retry.

Protocol: authenticated GET /v1/status, POST /v1/instrument (scan or render), POST /v1/effect/<opaque-id> (PCM16 WAV). Bearer key, exact browser CORS origin, bounded audio and note inputs, one job at a time, subprocess timeouts. No file paths, binaries, plugin editor control, or arbitrary commands cross the API. The gateway does not store client audio after requests finish. A paid VM is not provisioned by this code, nor are Cymatics samples redistributed.

Release gate: run protocol tests on a development machine, then test actual Windows plugin loading, silence detection, preset behavior, cancellation/timeout, TLS proxy, mobile import, and licensed audio. Do not claim production readiness until those checks pass.
