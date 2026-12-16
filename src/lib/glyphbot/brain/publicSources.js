// Public product references only. No chat, account, upload, live ledger or audit data.
import { modules } from '../../../components/home/systemMapData.js';

const reference = (id, title, path, keywords, body) => ({ id, title, path, keywords, body });

// Reuse the published system map so future capability edits reach both assistants.
const mapSources = modules.map(m => reference(
  'map-' + m.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
  m.name, '/' + m.route, m.capabilities.join(' '),
  [m.what, 'Features include ' + m.capabilities.join(', ') + '.', m.evidence].join(' ')
));

export const publicSources = [
  reference('overview','GlyphLock','/','glyphlock company ecosystem overview platform build verify operate system map seven layers orbit',
    'GlyphLock LLC builds GlyphBot, QR Studio, interactive image tools, NUPS venue operations and DCE transaction evidence. Use the homepage system map to explore the products and how they connect.'),
  reference('assistant','GlyphBot','/GlyphBot','glyphbot glyph chatbot persona assistant help history voice live research chat drafts',
    'GlyphBot is the GlyphLock assistant for general questions, research and code review. Choose a persona, ask a question or attach a file. In the Glyph card, Web turns on public search. Open Voice profiles to preview Rowan, Nyx, Pulse, Atlas, Halo or Cipher. Studio audio requires sign-in. Live mode expands public web research. Starter questions fill the message field. Review the draft before sending.'),
  reference('brain','Agent Brain','/Roadmap?product=ai','agentbrain agent brain sitebuilder site builder assistant modes reconnect saved conversation',
    'Agent Brain is a restricted tool inside Site Builder. Authorized users can load saved Site Builder conversations. GlyphBot and Agent Brain can retrieve relevant public product references for questions. Retrieval does not grant access to private records.'),
  reference('retrieval','Retrieval-augmented generation','/Roadmap?product=ai','rag retrieval augmented citations citation references grounding bm25',
    'GlyphBot and Agent Brain search public GlyphLock guides with BM25 keyword ranking. Expand Matching references to inspect excerpts before sending. The model receives up to three passages and a request to cite relevant pages. The index excludes private conversations, uploaded files and venue records.'),
  reference('tour','Platform tour','/','dream team ball intelligence shot orbit seven layers system map guided tour pause marquee integrations',
    'The homepage orbit opens seven products. Use System Map to choose a layer, pause the tour, and expand Connections + Evidence. The Intelligence section links to Dream Team. View all opens the searchable marquee list.'),
  reference('qr-create','QR Studio','/SecureQRStudio','qr qrcode generate print create link website wifi vcard contact sms email event calendar location gps customize scan preview',
    'Choose Create, select a type and fill the required fields. The nine forms are website, plain text, email, phone, SMS, WiFi, vCard, GPS location and calendar event. Review the design preview, customize the code and test the printed destination with a scanner.'),
  reference('png','PNG steganography','/SecureQRStudio?tab=stego','stego steganography steganographic hide hidden extract recover embed png encrypted encryption decode checksum secret original payload',
    'Generate a QR code, open Steganography, select Encode and choose a cover image. Keep the exported PNG. Select Decode to recover text from the unchanged original. Resizing, re-saving or converting to JPEG may destroy the payload. Hidden text is unencrypted. A checksum detects accidental damage and does not prove authenticity.'),
  reference('hotspots','Interactive Image Studio','/InteractiveImageStudio','hotspot clickable image interactive tap floor plan rectangle touch zoom action',
    'Open the sample floor plan or sign in to upload an image. Draw a rectangle over an area, choose its action, then preview the image and test the hotspot before saving. Use Image Lab for image generation.'),
  reference('venue','NUPS','/NUPSLanding','nups venue vip register front door checkin admission payout cash drawer closeout shift reconciliation staff',
    'NUPS covers front door check-in, registers, staff and entertainer workflows, VIP rooms, drivers, payouts and shift reporting. For a shift review, compare the counted drawer with the recorded cash, check payouts and reconcile exceptions with the related receipts.'),
  reference('contracts','DCE','/DCE','dce transaction receipt contract agreements dispute evidence closeout chargeback signature trace card signed sale',
    'DCE connects a transaction to the signed agreement, receipt, payment reference and related staff actions. Review the record with the relevant shift report. Authorized venue operators can sign in at dce.glyphlock.io. A receipt alone does not establish a dispute outcome.'),
  reference('stored-value','GlyphBucks','/NUPSLanding','glyphbucks currency scrip redemption',
    'GlyphBucks is the venue stored-value program in NUPS. It links notes to records for issuance, redemption and reconciliation. Ask an authorized operator to check a particular balance.'),
  reference('timeline','Product roadmap','/Roadmap','roadmap timeline milestone planned progress delivered release date',
    'Filter the roadmap by GlyphBot, Images & QR, NUPS & DCE or Platform. Delivered, In progress and Planned represent different states. Planned work has no fixed delivery date.'),
  reference('hash','Blockchain Lab','/Blockchain','hash sha merkle blockchain timestamp proof bitcoin txid inclusion block header bundle',
    'Check a Bitcoin transaction ID against the Merkle root in a block header. The explorer supplies the chain view. Hash local text or files, build a Merkle tree or simulate mining. Signed-in users can compare an exported proof with their saved lab history. Lab operations do not publish anything to Bitcoin.'),
  reference('contact','Contact GlyphLock','/Contact','contact support email phone reach glyphlock',
    'Use the contact form for support and partnership questions. For sales, email sales@glyphlock.io or call (480) 886-5588.'),
  reference('consult','Consultation','/Consultation','consultation project proposal booking custom software website quote',
    'Open Consultation to discuss a project, ask about a service or confirm product details with the team.'),
  reference('pricing','Pricing','/Pricing','pricing subscription prices plan price',
    'Consult the published pricing page or ask the team for current terms. Do not estimate charges.'),
  reference('developer','Developer documentation','/SDKDocs','sdk developer documentation api connection',
    'Use the SDK documentation to check integration examples. Availability of a provider or permission cannot be inferred from the presence of a logo.'),
  reference('services','Services','/Services','services integration implementation installation onsite design business tools website development', 'Explore image creation, interactive content, QR workflows, AI assistance and venue operations. Use Consultation to discuss a particular integration or project.'),
  reference('policy','Privacy policy','/Privacy','privacy personal information policy','The privacy page describes data handling. Refer to the current policy for details.'),
  reference('governance','Governance Hub','/GovernanceHub','master covenant governance protocol','The Master Covenant documents GlyphLock governance concepts. It does not establish legal rights, guarantees or certification.'),
  reference('qr-design','QR design and scan checks','/SecureQRStudio?tab=customize','qr customize appearance branding color logo contrast quiet zone error correction blurry scanner print',
    'Use Customize for your design. Keep strong contrast, leave a blank border at least four modules wide, and simplify artwork if a scan fails. Test a printed sample with more than one device before distribution.'),
  reference('qr-analytics','QR analytics','/SecureQRStudio?tab=analytics','qr analytics scan history statistics',
    'Open Analytics in QR Studio for a saved QR asset. Confirm the intended code is selected before interpreting its activity.'),
  reference('qr-bulk','Bulk QR tools','/SecureQRStudio?tab=bulk','qr bulk batch',
    'Use the Bulk tab in QR Studio for a group of codes. Validate individual destinations and test the exported codes before printing.'),
  reference('faq','Frequently asked questions','/FAQ','faq frequently asked questions',
    'The FAQ links to QR Studio, Image Lab, GlyphBot, governance documentation and venue tools.'),
  reference('trust','Trust and security','/TrustSecurity','trust security documentation compliance certifications',
    'The Trust and Security page describes the security approach. A description is not a certification or a guarantee.'),
  reference('terms','Terms','/Terms','terms conditions terms of use',
    'Read current terms on the Terms page. For questions about a specific agreement, contact the team.'),
  ...mapSources
];
