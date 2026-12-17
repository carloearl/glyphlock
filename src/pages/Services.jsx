import React, { useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { 
  Shield, FileCheck, Lock, Cpu, QrCode, Eye, Map, Zap, Database,
  ShoppingCart, Brain, Globe, AlertCircle, CheckCircle2
} from "lucide-react";
import CardLaunchers from "@/components/glyph/CardLaunchers";
import SEOHead from "@/components/SEOHead";
import TechnologyServicesSection from "@/components/services/TechnologyServicesSection";
import { motion, useInView } from "framer-motion";

export default function Services() {
  const heroRef = useRef(null);
  const servicesRef = useRef(null);
  const industriesRef = useRef(null);
  const techRef = useRef(null);
  const ctaRef = useRef(null);
  
  const heroInView = useInView(heroRef, { once: true, amount: 0.4 });
  const servicesInView = useInView(servicesRef, { once: true, amount: 0.04 });
  const industriesInView = useInView(industriesRef, { once: true, amount: 0.3 });
  const techInView = useInView(techRef, { once: true, amount: 0.4 });
  const ctaInView = useInView(ctaRef, { once: true, amount: 0.4 });

  const services = [
    {
      id: "dce",
      icon: FileCheck,
      title: "DCE · Owner walkthrough",
      description: "Follow one sample night from the first cover to a $20 drawer shortage. Change the numbers and check what happens at closeout.",
      features: ["Five connected stations", "Editable cover prices", "Receipt review", "Downloadable sample report"],
      page: "DCE#shift",
      cta: "Run a sample shift"
    },
    {
      id: "nups-commerce",
      icon: ShoppingCart,
      title: "NUPS · Venue operations",
      description: "Give the door, floor and back office a shared view of the night, with access tailored to each job.",
      features: ["Door and register", "Driver referrals", "VIP activity", "Shift reports"],
      page: "NUPSLanding",
      cta: "See venue operations"
    },
    {
      id: "glyphbot-ai",
      icon: Brain,
      title: "GlyphBot + GlyphCard",
      description: "Ask a question and follow the references back to the product. Use the floating card to listen or look beyond the site.",
      features: ["Product guides", "Six voice profiles", "Optional web search", "Source links"],
      page: "GlyphBot",
      cta: "Ask GlyphBot"
    },
    {
      id: "qr-identity",
      icon: QrCode,
      title: "QR Identity Studio",
      description: "Build a code for a destination, contact or event. Try hiding and recovering text in an original PNG.",
      features: ["Nine QR formats", "Design preview", "PNG steganography", "Decode and inspect"],
      page: "SecureQRStudio",
      cta: "Open QR Studio"
    },
    {
      id: "interactive",
      icon: Eye,
      title: "Interactive images",
      description: "Turn a floor plan or event poster into a set of touch targets. Try the sample before uploading artwork.",
      features: ["Sample floor plan", "Custom hotspots", "Action settings", "Interactive preview"],
      page: "InteractiveImageStudio",
      cta: "Try an interactive image"
    },
    {
      id: "site-builder",
      icon: Globe,
      title: "Site Builder + UI Forge",
      description: "Try a component in UI Forge. Our team uses the administrator studio to draft a page, check its mobile layout and export HTML.",
      features: ["Component previews", "Page templates", "Phone layouts", "HTML export"],
      page: "GlyphBotForge",
      cta: "Try UI Forge"
    },
    {
      id: "blockchain-authorship",
      icon: Database,
      title: "Bitcoin + lab records",
      description: "Check a Bitcoin transaction against a block. Separately, compare a private lab export with its saved record. A match alone cannot establish ownership.",
      features: ["Mainnet lookup", "Block details", "Inclusion path", "Signed-in export checks"],
      page: "Blockchain",
      cta: "Inspect a transaction"
    }
  ];

  const industries = [
    {
      name: "Creators & Artists",
      description: "Give listeners a poster with separate hotspots for tickets, directions and a music preview."
    },
    {
      name: "Web Agencies & Builders",
      description: "Test a call to action on a phone and hand the client an HTML draft for review."
    },
    {
      name: "Technology & Platforms",
      description: "Map who can read each record, who can change it and where a failed handoff appears."
    },
    {
      name: "Commerce & Hospitality",
      description: "Tie a question about a charge back to the signed agreement, staff action and receipt."
    },
    {
      name: "Education & Publishing",
      description: "Link a printed guide to a current lesson and test its QR code on the finished page."
    },
    {
      name: "Enterprise & Government",
      description: "Scope a records project with its owners and reviewers before connecting any systems."
    }
  ];

  return (
    <>
      <SEOHead
        title="GlyphLock Services | Images, QR, GlyphBot, NUPS & Integrations"
        description="Explore GlyphLock services across image carriers, responsive hotspots, Secure QR, GlyphBot, NUPS venue operations, records, SDKs, APIs, and governance."
        keywords="GlyphLock services, image carriers, interactive hotspots, Secure QR, GlyphBot, NUPS, venue operations, SDK integration, API integration, governance"
        url="/services"
      />
      
      <div className="min-h-screen bg-black text-white py-12 md:py-20">
        <div className="container mx-auto px-4 sm:px-6 max-w-7xl">
          {/* Header */}
          <div ref={heroRef} className="text-center mb-10 md:mb-16 px-2 sm:px-4">
            <motion.h1 
              initial={{ opacity: 0, x: -100 }}
              animate={heroInView ? { opacity: 1, x: 0 } : {}}
              transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
              className="text-2xl sm:text-3xl md:text-4xl lg:text-6xl font-bold mb-3 md:mb-6 leading-tight"
            >
              <span className="bg-gradient-to-r from-blue-400 via-violet-500 to-emerald-400 bg-clip-text text-transparent">
                Explore GlyphLock services
              </span>
            </motion.h1>
            <motion.p 
              initial={{ opacity: 0, x: 100 }}
              animate={heroInView ? { opacity: 1, x: 0 } : {}}
              transition={{ duration: 1.1, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
              className="text-sm sm:text-base md:text-xl text-white/70 max-w-3xl mx-auto mb-6 md:mb-8"
            >
              Reconcile a shift, make a poster interactive or test a website before it goes live. Start with a working example.
            </motion.p>
            <motion.div 
              initial={{ opacity: 0, y: 40, scale: 0.9 }}
              animate={heroInView ? { opacity: 1, y: 0, scale: 1 } : {}}
              transition={{ duration: 0.9, delay: 0.3, type: "spring", stiffness: 120 }}
              className="flex flex-wrap justify-center gap-3 px-2"
            >
              <Link to={createPageUrl("Consultation")}>
                <Button className="bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-700 hover:to-violet-700 text-white">
                  Book a consultation
                </Button>
              </Link>
            </motion.div>
          </div>

          <CardLaunchers />
          {/* Services Grid */}
          <div ref={servicesRef} className="space-y-6 md:space-y-12 mb-12 md:mb-16">
            {services.map((service, idx) => (
              <motion.div 
                key={service.id} 
                initial={{ opacity: 0, x: idx % 2 === 0 ? -80 : 80 }}
                animate={servicesInView ? { opacity: 1, x: 0 } : {}}
                transition={{ duration: 1, delay: 0.15 + (idx * 0.12), ease: [0.16, 1, 0.3, 1] }}
                className="glass-card-dark border border-blue-500/30 rounded-xl p-5 md:p-8" 
                style={{ background: 'rgba(30, 58, 138, 0.2)', backdropFilter: 'blur(16px)' }}
              >
                <div className="flex items-start gap-4 mb-6">
                  <div className="p-3 rounded-xl bg-blue-500/20 border border-blue-500/50">
                    <service.icon className="w-8 h-8 text-blue-400" />
                  </div>
                  <div className="min-w-0 flex-1 break-words">
                    <h3 className="text-2xl font-bold text-white mb-2">{service.title}</h3>
                    <p className="text-white/70">{service.description}</p>
                  </div>
                </div>
                <div className="grid md:grid-cols-2 gap-3 mb-6">
                  {service.features.map((feature, fIdx) => (
                    <div key={fIdx} className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-blue-400 mt-1 flex-shrink-0" />
                      <span className="text-sm text-white/80">{feature}</span>
                    </div>
                  ))}
                </div>
                <Link to={createPageUrl(service.page)}>
                  <Button className="bg-blue-600 hover:bg-blue-700 text-white">
                    {service.cta}
                  </Button>
                </Link>
              </motion.div>
            ))}
          </div>

          {/* Technology Services — professional on-site & implementation services */}
          <TechnologyServicesSection />

          {/* Industries Served */}
          <div ref={industriesRef} className="mb-16">
            <motion.h2 
              initial={{ opacity: 0, y: 40 }}
              animate={industriesInView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
              className="text-3xl font-bold text-center mb-8"
            >
              <span className="text-white">Ecosystems We </span>
              <span className="text-blue-400">Enable</span>
            </motion.h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6">
              {industries.map((industry, idx) => (
                <motion.div 
                  key={idx} 
                  initial={{ opacity: 0, y: 50, scale: 0.9 }}
                  animate={industriesInView ? { opacity: 1, y: 0, scale: 1 } : {}}
                  transition={{ duration: 0.9, delay: 0.2 + (idx * 0.1), ease: [0.16, 1, 0.3, 1] }}
                  className="glass-card-dark border border-blue-500/30 rounded-xl p-6" 
                  style={{ background: 'rgba(30, 58, 138, 0.2)', backdropFilter: 'blur(16px)' }}
                >
                  <h3 className="text-lg font-semibold text-white mb-2">{industry.name}</h3>
                  <p className="text-sm text-white/70">{industry.description}</p>
                </motion.div>
              ))}
            </div>
          </div>

          {/* Technology Stack */}
          <motion.div 
            ref={techRef}
            initial={{ opacity: 0, y: 60 }}
            animate={techInView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
            className="glass-card-dark border border-blue-500/30 rounded-xl p-8 text-center" 
            style={{ background: 'rgba(30, 58, 138, 0.2)', backdropFilter: 'blur(16px)' }}
          >
            <motion.h2 
              initial={{ opacity: 0, x: -80 }}
              animate={techInView ? { opacity: 1, x: 0 } : {}}
              transition={{ duration: 1, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
              className="text-3xl font-bold text-white mb-4"
            >
              What our products share
            </motion.h2>
            <motion.p 
              initial={{ opacity: 0, x: 80 }}
              animate={techInView ? { opacity: 1, x: 0 } : {}}
              transition={{ duration: 1, delay: 0.25, ease: [0.16, 1, 0.3, 1] }}
              className="text-white/70 mb-6 max-w-3xl mx-auto"
            >
              We reuse the parts that fit, then test the details that change. For a DJ, that means cueing the next track without stopping the room. For a manager, it means finding a missing receipt before closeout.
            </motion.p>
            <div className="flex flex-wrap justify-center gap-6 text-sm text-white/60">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-blue-400" />
                <span>Access controls</span>
              </div>
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-green-400" />
                <span>Linked records</span>
              </div>
              <div className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-violet-400" />
                <span>AI assistance</span>
              </div>
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-cyan-400" />
                <span>Bitcoin lookup</span>
              </div>
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-orange-400" />
                <span>Web tools</span>
              </div>
            </div>
          </motion.div>

          {/* CTA */}
          <motion.div 
            ref={ctaRef}
            initial={{ opacity: 0, y: 70, scale: 0.92 }}
            animate={ctaInView ? { opacity: 1, y: 0, scale: 1 } : {}}
            transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
            className="mt-16 text-center"
          >
            <motion.h2 
              initial={{ opacity: 0, x: -100 }}
              animate={ctaInView ? { opacity: 1, x: 0 } : {}}
              transition={{ duration: 1.1, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
              className="text-3xl font-bold text-white mb-4"
            >
              Where does your team lose time?
            </motion.h2>
            <motion.p 
              initial={{ opacity: 0, x: 100 }}
              animate={ctaInView ? { opacity: 1, x: 0 } : {}}
              transition={{ duration: 1.1, delay: 0.25, ease: [0.16, 1, 0.3, 1] }}
              className="text-white/70 mb-8 max-w-2xl mx-auto"
            >
              Bring one example to a consultation. We’ll map the steps with the people who perform them.
            </motion.p>
            <motion.div
              initial={{ opacity: 0, y: 40, scale: 0.9 }}
              animate={ctaInView ? { opacity: 1, y: 0, scale: 1 } : {}}
              transition={{ duration: 1, delay: 0.4, type: "spring", stiffness: 100 }}
            >
              <Link to={createPageUrl("Consultation")}>
                <Button size="lg" className="bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-700 hover:to-violet-700 text-white">
                  Book a consultation
                </Button>
              </Link>
            </motion.div>
          </motion.div>
        </div>
      </div>
    </>
  );
}