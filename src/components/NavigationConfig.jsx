/**
 * UNIFIED NAVIGATION CONFIGURATION
 * Single source of truth for Navbar and Footer
 * PHASE 3B VERIFIED - All routes confirmed to glyphlock.io ONLY
 * NO base44.app references permitted
 */

import { getProduct } from '@/lib/ontology/catalog';

export const NAV = [
  { label: "Home", href: "/", visibility: "public" },
  { label: "Solutions", href: "/Solutions", visibility: "public" },
  { label: "GlyphBot", href: "/GlyphBot", visibility: "public" },
  { label: "Security Tools", href: "/SecurityTools", visibility: "public" },
  { label: "Protocol Verification", href: "/Consultation", visibility: "public" }
];

export const NAV_SECTIONS = [
  {
    label: "Company",
    visibility: "public",
    items: [
      { label: "About Us", page: "About", visibility: "public" },
      { label: "Founder Story", page: "AboutCarlo", visibility: "public" },
      { label: "Partners", page: "Partners", visibility: "public" },
      { label: "Contact", page: "Contact", visibility: "public" },
      { label: "Accessibility", page: "Accessibility", visibility: "public" }
    ]
  },
  {
    label: "Modules",
    visibility: "public",
    items: [
      { label: getProduct('qrstudio').name, page: "SecureQRStudio", visibility: "public" },
      { label: getProduct('imagelab').name, page: "ImageLab", visibility: "public" },
      { label: "AI Image Generator", page: "ImageGenerator", visibility: "public" },
      { label: getProduct('glyphbot').name, page: "GlyphBot", visibility: "public" },
      { label: "GlyphBot Prime UI Forge", page: "GlyphBotForge", visibility: "public" },
      { label: "Site Builder", page: "SiteBuilder", visibility: "admin" },
      { label: "Security Operations", page: "SecurityOperationsCenter", visibility: "public" },
      { label: "Media Processing Hub", page: "VideoUpload", visibility: "public" },
      { label: "SDK Documentation", page: "SDKDocs", visibility: "public" },
      { label: "Site Intelligence", page: "Sie", visibility: "admin" },
      { label: "System Audit", page: "GlyphLockAudit", visibility: "admin" },
      { label: getProduct('djmixer').name, page: "GlyphBotMixer", visibility: "public" }
    ]
  },
  {
    label: "Financial",
    visibility: "public",
    items: [
      { label: "GlyphLock Financial", page: "GlyphLockFinancial", visibility: "public" },
      { label: "Blockchain Verification", page: "Blockchain", visibility: "public" },
      { label: "Security Tools", page: "SecurityTools", visibility: "public" },
    ]
  },
  {
    // Single entry — operators authenticate at the Landing/Gateway, then the
    // NUPS sidebar takes over. No more public dropdown listing every
    // operator surface (Front Door, Register, Accounting, …) — those live
    // inside the NUPS sidebar, only visible after sign-in.
    label: "NUPS",
    visibility: "public",
    items: [
      { label: "Open NUPS Portal", page: "NUPSLanding", visibility: "public" },
      { label: getProduct('dce').name, page: "DCE", visibility: "public" },
      { label: "Oracle OHIP Integration", page: "NUPSLanding#nups-integrations", visibility: "public" },
    ]
  },
  {
    label: "Protocols",
    visibility: "public",
    items: [
      { label: "Master Covenant", page: "GovernanceHub", visibility: "public" },
      { label: "Protocol Verification", page: "Consultation", visibility: "public" },
      { label: "Trust & Security", page: "TrustSecurity", visibility: "public" },
      { label: "NIST Challenge", page: "NISTChallenge", visibility: "public" },
      { label: "Technical Evidence", page: "TechnicalEvidence", visibility: "public" }
    ]
  },
  {
    label: "Resources",
    visibility: "public",
    items: [
      { label: "System Map", page: "SystemMap", visibility: "public" },
      { label: "Documentation", page: "SecurityDocs", visibility: "public" },
      { label: "Dream Team", page: "DreamTeam", visibility: "public" },
      { label: "FAQ", page: "FAQ", visibility: "public" },
      { label: "Roadmap", page: "Roadmap", visibility: "public" }
    ]
  },
  {
    label: "Account",
    visibility: "public",
    items: [
      { label: "Security Settings", page: "AccountSecurity", visibility: "public" },
                  { label: "Command Center", page: "CommandCenter", visibility: "public" },
                  { label: "Project Updates", page: "ProjectUpdates", visibility: "public" }
                ]
              }
            ];

