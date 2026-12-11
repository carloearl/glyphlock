# Image authentication remediation — December 4, 2026

## Status and scope

**Implemented and validated against the latest main; publication and hosted smoke checks are in progress.** This is a focused repair, not a certificate of application-wide security. The original December 4 evidence and approval block are retained below as history.

## December 11 continuation

The owner explicitly authorized uploading the fixes and running the final live checks. The saved patch was restored with its recorded SHA-256 intact and reapplied to main `e4ddb9387670b6e25f9e556f40f45831096593d5`. The newer root SDK 0.8.65 and Navbar changes are preserved. Base44 confirmed app `697a087fb354faebb72df54b`, public site `https://glyphlock.io`, and the legacy backend runtime.

The complete `npm run ci:base44` passed all 37 configured checks, including the existing live anonymous-access probes. The 35 image tests, tracked-secret scan, entity audit, write-gateway, integration, mode-isolation and operational-UI checks, lint, typecheck, and production build passed. An independent review found no blocking regression. Its missing helper-copy drift guard was added; the final focused suite is rerun before publication. Required GitHub checks and deployed smoke results must still be recorded before calling this a verified release.

Rollback target for this continuation is main `e4ddb9387670b6e25f9e556f40f45831096593d5`; restore through the normal revert/deployment path and preserve v2 output files.

Baseline: `carloearl/glyphlock` main commit `f4b4c772ef6b78fbbe1fcd6ae62141cbbe612180`, fetched again before committing. The Friday security-research task completed its first recorded run on December 4, 2026 at approximately 08:07 America/Phoenix. Its source findings led to this focused repair.

Affected paths are the `encodeImageData`, `decodeImageData`, and `getImageHashLog` backend functions, and the Interactive Image Studio verification tab. The QR Studio's separate browser-only `<<<END>>>` format is unchanged. No financial, role, environment, entity-schema, gateway, workflow, or production-data changes are included.

## Reproduced baseline failures

The original handlers were executed from the baseline commit with synthetic images and an in-memory Base44 provider:

- A normal `hello` payload returned HTTP 200 and could be extracted, but the returned file was no longer a valid PNG. The encoder changed encoded file bytes, including the PNG signature.
- A 20-character message in a 124-byte PNG returned success while the decoder returned only 11 characters and reported 160 extracted bits. The encoder reported 192 bits used.
- An encrypted fixture written with password `a` was successfully decrypted with the different password `a0`. Padding to 32 characters produced identical keys.
- The Unicode character `€` did not round-trip correctly in plaintext mode.
- The verification tab submitted JSON `{ logId }`, while its endpoint read only a query parameter. The normal UI request failed with HTTP 400.
- A successful log lookup read no presented file and performed no digest comparison, yet the UI labeled the image verified.

The original report needs a scope qualification: another legacy endpoint, `interactiveImageOps`, already recomputes file hashes. The affected Verify tab did not call it. No deployment reachability or live exploitation was established.

## Implemented behavior

### Image payloads

The encoder decodes PNG/JPEG cover images, changes only RGB least-significant bits, and writes a valid lossless PNG. Decoded alpha is preserved. Capacity is calculated from usable RGB channels and checked before encryption/upload. Output-size validation also precedes upload.

The version-2 envelope has explicit magic, version, encryption flag, UTF-8 payload length, stored length, salt and nonce fields. Encrypted payloads use the entire UTF-8 password with PBKDF2-HMAC-SHA256 at 600,000 iterations, a random 16-byte salt and a random 12-byte AES-GCM nonce. The header is authenticated as additional data. Wrong passwords, incomplete payloads and altered authentication data return errors without plaintext fragments.

Plaintext envelopes carry a SHA-256 checksum and are explicitly unauthenticated. Neither plaintext checksums nor encrypted-payload recovery establish image origin. Authentication covers the embedded envelope, not pixels outside it. The API reports that scope explicitly.

Both input and output files are limited to 10 MiB. Images are limited to eight megapixels and 8192 pixels per side. Messages are limited to 1 MiB of received UTF-8 text and passwords to 4096 UTF-8 bytes. Requests are bounded while streaming, even without Content-Length. JPEG decoding has an approximate 128 MiB allocation limit. Animated and interlaced PNGs are rejected; the latter avoids the codec's unbounded interlaced inflater path.

Output is normalized to 8-bit RGBA PNG. Metadata, ICC profiles and EXIF orientation metadata are not retained or applied. Browser multipart serialization can normalize LF to CRLF before transmission; the envelope preserves the parsed text field and does not guess at reversing that normalization. Version-2 decoding does not silently accept the old raw-file-byte format or the separate QR Studio format.

The pinned pure-JavaScript codecs are `pngjs@7.0.0` and `jpeg-js@0.4.4`. Each backend function contains its own identical `stego.js` helper because sibling-function bundling is not assumed. A regression test checks that the copies stay identical.

### File verification

`getImageHashLog` preserves legacy GET lookup and accepts JSON POST lookup. An optional canonical base64 `imageBase64` field submits actual file bytes; the server computes their SHA-256 digest and compares it with the accessible stored file hash.

