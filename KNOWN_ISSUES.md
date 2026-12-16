# NUPS KNOWN ISSUES — Layer 3 Domain State

> **2026-12-16 · Current direct writes**
> The write-gateway check counts **116 / 287** remaining frontend calls. Four Blockchain Lab writes moved to the authenticated `saveLabActivity` function. It derives ownership from the session and stores hashes and operation details only. Earlier batch totals below are historical. Venue rules and operational release gates are unchanged.

**Mapped:** 2026-08-20  
**Rule:** confirmed defects and architecture drift get stable IDs. Do not erase history; close/supersede entries with evidence.

## NUPS-0001 — Write/audit invariant wording does not match live gateway

**Severity:** HIGH  
**Invariant:** INV-06  
**Status:** RESOLVED — ADR-0002 ACCEPTED

### Resolution
`docs/adr/ADR-0002-nups-audit-ledger-boundaries.md` accepts the live governed-write audit architecture:

1. `MigrationAuditLog` is the gateway decision/actor evidence ledger.
2. `AuditEvent` is the append-only observational business-event ledger.
3. `ActivityLog` is a best-effort operational mirror.
4. `SystemAuditLog` remains reserved for security/system/administrative events and is not required for every governed business write.

### Evidence
The decision matches the live entity schemas and `src/lib/nups/writeEntity.js` post-write audit path. INV-06 has been updated to reference ADR-0002.

---

## NUPS-0002 — Universal write gateway not yet achieved

**Severity:** HIGH  
**Invariant:** INV-06  
**Status:** OPEN — CONTROLLED MIGRATION

### Expected
All governed NUPS business writes converge on `writeEntity()` or an equivalent server-side governed path.

### Observed
`config/nups-direct-write-legacy-manifest.json` currently grandfathered **287 direct frontend entity writes**.

Verification on 2026-08-20:

`npm run check:nups-write-gateway` → PASS: `287/287 grandfathered frontend writes remain; no new bypasses.`

### Meaning
The migration guard prevents entropy: new bypasses fail CI. Batch 16 reduced the baseline to **161 / 287** and completed the live NUPS operational queue. Batch 18 then migrated the remaining 41 classified live GlyphLock business mutations outside NUPS through the explicit `glyphlockWriteGateway` boundary.

The verified Batch 18 state is **120 / 287**:

- live high-risk NUPS business bypasses: **0**
- live-medium NUPS business bypasses: **0**
- live GlyphLock business bypasses outside NUPS: **0**
- explicit security/admin audit events: 33
- domain events: 12
- operational telemetry: 13
- demo: 16
- seed: 15
- sandbox: 7
- legacy/unmounted: 9
- gateway/audit internals: 15

The raw retained count is therefore not equivalent to unresolved production business-write risk.

### Required resolution
The live NUPS and classified live app-wide GlyphLock business migration objectives are met. Continue monotonic reduction only under separately scoped work for explicit audit/event architecture or demo/seed/sandbox/legacy maintenance. Do not delete retained evidence merely to lower the number.


### Batch 18 app-wide business migration
Batch 18 migrated 41 remaining live GlyphLock business mutations outside NUPS through the server-governed `glyphlockWriteGateway` boundary. The direct-write inventory is now **120 / 287**, with no new bypasses, zero live high-risk NUPS bypasses, zero live-medium NUPS bypasses, and zero classified live GlyphLock business bypasses.

The retained 120 calls are explicit security/admin audit events, domain events, operational telemetry, demo/seed/sandbox paths, legacy/unmounted compatibility, or canonical gateway/audit internals. They remain classified rather than deleted for counter reduction. Public intake uses allow-lists, safe status defaults and rate limiting. User/private content is ownership checked; partner content is partner scoped; governance deletion creates retained evidence; service usage is server derived and idempotent. Evidence: `docs/audits/GLYPHLOCK-BATCH18-WRITE-INVENTORY.md` and `docs/audits/GLYPHLOCK-BATCH18-VERIFICATION.md`.

---

