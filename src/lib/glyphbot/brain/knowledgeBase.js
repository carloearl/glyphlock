// DACO 007 Phase A — A3 grounded product knowledge.
// STATUS: DRAFT — PENDING DACO CONTENT APPROVAL (A3-LAW).
// Only public-level, already-published facts drawn from GlyphLock's own site
// content. NO pricing, NO legal terms, NO compliance claims in v1.
// The bot answers GlyphLock questions from THIS source only and says
// "I don't have that detail" rather than inventing.

export const KNOWLEDGE_BASE_STATUS = 'DRAFT_PENDING_DACO_APPROVAL';

export const GLYPHLOCK_KNOWLEDGE = {
  company: {
    name: 'GlyphLock LLC',
    identity: 'GlyphLock LLC is a security technology company. GlyphBot is its AI assistant product, built and operated by GlyphLock.',
  },
  products: [
    {
      name: 'GlyphLock Platform',
      summary: 'Web platform offering secure QR code generation and verification (QR Studio), AI image generation with interactive hotspots (Image Lab), an in-browser hashing lab (SHA hashes, Merkle roots and a block-mining simulation; nothing is written to a real blockchain), AI-assisted security audits, and the GlyphBot AI assistant.',
    },
    {
      name: 'GlyphBot',
      summary: 'GlyphLock\'s AI assistant. GlyphBot main offers security-focused personas including audits, debugging, and analysis. Glyph (the small GlyphBot card in the bottom-right corner of every page) is the site-wide assistant for questions about GlyphLock features, navigation, and troubleshooting.',
    },
    {
      name: 'NUPS',
      summary: 'A venue operating system for hospitality and entertainment businesses — front-of-house registers, staff and entertainer check-in, VIP room management, driver and guest tracking, and settlement/compliance reporting. Public-level overview only.',
    },
    {
      name: 'Interactive Image Studio',
      summary: 'Open /InteractiveImageStudio to try a sample floor plan. Sign in to upload an image, draw rectangular hotspots, assign actions, save and verify. Use /ImageLab for image generation and processing.',
    },
    {
      name: 'QR Studio and steganography',
      summary: 'Open /SecureQRStudio to create and preview a code. Open /SecureQRStudio?tab=stego to embed generated QR text or extract it from a GlyphLock PNG. Hidden text is not encrypted. Keep the original PNG intact.',
    },
    {
      name: 'DCE',
      summary: 'See /DCE for transaction evidence and shift reconciliation. /NUPSLanding describes the venue workflow. Direct authorized operators to https://dce.glyphlock.io. Never infer private activity, payment approval or a dispute outcome.',
    },
    {
      name: 'Roadmap and Agent Brain',
      summary: 'Read /Roadmap for product status. Future plans have no guaranteed dates. Agent Brain is restricted to authorized Site Builder users. Public users can ask questions at /GlyphBot.',
    },
    {
      name: 'GlyphBucks',
      summary: 'A secure venue currency concept: cryptographically signed club scrip issued and redeemed inside NUPS venues, with tamper-evident QR verification. Public-level overview only.',
    },
  ],
  services: [
    'Website and business security audits (via GlyphBot Auditor mode)',
    'Secure QR code generation, tracking, and revocation',
    'AI image generation and interactive image studio',
    'In-browser hash generation (a hashing lab and simulation, not on-chain anchoring)',
  ],
  contact: {
    email: 'carloearl@glyphlock.com',
    phone: '+1-480-886-5588',
    support: 'Glyph (the on-site assistant, bottom-right card) is the fastest support channel; email for billing, technical, or partnership inquiries.',
  },
  explicitly_unknown: [
    'Pricing specifics beyond what is published on the Pricing page — direct users to the Pricing page',
    'Legal terms, contracts, or compliance guarantees — direct users to official GlyphLock channels',
    'NUPS internal operations, financials, or venue-specific data',
  ],
};

/** Render the knowledge base as a compact context block for the model. */
export function renderKnowledgeContext() {
  const kb = GLYPHLOCK_KNOWLEDGE;
  return [
    '[GLYPHLOCK PRODUCT KNOWLEDGE — the ONLY approved source for facts about GlyphLock]',
    `Company: ${kb.company.identity}`,
    'Products:',
    ...kb.products.map((p) => `- ${p.name}: ${p.summary}`),
    'Services offered:',
    ...kb.services.map((s) => `- ${s}`),
    `Contact: ${kb.contact.email} / ${kb.contact.phone}. ${kb.contact.support}`,
    'You do NOT have details on: ' + kb.explicitly_unknown.join('; ') + '.',
    'If asked about GlyphLock facts not listed above, say you don\'t have that detail and offer the contact channels. NEVER invent GlyphLock facts, pricing, or legal claims.',
    '[END GLYPHLOCK PRODUCT KNOWLEDGE]',
  ].join('\n');
}
