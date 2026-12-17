import React, { lazy, useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, useInView } from 'framer-motion';
import {
  ArrowRight,
  Play,
  ShieldCheck,
  Code2,
  Workflow,
  QrCode,
  Bot,
  Building2,
  Sparkles,
  Image,
  DollarSign,
  Radio,
  Music2,
  ScanLine,
  PanelsTopLeft,
  Cpu,
  Rocket,
  Gauge,
  FileSignature,
  ChevronDown,
} from 'lucide-react';
import SEOHead from '@/components/SEOHead';
import { createPageUrl } from '@/utils';
import InteractiveSystemMap from '@/components/home/InteractiveSystemMap';
import ScanShowcase from '@/components/home/ScanShowcase';
import '@/components/home/product.css';
import '@/components/home/landing.css';
import HeroSection from '@/components/home/HeroSection';
import DreamTeamBallButton from '@/components/home/DreamTeamBallButton';
import GlyphHoverEngine from '@/components/home/GlyphHoverEngine';
import DeferredRender from '@/components/shared/DeferredRender';

import FlagshipNUPSShowcase from '@/components/home/FlagshipNUPSShowcase';
import FeaturedIntegrationsMarquee from '@/components/home/FeaturedIntegrationsMarquee';
import ServicesGrid from '@/components/home/ServicesGrid';
import TechnologyMarquee from '@/components/TechnologyMarquee';
import TechServicesPreview from '@/components/home/TechServicesPreview';
import OnSiteServices from '@/components/home/OnSiteServices';
import PlatformCapabilities from '@/components/home/PlatformCapabilities';
const CTASection = lazy(() => import('@/components/home/CTASection'));
const WordOfTheDay = lazy(() => import('@/components/home/WordOfTheDay'));

const platformModules = [
  {
    icon: Building2,
    title: 'NUPS',
    status: 'FLAGSHIP · CONTROLLED EVALUATION',
    layer: 'OPERATE',
    evidence: 'Working venue workflows, contracts, Register, reporting and integration surfaces.',
    cta: 'ENTER NUPS',
    text: 'Venue operations across front door, Register, contracts, staff, payouts, reporting and audit trails.',
    link: 'NUPSLanding',
    accent: '#22d3ee',
  },
  {
    icon: QrCode,
    title: 'QR Studio',
    status: 'CORE · IMPLEMENTED',
    layer: 'VERIFY',
    evidence: 'Generator, payload, scan, signing and verification workflows available in-product.',
    cta: 'CREATE A GLYPH',
    text: 'Custom payloads, branded codes, scan logging, signing options, verification and vault workflows.',
    link: 'SecureQRStudio',
    accent: '#38bdf8',
  },
  {
    icon: ShieldCheck,
    title: 'Governance Hub',
    status: 'CORE · IMPLEMENTED',
    layer: 'GOVERN',
    evidence: 'Published framework, review methodology, documentation and public-claims boundaries.',
    cta: 'EXPLORE GOVERNANCE',
    text: 'Master Covenant governance, operating standards, documentation and accountability architecture.',
    link: 'GovernanceHub',
    accent: '#8b5cf6',
  },
  {
    icon: Bot,
    title: 'GlyphBot',
    status: 'INTELLIGENCE · IMPLEMENTED',
    layer: 'INTELLIGENCE',
    evidence: 'Interactive assistant plus research, code-analysis and site-audit workflows.',
    cta: 'ASK GLYPHBOT',
    text: 'Multi-provider AI assistance for research, code analysis, site audits, support and workflows.',
    link: 'GlyphBot',
    accent: '#818cf8',
  },
  {
    icon: Image,
    title: 'Image Lab',
    status: 'CREATIVE · IMPLEMENTED',
    layer: 'CREATE',
    evidence: 'Image generation, analysis and interactive image tooling available in the platform.',
    cta: 'OPEN IMAGE LAB',
    text: 'AI image generation, visual analysis, interactive hotspots and product-ready media tooling.',
    link: 'ImageLab',
    accent: '#d946ef',
  },
  {
    icon: DollarSign,
    title: 'GlyphLock Financial',
    status: 'OPERATIONS · IMPLEMENTED',
    layer: 'OPERATE',
    evidence: 'Ledger, settlement, payout, reconciliation and reporting surfaces implemented.',
    cta: 'VIEW FINANCIAL',
    text: 'Ledgers, settlements, payout workflows, reconciliation and operational reporting surfaces.',
    link: 'GlyphLockFinancial',
    accent: '#10b981',
  },
  {
    icon: Radio,
    title: 'Security Operations',
    status: 'PROTECT · IMPLEMENTED',
    layer: 'PROTECT',
    evidence: 'Access, activity, audit and security-operations surfaces implemented; hardening continues.',
    cta: 'INSPECT SECURITY',
    text: 'Access controls, activity visibility, audit events, alerting and security operations tooling.',
    link: 'SecurityOperationsCenter',
    accent: '#f43f5e',
  },
  {
    icon: Music2,
    title: 'DJ Pro Mixer',
    status: 'CREATOR · IMPLEMENTED',
    layer: 'CREATE',
    evidence: 'Interactive DJ/audio tooling implemented as a creator and venue-facing surface.',
    cta: 'OPEN THE MIXER',
    text: 'Creative audio and DJ workflows connected to the wider GlyphLock operating ecosystem.',
    link: 'GlyphBotMixer',
    accent: '#f59e0b',
  },
  {
    icon: FileSignature, title: 'DCE', layer: 'OPERATE', status: 'VENUE · CONTROLLED USE',
    text: 'Trace a sale through the door entry, signed agreement, receipt and end-of-shift review.',
    evidence: 'Review the documents connected to a transaction and the roles behind each action.',
    link: 'DCE', cta: 'EXPLORE DCE', accent: '#ec4899',
  },
  {
    icon: PanelsTopLeft, title: 'Interactive images', layer: 'CREATE', status: 'CREATIVE · IMPLEMENTED',
    text: 'Turn a poster, floor plan or product photo into a guide with tappable hotspots.',
    evidence: 'Try a sample or draw and preview hotspots on an image of your own.',
    link: 'InteractiveImageStudio', cta: 'OPEN IMAGE STUDIO', accent: '#c084fc',
  },
  {
    icon: ScanLine, title: 'Steganography', layer: 'VERIFY', status: 'QR STUDIO · PNG',
    text: 'Hide QR text in a PNG or recover it from an original GlyphLock export.',
    evidence: 'The new format checks for accidental damage. Hidden text is unencrypted.',
    link: 'SecureQRStudio?tab=stego', cta: 'HIDE OR EXTRACT DATA', accent: '#67e8f9',
  },
  {
    icon: Code2, title: 'Developer docs', layer: 'CONNECT', status: 'PLATFORM · REFERENCE',
    text: 'Explore the SDK, review code examples and plan connections between your tools and GlyphLock.',
    evidence: 'Check the documented interfaces before connecting a new workflow.',
    link: 'SDKDocs', cta: 'READ THE DOCS', accent: '#60a5fa',
  },
];

