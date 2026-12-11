import React, { useState } from 'react';
import { Search } from 'lucide-react';
import { PRODUCTS, LAYERS } from '@/lib/ontology/catalog';
import { CONCEPTS } from '@/lib/ontology/domain';
import ProductCard from '@/components/ontology/ProductCard';
import ConceptDirectory from '@/components/ontology/ConceptDirectory';

const normalize = (value) => String(value || '').toLowerCase();
export default function OntologyExplorer() {
  const [query, setQuery] = useState('');
  const [layer, setLayer] = useState('all');
  const words = normalize(query).trim().split(/\s+/).filter(Boolean);
  const matches = (values) => words.every((word) => normalize(values.join(' ')).includes(word));
  const products = PRODUCTS.filter((item) => (layer === 'all' || normalize(item.layer) === normalize(layer)) && matches([item.name, item.description, item.kind, ...(item.aliases || []), ...(item.capabilities || [])]));
  const concepts = CONCEPTS.filter((item) => matches([item.name, item.description, item.category, ...(item.aliases || [])]));
  return (
    <section aria-labelledby="explore-heading" className="space-y-8">
      <div><h2 id="explore-heading" className="text-2xl font-bold sm:text-3xl">Find your place in the system</h2><p className="mt-3 text-sm leading-6 text-muted-foreground">Search a product, a task or a record—such as a playlist, guest visit or agreement.</p></div>
      <div className="grid gap-4 rounded-2xl border border-border bg-card p-5 md:grid-cols-[1fr_240px]">
        <div><label htmlFor="ontology-search" className="mb-2 block text-sm font-semibold">Search the system map</label>
          <div className="relative"><Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-muted-foreground" />
            <input id="ontology-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Try DCE, DJ, payments or evidence" className="h-11 w-full rounded-lg border border-input bg-background pl-10 pr-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
          </div>
        </div>
        <div><label htmlFor="ontology-layer" className="mb-2 block text-sm font-semibold">Filter products by purpose</label>
          <select id="ontology-layer" value={layer} onChange={(event) => setLayer(event.target.value)} className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <option value="all">All purposes</option>{LAYERS.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </div>
      </div>
      <p role="status" aria-live="polite" className="text-sm text-muted-foreground">{products.length} products and modules · {concepts.length} record definitions</p>
      {products.length ? <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{products.map((product) => <ProductCard key={product.id} product={product} />)}</div> : <p className="rounded-xl border border-border p-5 text-sm text-muted-foreground">No products match. Try another term or choose all purposes.</p>}
      <ConceptDirectory concepts={concepts} />
    </section>
  );
}
