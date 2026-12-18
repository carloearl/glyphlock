# Quantum Image Forge update — 2026-12-18

## Outcome and scope

Both `ImageGenerator` and Image Lab's Quantum Forge tab now mount one `ForgeWorkspace`. The update fixes ignored reference images and controls, stale local history, batch result loss, automatic paid retries, misleading model labels, and download errors. It also replaces the oversized animated controls with a responsive violet/cyan studio interface.

The shared workspace includes four editable prompt starters (cover art, venue campaign, product visual, social story), the existing eleven visual styles, creative direction controls, private reference input, 1/2/4/8-image batches, render progress, a searchable local gallery, accessible preview, downloads, and reusable JSON recipes.

## Provider contract and cost behavior

The canonical Base44 app profile was read before implementation: `vite_spa`, legacy backend, `core_integrations: client_allowed`. This update keeps the existing `Core.GenerateImage` provider. Its supported fields are `prompt` and optional `existing_image_urls`; it returns `{url}`. No invented native seed, size, model, guidance, strength, quality, or upscale parameter is sent.

Creative controls are translated into explicit prompt directions. The interface labels framing and detail as requests; actual dimensions, model choice, and sampling remain provider-managed. Reusing a recipe is not a promise of identical output. Old seed metadata is retained when present but never sent as a native control. The false DALL-E 3 label is removed.

Each image is requested once, sequentially. There is no automatic fallback or paid retry. Successful outputs are immediately shown and saved independently of other failures. Stop finishes and preserves the in-flight result while preventing the next request. Session, account-limit, and rate-limit errors stop the remaining queue. Interrupted, failed, stopped, and completed runs have separate interface states. The synchronous in-flight guard prevents a double click from starting duplicate runs.

## Reference handling

References accept nonempty PNG, JPEG, or WebP files up to 10 MiB. Actual file contents are checked before upload. A selected reference is uploaded with `UploadPrivateFile`; `CreateFileSignedUrl` grants the provider temporary access for a run. Reusing the same File reuses its private upload and renews the signed URL. The signed URL, local file, preview URL, and private upload URI do not enter gallery records or recipes. Reference mode and whether a reference was used are saved; reusing a recipe prompts the user to reattach it.

This is a creative-image workflow, not identity evidence storage. It adds no new public upload path or provider credentials.

## History and compatibility

The existing `glyphlock_generated_images` localStorage key remains the source of browser history. Valid prior records and unknown legacy metadata are retained; there is no automatic history cap or deletion. Invalid image URL schemes are excluded from rendering without destroying original entries.

Gallery updates are immediate, and other open views receive storage notifications. Mutations reread stored history before applying changes. Corrupt storage is preserved without overwriting it. Storage failures retain results in a per-document in-memory store, including across internal navigation, and display a download/export warning. A page reload or browser closure can still lose unsaved memory results. The gallery is explicitly browser-local, not account/cloud synchronization or permanent storage of image bytes. Original image files should be downloaded independently of recipe JSON.

Downloads validate successful HTTP response, raster MIME, file signature, and nonempty contents; extensions match returned formats. A failed fetch does not silently open another tab or claim success. An explicit original-image link is offered in the workspace or current preview. JSON recipe export uses a metadata allowlist; whole-gallery recovery export also preserves older raw records.

## Access and invariant review

Both Forge entry points now use the existing Professional `PaywallGuard` (including its existing administrator access). This closes the embedded Forge UI's previous entitlement inconsistency. Other Image Lab tools keep their existing routes and access. The UI guard is not claimed as a new server-side authorization boundary; the existing Base44 integration authorization remains responsible for direct requests.

- INV-01 through INV-05: no sales, stored value, payroll, mode resolution, or venue calculations are touched.
- INV-06: no NUPS entity writes or audit paths are added or changed.
- INV-07: no provider secrets are added to client code; private reference access is temporary, and sensitive reference identifiers are excluded from saved creation metadata and error feedback.
- No entity schema or production data migration is required.

## Verification

The focused Forge suite is registered as `npm run test:quantum-forge` in `.base44/ci-checks.json`, so the existing NUPS CI workflow runs it without changes to protected workflow files. It covers provider request shape, input validation, recipe snapshots, no duplicate retries, partial success, stop/unmount behavior, private upload lifecycle, storage failure/corruption/preservation, filtering, download validation, and recipe privacy.

Local validation before PR: production build, whole-project typecheck, whole-project ESLint (zero errors; four pre-existing warnings in Eclipse), and all 40 pre-existing Base44-managed checks passed. Final focused counts, exact-head GitHub check runs, browser acceptance, and deployment evidence belong in the PR/release record. A build passing is not production generation proof.

## Browser acceptance checklist

- Both routes mount the same Forge workspace for an authorized account; anonymous access remains gated.
- Prompt starter and style controls update intended fields without appending conflicting styles.
- Reference selection accepts supported images and rejects invalid/oversized inputs.
- One authorized render returns a real image, with correct saved prompt/provider metadata.
- Gallery refreshes immediately, survives reload when storage is available, and filters/reuses correctly.
- Fullscreen opens, Escape closes, reuse returns focus to the prompt, and downloads or visible failure recovery work.
- Narrow-screen layout stays readable with visible touch controls and reduced-motion preferences respected.

## Production impact and rollback

Affected users see a refreshed Forge studio and corrected image creation behavior. Existing images remain in browser history; no automatic import into the other Image Lab gallery occurs. Each chosen batch can consume existing integration credits. All changes are limited to Forge UI/helpers, its title, shared color token declarations, its embedded tab label/access wrapper, and test registration.

Source baseline before this work: `79f562b38087f7b151fa10d3d10d75b9a35af9aa` on `carloearl/glyphlock/main`. Rollback is a new task branch reverting this PR, followed by green required checks, squash merge, Base44 sync, and publication. Existing gallery records are backward-compatible with the previous browser key. Do not erase history or disable repository protections to roll back.

Release status at authoring: implementation and local checks completed; no production-verification label is asserted by this document. Exact deployed SHA and runtime observations must be attached to the release record.
