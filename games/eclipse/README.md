# Project Eclipse

[Play Eclipse](https://project-eclipse-9e79bd99.base44.app/) · [Asset credits](./CREDITS.md)

This directory contains the standalone game linked by the GlyphLock site. It has its own Vite app, npm lockfile, tests, Base44 account function and entity definitions. The parent site's build runs from the repository root. Run Eclipse commands from `games/eclipse`.

## Reproduce the gameplay build

Use Node.js 24 and npm. The initial asset restore downloads about 161 MiB from the live game's public files. It checks each file's length and SHA-256 digest against [media-lock.json](./media-lock.json) before installing it. Repeating the command verifies the local cache and retrieves missing files. A mismatch stops the restore and protects local edits.

```sh
cd games/eclipse
npm ci
node scripts/restore-assets.mjs
npm run build
node --test tests/*.test.mjs
```

The imported release comes from Eclipse commit `eb51473a2064f15bbc3dffcc08b7efc18681cbd4`. The expected identifiers in `dist/eclipse-release.json` are `91255bd37a` for the build and `763d7846c9` for game content. Binary media stays on the game host. Keep a copy of the restored files when replacing media there, since a changed file at the same URL will fail the digest check for this revision.

## Test or run the game

Run `npm run lint` for game linting. With Chromium installed and `CHROME_BIN` pointing to its executable, run `node tests/field-art-browser.mjs` after building. The phone fixture serves the compiled game locally with an isolated player and tests the five campaign worlds.

For interactive development, use the Base44 CLI from this directory. Link the game workspace to Project Eclipse (app ID `6aeca65b2cdb00db9e79bd99`) and run `base44 dev`. Local environment settings and account records stay outside Git. The multiplayer lobby reads `ECLIPSE_ONLINE_URL` and `ECLIPSE_ONLINE_KEY` from the game backend.

## Release boundary

The deployed game runs in its own Base44 app. GitHub tracks the imported game source here. Publishing the company website and updating the game are independent operations. Keep subsequent game changes on a task branch and use the repository's pull request checks.
