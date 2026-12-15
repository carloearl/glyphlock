# UseDAW Studio 7.4

These sources belong to the standalone UseDAW app. Do not deploy them to DCE. Private audio, installers, account information and credentials are excluded.

## Web

Published Base44 commit 34d61bbe5d606a2ff86e925b4243e129fde32f4d. Roll back to 8c0bc25c68458ca0203d537f300275fdc8830ceb, preserving both private entities and all sound archives.

Starting from that rollback point run web/face.py apply and web/upgrade74.py with Python 3 in the standalone project root. For an older checkout at 08595367c423b5c4e5939962fc341dc758152e59 first run web/upgrade73.py and apply the owner-restricted StudioDesktopRelease schema.

Copy studio-singer74.js and voice-credits.txt into public. Build singer.c from the web directory with Flite 2.2 and Clang 19 WASI. The fetch_sources.py and build.sh scripts document the source and toolchain layout. Verify the downloaded sources before compiling. Copy voice.wasm to public/voice-74.wasm. Its SHA-256 must match the browser module. Rebuild the account client using node_modules/.bin/esbuild src/lib/studio-client.js --bundle --platform=browser --format=esm --minify --outfile=public/studio-account-v1.js and run npm run build.

Use the example lyrics and verify a separate Lead vocal track appears without pairing. Check instrumental mode separately. The synthetic English singer runs locally and does not upload lyrics. ACE-Step is optional.

## Windows

The desktop code updates the licensed 7.3 distribution. Stage the base runtime, custom packs, icon and support files in the location specified by installer.nsi. Apply face.apply(local_html, True) to the previous desktop HTML, preserving its token placeholders and window lifecycle callback. Copy the web singer assets and supporting desktop source into the staging directory. Run make.sh with the indicated NSIS toolchain. Keep personal installers private. New builds require their own size, digest and owner-only release records.

Only installed VST3 identifiers are accepted. A paired render needs local confirmation. Desktop applications can be launched only by the local host from a fixed list. The deep link accepts no user-provided command arguments. Optional patch storage is local to each plug-in.

Run check.py and bridge_test.py with a test profile and an unpacked installer. Use the Nekobi VST3 test instrument in the fixture folder for the optional audio test. Run node --expose-gc verify-release.cjs beside the private archive and desktop-release.js. LOW_RAM=1 avoids making a second copy. Verify native installation, editor and a licensed Kontakt library separately on Windows x64. Windows Settings can remove this build while preserving portable projects, packs and existing installations.
