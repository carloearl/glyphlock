/** Public product meanings. No customer records, credentials, or runtime permissions. */
export const ONTOLOGY_VERSION = '1.0.0';
export const REVIEWED_AT = '2026-12-11';
export const ORIGIN = 'https://glyphlock.io';
export const VOCAB = `${ORIGIN}/ontology#`;
export const IDS = Object.freeze({ organization: `${ORIGIN}/#organization`, website: `${ORIGIN}/#website`, platform: `${ORIGIN}/#platform`, founder: `${ORIGIN}/#carloearl` });

export const LAYERS = [
  { id: 'CREATE', name: 'Create', description: 'Make images, music, media, and interactive experiences.' },
  { id: 'INTELLIGENCE', name: 'Intelligence', description: 'Research, analyze, and draft with human review.' },
  { id: 'VERIFY', name: 'Verify', description: 'Inspect identifiers, payloads, signatures, and evidence references.' },
  { id: 'OPERATE', name: 'Operate', description: 'Run venue workflows and record what happened.' },
  { id: 'PROTECT', name: 'Protect', description: 'Apply access boundaries and review security activity.' },
  { id: 'GOVERN', name: 'Govern', description: 'Define responsibilities, policies, and evidence standards.' },
  { id: 'CONNECT', name: 'Connect', description: 'Plan and implement connections to external systems.' },
];

const capabilityRows = [
  ['admissions', 'Door admissions and guest visits'], ['identity-assist', 'Operator-confirmed ID assistance'],
  ['register', 'Register and sales records'], ['vip-agreements', 'VIP agreements and assent'],
  ['attendance', 'Staff attendance'], ['entertainer-check-in', 'Entertainer check-in'],
  ['dj-rotation', 'DJ rotations'], ['playlist-submission', 'Entertainer playlist submission'],
  ['closeout', 'Shift closeout and reconciliation'], ['evidence-export', 'PDF and JSON evidence exports'],
  ['audit-history', 'Attributed audit history'], ['payouts', 'Payout records'],
  ['stored-value', 'GlyphBucks issuance and redemption records'], ['ledger', 'Ledgers and settlement records'],
  ['qr-payload', 'Structured QR payloads'], ['qr-verification', 'QR signing and verification workflows'],
  ['scan-history', 'Scan history'], ['image-generation', 'Image generation'], ['image-analysis', 'Image analysis'],
  ['image-hotspots', 'Interactive image hotspots'], ['assistant', 'AI-assisted research and drafting'],
  ['site-audit', 'Site analysis and finding review'], ['dj-mixer', 'DJ mixer and playlist workspace'],
  ['visualizer', 'Fable visualizer'], ['security-visibility', 'Security activity visibility'],
  ['governance', 'Governance documentation'], ['evidence-methods', 'Evidence review methodology'],
  ['api-guidance', 'API and SDK guidance'], ['system-integration', 'Systems integration services'],
  ['custom-software', 'Custom software development'], ['media-upload', 'Media upload and sharing'],
  ['hash-verification', 'Hash and provenance tools'],
];
export const CAPABILITIES = capabilityRows.map(([key, name]) => ({ key, id: `${VOCAB}capability-${key}`, name }));
const capabilityNames = Object.fromEntries(CAPABILITIES.map(c => [c.key, c.name]));

