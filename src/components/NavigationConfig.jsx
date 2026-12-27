/**
 * UNIFIED NAVIGATION CONFIGURATION
 * Single source of truth for Navbar and Footer
 * PHASE 3B VERIFIED - All routes confirmed to glyphlock.io ONLY
 * NO base44.app references permitted
 */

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
      { label: "Services", page: "Services", visibility: "public" },
      { label: "Solutions by industry", page: "Solutions", visibility: "public" },
      { label: "Partners", page: "Partners", visibility: "public" },
      { label: "Contact", page: "Contact", visibility: "public" },
      { label: "Accessibility", page: "Accessibility", visibility: "public" }
    ]
  },
  {
    label: "Modules",
    visibility: "public",
    items: [
      { label: "QR Studio", page: "SecureQRStudio", visibility: "public" },
      { label: "Steganography", page: "SecureQRStudio?tab=stego", visibility: "public" },
      { label: "Interactive images", page: "InteractiveImageStudio", visibility: "public" },
      { label: "Image Processing", page: "ImageLab", visibility: "public" },
      { label: "AI Image Generator", page: "ImageGenerator", visibility: "public" },
      { label: "GlyphBot Intelligence", page: "GlyphBot", visibility: "public" },
      { label: "GlyphBot Prime UI Forge", page: "GlyphBotForge", visibility: "public" },
      { label: "Agent Brain", page: "AgentBrain", visibility: "admin" },
      { label: "Site Builder · Page Studio", page: "SiteBuilder?view=studio", visibility: "admin" },
      { label: "Security Operations", page: "SecurityOperationsCenter", visibility: "public" },
      { label: "Media Processing Hub", page: "VideoUpload", visibility: "public" },
      { label: "SDK Documentation", page: "SDKDocs", visibility: "public" },
      { label: "Site Intelligence", page: "Sie", visibility: "admin" },
      { label: "System Audit", page: "GlyphLockAudit", visibility: "admin" },
      { label: "DJ Pro Mixer", page: "GlyphBotMixer", visibility: "public" },
      { label: "Project Eclipse", page: "Eclipse", visibility: "public" }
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
      { label: "DCE Evidence", page: "DCE", visibility: "public" },
      { label: "Run a sample shift", page: "DCE#shift", visibility: "public" },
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
      { label: "Documentation", page: "SecurityDocs", visibility: "public" },
      { label: "Dream Team", page: "DreamTeam", visibility: "public" },
      { label: "FAQ", page: "FAQ", visibility: "public" },
      { label: "Roadmap & timeline", page: "Roadmap", visibility: "public" }
    ]
  },
  {
    label: "Account",
    visibility: "public",
    items: [
      { label: "AI Connections", page: "AIConnections", visibility: "public" },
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
      { label: "Services", page: "Services", visibility: "public" },
      { label: "Solutions by industry", page: "Solutions", visibility: "public" },
    { label: "Partners", page: "Partners", visibility: "public" },
    { label: "Contact", page: "Contact", visibility: "public" },
    { label: "Accessibility", page: "Accessibility", visibility: "public" }
  ],
  modules: [
    { label: "QR Studio", page: "SecureQRStudio", visibility: "public" },
      { label: "Steganography", page: "SecureQRStudio?tab=stego", visibility: "public" },
      { label: "Interactive images", page: "InteractiveImageStudio", visibility: "public" },
    { label: "Image Processing", page: "ImageLab", visibility: "public" },
    { label: "AI Image Generator", page: "ImageGenerator", visibility: "public" },
    { label: "GlyphBot Intelligence", page: "GlyphBot", visibility: "public" },
    { label: "Security Operations", page: "SecurityOperationsCenter", visibility: "public" },
    { label: "Media Processing Hub", page: "VideoUpload", visibility: "public" },
    { label: "Security Tools", page: "SecurityTools", visibility: "public" },
    { label: "SDK Documentation", page: "SDKDocs", visibility: "public" },
    { label: "DJ Pro Mixer", page: "GlyphBotMixer", visibility: "public" },
    { label: "DCE Evidence", page: "DCE", visibility: "public" },
    { label: "Project Eclipse", page: "Eclipse", visibility: "public" }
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
    { label: "DCE Evidence", page: "DCE", visibility: "public" },
      { label: "Run a sample shift", page: "DCE#shift", visibility: "public" },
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
    { label: "Documentation", page: "SecurityDocs", visibility: "public" },
    { label: "Dream Team", page: "DreamTeam", visibility: "public" },
    { label: "FAQ", page: "FAQ", visibility: "public" },
    { label: "Roadmap & timeline", page: "Roadmap", visibility: "public" }
  ],
  legal: [
    { label: "Privacy Policy", page: "Privacy", visibility: "public" },
    { label: "Terms of Service", page: "Terms", visibility: "public" },
    { label: "Cookie Policy", page: "Cookies", visibility: "public" }
  ],
  account: [
    { label: "AI Connections", page: "AIConnections", visibility: "public" },
    { label: "Security Settings", page: "AccountSecurity", visibility: "public" },
    { label: "Command Center", page: "CommandCenter", visibility: "public" },
    { label: "Project Updates", page: "ProjectUpdates", visibility: "public" }
  ]
};

export default { NAV, NAV_SECTIONS, FOOTER_LINKS };