## NUPS-0003 — Legacy entertainer payroll naming/model remains in historical code

**Severity:** MEDIUM  
**Invariant:** INV-03  
**Status:** CONTAINED — ACTIVE UI REMOVED; HISTORICAL MIGRATION DEBT

### Expected
Entertainers are independent contractors and never enter employee payroll or employee tip-pool logic.

### Observed
The codebase still contains historical references to:

- `PayrollRecord` with `entertainer_id`, stage name, commissions, tips, withholding and payout fields
- `src/components/nups/EntertainerPayrollEngine.jsx`, including legacy direct create/update of `PayrollRecord`
- accounting/report surfaces that read historical `PayrollRecord` data

However, the active owner dashboard does not import or mount `EntertainerPayrollEngine`. The frozen-rule guard explicitly fails if it is reintroduced there. Current contractor onboarding uses `ContractorTaxForm`, and contractor-specific payout infrastructure exists through `ContractorPayout`.

### Static evidence
`npm run check:nups-frozen-rules` passed 2026-08-20 and reports entertainers excluded from employee payroll/tip-pool surfaces.

### Risk
The legacy component and historical entity naming can mislead future agents into reintroducing W-2 treatment if mounted again.

### Resolution / remaining work
The active UI boundary is now verified: entertainers are not mounted into employee payroll or employee tip-pool surfaces. Keep `EntertainerPayrollEngine` unmounted and treat its `PayrollRecord` writes as legacy code pending removal/migration. Historical `PayrollRecord` readers may remain for reporting, but new contractor payout functionality must use contractor-specific models. Do not delete historical records.

---

## NUPS-0004 — Hardcoded production venue fallbacks remain

**Severity:** HIGH  
**Invariant:** INV-05  
**Status:** RESOLVED — LIVE VENUE RESOLUTION HARDENED

### Expected
Production/live paths resolve `venue_id` dynamically.

### Observed examples

Batch 13 removed the `StaffApplication` production venue default and changed live staff onboarding, GlyphBucks sale, GlyphBucks contract, and unified contract flows to resolve active venue dynamically. Batch 14 removed the remaining live backend fixed-venue dependencies from `nupsClockIn`, `registerVIPBills`, `vipContractGenerate`, the Stripe integration health probe, and the source-coded `getSessionVenueId` allow-list.

`nupsClockIn` now resolves pre-auth public mode from the canonical trusted `VenueTerminal` registry and fails closed when no trusted terminal venue exists. A temporary migration fallback accepts an already configured `VenuePaymentConfig.terminal_id` only when no trusted `VenueTerminal` record exists. Authenticated staff sessions and shifts use the assigned active Venue. VIP bill registration, contract generation, and `vipWorkflow` derive or validate venue from authenticated NUPS/kiosk identity, with explicit global-role cross-venue handling. `getSessionVenueId` validates against active Venue records rather than a manual source-code list.

Remaining Dream Palace / DP identifiers are classified as demo/sandbox fixtures, historical cleanup/migration code, documentation/schema examples, a rate-limit action label, or venue-specific legal contract text. None identified by the Batch 14 sweep is a live production `venue_id` fallback.

### Resolution
Live production venue resolution is dynamic and fail-closed. New venues no longer require source-code allow-list edits for session validation. Batch 15 also removed Dream Palace wording from the live `vipWorkflow` configuration seeder and replaced it with the resolved venue name.

---

## NUPS-0005 — TEST exists as a legacy/workflow mode outside canonical ledger enum

**Severity:** MEDIUM  
**Invariant:** INV-04  
**Status:** RESOLVED — NEW WRITES NORMALIZED; LEGACY TEST READABLE

### Expected
Canonical ledger modes are REAL, DEMO, SANDBOX. TRAINING rides on DEMO.

### Observed
Several access/VIP paths still use `TEST`, including:

- `src/lib/nups/accessRequestClient.js`
- `src/components/nups/kiosk/AccessRequestForm.jsx`
- `src/components/vip2/ContractWizard.jsx`
- schemas such as `VIPContract`, `VIPSession`, `VIPConfig`, `NUPSAccessRequest`, and `StaffApplication`