const rows = [
  {
    key: 'nups', name: 'NUPS', aliases: ['Nexus Unified Portal System'], kind: 'suite', layer: 'OPERATE', route: '/NUPSLanding',
    description: 'GlyphLock’s venue operations suite for guest entry, registers, VIP agreements, staff and entertainer workflows, DJ tools, stored-value records, and reconciliation.',
    capabilityIds: ['admissions', 'register', 'vip-agreements', 'attendance', 'entertainer-check-in', 'dj-mixer', 'visualizer', 'stored-value', 'closeout', 'audit-history'],
    related: ['dce', 'financial', 'djmixer', 'qrstudio'], scopeNote: 'Venue operations within the GlyphLock application. Access and enabled workflows depend on the venue and role.',
    sources: ['ARCHITECTURE.md', 'src/pages/NUPSLanding.jsx'],
  },
  {
    key: 'dce', name: 'NUPS DCE', aliases: ['DCE', 'GlyphLock DCE', 'DCE Evidence'], kind: 'application', layer: 'OPERATE', route: '/DCE', applicationUrl: 'https://dce.glyphlock.io',
    description: 'A dedicated venue operations and evidence application connecting door and ID activity, VIP agreements, bar sales, staff attendance, entertainer check-in, DJ rotations and playlists, shift closeout, and evidence exports.',
    capabilityIds: ['admissions', 'identity-assist', 'vip-agreements', 'register', 'attendance', 'entertainer-check-in', 'dj-rotation', 'playlist-submission', 'closeout', 'evidence-export', 'audit-history'],
    related: ['nups', 'financial', 'djmixer'], scopeNote: 'A separate application at dce.glyphlock.io. Shared terminology does not imply shared records or automatic synchronization with NUPS.',
    sources: ['src/pages/DCE.jsx', 'NUPS DCE: src/pages/Door.jsx', 'NUPS DCE: src/pages/VipAgreementIntake.jsx', 'NUPS DCE: src/pages/DjBoard.jsx', 'NUPS DCE: src/pages/DjSongRequest.jsx', 'NUPS DCE: src/components/dce/entertainers/EntertainerSignInPanel.jsx', 'NUPS DCE: src/pages/DailyClose.jsx', 'NUPS DCE: base44/functions/dceEvidence/entry.ts'],
  },
  {
    key: 'qrstudio', name: 'GlyphLock QR Studio', aliases: ['QR Studio', 'Secure QR Studio', 'QR Verification'], kind: 'module', layer: 'VERIFY', route: '/SecureQRStudio',
    description: 'Create structured QR payloads and work with branded codes, scan history, signing options, and verification.',
    capabilityIds: ['qr-payload', 'qr-verification', 'scan-history'], related: ['imagelab', 'nups', 'sdkdocs'], scopeNote: 'Verification results describe the specific payload and checks performed.', sources: ['src/pages/SecureQRStudio.jsx'],
  },
  {
    key: 'imagelab', name: 'GlyphLock Image Lab', aliases: ['Image Lab', 'Image Processing'], kind: 'module', layer: 'CREATE', route: '/ImageLab',
    description: 'Generate and analyze images, create interactive hotspots, and retain context for visual media workflows.',
    capabilityIds: ['image-generation', 'image-analysis', 'image-hotspots'], related: ['qrstudio', 'glyphbot', 'media'], scopeNote: 'Generated media and analysis remain distinct from source evidence.', sources: ['src/pages/ImageLab.jsx'],
  },
  {
    key: 'glyphbot', name: 'GlyphBot', aliases: ['GlyphBot Intelligence'], kind: 'application', layer: 'INTELLIGENCE', route: '/GlyphBot',
    description: 'AI assistance for research, code analysis, site audits, support, and workflow drafting under human control.',
    capabilityIds: ['assistant', 'site-audit'], related: ['imagelab', 'governance', 'security'], scopeNote: 'Assistance and summaries do not confer authority to approve entry, sign agreements, or post financial records.', sources: ['src/pages/GlyphBot.jsx'],
  },
  {
    key: 'financial', name: 'GlyphLock Financial', aliases: ['Financial workflows'], kind: 'workspace', layer: 'OPERATE', route: '/GlyphLockFinancial',
    description: 'Financial workflows for ledgers, settlements, payout records, reconciliation, and operational reporting.',
    capabilityIds: ['ledger', 'payouts', 'closeout'], related: ['nups', 'dce', 'governance'], scopeNote: 'The financial software workspace connects venue records to accounting and reconciliation workflows.', sources: ['ARCHITECTURE.md', 'src/pages/GlyphLockFinancial.jsx'],
  },
  {
    key: 'djmixer', name: 'DJ Pro Mixer', aliases: ['GlyphBot Mixer'], kind: 'workspace', layer: 'CREATE', route: '/GlyphBotMixer',
    description: 'A DJ workspace connecting mixer controls, playlists, and the Fable visualizer for creator and venue use.',
    capabilityIds: ['dj-mixer', 'visualizer'], related: ['nups', 'dce', 'glyphbot'], scopeNote: 'The Fable visualizer belongs to this GlyphLock workspace; DCE’s DJ rotation and playlist tools are separate features.', sources: ['src/pages/GlyphBotMixer.jsx', 'ARCHITECTURE.md'],
  },
  {
    key: 'security', name: 'Security Operations', aliases: ['Security Operations Center'], kind: 'workspace', layer: 'PROTECT', route: '/SecurityOperationsCenter',
    description: 'Review security activity, access visibility, and audit events within the platform’s existing permission boundaries.',
    capabilityIds: ['security-visibility', 'audit-history'], related: ['nups', 'glyphbot', 'governance'], scopeNote: 'Operational visibility and independent security assurance are separate claims.', sources: ['src/pages/SecurityOperationsCenter.jsx'],
  },
  {
    key: 'governance', name: 'Governance Hub', aliases: ['Master Covenant governance'], kind: 'framework', layer: 'GOVERN', route: '/GovernanceHub',
    description: 'Governance documentation covering responsibilities, review methodology, evidence discipline, and the Master Covenant framework.',
    capabilityIds: ['governance', 'evidence-methods'], related: ['nups', 'dce', 'security', 'sdkdocs'], scopeNote: 'A framework and its documentation have a different role from software enforcement or third-party certification.', sources: ['src/pages/GovernanceHub.jsx'],
  },
  {
    key: 'sdkdocs', name: 'GlyphLock SDK Documentation', aliases: ['SDK Documentation', 'GlyphLock SDK', 'API documentation'], kind: 'documentation', layer: 'CONNECT', route: '/SDKDocs',
    description: 'Technical guidance for authentication, QR generation and verification, webhooks, error handling, and integrations.',
    capabilityIds: ['api-guidance'], related: ['qrstudio', 'services', 'nups'], scopeNote: 'A documented interface and a configured, tested external connection are separate states.', sources: ['src/pages/SDKDocs.jsx'],
  },
  {
    key: 'services', name: 'Software and integration services', aliases: ['Custom software', 'Integration Layer', 'AI engineering'], kind: 'service', layer: 'CONNECT', route: '/Services',
    description: 'Custom software, systems integration, AI-assisted workflows, and deployment support built around the customer’s operation.',
    capabilityIds: ['custom-software', 'system-integration', 'api-guidance'], related: ['nups', 'qrstudio', 'glyphbot', 'sdkdocs'], scopeNote: 'Provider connections are evaluated individually for their environment and scope.', sources: ['src/pages/Services.jsx'],
  },
  {
    key: 'media', name: 'Media Upload Hub', aliases: ['Media Processing Hub'], kind: 'module', layer: 'CREATE', route: '/VideoUpload',
    description: 'Upload supported media, obtain shareable URLs, and create QR codes for approved media workflows.',
    capabilityIds: ['media-upload', 'qr-payload'], related: ['imagelab', 'qrstudio'], scopeNote: 'Publicly shared media and protected operational evidence use different access paths.', sources: ['src/pages/VideoUpload.jsx'],
  },
  {
    key: 'securitytools', name: 'Security Tools', aliases: ['Verification tools'], kind: 'module', layer: 'VERIFY', route: '/SecurityTools',
    description: 'Tools for hashes, verification, and provenance-related inspection.',
    capabilityIds: ['hash-verification'], related: ['qrstudio', 'security', 'governance'], scopeNote: 'A matching hash establishes byte consistency against a reference; it does not by itself establish who created a record.', sources: ['src/pages/SecurityTools.jsx'],
  },
];

