# Saved sounds for UseDAW Studio 7

This patch targets the standalone Base44 studio. The main GlyphLock site links to its account library at [Open saved sounds](https://glyph-lock-use-daw-studio-5ccb672e.base44.app/library). The separate Windows application uses its own local storage.

## Apply to a clean studio checkout

1. Start with the standalone studio source at commit `118f669b4f6fac9ceb862e75e79b670e67af4b9f` and its installed SDK, esbuild and TanStack dependencies. Verify that the studio login components are present.
2. Check that the StudioSoundPack entity matches the included schema. Apply owner read, update and delete rules before adding any audio. Only an administrator can create pack records. Keep the studio's existing user and login settings.
3. From the standalone application root run `python3 /path/to/studio/usedaw7/install.py`. The patch checks the original HTML digest and refuses to overwrite other route files. It builds the browser SDK locally.
4. Run `npm run build`. With Python Playwright and Chromium installed, run `python3 /path/to/studio/usedaw7/verify.py` from that same root. The optional CHROMIUM_PATH variable selects an installed Chromium binary. The test uses generated WAVs, simulated account responses and separate browser profiles.
5. Preview the app. Check that signed-out visitors reach login from /library, see only public and local sounds in the studio, and receive no private records. Sign in as the owner and use Sounds to preview a sample, add a new track, refresh, and reopen in a clean profile. Verify a different account cannot read the same records. Publish the reviewed studio checkpoint through Base44.

## Storage and rollback

The studio reads existing browser imports without erasing them. An owner may select **Save browser imports** to create private copies in storage. Files above 9.5 MB stay local. Repeated imports are compared by SHA-256. Playback requests a short-lived signed URL for one archive, verifies the archive and WAV, and keeps up to four archives in memory. No sample data, user IDs, private URLs or credentials belong in this repository.

If playback or authentication regresses, restore the previous standalone studio checkpoint and revert the landing-page change. Preserve the private files, entity records and browser database. The older studio can still access its local imports. No DCE routes, venue permissions or financial data are changed.
