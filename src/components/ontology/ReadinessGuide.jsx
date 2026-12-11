import React from 'react';
import { READINESS_STATES } from '@/lib/ontology/domain';

export default function ReadinessGuide() {
  return (
    <section aria-labelledby="readiness-heading" className="rounded-2xl border border-border bg-card p-6 md:p-8">
      <h2 id="readiness-heading" className="text-2xl font-bold">Read product readiness clearly</h2>
      <p className="mt-3 max-w-3xl text-sm leading-6 text-muted-foreground">These terms describe different milestones. Readiness applies to a specific feature, version and deployment.</p>
      <ol className="mt-6 grid gap-5 md:grid-cols-3">
        {READINESS_STATES.map((state, index) => <li key={state.key} className="border-l-2 border-chart-2/50 pl-4">
          <p className="text-xs font-semibold text-muted-foreground">0{index + 1}</p>
          <h3 className="mt-2 font-bold">{state.name}</h3>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{state.description}</p>
        </li>)}
      </ol>
    </section>
  );
}