export const FOOTER_LINKS = {
  company: [
    { label: "About Us", page: "About", visibility: "public" },
    { label: "Founder Story", page: "AboutCarlo", visibility: "public" },
    { label: "Partners", page: "Partners", visibility: "public" },
    { label: "Contact", page: "Contact", visibility: "public" },
    { label: "Accessibility", page: "Accessibility", visibility: "public" }
  ],
  modules: [
    { label: getProduct('qrstudio').name, page: "SecureQRStudio", visibility: "public" },
    { label: getProduct('imagelab').name, page: "ImageLab", visibility: "public" },
    { label: "AI Image Generator", page: "ImageGenerator", visibility: "public" },
    { label: getProduct('glyphbot').name, page: "GlyphBot", visibility: "public" },
    { label: "Security Operations", page: "SecurityOperationsCenter", visibility: "public" },
    { label: "Media Processing Hub", page: "VideoUpload", visibility: "public" },
    { label: "Security Tools", page: "SecurityTools", visibility: "public" },
    { label: "SDK Documentation", page: "SDKDocs", visibility: "public" },
    { label: getProduct('djmixer').name, page: "GlyphBotMixer", visibility: "public" },
    { label: getProduct('dce').name, page: "DCE", visibility: "public" }
  ],
  financial: [
    { label: "GlyphLock Financial", page: "GlyphLockFinancial", visibility: "public" },
    { label: "Blockchain Verification", page: "Blockchain", visibility: "public" },
    { label: "Security Tools", page: "SecurityTools", visibility: "public" },
  ],
  nups: [
    // Single public entry point. Every operator surface (Hub, Register,
    // Receipts, Driver Payouts, Front Door, Tonight, Accounting,
    // Contracts) lives inside the NUPS sidebar after authentication.
    { label: "Open NUPS Portal", page: "NUPSLanding", visibility: "public" },
    { label: getProduct('dce').name, page: "DCE", visibility: "public" },
    { label: "Oracle OHIP Integration", page: "NUPSLanding#nups-integrations", visibility: "public" },
  ],
  protocols: [
    { label: "Master Covenant", page: "GovernanceHub", visibility: "public" },
    { label: "Protocol Verification", page: "Consultation", visibility: "public" },
    { label: "Trust & Security", page: "TrustSecurity", visibility: "public" },
    { label: "NIST Challenge", page: "NISTChallenge", visibility: "public" },
    { label: "Technical Evidence", page: "TechnicalEvidence", visibility: "public" }
  ],
  resources: [
    { label: "System Map", page: "SystemMap", visibility: "public" },
      { label: "Documentation", page: "SecurityDocs", visibility: "public" },
    { label: "Dream Team", page: "DreamTeam", visibility: "public" },
    { label: "FAQ", page: "FAQ", visibility: "public" },
    { label: "Roadmap", page: "Roadmap", visibility: "public" }
  ],
  legal: [
    { label: "Privacy Policy", page: "Privacy", visibility: "public" },
    { label: "Terms of Service", page: "Terms", visibility: "public" },
    { label: "Cookie Policy", page: "Cookies", visibility: "public" }
  ],
  account: [
    { label: "Security Settings", page: "AccountSecurity", visibility: "public" },
    { label: "Command Center", page: "CommandCenter", visibility: "public" },
    { label: "Project Updates", page: "ProjectUpdates", visibility: "public" }
  ]
};

export default { NAV, NAV_SECTIONS, FOOTER_LINKS };