export const PRODUCTS = rows.map(p => Object.freeze({ ...p, id: `${ORIGIN}/#${p.key}`, capabilities: p.capabilityIds.map(k => capabilityNames[k]), reviewedAt: REVIEWED_AT }));
export const getProduct = key => PRODUCTS.find(p => p.key === key);

/** Explicit public-page subject mappings. Other public pages describe the ecosystem. */
export const PAGE_SUBJECTS = Object.freeze({
  Home: 'platform', About: 'organization', AboutCarlo: 'founder', Contact: 'organization', Partners: 'organization', DreamTeam: 'organization',
  DCE: 'dce', NUPSLanding: 'nups', CaseStudyNUPS: 'nups', CaseStudyOracleOHIP: 'nups', OracleOHIPMilestone: 'nups',
  SecureQRStudio: 'qrstudio', ImageLab: 'imagelab', ImageGenerator: 'imagelab', InteractiveImageStudio: 'imagelab',
  GlyphBot: 'glyphbot', GlyphBotMixer: 'djmixer', GlyphLockFinancial: 'financial', SecurityOperationsCenter: 'security', SecurityTools: 'securitytools',
  GovernanceHub: 'governance', MasterCovenant: 'governance', TrustSecurity: 'governance', CodeOfEthics: 'governance',
  ProvenanceMethodology: 'governance', CaseStudyCovenantVictory: 'governance', TechnicalEvidence: 'governance',
  SDKDocs: 'sdkdocs', SecurityDocs: 'sdkdocs', Services: 'services', Consultation: 'services', VideoUpload: 'media',
});

export function subjectIdForPage(key) {
  const subject = PAGE_SUBJECTS[key] || 'platform';
  return IDS[subject] || getProduct(subject)?.id || IDS.platform;
}

export function searchProducts(query = '', layer = 'ALL') {
  const words = query.trim().toLocaleLowerCase('en-US').split(/\s+/).filter(Boolean);
  return PRODUCTS.filter(p => (layer === 'ALL' || p.layer === layer) && words.every(word =>
    [p.name, ...p.aliases, p.description, ...p.capabilities].join(' ').toLocaleLowerCase('en-US').includes(word)));
}
