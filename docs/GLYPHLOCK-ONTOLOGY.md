# GlyphLock ontology v1

Reviewed: December 11, 2026. Implementation status: review branch; a successful build is not a production release.

## What this applies

The ontology is a shared definition of the things in GlyphLock and their relationships. It separates the company, platform, software, services, capabilities, operating records, evidence, and release state. It is implemented as an additive JavaScript registry with a JSON-LD export. It does not require a graph database or change existing records.

The public application consumes the same catalog in the homepage product cards, interactive architecture explorer, navigation labels, DCE introduction, GlyphBot public knowledge descriptions, the searchable System Map, and generated discovery files. The public SEO allowlist supplies all 43 page descriptions and subjects.

## Canonical identity

| Thing | Meaning | Stable identity |
| --- | --- | --- |
| GlyphLock LLC | Organization | `https://glyphlock.io/#organization` |
| GlyphLock platform | Product ecosystem | `https://glyphlock.io/#platform` |
| GlyphLock website | Website describing the ecosystem | `https://glyphlock.io/#website` |
| Carlo Earl | Founder profile subject | `https://glyphlock.io/#carloearl` |
| NUPS | Nexus Unified Portal System; venue operations within the GlyphLock app | `https://glyphlock.io/#nups` |
| NUPS DCE | Separate venue operations and evidence application | `https://glyphlock.io/#dce` |

The vocabulary namespace is `https://glyphlock.io/ontology#`. Existing product IDs are retained. A page has its own `#webpage` ID and an `about` relationship to its subject. An article is a separate `#article` node. Membership in the ecosystem does not assert shared storage, a working integration, certification, or production readiness.

## Source files and consumers

| Source | Responsibility |
| --- | --- |
| `src/lib/ontology/catalog.js` | Product identities, aliases, purposes, capabilities, related products, public-page subjects, and implementation references |
| `src/lib/ontology/domain.js` | Record meanings, relationships, readiness definitions, and existing NUPS schema mappings |
| `src/lib/ontology/publicGraph.js` | Explicit allowlisted public projections and JSON-LD generation |
| `src/pages/SystemMap.jsx` | Searchable, responsive explanation of the ecosystem |
| `scripts/generate-ontology.mjs` | Generates the public vocabulary, knowledge file, and static identity graph |
| `scripts/test-ontology.mjs` | Identity, relationship, mapping, disclosure, and generated-file regression checks |

Generated outputs are `public/ontology.jsonld`, `public/knowledge.json`, and the `identity-schema` block in `index.html`. The footer and SEO alternate link point to the generated public knowledge file. The old `glyphlockKnowledge` backend endpoint is a compatibility surface; it was not changed in this frontend-only implementation.

## Product coverage

The catalog covers NUPS, NUPS DCE, GlyphLock QR Studio, GlyphLock Image Lab, GlyphBot, GlyphLock Financial workflows, DJ Pro Mixer, Security Operations, Governance Hub, SDK Documentation, software and integration services, the Media Upload Hub, and Security Tools. The seven purposes—Create, Intelligence, Verify, Operate, Protect, Govern, Connect—are taxonomy concepts, not legal entities or readiness levels.

DCE is described from its current implementation: admissions and operator-confirmed ID workflows, VIP agreements, bar and other sales activity, staff attendance, entertainer check-in, DJ rotations and submitted songs/playlists, shift reconciliation, and evidence export. DCE DJ sources do not establish a Fable visualizer; that capability belongs to the main GlyphLock mixer workspace.

## Operational meanings

Guest profile and visit are separate. Matching names are not identity resolution. `VIPGuest` maps to a guest projection, not to the canonical person or to every visit. `EntertainerShift` maps to participation rather than being treated as an entire venue shift.

A sale, payment, fee, tip, batch, ledger entry, and closeout are distinct. `POSBatch` is a sales batch; its existence does not prove processor settlement. NUPS financial formulas remain in their existing accounting code. GlyphBucks issuance is stored-value liability and stays outside NUPS `total_sales`. DCE keeps its own verified lane meanings: revenue equals cash plus card plus lane fee, while collected adds tips. This layer does not calculate money or move it.

An agreement can be drafted before acceptance. The agreement class describes the record of terms; assent and execution state establish acceptance. Signature images, attestations, terms versions, receipts, evidence assets, audit events, and evidence packages remain distinct records. The ontology's relationships describe meaning; they are not assertions that every row has all links or that any exported document is legally sufficient.

Venue, business date, actor, and REAL/DEMO/SANDBOX context remain part of operational meaning. Existing authorization, identity rebind, write gateways, protected evidence, retention, and accounting controls remain authoritative.

## Readiness

1. **Built:** the implementation exists for the stated scope.
2. **Complete:** the agreed acceptance criteria have been checked for that version and scope.
3. **Live:** that version is deployed to the intended environment and the production checks are recorded.

These definitions do not assign a status to every product. Deployment audience and feature completeness are separate facts. A deployed platform does not automatically make every module live or complete.

## Extending the model

1. Inspect the implementation and existing vocabulary before adding a new concept.
2. Reuse the stable ID when changing a title or adding an alias. Do not use aliases to merge a component with its parent product.
3. Add capability and relationship references only when their targets exist. State integration scope separately from relatedness.
4. For a new public route, add its SEO record, subject mapping where applicable, route, sitemap entry, and navigation entry. Do not add an authenticated operational route to the public SEO allowlist.
5. Run `npm run generate:ontology`, `npm run test:ontology`, and the existing SEO check. Generated-file equality tests detect drift.
6. Follow the repository's existing branch, review, required CI, and release rules.

## Verification and release review

The targeted tests cover unique stable identities and aliases, resolvable capabilities and relationships, real NUPS schema mappings, page-versus-product identity, all public-page subjects, explicit public field projection, separation of services/frameworks from products, DCE versus mixer capability scope, Built/Complete/Live definitions, and generated-file consistency.

This change contains no entity migrations, production record queries, payment changes, signing changes, or authorization changes. Its material impact is public navigation, wording, discoverability, and the operational help surface. Rollback consists of reverting the ontology change set and deploying the prior approved frontend; no data rollback is required.

## Research basis

- W3C OWL 2 Primer: classes, individuals, relationships, and the limits of open-world reasoning: https://www.w3.org/TR/owl2-primer/
- W3C RDF Concepts: identifiers and subject–predicate–object statements: https://www.w3.org/TR/rdf11-concepts/
- W3C SKOS Reference: labels, aliases, and concept schemes: https://www.w3.org/TR/skos-reference/
- W3C JSON-LD 1.1: machine-readable linked identities in JSON: https://www.w3.org/TR/json-ld11/
- W3C PROV-O: provenance entities, activities, actors, and derivation: https://www.w3.org/TR/prov-o/
- W3C SHACL: explicit graph constraints; a possible later boundary if RDF instance validation is introduced: https://www.w3.org/TR/shacl/
- Google structured-data policies: markup must describe visible, accurate content: https://developers.google.com/search/docs/appearance/structured-data/sd-policies

The implementation uses RDF/RDFS class and property descriptions, SKOS purpose concepts, Schema.org public types, and JSON-LD. PROV-O and SHACL informed the boundaries; this release does not claim a provenance verifier, OWL reasoner, or deployed SHACL engine.
