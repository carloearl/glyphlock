import React from 'react';

export default function ConceptDirectory({ concepts }) {
  return (
    <section aria-labelledby="concepts-heading" className="border-t border-border pt-10">
      <h2 id="concepts-heading" className="text-2xl font-bold sm:text-3xl">Know what each record means</h2>
      <p className="mt-3 max-w-3xl text-sm leading-6 text-muted-foreground">A person, a visit, a payment and a signed agreement answer different questions. Shared definitions help everyone read the same record the same way.</p>
      <dl className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {concepts.map((concept) => <div key={concept.id} className="min-w-0 rounded-xl border border-border bg-card p-5">
          <dt className="font-semibold">{concept.name}</dt>
          <dd className="mt-2 text-sm leading-6 text-muted-foreground">{concept.description}</dd>
          {concept.category && <dd className="mt-3 text-xs capitalize text-chart-2">{String(concept.category).replace(/[-_]/g, ' ')}</dd>}
        </div>)}
      </dl>
      {!concepts.length && <p className="mt-5 text-sm text-muted-foreground">No record definitions match this search.</p>}
    </section>
  );
}