const capabilityCards = [
  {
    icon: Code2,
    title: 'CUSTOM SOFTWARE',
    text: 'Web apps, internal tools, dashboards, portals and purpose-built interfaces engineered around the operation.',
    accent: '#22d3ee',
  },
  {
    icon: Workflow,
    title: 'SYSTEM INTEGRATION',
    text: 'Payments, identity, APIs, data and third-party platforms connected into one controlled workflow.',
    accent: '#3b82f6',
  },
  {
    icon: Cpu,
    title: 'AI ENGINEERING',
    text: 'Multi-model workflows for research, coding, analysis, review, assistance and automation.',
    accent: '#8b5cf6',
  },
  {
    icon: Gauge,
    title: 'OPERATIONS SOFTWARE',
    text: 'Register, contracts, scheduling, payouts, roles, reporting, audit logs and documented operational controls.',
    accent: '#d946ef',
  },
];

const buildStages = [
  ['01', 'CREATE', Sparkles],
  ['02', 'INTELLIGENCE', Bot],
  ['03', 'VERIFY', QrCode],
  ['04', 'OPERATE', Gauge],
  ['05', 'PROTECT', ShieldCheck],
  ['06', 'GOVERN', FileSignature],
  ['07', 'CONNECT', Workflow],
];

function CommandRail() {
  const items = [
    ['FLAGSHIP', '#flagship'],
    ['SYSTEM MAP', '#system-map'],
    ['SCAN', '#scan'],
    ['TOOLS', '#platform-universe'],
    ['INTELLIGENCE', '#ai-workflow'],
    ['SERVICES', '#services'],
    ['START PROJECT', '#start-project'],
  ];

  return (
    <div className="sticky top-0 z-[170] px-1 sm:px-3 md:px-5 -mt-px">
      <nav
        aria-label="Homepage sections"
        className="max-w-6xl mx-auto flex items-center gap-1.5 overflow-x-auto rounded-b-2xl border-x border-b border-cyan-300/25 bg-[#020713]/[.78] backdrop-blur-2xl px-2 py-2 shadow-[0_18px_55px_rgba(0,0,0,.45),0_0_35px_rgba(34,211,238,.10)] [scrollbar-width:none]"
      >
        <a href="#top" aria-label="Return to the platform orbit" className="flex items-center gap-2 px-3 mr-1 font-mono text-[9px] tracking-[.24em] text-emerald-300 whitespace-nowrap">
          <span className="h-2 w-2 rounded-full bg-emerald-300 shadow-[0_0_14px_#6ee7b7] animate-pulse" />
          <span className="hidden lg:inline">GLYPHLOCK ↑</span><span className="lg:hidden">TOP ↑</span>
        </a>
        {items.map(([label, href], index) => (
          <a
            key={label}
            href={href}
            className="group relative flex-shrink-0 overflow-hidden rounded-xl border border-white/10 bg-white/[.035] px-3.5 py-2.5 font-mono text-[9px] md:text-[10px] font-bold tracking-[.14em] text-slate-300 transition-all duration-300 hover:-translate-y-0.5 hover:border-cyan-300/[.55] hover:text-cyan-100 hover:shadow-[0_0_26px_rgba(34,211,238,.22)]"
          >
            <span className="hidden lg:inline mr-2 text-cyan-400/[.55]">0{index + 1}</span>
            <span className="hidden lg:inline">{label}</span>
            <span className="lg:hidden">{({'SYSTEM MAP':'MAP','INTELLIGENCE':'AI TEAM','START PROJECT':'PROJECT','FLAGSHIP':'NUPS'})[label] || label}</span>
            <span className="absolute inset-x-0 bottom-0 h-px origin-left scale-x-0 bg-gradient-to-r from-cyan-300 via-blue-400 to-violet-400 transition-transform duration-300 group-hover:scale-x-100" />
          </a>
        ))}
      </nav>
    </div>
  );
}

