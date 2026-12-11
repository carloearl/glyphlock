import React from 'react';
import { ArrowRight } from 'lucide-react';
import { CONCEPTS, RELATIONSHIPS } from '@/lib/ontology/domain';

export default function RecordConnections() {
  const names = Object.fromEntries(CONCEPTS.map((concept) => [concept.key, concept.name]));
  return (
    <section aria-labelledby="connections-heading">
      <div className="max-w-3xl"><p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-chart-2">NUPS & DCE workflows</p>
        <h2 id="connections-heading" className="text-2xl font-bold sm:text-3xl">Follow the connections</h2>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">Follow the visit, the work and the money. Each relationship describes a specific connection between records in the relevant application.</p>
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        {RELATIONSHIPS.map((relationship) => <article key={relationship.key} className="rounded-xl border border-border bg-card p-5">
          <h3 className="flex flex-wrap items-center gap-2 text-sm font-semibold">
            <span>{names[relationship.from] || relationship.from}</span>
            <ArrowRight aria-hidden="true" className="h-4 w-4 text-chart-2" />
            <span className="text-muted-foreground">{relationship.label}</span>
            <span>{names[relationship.to] || relationship.to}</span>
          </h3>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">{relationship.description}</p>
        </article>)}
      </div>
    </section>
  );
}