`ZReportGenerator` also treats `TEST` as demo-like data when filtering.

### Risk
A fourth pseudo-ledger label can create ambiguous isolation rules and reporting mistakes.

### Resolution
New access requests now use `SANDBOX` for technical test access and `DEMO` for training. New VIP contracts default to `DEMO`; the backend accepts only REAL/DEMO/SANDBOX for new contract creation. Historical `TEST` rows remain readable/cleanup-compatible and are labeled as legacy rather than treated as a fourth ledger. `MigrationAuditLog.mode` now accepts SANDBOX.

---

## NUPS-0006 — Persistent and frontend role vocabularies are not aligned

**Severity:** HIGH  
**Invariant:** Security/RBAC boundary  
**Status:** RESOLVED — FAIL-CLOSED ROLE MAPPING

### Expected
Every persistent NUPS role maps deliberately to a canonical permission role or has a deliberate no-access path.

### Observed
`NUPSUser.role` includes:

`PLATFORM_ADMIN, VENUE_OWNER, VENUE_MANAGER, FLOOR_HOST, HOSTESS, DOOR_GIRL, DOORMAN, DRIVER, PERFORMER, BARTENDER, SECURITY, DJ, KIOSK, DEMO, SOVEREIGN`

Resolved 2026-08-20: `src/config/roles.js` now explicitly maps SOVEREIGN, HOSTESS, DOOR_GIRL, DOORMAN and other supported roles; DRIVER and PERFORMER deliberately map to no generic RBAC role. Unknown role strings now return `null` and therefore receive no mapped permissions instead of silently inheriting bartender access.

`PlatformRole` / `UserRoleAssignment` also expose a narrower role set than `NUPSUser`.

### Risk
A role can fall into an unintended permission profile instead of failing closed.

### Required resolution
Create one canonical role vocabulary/adapter, explicitly map every persistent role, and replace permissive/default mapping with a deliberate fail-closed result for unknown roles.

---

## NUPS-0007 — Guest identity models overlap

**Severity:** MEDIUM  
**Invariant:** Security / identity consistency  
**Status:** RESOLVED — CANONICAL IDENTITY + WORKFLOW PROJECTION

### Canonical ownership
`GuestProfile` is the canonical minimized, venue-scoped identity record. It owns the deterministic credential-derived `guest_id`, legal name components, DOB required for re-verification, credential jurisdiction/type, last four, expiration, age-verification state, visit timestamps, and identity status.

`VIPGuest` is the venue/VIP operational projection. It owns current check-in/location, tier, permitted contact/card-last-four metadata, VIP counts/spend aggregates, room/session state, and workflow status. It links to canonical identity through `guest_profile_id` and the shared `guest_id`.

### Resolution evidence
Batch 15 changed every identified live frontend and production-backend creation path:

- `GuestCheckIn` finds/creates `GuestProfile` before creating or updating `VIPGuest`.
- `GuestTracking` can no longer create an identity from a typed name; it requires an existing venue-scoped verified `GuestProfile`.
- `scanCustomerID` uses the same normalized credential hash, does not persist the temporary OCR URL, and stores minimized credential fields.
- `vipWorkflow.guestIntake` requires a verified ID or canonical profile and creates/updates only a linked VIP projection.
- `vipContractSign` requires protected evidence references, binds the contract to canonical `GuestProfile`, and does not copy the full government ID, raw signature, or protected media into `VIPGuest`.

`npm run check:nups-guest-identity` passes and scans all non-demo backend `VIPGuest.create()` paths for an explicit canonical-profile link. Historical `VIPGuest.id_number` data remains legacy-readable but is not written by current operational paths.

---

## NUPS-0008 — Historical handoff documentation is stale relative to live code

**Severity:** MEDIUM  
**Status:** RESOLVED — CURRENT HANDOFF PUBLISHED

