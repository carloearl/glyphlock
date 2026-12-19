# AI Connection Center validation record

Recorded December 18, 2026 for `carloearl/glyphlock`, branch `feat/ai-connection-center`, integrated with canonical main `0dc2f244b4832d7bc5cc8125feece5cb74d45070`. Development began from `7e70c704f93b969703bdf3689fe6cb70ad132f6d`; the seven upstream UseDAW CI files were subsequently matched to their exact Git blob hashes without replacing the feature's test-script change. Canonical runtime: Base44 app `697a087fb354faebb72df54b`.

**Status: local code gates passed. The feature commit/PR, hosted required CI, production publication, and live client smoke evidence are not recorded here yet. This is not a verified deployment or release.** The [PR #71 validation](glyphlock-mcp-validation.md) covers the earlier media connector only.

## Implemented scope

- `/AIConnections` now offers supported ChatGPT, Claude, and Cursor setup handoffs, endpoint/configuration copying, an expiring tool test, observed test history, account-wide media pause/resume, and provider-side disconnect instructions. The interface distinguishes service readiness, setup actions, and a received test.
- Native Base44 OAuth remains responsible for authorization. The consent page preserves its existing opaque context, authentication, approval/denial, and platform redirect behavior.
- `glyphlock_verify_connection` is the eighth reviewed MCP tool. The authenticated `glyphlockConnectionManager` remains an app function outside MCP. `AIConnectionAttempt` and `AIMediaAccessPause` are new server-managed entities.
- Six media handlers check the account pause policy before reading inputs or performing media work. Service status and connection testing remain usable when the account is paused.

See the [feature contract](glyphlock-ai-connections.md) and [native MCP runbook](glyphlock-mcp.md) for exact inputs, client setup sources, and publication steps.

## Invariant and independent review

| Boundary | Implementation and evidence |
|---|---|
| Owner isolation / INV-07 | Session authentication determines the account; caller-supplied owner overrides are rejected. Cross-account read, cancel, and verification fail, including for a different account with an admin role. Both new entities deny direct client CRUD. |
| MCP exposure | OAuth and existing consent routes remain required. Eight reviewed handlers are allowed; all 190 entity names and five agents are excluded. The guard rejects a manager tool, extra verification inputs, weakened challenge bounds, and newly unexcluded resources. |
| Challenge proof | A server-generated 256-bit code expires after ten minutes. Only its hash is persisted. Confirmation uses a plain single record ID with owner, pending state, hash, and expiry conditions; compatible retries return the original receipt. Provider identity and transport remain explicitly unverified. |
| Concurrent controls | Resume updates bounded, exact snapshot IDs. A new pause after that snapshot survives. More than 100 active records can be drained through successive explicit resumes; the response reports the observed remaining pause. |
| Governed evidence / INV-06 | New lifecycle events use the append-only, admin-readable `GlyphLockWriteAudit` with `USER_PRIVATE` scope. The audit excludes raw codes, code hashes, and tokens. Audit failure prevents resume/confirmation; a saved pause with failed audit is reported as a partial outcome. |
| Fail-closed execution | A missing, failed, or invalid pause-policy lookup blocks media work. Independent fault injection through all six actual wrappers returned `503 MEDIA_ACCESS_UNAVAILABLE` without subsequent entity, function, integration, or network work. |
| Frontend state | Response validation rejects malformed policy and false provider claims. Request/session generations prevent stale responses from restoring another session's state; access mutations and polling use observed server state. Temporary codes are not stored in persistent browser storage or launch URLs. |

Two independent-review findings were corrected before the final gates: broader venue-role visibility of new audit events, and permanent resume failure after more than 100 pause records. Their regression cases pass. No remaining material blocker was found in the reviewed new backend. No financial, NUPS, payroll, GlyphBucks, contractor-classification, or venue-scoping behavior is changed.

## Local evidence

The complete CI extension was rerun after integrating the updated canonical baseline and its 45th required check. The 89 media-suite tests include the lifecycle and frontend subsets below; those subset counts are not additional tests.

| Check | Recorded result |
|---|---|
| `npm run ci:base44` | Exit 0; all 45 configured checks passed after upstream integration. |
| `check:mcp-exposure` | Passed: OAuth, eight reviewed tools, 190 excluded entity names, five excluded agents. |
| `test:mcp-exposure` | 12 passed; zero failed or skipped. |
| `test:mcp-media` | 89 passed; zero failed or skipped. |
| Connection lifecycle subset | 16 passed, including the corrected audit scope and 101-record recovery. |
| Frontend utility subset | 14 passed after the final state-race review. |
| `npm run lint` | Final feature run exited 0; four pre-existing unused ESLint-disable warnings under `games/eclipse/`. |
| `npm run typecheck` | Final feature run exited 0. |
| `npm run build` | Final feature run exited 0 in 21.66 seconds. Existing bundle-size and browser-data warnings remain. |
| `git diff --check` | Passed during independent post-fix review. |

Local command evidence is captured in `ai-connections-ci.log`, `ai-connections-lint.log`, `ai-connections-typecheck.log`, and `ai-connections-build.log` in the task workspace. Hosted required CI and exact-head owner governance approval must be recorded separately. The existing npm-script/CI-extension path is used; no workflow file is modified.

## Material limits and remaining evidence

A receipt proves an authenticated GlyphLock function call for the account. It does not prove which AI provider or transport made the call, continuous connectivity, installation, or an OAuth grant. The selected client label is a user choice. Pause applies to subsequent calls across the account's six media tools; it neither revokes OAuth nor cancels in-flight work. Client-side disconnect remains necessary to remove an assistant's connection.

No production deployment or real ChatGPT/Claude/Cursor authorization-and-tool round trip has been established by this record. The latest pre-publication Base44 configuration read still showed `auth: "none"`; the source OAuth configuration has not been verified as active. Source tests and reviews do not verify native OAuth, platform conditional writes, provider policies, or real desktop/mobile interaction. Record the exact deployed commit and test approval/denial, tool discovery, owner-bound verification, refresh/expiry, pause/resume, and client-side disconnect.

The cloud browser launched, but the local preview routed through `terminal.local:4173` returned HTTP 503/upstream connection termination while local Vite returned HTTP 200. The frontend built and its state logic was tested; the failed routed preview is not counted as desktop/mobile acceptance or a live authorization smoke test.

## Production impact and rollback

Publication adds the native verification tool, two protected entities, connection-management functions, UI controls, and a policy lookup on every new media request. Unavailable policy storage denies those requests. Native tool changes may require renewed client consent. Existing artwork operations and explicitly published share links retain their prior behavior.

Before publication, record a known-good deployed commit and follow protected-main review and both required hosted CI gates. On rollback, preserve OAuth, all entity/agent exclusions, and enforcement of existing pause records. Reverting the page alone must not re-enable paused accounts. Disable the verification tool or publish a reviewed corrective handler when needed. Do not restore anonymous MCP mode, delete evidence, or assume a code revert revokes client grants or removes existing artwork/share links. Add PR/head, hosted CI, deployment, smoke results, limitations, and rollback SHA before creating any verified release tag.
