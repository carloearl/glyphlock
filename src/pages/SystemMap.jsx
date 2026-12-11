import React from 'react';
import SEOHead from '@/components/SEOHead';
import SystemMapHeader from '@/components/ontology/SystemMapHeader';
import OntologyExplorer from '@/components/ontology/OntologyExplorer';
import RecordConnections from '@/components/ontology/RecordConnections';
import ReadinessGuide from '@/components/ontology/ReadinessGuide';

export default function SystemMap() {
  return (
    <main className="min-h-screen bg-background px-5 pb-20 pt-24 text-foreground sm:px-8 md:pt-32">
      <SEOHead title="How Everything Connects | GlyphLock System Map" url="/SystemMap"
        description="Explore GlyphLock products, NUPS and DCE workflows, and the records that connect people, visits, agreements, payments and evidence." />
      <div className="mx-auto max-w-7xl space-y-16">
        <SystemMapHeader />
        <OntologyExplorer />
        <RecordConnections />
        <ReadinessGuide />
        <details className="rounded-2xl border border-border bg-card p-5">
          <summary className="cursor-pointer rounded text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Technical details and shared vocabulary</summary>
          <p className="mt-4 max-w-3xl text-sm leading-6 text-muted-foreground">This map uses a shared ontology: named products and concepts with explicit relationships. Its public vocabulary describes the system and contains no guest, contract or transaction records.</p>
          <a href="/ontology.jsonld" download className="mt-4 inline-flex min-h-11 items-center rounded-lg border border-border px-4 text-sm font-semibold hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Download the public vocabulary (JSON-LD)</a>
        </details>
      </div>
    </main>
  );
}