### Resolution
`src/docs/HANDOFF.md` is retained as historical evidence but now begins with an explicit **HISTORICAL / SUPERSEDED** notice. The authoritative current handoff is `docs/NUPS-CURRENT-HANDOFF.md` and points to `INVARIANTS.md`, `ARCHITECTURE.md`, `CONTEXT.md`, `KNOWN_ISSUES.md`, current runbooks, verification commands, and the production-release boundary.

Layer 3 documentation was reconciled on 2026-08-22 for the 161/287 controlled write state, canonical guest projection, ADR-0002 audit boundary, NKS2-only sessions, VenueTerminal trust, private evidence, API-secret lifecycle, and remaining authenticated/physical acceptance requirements.

---

## NUPS-0009 — Identity-file privacy needs path-level verification

**Severity:** HIGH  
**Invariant:** INV-07  
**Status:** OPEN — AUTHENTICATED MULTI-IDENTITY / EXPIRY PROOF

### Observed
Protected identity/credential entities reference uploaded media URLs. Generic `FileStorage` supports an `is_public` flag (default false), while some identity records store direct URL fields.

### Unknown
This mapping did not prove that every identity upload path forces non-public storage and rejects public-addressable identity evidence.

### Required resolution
Trace entertainer, guest, driver, contract, thumbprint, ID-front/back, W-9, and verification-media upload functions. Prove access control at the storage and retrieval boundary.

### Batch 13 evidence
Live paths including `GlyphBucksContract`, `IDScannerCamera`, `BarcodeFirstCapture`, and `ContractorOnboardingPanel` used generic `UploadFile` and persisted returned URL strings directly. Archive/search viewers were hardened to stop emitting raw protected-media URLs or rendering archived ID/thumbprint/hardcopy images directly until an authorized private retrieval path could be proven.

### Batch 14 progress
The application already exposed Base44 private-file primitives (`UploadPrivateFile` + `CreateFileSignedUrl`). Batch 14 introduced `ProtectedEvidence` as the opaque canonical reference layer plus server-side `registerProtectedEvidence` and `getProtectedEvidence` authorization. Live W-9, government-ID, entertainer-license, verification-media, hardcopy-contract, guest-photo, and thumbprint capture paths now use private file URIs; signed URLs are short-lived and generated only for temporary OCR/preview or authorized retrieval. Contract archive queries were additionally venue-scoped.

Batch 15 moved the authorization policy into the `getProtectedEvidence` function package so the deployed function and executable test load the same code. This repaired a cross-function-folder import that caused HTTP 502 at function startup. `npm run check:nups-anonymous-protected-evidence` now proves the deployed endpoint starts and rejects anonymous retrieval with HTTP 401 while returning no protected metadata. The executable matrix proves fail-closed role/classification and cross-venue decisions, including manager same-venue allow, door identity-only allow, and bartender/wrong-venue/tax/biometric denials. It also verifies that contract archives, entertainer credential rosters, transaction evidence search, and W-9 listings do not emit stored protected references as raw links or images. `VIPContract` uploads through `ProtectedEvidence`, resolves contract context server-side, and submits opaque references to the signing function. `npm run check:nups-sensitive-reads` verifies venue scoping for tax, tip, contract, audit, and evidence reads.

Batch 16 reruns these checks inside `check:nups-batch16` and confirms no regression while adding no new public evidence viewer.

### Batch 17 progress
A deployed synthetic private upload succeeded using a real multipart `File`. The resulting signed URL denied anonymous access immediately and again after the requested window; no file URI or signed URL was logged. This validates the private anonymous boundary but cannot distinguish authenticated expiry because no authenticated bearer session was available.

Batch 17 installed `npm run test:nups-batch17-authenticated`, which requires five distinct runtime tokens and executes same-venue manager/door allows, door tax/biometric denial, ordinary staff denial, wrong-venue denial, global behavior, authenticated signed-URL use/expiry, and audit reconciliation without printing tokens or URLs. The runner correctly reports BLOCKED until those human-authenticated sessions are supplied.

Distinct deployed authenticated sessions remain the exact missing proof.

