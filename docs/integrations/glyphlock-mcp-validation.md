# GlyphLock MCP baseline validation record

Recorded December 18, 2026 for `carloearl/glyphlock`, branch `feat/glyphlock-ai-connections`, against source baseline `24c19d7062b3ce79c5c10de0aac52a79363a820e`.

**Scope: the seven-tool media connector in PR #71.** Local and hosted code gates passed on head `89e5d35be97018f7d8d480b2c3858b9f84ab7810`; the merged main commit is `7e70c704f93b969703bdf3689fe6cb70ad132f6d`. Production publication, live OAuth authorization, and live tool execution are not established by this record. The subsequent [AI Connections feature](glyphlock-ai-connections.md) adds an eighth tool and account controls and requires a new validation run.

## Completed checks

| Command or comparison | Result |
|---|---|
| `npm run ci:base44` | Exit 0; all 44 configured checks passed. Includes the exposure guard, 10 MCP exposure fixture tests, and 65 media, share, and frontend tests. |
| `npm run test:mcp-exposure` | 10 tests passed through the CI runner: default entity/agent exposure, unreadable inventories, authentication, handler mappings, and input schema boundaries. |
| `npm run test:mcp-media` | 65 tests passed through the CI runner: media validation, ownership, URL/fetch limits, QR security and round trips, steganography, partial failures, share resolution, and frontend connection/share helpers. |
| `npm run typecheck` | Exit 0. |
| `npm run lint` | Exit 0; four pre-existing unused ESLint-disable warnings under `games/eclipse/`. |
| `npm run build` | Exit 0; pre-existing large-chunk warnings remain. |
| Hosted NUPS CI | Passed on the exact PR #71 head: [run 50414103539](https://github.com/carloearl/glyphlock/actions/runs/50414103539). |
| Hosted repository governance | Passed on the exact PR #71 head: [run 50414410080](https://github.com/carloearl/glyphlock/actions/runs/50414410080), with required status `Repository Governance / Validate protected controls`. The original `pull_request_target` startup failure is historical; this later run passed. |
| Base44 source inventory comparison | Live stored source inventory contained 186 entity files and five agents. MCP excludes all 188 entity names in the combined source/registry/built-in inventory and all five agents. |

The test command is defined in `package.json` and registered through `.base44/ci-checks.json`; no GitHub workflow changes were required. The hosted runs above establish code-gate results for that head, not an external-client handshake or production deployment. Counts below describe the PR #71 snapshot.

## Verified implementation boundaries

- Seven explicitly configured custom tools; native entity and agent tools are excluded. New local inventory entries fail the exposure guard until reviewed exclusions are added.
- PNG upload requires full pixel decoding and CRC checks; non-interlaced PNG only, at most 8 MiB and 16 million pixels. QR/steganography processing accepts PNGs up to 10 MiB and 16 million pixels, with a maximum side of 16,384 pixels.
- Interactive destinations use HTTPS and fit 2,000 characters after normalization. Saved hotspots are checked against the requested destination. QR/steganography payload URLs allow up to 2,048 characters; QR images support 256–2,048 pixels per side.
- QR/steganography generation retains the server-calculated minimum safety score of 65. Decode treats recovered content as untrusted data. Hidden payload checksums are not encryption or proof of authorship.
- Authenticated media operations use authoritative creator metadata. The finalization fetch binds the expected app-owned storage URL and bounds redirects and response size at the gateway. Uncertain writes return a partial/unconfirmed outcome.
- Public viewing requires an active hosted share token and an active, published, non-archived image with a matching authoritative creator. The resolver returns display fields only. Direct image IDs remain owner previews.

## Remaining release evidence

The existing `https://glyphlock.io/api/mcp` endpoint answered a read-only initialization probe in its previous public mode. The new OAuth configuration and seven handlers have not been verified in production.

After approved publication, verify native OAuth discovery, account sign-in, consent approval/denial, tool discovery, and token revocation with an actual external client. Invoke all seven tools against test artwork; confirm cross-account rejection, blocked destinations, actual saved files, exact QR/steganography recovery, and published/revoked viewer behavior. Check each client's attachment/request limits independently.

**Desktop and mobile visual behavior is unverified.** A browser executable was unavailable, and the mock preview harness produced no usable output. Passing build and helper tests do not substitute for reviewing the connection and share pages in a browser.

## Invariants, impact, and rollback

The change preserves INV-06 governed writes/auditability and INV-07 identity/secret boundaries. It changes no venue, financial, GlyphBucks, payroll, ledger-mode, or contractor-classification rule. Review remains required for protected scripts/package bindings and the material identity/API change.

Publication replaces anonymous native MCP access with OAuth and removes direct entity/agent tools; existing clients may need to reconnect. Artwork uploads are public files, and explicit publication creates bearer-token share links. The source change itself has not published content or granted an external client access.

For rollback, disable affected custom tools or revert defective handlers through the reviewed release process while retaining OAuth and every exclusion. Do not restore `auth:none`. Revoke issued shares/grants where appropriate; reverting code does not undo saved files or existing links. See the [connection runbook](glyphlock-mcp.md) for the release and recovery procedure.
