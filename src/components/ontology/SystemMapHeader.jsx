import React from 'react';
import { Layers3, Network } from 'lucide-react';

export default function SystemMapHeader() {
  return (
    <header className="grid gap-8 border-b border-border pb-10 lg:grid-cols-[1.4fr_1fr] lg:items-end">
      <div>
        <p className="mb-5 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-chart-2"><Network aria-hidden="true" className="h-4 w-4" /> The GlyphLock system map</p>
        <h1 className="max-w-3xl text-4xl font-black leading-tight tracking-tight sm:text-5xl md:text-6xl">How everything connects</h1>
        <p className="mt-5 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">Find the right product. Understand the workflow. Follow the records that explain what happened.</p>
      </div>
      <div className="rounded-2xl border border-border bg-card p-6">
        <Layers3 aria-hidden="true" className="mb-4 h-6 w-6 text-chart-2" />
        <h2 className="text-lg font-semibold">One vocabulary across the ecosystem</h2>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">GlyphLock LLC is the company. GlyphLock is its platform. NUPS, DCE and the other products support distinct workflows. The records created in those workflows each have their own meaning.</p>
      </div>
    </header>
  );
}
