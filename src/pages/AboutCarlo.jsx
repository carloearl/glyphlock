import React from "react";
import SEOHead from "@/components/SEOHead";
import InteractiveWebGrid from "@/components/global/InteractiveWebGrid";
import FounderStoryNarrative from "@/components/about/carlo/FounderStoryNarrative";

export default function AboutCarloPage() {
  return (
    <>
      <SEOHead />
      <InteractiveWebGrid />

      <main
        className="min-h-screen w-full text-white flex flex-col items-center pt-20 pb-24 px-4 relative z-10"
        style={{ background: 'transparent' }}
      >
        <FounderStoryNarrative />

        <script type="application/ld+json">
          {JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Person",
            "name": "Carlo René Earl",
            "jobTitle": "Founder and Chief Executive Officer",
            "worksFor": {
              "@type": "Organization",
              "name": "GlyphLock LLC",
              "url": "https://glyphlock.io"
            },
            "description": "Founder of GlyphLock LLC and creator of NUPS. Carlo works across venue operations, digital evidence, music, web development and AI-assisted software.",
            "url": "https://glyphlock.io/AboutCarlo",
            "knowsAbout": [
              "AI-assisted software development",
              "Interactive media",
              "DJ performance",
              "Music composition and production",
              "Venue operations",
              "Venue register systems",
              "Evidence recordkeeping",
              "Secure image carriers",
              "Secure QR workflows",
              "Operational and financial recordkeeping",
              "Hospitality integrations"
            ]
          })}
        </script>
      </main>
    </>
  );
}