The response distinguishes `match`, `mismatch` and `unverifiable`, with scope `submitted_file_bytes`. Log lookup alone is unverifiable. Missing/corrupt stored hashes are unverifiable. A caller-provided digest cannot substitute for a file. The endpoint retains user-scoped entity reads and performs no service-role fallback, arbitrary URL fetch, file upload, or record write.

The UI distinguishes loading a record from verifying a selected file. Changing the file or record clears prior results, and stale asynchronous responses are ignored. Registered-URL previews and recorded hotspot details remain separate from the submitted-file result. Hotspot links exclude active executable schemes. Publisher identity, origin and hotspot commitments are not certified by this byte comparison.

## Original December 4 validation evidence

| Check | Result |
|---|---|
| `npm run test:image-authentication` | 35 focused tests pass: 20 codec/handler cases and 15 verification cases |
| Deno 2.9.6 `check` of all three changed entry points | Pass with exact SDK 0.8.4 and pinned codecs installed locally |
| Actual Deno codec execution, without network permission | PNG plaintext, PNG encrypted Unicode, and JPEG-to-PNG round trips pass |
| Independent Pillow decoding of Deno outputs | All three outputs are valid 64×64 RGBA PNGs |
| Rendered React UI in JSDOM with a synthetic provider | Seven behavior checks pass, including stale-result rejection and legacy-response safety |
| `npm run lint` / `npm run typecheck` / `npm run build` | Pass; build retains existing large-chunk warnings |
| Repository governance source check and regression suite | Pass; 19 governance tests pass |
| NUPS write-gateway, GlyphLock write-policy, audit-integrity checks | Pass |
| `git diff --check` and tracked-secret guard | Pass |
| Full `npm run ci:base44` / required remote CI | **Blocked; not reported as passing** |
| Hosted Base44 bundle and production smoke tests | **Not executed** |

The focused tests execute the real handlers/helpers with actual codecs, multipart parsing and cryptography. Base44 auth/upload/entity transport is replaced with synthetic fixtures. The verification fixtures throw on service-role access or remote fetch. The Deno check used byte-identical copied sources and locally installed exact dependencies because Deno's direct registry connection was unavailable. This establishes local Deno compatibility, not hosted-provider deployment.

A Chromium visual run could not start because the browser binary was absent and its download endpoint was unavailable. React behavior was exercised through JSDOM instead; actual-browser visual/provider acceptance remains a release smoke check.

## Invariant and production-impact review

- Existing authentication and user-scoped record permissions remain in force. No privileged read fallback was added.
- Malformed, oversized, incomplete or unauthenticated payloads cannot return a successful decode with partial content.
- Verification never equates record existence with a checked file.
- User files used for verification are processed in memory and are not persisted by the verification handler.
- No accounting or ledger rule, venue resolution, operational role, evidence schema, protected workflow or environment boundary is changed.
- Existing endpoint names and principal response fields remain; the encoded-file format intentionally changes to explicit v2. Existing artifacts require their original decoder or a separately designed migration/recovery path.

## Original approval block, resolved December 11

Automatic approval review rejected the broad CI command because it includes live Base44 calls. Inspection confirmed five existing live checks, totaling up to 22 anonymous POST requests if all checks complete. They target the canonical Base44 app by default. Unknown-terminal/clock-in probes and some denied write probes can insert `SystemAuditLog` records even when access is rejected. A regressed guard could permit a mutation-intent payload to proceed further.

The protected `NUPS CI` workflow runs this manifest for every PR into main, including drafts. Therefore creating a PR would also initiate the blocked live probes. The live checks have not been removed, redirected, bypassed, or relabeled as passing. The new focused suite was added to the normal CI extension point for future approved runs.

Automatic approval review separately rejected pushing the task branch to GitHub, stating that explicit authorization to publish these changes to that destination was missing. No alternate publishing route was used. The changes remained committed locally until the owner authorized publication and live checks on December 11.

Release sequence after authorization: open the task PR; obtain green required CI on the exact current head; deploy to the confirmed intended Base44 environment; run authenticated synthetic PNG/JPEG, wrong-password, byte-match/mismatch and stale-UI smoke checks; then record the deployed commit and rollback point. No verified-release tag should be created before those gates pass.

Rollback: revert this task commit through the protected PR process and restore the previous deployment artifact. Preserve any v2 outputs already created; the old decoder cannot read them. Do not delete evidence or rewrite shared history to roll back.

## Related work outside this repair

The existing image-finalization gateway can swallow a log-create failure, does not return a log ID, and has other lifecycle concerns. Provider attribution/RLS behavior for service-created logs was not exercised. This patch can verify a file against an accessible stored record, but does not certify the complete finalize-to-verify lifecycle, independent signed provenance, whole-image authentication or spatial tamper localization.

The primary research was checked against the original publications, not independently reproduced: [registration-locked dual watermarking](https://doi.org/10.3390/ijgi15120536), [MARS localized watermarking](https://doi.org/10.1007/s44443-026-01485-w), and [Native Evasion Is Not Removal](https://arxiv.org/abs/2612.05397). Their useful immediate lessons are honest verification states, explicit robustness limits and distinguishing detector failure from proof of watermark absence. Their experimental algorithms are not presented as implemented here.
