import React from 'react';
import { ArrowRight } from 'lucide-react';
import { getProduct, LAYERS } from '@/lib/ontology/catalog';
import OntologyLink from '@/components/ontology/OntologyLink';

const plain = (value) => String(value || '').replace(/[-_]/g, ' ');
export default function ProductCard({ product }) {
  const layer = LAYERS.find((item) => String(item.id).toLowerCase() === String(product.layer).toLowerCase() || item.name.toLowerCase() === String(product.layer).toLowerCase());
  const related = (product.related || []).map(getProduct).filter(Boolean);
  return (
    <article id={'product-' + product.key} className="flex min-w-0 scroll-mt-28 flex-col rounded-2xl border border-border bg-card p-6">
      <div className="mb-5 flex flex-wrap items-center gap-2 text-xs capitalize text-muted-foreground">
        <span>{plain(product.kind)}</span>
        {layer && <span className="rounded-full border border-chart-2/30 px-2.5 py-1 text-chart-2">{layer.name}</span>}
      </div>
      <h3 className="text-xl font-bold tracking-tight">{product.name}</h3>
      <p className="mt-3 text-sm leading-6 text-muted-foreground">{product.description}</p>
      {(product.capabilities || []).length > 0 && <ul aria-label={product.name + ' capabilities'} className="mt-5 space-y-2 text-sm">
        {product.capabilities.map((capability) => <li key={capability} className="flex gap-2"><span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-chart-2" /><span>{capability}</span></li>)}
      </ul>}
      {product.scopeNote && <p className="mt-4 border-t border-border pt-4 text-xs leading-5 text-muted-foreground">{product.scopeNote}</p>}
      {related.length > 0 && <div className="mt-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Related products</p>
        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">{related.map((item) => <OntologyLink key={item.key} href={item.route} className="inline-flex min-h-9 items-center rounded text-xs underline underline-offset-4 hover:text-chart-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{item.name}</OntologyLink>)}</div>
      </div>}
      <OntologyLink href={product.route} className="mt-6 inline-flex min-h-11 items-center justify-between gap-3 rounded-lg border border-border px-4 py-2 text-sm font-semibold hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        Explore {product.name}<ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
      </OntologyLink>
    </article>
  );
}