### Batch 17 acceptance status
The repository includes a secret-safe authenticated harness requiring five distinct Base44 sessions and synthetic evidence. Batch 17 registered five disposable plus-address Base44 users, created matching DEMO/SANDBOX `NUPSUser` role bindings, and created a clearly isolated Venue B sandbox configuration without repurposing any employee or customer account.

Base44 still required each disposable user to complete the emailed one-time verification code before password login. The automation safety boundary did not permit submitting those one-time codes, so no bearer session was created and no authenticated result was inferred. The five NUPS identities were suspended, their demo window was closed, and the synthetic Venue B and its rate configuration were disabled. No credential was committed or retained in the sandbox.

This issue remains open until the five-session harness passes and the exact same signed URL succeeds before expiry and is rejected afterward.

### Batch 18 browser-session workaround
`NUPSBatch17Acceptance` now removes the need to extract or copy bearer tokens. Five separately verified disposable users can log in through five browser profiles, open `/NUPSBatch17Acceptance`, run their assigned real-session case, and write only an append-only sanitized result. `recordBatch17AcceptanceResult` independently derives the expected decision from the authenticated NUPS role, evidence classification, and venue, then reconciles the matching `SystemAuditLog` event. Human completion of Base44's emailed OTP is still required and is not bypassed.

---

## NUPS-0010 — Integration maturity is not uniformly persisted

**Severity:** MEDIUM  
**Status:** RESOLVED — GOVERNED MATURITY RECORD ACTIVE

### Resolution
Batch 17 introduced the authoritative `IntegrationMaturity` record keyed by integration, environment, and optional venue. `recordIntegrationMaturity` requires an authenticated integration administrator, denies unauthorized cross-venue writes, rejects secret/private-reference metadata, upserts the current evidence-backed state, and emits `INTEGRATION_MATURITY_RECORDED` security evidence.

The canonical ladder remains:

`configured → connected → authenticated → request_succeeded → response_validated → end_to_end_verified`

Initial records persist the verified state of Base44 functions, private-file storage, Google Drive, Google Analytics, Notion, GitHub source synchronization, and the VenueTerminal boundary. Known limitations remain explicit and no integration is promoted from configuration alone.

---

## NUPS-0011 — Protected identity uploads lack a verified private retrieval boundary

**Severity:** CRITICAL  
**Invariant:** INV-07  
**Status:** OPEN — PRIVATE BOUNDARY GREEN; AUTHENTICATED E2E / EXPIRY PENDING

### Expected
Government IDs, entertainer credentials, W-9 scans, signatures, thumbprint imagery, and signed-contract evidence must be stored non-publicly and retrieved only through an authenticated, role/venue-authorized path.

### Observed
Several live workflows call generic `UploadFile`, retain the returned `file_url`, and later store that URL directly on identity/contract records. The repository does not prove that those returned URLs are signed, temporary, or access-controlled. The generic `FileStorage` schema itself describes `file_url` as a public URL, so its `is_public` metadata flag alone cannot be treated as proof about the underlying object URL.

### Immediate mitigation
Batch 13 removed direct protected-media links/images from `ContractViewer`, `ContractDetailCard`, and `ContractDetailModal`. Presence and hashes remain visible, but raw archived media URLs are not emitted by those viewers.

### Batch 14 implementation
`ProtectedEvidence` now stores opaque private Base44 `file_uri` references and evidence metadata. `registerProtectedEvidence` resolves the authenticated NUPS identity and enforces venue/classification registration rules. `getProtectedEvidence` authorizes by role + venue + evidence classification + purpose context, emits explicit security audit events, and returns only a 120-second signed URL. Live protected capture paths store `protected:<evidence-record-id>` references instead of permanent routable media URLs.