function BuildStageRail({ onSelect }) {
  return (
    <div className="relative z-20 max-w-7xl mx-auto -mt-1 px-4 md:px-5">
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-2 rounded-2xl border border-cyan-300/20 bg-[#030611]/[.58] backdrop-blur-2xl p-2 shadow-[0_0_40px_rgba(34,211,238,.10),0_24px_70px_rgba(0,0,0,.38)]">
        {buildStages.map(([number, title, Icon]) => (
          <a
            href="#system-map"
            aria-label={'Show '+title+' in the system map'}
            onClick={() => onSelect(title)}
            key={title}
            className="group relative overflow-hidden rounded-xl border border-white/[.07] bg-white/[.035] px-2.5 py-4 transition-all duration-300 hover:-translate-y-1 hover:border-cyan-300/[.45] hover:bg-cyan-300/[.055] hover:shadow-[0_0_28px_rgba(34,211,238,.18)]"
          >
            <div className="absolute -right-6 -top-8 h-20 w-20 rounded-full bg-cyan-400/10 blur-2xl transition-colors group-hover:bg-violet-400/20" />
            <div className="relative flex items-center gap-2">
              <Icon className="h-5 w-5 text-cyan-300 drop-shadow-[0_0_9px_rgba(34,211,238,.8)]" />
              <div>
                <span className="font-mono text-[9px] text-cyan-400/[.55]">{number}</span>
                <div className="font-black tracking-[.08em] text-[11px] text-white">{title}</div>
              </div>
            </div>
          </a>
        ))}
      </div>
    </div>
  );
}

function CapabilityGrid() {
  return (
    <section id="capabilities" className="gl-home-section relative max-w-7xl mx-auto px-5 py-20 md:py-28">
      <div className="absolute left-[10%] top-[10%] h-72 w-72 rounded-full bg-cyan-500/10 blur-[110px] pointer-events-none" />
      <div className="relative mb-12 grid gap-7 lg:grid-cols-[1fr_.7fr] lg:items-end">
        <div>
          <div className="font-mono text-cyan-300 text-[10px] md:text-xs tracking-[.28em] mb-4">// GLYPHLOCK ENGINEERING CORE</div>
          <h2 className="text-4xl md:text-6xl lg:text-7xl font-black text-white tracking-[-.045em] leading-[.9]">
            BUILD THE SYSTEM.
            <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-200 via-blue-400 to-violet-400 drop-shadow-[0_0_24px_rgba(34,211,238,.28)]">
              CONNECT THE STACK.
            </span>
          </h2>
        </div>
        <p className="text-base md:text-lg text-slate-300 leading-relaxed lg:pb-1">
          GlyphLock combines product design, software engineering, operations architecture, AI-assisted workflows and deployment into one build team.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {capabilityCards.map((card, index) => {
          const Icon = card.icon;
          return (
            <motion.article
              key={card.title}
              initial={{ opacity: 0, y: 28 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ delay: index * 0.08, duration: 0.65 }}
              whileHover={{ y: -7, scale: 1.01 }}
              className="group gl-cyber-panel relative min-h-[245px] overflow-hidden rounded-[24px] border border-white/10 bg-[#050817]/[.52] backdrop-blur-2xl p-7 md:p-9 transition-all duration-300"
              style={{ '--gl-accent': card.accent }}
            >
              <div className="absolute inset-0 opacity-25 pointer-events-none" style={{ backgroundImage: 'linear-gradient(rgba(34,211,238,.08) 1px,transparent 1px),linear-gradient(90deg,rgba(99,102,241,.08) 1px,transparent 1px)', backgroundSize: '34px 34px' }} />
              <div className="absolute -right-20 -top-20 h-52 w-52 rounded-full blur-[75px] opacity-20 transition-opacity duration-300 group-hover:opacity-35" style={{ background: card.accent }} />
              <div className="relative z-10 flex h-full flex-col">
                <div className="flex items-start justify-between gap-5">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl border bg-black/30 shadow-[inset_0_0_25px_rgba(255,255,255,.03)]" style={{ borderColor: `${card.accent}55`, boxShadow: `0 0 28px ${card.accent}25, inset 0 0 24px ${card.accent}12` }}>
                    <Icon className="h-7 w-7" style={{ color: card.accent, filter: `drop-shadow(0 0 10px ${card.accent})` }} />
                  </div>
                  <span className="font-mono text-[9px] tracking-[.2em] text-white/[.35]">CORE_0{index + 1}</span>
                </div>
                <div className="mt-auto pt-10">
                  <h3 className="text-xl md:text-2xl font-black tracking-wide text-white transition-colors" style={{ textShadow: `0 0 20px ${card.accent}22` }}>{card.title}</h3>
                  <p className="mt-3 max-w-xl text-sm md:text-base leading-relaxed text-slate-400">{card.text}</p>
                </div>
              </div>
            </motion.article>
          );
        })}
      </div>
    </section>
  );
}

function PlatformUniverse() {
  return (
    <section id="platform-universe" className="gl-home-section relative max-w-7xl mx-auto px-5 py-20 md:py-28">
      <div className="absolute right-[4%] top-[6%] h-80 w-80 rounded-full bg-violet-600/[.12] blur-[120px] pointer-events-none" />
      <div className="relative flex flex-col md:flex-row md:items-end justify-between gap-7 mb-12">
        <div>
          <div className="font-mono text-violet-300 text-[10px] md:text-xs tracking-[.28em] mb-4">// CANONICAL GLYPHLOCK SYSTEM MAP</div>
          <h2 className="text-4xl md:text-6xl lg:text-7xl font-black text-white tracking-[-.045em] leading-[.9]">
            CREATE IT. OPERATE IT.
            <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-violet-300 via-fuchsia-400 to-cyan-300">PROVE IT. PROTECT IT. GOVERN IT.</span>
          </h2>
          <p className="mt-5 max-w-3xl text-base md:text-lg text-slate-300 leading-relaxed">Every module has a job, a layer, a maturity signal, and evidence. The system becomes powerful when those modules exchange trusted records instead of operating as isolated tools.</p>
        </div>
        <Link
          to={createPageUrl('NUPSLanding')}
          className="gl-energy-button group inline-flex self-start md:self-auto items-center gap-2 rounded-xl border border-cyan-200/60 bg-cyan-300/[.15] px-5 py-3.5 font-black text-cyan-50 shadow-[0_0_30px_rgba(34,211,238,.25)] transition-all duration-300 hover:-translate-y-1 hover:scale-[1.03] hover:bg-cyan-200 hover:text-slate-950 hover:shadow-[0_0_55px_rgba(34,211,238,.58)]"
        >
          ENTER THE FLAGSHIP <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
        </Link>
      </div>

      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {platformModules.map((module, index) => {
          const Icon = module.icon;
          return (
            <motion.div
              key={module.title}
              initial={{ opacity: 0, y: 30, scale: 0.96 }}
              whileInView={{ opacity: 1, y: 0, scale: 1 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ delay: index * 0.055, duration: 0.6 }}
              whileHover={{ y: -9, scale: 1.025 }}
            >
              <Link
                to={createPageUrl(module.link)}
                className="group relative block h-full min-h-[390px] overflow-hidden rounded-[24px] border border-white/10 bg-[#040815]/[.52] backdrop-blur-2xl p-6 transition-all duration-300 hover:border-white/25"
                style={{ boxShadow: `0 0 28px ${module.accent}22, inset 0 0 60px ${module.accent}0d` }}
              >
                <div className="absolute -right-16 -top-16 h-44 w-44 rounded-full blur-[65px] opacity-20 transition-all duration-300 group-hover:opacity-40 group-hover:scale-125" style={{ background: module.accent }} />
                <div className="absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-white/60 to-transparent opacity-25 group-hover:opacity-80" />
                <div className="relative flex items-center justify-between gap-4">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl border bg-black/[.35]" style={{ borderColor: `${module.accent}55`, boxShadow: `0 0 24px ${module.accent}25` }}>
                    <Icon className="h-6 w-6" style={{ color: module.accent, filter: `drop-shadow(0 0 9px ${module.accent})` }} />
                  </div>
                  <span className="rounded-full border px-2.5 py-1 font-mono text-[8px] tracking-[.18em]" style={{ color: module.accent, borderColor: `${module.accent}55`, background: `${module.accent}10` }}>{module.status}</span>
                </div>
                <div className="relative mt-12">
                  <div className="flex items-center gap-2 font-mono text-[9px] tracking-[.18em] text-white/30"><span>MODULE_{String(index + 1).padStart(2, '0')}</span><span className="text-white/15">//</span><span style={{color:module.accent}}>{module.layer}</span></div>
                  <h3 className="mt-2 text-xl font-black text-white transition-colors group-hover:text-cyan-100">{module.title}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-slate-300">{module.text}</p>
                  <div className="mt-5 rounded-xl border border-white/[.07] bg-black/20 p-3">
                    <div className="font-mono text-[8px] tracking-[.16em] text-white/35">EVIDENCE</div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">{module.evidence}</p>
                  </div>
                  <div className="mt-5 inline-flex items-center gap-2 font-mono text-[9px] font-bold tracking-[.14em]" style={{color:module.accent}}>{module.cta}<ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" /></div>
                </div>
                <div className="absolute bottom-5 right-5 flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/[.035] text-white/[.35] transition-all duration-300 group-hover:border-white/[.35] group-hover:text-white group-hover:shadow-[0_0_22px_rgba(255,255,255,.18)]">
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </div>
              </Link>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}

function AIWorkflowIntro() {
  return (
    <section id="ai-workflow" className="gl-home-section relative max-w-7xl mx-auto px-5 pt-20 md:pt-28">
      <div className="relative overflow-hidden rounded-[30px] border border-violet-300/25 bg-[#06071a]/[.48] backdrop-blur-2xl p-8 md:p-12 shadow-[0_0_55px_rgba(124,58,237,.15),inset_0_0_70px_rgba(59,130,246,.06)]">
        <div className="absolute inset-0 opacity-25 pointer-events-none" style={{ backgroundImage: 'linear-gradient(rgba(139,92,246,.12) 1px,transparent 1px),linear-gradient(90deg,rgba(34,211,238,.10) 1px,transparent 1px)', backgroundSize: '38px 38px' }} />
        <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-violet-500/20 blur-[100px]" />
        <div className="relative grid gap-8 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <div className="flex items-center gap-2 font-mono text-[10px] md:text-xs tracking-[.25em] text-cyan-300 mb-5"><Workflow className="h-4 w-4" /> ORCHESTRATED INTELLIGENCE</div>
            <h2 className="text-4xl md:text-6xl font-black text-white tracking-[-.04em] leading-[.92]">
              MULTIPLE MODELS.
              <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 via-blue-400 to-violet-400">ONE EXECUTION CHAIN.</span>
            </h2>
            <p className="mt-6 max-w-3xl text-base md:text-lg leading-relaxed text-slate-300">
              GlyphLock assigns defined roles across research, coding, analysis, review and automation while people remain responsible for decisions, approvals and outcomes.
            </p>
            <Link to="/GlyphBot" className="mt-5 inline-flex items-center gap-2 font-bold text-cyan-200 hover:underline">
              <Bot size={19} /> Ask GlyphBot <ArrowRight size={16} />
            </Link>
          </div>
          <div className="flex justify-center lg:justify-end lg:pr-6">
            <DreamTeamBallButton />
          </div>
        </div>
      </div>
    </section>
  );
}

function EvidenceBoundaryShowcase() {
  const assist = [
    ['GlyphBot', 'Multi-provider assistance for research, code analysis, site audits, support, and workflow drafting.'],
    ['Image Lab + QR Studio', 'Models help generate or analyze media and draft risk context; payload signing, scan records, and verification stay deterministic.'],
    ['NUPS + DJ', 'AI suggests playlists and uses configured genre, BPM, persona, and crowd inputs; operators keep final control.'],
  ];

  const forbidden = [
    'Approve or deny entry, clear an age check, or grant a role',
    'Sign, execute, alter, or void a contract',
    'Post a ledger entry, authorize a payment, or move money',
    'Alter or delete preserved evidence or append-only audit events',
    'Accuse a worker, impose discipline, or change payroll',
    'Turn a sandbox result, model score, or draft into a proven fact',
  ];

  return (
    <section id="ai-boundaries" className="gl-home-section relative max-w-7xl mx-auto px-5 py-20 md:py-28">
      <div className="absolute left-[8%] top-[18%] h-72 w-72 rounded-full bg-violet-500/10 blur-[110px] pointer-events-none" />
      <div className="relative mb-10 max-w-5xl">
        <div className="font-mono text-violet-300 text-[10px] md:text-xs tracking-[.28em] mb-4">// AI CAPABILITY + EVIDENCE BOUNDARY</div>
        <h2 className="text-4xl md:text-6xl lg:text-7xl font-black text-white tracking-[-.045em] leading-[.9]">
          THE MODEL CAN ASSIST.
          <br />
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 via-blue-400 to-violet-400">IT CANNOT MAKE THE RECORD TRUE.</span>
        </h2>
        <p className="mt-6 max-w-4xl text-base md:text-lg leading-relaxed text-slate-300">
          GlyphLock uses Base44 InvokeLLM and server-side provider adapters for Anthropic, OpenAI, and Gemini across supported product surfaces. Identity, permissions, contracts, ledgers, payments, signatures, and preserved evidence remain controlled by deterministic code and authorized people.
        </p>
      </div>

      <div className="relative grid gap-4 lg:grid-cols-3">
        <article className="rounded-[24px] border border-emerald-300/25 bg-emerald-400/[.045] p-6 md:p-8">
          <div className="font-mono text-[9px] tracking-[.2em] text-emerald-300">AI MAY ASSIST</div>
          <div className="mt-5 space-y-5">
            {assist.map(([title, text]) => (
              <div key={title}>
                <h3 className="text-lg font-black text-white">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">{text}</p>
              </div>
            ))}
          </div>
        </article>

        <article className="rounded-[24px] border border-rose-300/25 bg-rose-400/[.045] p-6 md:p-8">
          <div className="font-mono text-[9px] tracking-[.2em] text-rose-300">AI IS FORBIDDEN TO</div>
          <ul className="mt-5 space-y-3 text-sm leading-relaxed text-slate-300">
            {forbidden.map((item) => (
              <li key={item} className="flex gap-3">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-300 shadow-[0_0_10px_#fda4af]" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </article>

        <article className="rounded-[24px] border border-cyan-300/30 bg-cyan-400/[.05] p-6 md:p-8 shadow-[0_0_38px_rgba(34,211,238,.10)]">
          <div className="font-mono text-[9px] tracking-[.2em] text-cyan-300">DCE · CONTROLLED VENUE USE</div>
          <h3 className="mt-5 text-2xl font-black text-white">One swipe. One contract. One reviewable evidence chain.</h3>
          <p className="mt-4 text-sm leading-relaxed text-slate-300">
            NUPS DCE is the separate digital-contract and evidence application. It captures a fresh agreement for each card transaction, clickwrap assent, receipt and processor references, role-scoped staff actions, manager review, and linked PDF/JSON evidence exports. PDF417 ID assist can auto-fill fields, but the operator confirms the record.
          </p>
          <p className="mt-4 text-sm leading-relaxed text-slate-300">
            DCE is proof of the boundary: a model may help summarize the package, but it cannot create assent, sign for anyone, change the amount, shorten the purchased service window, or rewrite the audit history.
          </p>
          <a
            href="https://dce.glyphlock.io"
            target="_blank"
            rel="noreferrer"
            className="gl-energy-button mt-6 inline-flex items-center gap-2 rounded-xl border border-cyan-200/55 bg-cyan-300/[.12] px-5 py-3 font-black text-cyan-50 transition-all hover:-translate-y-1 hover:bg-cyan-200 hover:text-slate-950"
          >
            OPEN NUPS DCE <ArrowRight className="h-4 w-4" />
          </a>
        </article>
      </div>

      <div className="relative mt-4 rounded-2xl border border-white/10 bg-white/[.035] px-5 py-4 font-mono text-[9px] md:text-[10px] tracking-[.14em] text-slate-400">
        CURRENT CLAIM: IMPLEMENTED AI ASSISTANCE + IMPLEMENTED DETERMINISTIC EVIDENCE CONTROLS · NOT CLAIMED: AUTONOMOUS AGE, ENTRY, FINANCIAL, DISCIPLINARY, OR EVIDENCE AUTHORITY
      </div>
    </section>
  );
}

function CommandCTA() {
  return (
    <section id="start-project" className="gl-home-section max-w-7xl mx-auto px-5 py-12 md:py-20">
      <div className="relative overflow-hidden rounded-[32px] border border-cyan-200/[.35] bg-[#030714]/50 backdrop-blur-2xl px-6 py-12 md:px-12 md:py-16 shadow-[0_0_50px_rgba(34,211,238,.16),0_0_120px_rgba(124,58,237,.14),inset_0_0_70px_rgba(59,130,246,.07)]">
        <div className="absolute inset-0 opacity-30" style={{ backgroundImage: 'linear-gradient(rgba(34,211,238,.09) 1px,transparent 1px),linear-gradient(90deg,rgba(139,92,246,.09) 1px,transparent 1px)', backgroundSize: '38px 38px' }} />
        <motion.div animate={{ x: ['-30%', '130%'] }} transition={{ duration: 6, repeat: Infinity, ease: 'linear' }} className="absolute top-0 h-px w-[30%] bg-gradient-to-r from-transparent via-cyan-200 to-transparent shadow-[0_0_20px_#22d3ee]" />
        <div className="absolute -top-32 right-0 h-96 w-96 rounded-full bg-blue-600/[.18] blur-[110px]" />
        <div className="absolute -bottom-40 left-[20%] h-80 w-80 rounded-full bg-violet-600/[.16] blur-[110px]" />
        <div className="relative grid lg:grid-cols-[1fr_auto] gap-10 items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-300/[.35] bg-emerald-400/[.08] px-4 py-2 font-mono text-[9px] md:text-[10px] tracking-[.22em] text-emerald-200 mb-5">
              <Rocket className="h-3.5 w-3.5" /> BUILD QUEUE // OPEN
            </div>
            <h2 className="text-4xl md:text-6xl lg:text-7xl font-black text-white leading-[.88] tracking-[-.045em]">
              BRING US THE
              <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-200 via-blue-400 to-violet-400">HARD PROBLEM.</span>
            </h2>
            <p className="mt-6 max-w-2xl text-base md:text-lg leading-relaxed text-slate-300">
              We design the interface, wire the integrations, build the workflow, deploy the system and stay with it after launch.
            </p>
          </div>
          <div className="flex min-w-[240px] flex-col gap-3">
            <Link to={`${createPageUrl('Consultation')}?mode=build`} className="gl-energy-button group inline-flex items-center justify-center gap-2 rounded-xl border border-cyan-50/80 bg-cyan-200 px-7 py-4 font-black text-slate-950 shadow-[0_0_34px_rgba(34,211,238,.60),0_0_90px_rgba(34,211,238,.22)] transition-all duration-300 hover:-translate-y-1 hover:scale-[1.04] hover:bg-white hover:shadow-[0_0_60px_rgba(255,255,255,.75),0_0_130px_rgba(34,211,238,.35)]">
              <Sparkles className="h-4 w-4" /> START A PROJECT <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
            <Link to={createPageUrl('Services')} className="gl-energy-button inline-flex items-center justify-center gap-2 rounded-xl border border-blue-300/[.45] bg-blue-500/[.12] px-7 py-4 font-black text-blue-100 shadow-[0_0_25px_rgba(59,130,246,.22)] transition-all duration-300 hover:-translate-y-1 hover:scale-[1.03] hover:border-blue-200/70 hover:bg-blue-400/20 hover:shadow-[0_0_48px_rgba(59,130,246,.48)]">
              <Code2 className="h-4 w-4" /> EXPLORE SERVICES
            </Link>
            <Link to={createPageUrl('NUPSLanding')} className="gl-energy-button inline-flex items-center justify-center gap-2 rounded-xl border border-violet-300/50 bg-violet-500/[.14] px-7 py-4 font-black text-violet-100 shadow-[0_0_25px_rgba(139,92,246,.24)] transition-all duration-300 hover:-translate-y-1 hover:scale-[1.03] hover:border-violet-200/75 hover:bg-violet-400/[.22] hover:shadow-[0_0_50px_rgba(139,92,246,.50)]">
              <Play className="h-4 w-4" /> EXPERIENCE NUPS
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  const [chosenLayer, chooseLayer] = useState(null);
  const intro = useRef(null);
  const atTop = useInView(intro, { initial: true });
  return (
    <>
      <SEOHead />

      <div className={'gl-home min-h-screen overflow-clip bg-transparent text-white' + (atTop ? '' : ' gl-past-intro')}>
        <GlyphHoverEngine />
        <style>{`
          html { scroll-behavior: smooth; }
          .gl-home {
            --font-display: 'Oxanium', 'Orbitron', system-ui, sans-serif;
            --font-body: 'Space Grotesk', 'Rajdhani', system-ui, sans-serif;
            --font-code: 'JetBrains Mono', ui-monospace, monospace;
            font-family: var(--font-body);
            font-synthesis: none;
            text-rendering: geometricPrecision;
          }
          .gl-home h1,
          .gl-home h2,
          .gl-home h3,
          .gl-home .font-black {
            font-family: var(--font-display);
            letter-spacing: -0.025em;
          }
          .gl-home .font-mono { font-family: var(--font-code); }
          .gl-home h1,
          .gl-home h2,
          .gl-home h3,
          .gl-home [data-glyph-hover] {
            position: relative;
            transition: color .18s ease, text-shadow .18s ease, filter .18s ease;
          }
          .gl-home [data-glyph-active='true'] {
            color: #e9fdff !important;
            text-shadow: 0 0 8px rgba(103,232,249,.82), 0 0 22px rgba(59,130,246,.62), 0 0 42px rgba(139,92,246,.42) !important;
            filter: saturate(1.18);
          }
          .gl-home [data-glyph-active='true']::before {
            content: '';
            position: absolute;
            left: var(--glyph-focus-x, 50%);
            top: 50%;
            width: 4.5em;
            height: 2.2em;
            transform: translate(-50%, -50%);
            pointer-events: none;
            border-radius: 999px;
            background: radial-gradient(circle, rgba(34,211,238,.22), rgba(99,102,241,.12) 45%, transparent 72%);
            filter: blur(10px);
            mix-blend-mode: screen;
          }
          .gl-home-section { scroll-margin-top: 126px; }
          .gl-home-stage { position: relative; isolation: isolate; }
          .gl-home-stage::before {
            content: '';
            position: absolute;
            inset: 2% 1.5%;
            pointer-events: none;
            border: 1px solid rgba(34,211,238,.08);
            border-radius: 34px;
            mask-image: linear-gradient(to bottom, transparent, black 15%, black 85%, transparent);
          }
          .gl-cyber-panel {
            box-shadow: 0 0 28px color-mix(in srgb, var(--gl-accent) 18%, transparent), inset 0 0 58px color-mix(in srgb, var(--gl-accent) 7%, transparent);
          }
          .gl-cyber-panel:hover {
            border-color: color-mix(in srgb, var(--gl-accent) 60%, transparent);
            box-shadow: 0 0 48px color-mix(in srgb, var(--gl-accent) 30%, transparent), 0 0 100px color-mix(in srgb, var(--gl-accent) 12%, transparent), inset 0 0 70px color-mix(in srgb, var(--gl-accent) 10%, transparent);
          }
          .gl-energy-button { position: relative; overflow: hidden; isolation: isolate; }
          .gl-energy-button::after {
            content: '';
            position: absolute;
            inset: -2px;
            z-index: -1;
            transform: translateX(-120%) skewX(-18deg);
            background: linear-gradient(90deg, transparent, rgba(255,255,255,.32), transparent);
            transition: transform .65s ease;
          }
          .gl-energy-button:hover::after { transform: translateX(120%) skewX(-18deg); }
          /* Tablet range: md/lg styles are sized for desktop, so scale the
             display type, padding and card minimums down to fit. */
          @media (min-width: 768px) and (max-width: 1279px) {
            .gl-home h1 { font-size: clamp(2.4rem, 6vw, 4rem); line-height: .95; }
            .gl-home h2 { font-size: clamp(2rem, 4.6vw, 3.1rem); line-height: .96; }
            .gl-home h3 { font-size: clamp(1.05rem, 2vw, 1.35rem); }
            .gl-home p { font-size: clamp(.9rem, 1.5vw, 1.05rem); }
            .gl-home section { padding-left: 1rem; padding-right: 1rem; }
            .gl-home .gl-cyber-panel { min-height: 0; }
            .gl-home a[class*="min-h-["] { min-height: 0; }
          }
          @media (prefers-reduced-motion: reduce) {
            html { scroll-behavior: auto; }
            .gl-energy-button::after { display: none; }
          }
        `}</style>

        <div ref={intro}><HeroSection /></div>
        <CommandRail />

        <section id="flagship" className="gl-home-section gl-home-stage relative pt-6 md:pt-10">
          <div id="nups" className="gl-home-section">
            <FlagshipNUPSShowcase />
          </div>
          <div className="mx-auto flex max-w-6xl flex-col gap-5 border-y border-pink-200/25 bg-slate-950/60 px-5 py-6 sm:flex-row sm:items-center sm:justify-between md:px-8">
            <div>
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[.2em] text-pink-200">DCE · Owner walkthrough</span>
              <h2 className="mt-2 text-2xl font-bold tracking-tight md:text-3xl">Follow a shift from cover to closeout</h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-200">Ring an entry, trace a driver payout and investigate a short drawer with sample data.</p>
            </div>
            <div className="flex shrink-0 flex-col gap-2">
            <Link to="/DCE#shift" className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-pink-200 px-5 py-3.5 font-bold text-slate-950 hover:bg-white">
              Run a sample shift <ArrowRight size={16}/>
            </Link>
            <Link to="/DCE#owner-review" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-cyan-300/30 px-4 text-sm font-bold text-cyan-100 hover:bg-cyan-200/10">
              Review a $20 shortage <ArrowRight size={15}/>
            </Link>
            </div>
          </div>
          <BuildStageRail onSelect={id => chooseLayer({ id })} />
        </section>

        <section className="relative border-y border-white/10 bg-black/10 py-3 backdrop-blur-sm">
          <FeaturedIntegrationsMarquee />
        </section>

        <div className="min-h-[96px]"><DeferredRender minHeight={96}><WordOfTheDay /></DeferredRender></div>

        <InteractiveSystemMap selection={chosenLayer} />
        <ScanShowcase />
        <CapabilityGrid />
        <PlatformUniverse />

        <AIWorkflowIntro />
        <EvidenceBoundaryShowcase />

        <section id="services" className="gl-home-section gl-home-stage relative py-8 md:py-14">
          <ServicesGrid />
        </section>

        <section className="gl-home-stage relative py-4 md:py-10">
          <PlatformCapabilities />
        </section>

        <section className="gl-home-stage relative py-8 md:py-12">
          <TechServicesPreview />
        </section>

        <section id="on-site" className="gl-home-section gl-home-stage relative py-8 md:py-12">
          <OnSiteServices />
        </section>

        <section className="relative py-5 md:py-10">
          <TechnologyMarquee />
        </section>

        <CommandCTA />
        <section className="pb-16 md:pb-24">
          <DeferredRender minHeight={520}><CTASection /></DeferredRender>
        </section>

        <a href="#top" aria-label="Back to top" className="fixed bottom-5 left-5 z-[80] hidden md:flex h-11 w-11 items-center justify-center rounded-full border border-cyan-300/30 bg-[#020713]/[.72] backdrop-blur-xl text-cyan-200 shadow-[0_0_25px_rgba(34,211,238,.18)] transition-all hover:-translate-y-1 hover:border-cyan-200/[.65] hover:shadow-[0_0_38px_rgba(34,211,238,.4)]">
          <ChevronDown className="h-5 w-5 rotate-180" />
        </a>
      </div>
    </>
  );
}
