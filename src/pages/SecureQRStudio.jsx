import React, { useEffect } from "react";
import { Navigate, useLocation, useSearchParams } from "react-router-dom";
import QrStudio from "@/components/qr/QrStudio";
import SEOHead from "@/components/SEOHead";
import HelpPanel from '@/components/global/HelpPanel';

/** Unified secure QR Studio page with create, preview, customization, hot zone, steganography, security, analytics, and bulk modes. */
export default function SecureQRStudio() {
  const location = useLocation();
  const [params,setParams] = useSearchParams();
  const requested = params.get('tab')?.toLowerCase();
  const validTabs = ['create','preview','customize','stego','security','analytics','bulk'];
  const activeTab = validTabs.includes(requested) ? requested : 'create';
  const changeTab = (next) => {
    const updated = new URLSearchParams(params);
    if (next === 'create') updated.delete('tab');
    else updated.set('tab',next);
    setParams(updated);
  };

  useEffect(() => {
    const metaAI = document.createElement("meta");
    metaAI.name = "ai-agent";
    metaAI.content = "glyphlock secure qr studio unified";
    document.head.appendChild(metaAI);

    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.id = "qr-unified-schema";
    script.text = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: "GlyphLock Secure QR Studio",
      description: "Create and preview QR codes, review URL scans and embed QR text in a PNG.",
      url: "https://glyphlock.io/SecureQRStudio",
      applicationCategory: "SecurityApplication",
      operatingSystem: "Web Browser",
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD", description: "Free tier with premium features" },
      featureList: ["QR Code Generation", "Anti-Quishing Protection", "Steganography Embedding", "Risk Analysis", "Bulk Generation", "Analytics Dashboard", "PNG export"],
      provider: { "@type": "Organization", name: "GlyphLock LLC" }
    });
    document.head.appendChild(script);

    return () => {
      if (document.head.contains(metaAI)) document.head.removeChild(metaAI);
      document.getElementById("qr-unified-schema")?.remove();
    };
  }, []);

  return (
    <>
      <HelpPanel
        title="Secure QR Studio Guide"
        sections={[
          { title: 'Basics', content: [
            { heading: 'What This Does', text: 'Generate QR codes with customizable designs, payload types, and security features. Supports URLs, text, email, phone, WiFi, and contact and event formats.' },
            { heading: 'Quick Start', text: 'Select a payload type, enter its data, customize the design, generate the QR code, then download it as PNG.' },
            { heading: 'Scan Accuracy', text: 'Error correction levels range from L (7%) to H (30%). Higher levels allow scanning when a code is partially damaged.' }
          ]},
          { title: 'Features', content: [
            { heading: 'Payload Types', text: 'URL, text, email, phone, SMS, WiFi, vCard, events, locations, and custom JSON payloads.' },
            { heading: 'Customization', text: 'Adjust colors, upload a logo, and set size and margin.' },
            { heading: 'Hot Zones', text: 'Open Interactive Images to draw clickable regions.' },
            { heading: 'Security Analysis', text: 'Scan payloads for phishing, malware, and suspicious patterns before generation.' }
          ]}
        ]}
      />
      <SEOHead
        title="GlyphLock Secure QR Studio | Protected QR Code Generator"
        description="Create QR codes, customize their appearance, review URL scans and recover hidden text from a GlyphLock PNG."
        keywords="secure QR code generator, anti-quishing, steganography QR, QR security, hot zones QR, bulk QR generation, GlyphLock Secure QR Studio"
        url="/SecureQRStudio"
      />
      <div className="min-h-screen text-white relative overflow-x-hidden w-full" style={{ background: 'transparent', pointerEvents: 'auto' }}>
        <div className="relative z-10 py-4 md:py-8 w-full overflow-x-hidden" style={{ pointerEvents: 'auto' }}>
          {requested==='hotzones' ? <Navigate to="/InteractiveImageStudio" replace/> : <QrStudio key={location.pathname} activeTab={activeTab} setActiveTab={changeTab} />}
        </div>
      </div>
    </>
  );
}