### Batch 15–16 verification
`getProtectedEvidence` and `scripts/check-protected-evidence-policy.mjs` share the same function-local authorization module. The matrix passes for global, manager, door, ordinary staff, classification, and cross-venue cases; access/denial audit payloads contain references and decision metadata, not file URIs, signed URLs, or document content. The deployed function starts successfully and an anonymous HTTP request is denied with 401. A synthetic private-file URL was also denied to an anonymous fetch immediately, so no public anonymous evidence access was obtained. The test guards every known protected archive/list surface against raw URL rendering. `transactionLookup` requires manager-class NUPS identity, rejects cross-venue evidence searches, and returns evidence-presence metadata rather than raw CustomerIdentity or VerificationMedia records. The VIP signing page uses private uploads and opaque evidence references throughout. Batch 16 includes the complete protected-evidence and sensitive-read suite in its aggregate green check.

### Batch 17 progress
Synthetic private upload succeeded. A signed URL remained inaccessible to an anonymous request both immediately and after the requested window, confirming that possession of the URL alone did not grant anonymous access. The temporary diagnostic was retired with HTTP 410 after use.

The permanent authenticated runner and runbook are:

```text
npm run test:nups-batch17-authenticated
docs/runbooks/NUPS-BATCH17-AUTHENTICATED-ACCEPTANCE.md
```

### Remaining resolution
Run the token-driven test with five distinct authenticated users to prove authorized retrieval, wrong-role denial, wrong-venue denial, authenticated signed-URL use, and expiry. Anonymous denial is already proven. Do not re-enable raw archived media viewing until those authenticated tests pass.

### Batch 17 acceptance harness
`docs/runbooks/NUPS-BATCH17-AUTHENTICATED-ACCEPTANCE.md` and the token-only authenticated runner define the required same-venue allow, door-limited allow, wrong-role denial, wrong-venue denial, global-role behavior, 120-second expiry and sanitized audit reconciliation.

Five disposable test accounts and matching NUPS identities were prepared, but Base44 blocked password login until the emailed OTP was completed. Because that human verification step could not be automated safely, every synthetic NUPS identity was suspended and the synthetic Venue B was disabled. The issue remains open until the runner or the browser-session console executes with five verified, distinct authenticated sessions.

### Batch 18 browser-session workaround
The no-token acceptance console prepares synthetic SANDBOX evidence, exercises the deployed `getProtectedEvidence` path in the current browser session, waits beyond the actual signed-link lifetime for the expiry case, clears the URL from component state, and stores only status codes, a one-way URL hash, the expected/observed decision, and audit-presence evidence. This closes the token-handling obstacle without weakening the requirement for five actual Base44 sessions.

---

## NUPS-0012 — API-key UI assumes retrievable plaintext secrets

**Severity:** HIGH  
**Invariant:** INV-07  
**Status:** RESOLVED — ONE-TIME SECRET LIFECYCLE

### Resolution
`DeveloperKeys`, `APIKeyVault`, and the Command Center now display plaintext secrets only from the transient creation/rotation response. Each uses one-time component state with explicit Copy and Dismiss actions; the ordinary APIKey list displays safe metadata and states that the secret cannot be retrieved later.

The APIKey entity persists `secret_key_hash`, public key, environment, status, permissions, rotation/revocation metadata, and no plaintext secret. `generateAPIKey` and `rotateAPIKey` generate server-side, persist only the hash, and return the secret once. Normal security actions revoke rather than hard-delete the record, preserving investigation history.

### Evidence
`npm run check:nups-api-key-secrets` passes and verifies:

- no `secret_key` field exists in the APIKey schema;
- create/rotate persistence contains only the hash;
- persisted list/detail UI does not read `key.secret_key`;
- one-time secrets are not placed in local/session storage;
- audit metadata excludes secret material;
- revocation preserves the APIKey record.

---

## NUPS-0013 — Physical venue devices require one-time commissioning

**Severity:** HIGH  
**Invariant:** INV-05 / INV-07  
**Status:** CONTROL COMPLETE — REAL DEVICE COMMISSIONING PENDING

### Expected
Every production kiosk/station that needs pre-authentication venue context has an admin-approved `VenueTerminal` record whose exact device ID is assigned to the correct venue with `status = active` and `trusted = true`. Unknown, inactive, untrusted, revoked or unbound device IDs fail closed before PIN verification.

