# UseDAW Studio 7.5 for Windows x64

This update replaces the 7.4 browser launcher with an Electron app. The window starts the bundled Python host on loopback port 8797, opens Sounds and uses a persistent Chromium profile. Quit closes the host's input pipe. The editor refuses an occupied port and requires a new secret for each launch. A paired Base44 client uses the existing short-lived session and confirmation flow. Use the Studio menu or Ctrl+Alt+3 for Kontakt.

## Public CI versus private release evidence

From the repository root, run `npm run test:usedaw-desktop` on Linux with Python 3.11+ and Node 20+. CI exercises the production main and preload scripts with a simulated Electron window, real Python host and temporary profile. This checks configuration and wiring, not Chromium sandbox enforcement.

For a real window smoke test run `npm run test:usedaw-desktop -- --electron` on sandbox-capable Linux x64 with curl, unzip, Xvfb and xauth. This verifies the pinned Electron archive and launches a test page. Do not disable the sandbox if the host lacks support.

The public tests use the real loopback server with stand-ins for native model status and storage. They exercise restart, window keys, origin checks, port ownership and the installer verifier with generated payloads. They do **not** validate the licensed bank, the shipped installer, or actual plugin audio. Never use `--fixture` for a release.

Before distribution, run the private commands below with the actual extracted setup and record the installer digest. On a clean Windows x64 profile, install and launch, import a WAV, restart and confirm playback, scan an activated Kontakt VST3, render a MIDI phrase and play the resulting track. Record OS, plugin version and results privately; keep media, credentials and license data out of CI.

## Local setup

The personal installer includes the licensed 7.4 sound bank, MIDI patterns, Windows Python runtime and VST3 worker. It does not include Native Instruments software or a license. Install and activate a 64-bit Kontakt VST3 and instrument through Native Access. Scan, choose a MIDI phrase and render to a track. ACE-Step and voice cloning require separate models. Use the desktop library for local imports. The browser has its own authenticated library. Save projects with audio for transfer.

## Package from licensed inputs

Use an empty private staging directory outside Git on Debian 13 with Python 3.11+, 7-Zip 25, NSIS 3.11, Node 24 and the files from this directory. Only the app directory belongs in the Electron renderer package. Supply the verified original personal setup and the official Electron v45.7.0 Windows x64 ZIP. The preparation script checks the runtime digest. Do not redistribute the bank, private manifests or generated installer.

```sh
7z x -oStudio UseDAW-7.4-Setup.exe
npm install --ignore-scripts --no-audit --no-fund --prefix "$PWD" @electron/fuses@2.1.3
node --check app/main.cjs
node --check app/panel.cjs
python3 prepare.py Studio electron-v45.7.0-win32-x64.zip
node fuse.mjs windows/UseDAW.exe
makensis -INPUTCHARSET UTF8 installer.nsi
7z t UseDAW-7.5-Setup.exe
7z x -overified UseDAW-7.5-Setup.exe
python3 verify.py verified
python3 test_host.py verified/resources/Studio
```

In a disposable Electron Linux test distribution, copy the app folder into resources and point resources/Studio at the staged Studio. Copy smoke.cjs into that test app folder and use it as the test entry point. Start with a clean temporary home and an X display. The harness checks the active pane, private count, renderer isolation and all five application menu shortcuts. Keep the production entry point unchanged.

## Standalone Base44 web patch

The download is an unsigned private setup. Two independently built installers can have different timestamps. Verify every installer separately. The web patch pins the exact digest, size and part count of the designated web build. Each object is a private, uncompressed ZIP segment with its own SHA-256. The client verifies both individual objects and the assembled installer. Use the existing owner-only release entity. Never commit storage identifiers or package data.

Run web_patch.py with the standalone 7.4 project root after validating the owner manifests. From that project run the commands below.

```sh
node_modules/.bin/esbuild src/lib/studio-client.js --bundle --platform=browser --format=esm --minify --outfile=public/studio-account-v1.js
npm run build
```

Copy the download block from the const desktopHash73 declaration through the end of loadDesktop73 into desktop-release.js beside the designated setup. Run `LOW_RAM=1 node --expose-gc verify-release.cjs` to test guest handling, damaged objects, assembly and sign-out. Restore the previous standalone checkpoint to roll back the web change. The desktop install is side by side. Removing 7.5 leaves saved songs, the Music folder and earlier versions intact.
