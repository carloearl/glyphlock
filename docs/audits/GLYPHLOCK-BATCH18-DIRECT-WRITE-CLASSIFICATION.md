# GlyphLock Batch 18 Direct-Write Classification

**Generated:** 2026-08-23T08:36:51.707Z  
**Original baseline:** 287  
**Batch 18 start:** 161  
**Batch 18 end:** 120 / 287

| Category | Count | Batch 18 treatment |
|---|---:|---|
| Live high-risk NUPS business bypasses | 0 | Already governed in prior batches |
| Live-medium NUPS business bypasses | 0 | Already governed in prior batches |
| Live GlyphLock business bypasses outside NUPS | 0 | 41 calls migrated in Batch 18 |
| Explicit security/admin audit events | 33 | Retained as explicit append-only evidence |
| Domain events | 12 | Retained as canonical event writes |
| Operational telemetry | 13 | Retained as observational telemetry |
| Demo | 16 | Retained in isolated DEMO paths |
| Seed | 15 | Retained in controlled seed/reset utilities |
| Sandbox | 7 | Retained in SANDBOX-only workflows |
| Legacy/unmounted | 9 | Retained for compatibility pending separate retirement evidence |
| Gateway/audit internals | 15 | Retained as canonical implementation writes |
| **Total retained** | **120** | Classified, not hidden |

## Batch 18 migrated workstreams

| Workstream | Calls migrated |
|---|---:|
| Governance, registry, ADR, and deployment evidence | 12 |
| Consultation, contact, preferences, and private conversation | 8 |
| QR, hotspot, and interactive-image lifecycle | 16 |
| Usage metering, feedback, and partner content | 5 |
| **Total** | **41** |

A retained direct audit or telemetry append is not automatically a business-write bypass. Future reductions require entity-specific evidence that the call should move or the code is safe to retire.

## 2026-12-16 · Blockchain Lab migration

The current count is **116 / 287**. Four direct calls in Blockchain.jsx that saved hash generation, tree construction, simulated mining and hash comparisons moved to saveLabActivity. The account comes from the authenticated session. The handler validates the operation and digest fields, limits metadata to the relevant operation and drops input text. These remain user-reported lab results. No public-chain timestamp is implied.

The direct-write check explicitly rejects reintroducing BlockchainActivity mutations anywhere in the frontend. The card and chain tests cover caller ownership, discarded plaintext, recomputed comparisons and invalid mining results. Batch 18 totals above describe the original checkpoint.