### Batch 16 resolution
Batch 16 completed the terminal trust control:

- `manageVenueTerminal` is the only terminal-administration write boundary;
- administration requires an authenticated owner, venue manager, platform administrator or sovereign identity;
- cross-venue administration is denied for non-global roles;
- pending registration is distinct from approval;
- `Approve This Device` / `Approve & Activate` records explicit server-side trust;
- deactivation removes trust without deleting history;
- revocation is preserved and cannot be silently reversed through the normal manager workflow;
- registration, approval, trust changes, deactivation and revocation create security audit events;
- the duplicate terminal-management panel was removed;
- the kiosk explains an unapproved device, displays its non-secret ID, and permits an approval re-check without treating the condition as a bad PIN;
- the legacy TimeClock now sends the canonical device ID;
- `VenuePaymentConfig.terminal_id` no longer confers device trust. `VenueTerminal` is the sole pre-authentication device-to-venue boundary.

### Meaning of “approved”
A browser or terminal stores a stable, non-secret ID such as `NUPS-TERM-<uuid>`. Approval means an authorized manager has matched that exact ID to the physical station and venue, then caused the server to store:

```text
VenueTerminal.terminal_id = exact device ID
VenueTerminal.venue_id    = selected venue
VenueTerminal.status      = active
VenueTerminal.trusted     = true
```

Merely opening NUPS, copying an ID or knowing an employee PIN grants no terminal trust.

### Runtime evidence
Batch 16 proves:

- trusted active terminal → public mode succeeds;
- unknown terminal → HTTP 409 and no venue/payment disclosure;
- inactive terminal → HTTP 403;
- untrusted terminal → HTTP 403;
- revoked terminal → HTTP 403;
- unknown-terminal clock-in is blocked before PIN verification;
- anonymous terminal administration is denied;
- anonymous stale-shift sweep on NKS2 is denied.

The synthetic verification terminal remains permanently revoked and untrusted.

### Operational commissioning remaining
No real physical venue terminal has been falsely registered from this engineering environment. Batch 17 confirmed that the only synthetic terminal remains revoked and untrusted. The exact ID is generated and stored in each physical browser/device, so each real front-door, clock, DJ, manager, scanner, VIP and kiosk station must be commissioned once from that device or by copying its displayed ID into **Venue Admin Settings → Terminals**. This is an installation action, not unfinished engineering code.

---

## NUPS-0014 — Legacy NKS1 clock-in endpoint retirement

**Severity:** HIGH  
**Invariant:** Security / operational availability boundary  
**Status:** RESOLVED — DEPLOYED 410 TOMBSTONE VERIFIED

### Resolution
All supported authentication and session traffic uses `nupsClockInV2`, `pin_lookup_v2` and NKS2 tokens. Every supported caller of `nupsClockIn` was removed, populated PIN lookup indexes were migrated, the legacy schema field was removed, and the old function was replaced by a non-operational tombstone.

### Deployed evidence
The permanent runtime probe now verifies:

```text
nupsClockIn(any action) → HTTP 410
code = NKS1_ENDPOINT_RETIRED
no venue/payment/session/shift data returned
```

The old anonymous maintenance and public-mode behavior is no longer available through NKS1. CI retains both source-level and deployed-runtime assertions so the endpoint cannot quietly grow operational logic again, humanity’s traditional method of resurrecting retired systems.

---

## Closed / controlled findings from this mapping

### NUPS-C001 — No new direct-write bypasses

**Status:** CONTROL PASS  
**Evidence:** `npm run check:nups-write-gateway` passed 2026-08-20 with 287/287 grandfathered writes and zero new bypasses.

### NUPS-C002 — Frozen static rules pass

**Status:** CONTROL PASS  
**Evidence:** `npm run check:nups-frozen-rules` passed 2026-08-20.

### NUPS-C003 — Mode-boundary consolidation guard passes

**Status:** CONTROL PASS  
**Evidence:** `npm run check:nups-isolation` passed 2026-08-20.
