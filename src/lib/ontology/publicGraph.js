import { CAPABILITIES, IDS, LAYERS, ONTOLOGY_VERSION, ORIGIN, PRODUCTS, REVIEWED_AT, VOCAB, subjectIdForPage } from './catalog.js';
import { CONCEPTS, READINESS_STATES, RELATIONSHIPS } from './domain.js';

const ref = id => ({ '@id': id });
const typeFor = kind => ({ framework: 'CreativeWork', documentation: 'TechArticle', service: 'Service' }[kind] || 'SoftwareApplication');
const conceptFor = kind => ({ framework: 'Framework', documentation: 'Documentation', service: 'Service', module: 'Module' }[kind] || 'Product');

export function productSchema(product) {
  const type = typeFor(product.kind);
  return {
    '@id': product.id, '@type': type, name: product.name, alternateName: [...product.aliases],
    url: `${ORIGIN}${product.route}`, description: product.description,
    ...(type === 'Service' ? { provider: ref(IDS.organization), serviceType: product.capabilities } : { publisher: ref(IDS.organization), isPartOf: ref(IDS.platform) }),
    ...(type === 'SoftwareApplication' ? { applicationCategory: product.layer === 'CREATE' ? 'MultimediaApplication' : 'BusinessApplication', operatingSystem: 'Web', featureList: [...product.capabilities] } : {}),
    ...(type === 'TechArticle' ? { headline: product.name, author: ref(IDS.organization), inLanguage: 'en-US' } : {}),
  };
}

export function buildIdentityGraph() {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Organization', '@id': IDS.organization, name: 'GlyphLock', legalName: 'GlyphLock LLC', alternateName: ['GlyphLock LLC', 'Glyphlock'], url: `${ORIGIN}/`,
        description: 'Custom software, venue operations, verification, creative tools, AI assistance, and governance workflows.',
        logo: { '@type': 'ImageObject', '@id': `${ORIGIN}/#logo`, url: `${ORIGIN}/glyphlock-logo.png`, caption: 'GlyphLock' },
        foundingDate: '2025-05-24', founder: { '@type': 'Person', '@id': `${ORIGIN}/#carloearl`, name: 'Carlo Earl', jobTitle: 'Chief Executive Officer', worksFor: ref(IDS.organization) },
        areaServed: 'US', sameAs: ['https://github.com/carloearl/glyphlock', 'https://www.bbb.org/us/az/el-mirage/profile/computer-system-designers/glyphlock-llc-1126-1000169606'] },
      { '@type': 'WebSite', '@id': IDS.website, name: 'GlyphLock', url: `${ORIGIN}/`, publisher: ref(IDS.organization), inLanguage: 'en-US' },
      { '@type': 'Collection', '@id': IDS.platform, name: 'GlyphLock platform', description: 'The GlyphLock ecosystem of software, creative workspaces, documentation, and governance.', url: `${ORIGIN}/SystemMap`, publisher: ref(IDS.organization), hasPart: PRODUCTS.filter(p => p.kind !== 'service').map(p => ref(p.id)) },
      ...PRODUCTS.map(productSchema),
    ],
  };
}

/** Page identity is separate from the product or article it describes. Call only for an allowlisted public route. */
export function buildPageGraph(key, page) {
  if (!page?.url?.startsWith('/') || page.url.startsWith('//') || /[?#]/.test(page.url)) throw new Error('Expected a canonical public path');
  const url = `${ORIGIN}${page.url}`;
  const pageId = `${url}#webpage`;
  const pageType = ['AboutPage', 'ContactPage', 'ProfilePage', 'CollectionPage'].includes(page.schemaType) ? page.schemaType : 'WebPage';
  const node = { '@type': pageType, '@id': pageId, url, name: page.title, description: page.description, inLanguage: 'en-US', isPartOf: ref(IDS.website), publisher: ref(IDS.organization), about: ref(subjectIdForPage(key)) };
  const graph = [node];
  if (['Article', 'TechArticle', 'NewsArticle'].includes(page.schemaType)) {
    const articleId = `${url}#article`;
    node.mainEntity = ref(articleId);
    graph.push({ '@type': page.schemaType, '@id': articleId, headline: page.h1 || page.title, description: page.description, url, mainEntityOfPage: ref(pageId), about: ref(subjectIdForPage(key)), author: ref(IDS.organization), publisher: ref(IDS.organization), ...(page.datePublished ? { datePublished: page.datePublished } : {}), ...(page.dateModified ? { dateModified: page.dateModified } : {}) });
  }
  return { '@context': 'https://schema.org', '@graph': graph };
}

/** Explicit public projection: never spread arbitrary records or accept runtime entities. */
export function buildPublicKnowledge(seoData) {
  return {
    version: ONTOLOGY_VERSION, reviewedAt: REVIEWED_AT, ontology: `${ORIGIN}/ontology.jsonld`,
    organization: { id: IDS.organization, name: 'GlyphLock LLC' },
    platform: { id: IDS.platform, name: 'GlyphLock platform' },
    layers: LAYERS.map(({ id, name, description }) => ({ id, name, description })),
    products: PRODUCTS.map(p => ({ id: p.id, name: p.name, aliases: [...p.aliases], kind: p.kind, description: p.description, url: `${ORIGIN}${p.route}`, ...(p.applicationUrl ? { applicationUrl: p.applicationUrl } : {}), layer: p.layer, capabilities: [...p.capabilities], related: p.related.map(key => `${ORIGIN}/#${key}`), scope: p.scopeNote })),
    pages: Object.entries(seoData).map(([key, p]) => ({ id: `${ORIGIN}${p.url}#webpage`, title: p.title, description: p.description, url: `${ORIGIN}${p.url}`, about: subjectIdForPage(key) })),
    readinessDefinitions: READINESS_STATES.map(({ key, name, description }) => ({ key, name, description })),
  };
}

export function buildOntologyGraph(seoData) {
  const identity = buildIdentityGraph()['@graph'];
  const productKeys = new Set(PRODUCTS.map(p => p.id));
  const graph = identity.map(node => {
    if (node['@id'] === IDS.organization) return { ...node, '@type': ['Organization', 'gl:Organization'], 'gl:provides': PRODUCTS.filter(p => typeFor(p.kind) === 'SoftwareApplication').map(p => ref(p.id)) };
    if (node['@id'] === IDS.platform) return { ...node, '@type': ['Collection', 'gl:Platform'] };
    if (!productKeys.has(node['@id'])) return node;
    const product = PRODUCTS.find(p => p.id === node['@id']);
    return { ...node, '@type': [node['@type'], `gl:${conceptFor(product.kind)}`], 'gl:layer': ref(`${VOCAB}layer-${product.layer.toLowerCase()}`), ...(typeFor(product.kind) === 'SoftwareApplication' ? { 'gl:partOfPlatform': ref(IDS.platform), 'gl:supportsCapability': product.capabilityIds.map(key => ref(`${VOCAB}capability-${key}`)) } : {}) };
  });
  graph.push(
    { '@id': `${ORIGIN}/ontology`, '@type': 'owl:Ontology', 'owl:versionInfo': ONTOLOGY_VERSION, 'rdfs:label': 'GlyphLock domain ontology', 'rdfs:comment': 'Public vocabulary and product graph. Operational records remain in their authorized applications.' },
    ...CONCEPTS.map(c => ({ '@id': c.id, '@type': 'rdfs:Class', 'rdfs:label': c.name, 'rdfs:comment': c.description, ...(c.key === 'Module' ? { 'rdfs:subClassOf': ref(`${VOCAB}Product`) } : {}) })),
    ...RELATIONSHIPS.map(r => ({ '@id': r.id, '@type': 'rdf:Property', 'rdfs:label': r.label, 'rdfs:comment': r.description, 'rdfs:domain': ref(`${VOCAB}${r.from}`), 'rdfs:range': ref(`${VOCAB}${r.to}`) })),
    { '@id': `${VOCAB}layer`, '@type': 'rdf:Property', 'rdfs:label': 'functional layer', 'rdfs:comment': 'A taxonomy concept used to organize products and services.' },
    { '@id': `${VOCAB}layers`, '@type': 'skos:ConceptScheme', 'rdfs:label': 'GlyphLock functional layers' },
    ...LAYERS.map(l => ({ '@id': `${VOCAB}layer-${l.id.toLowerCase()}`, '@type': 'skos:Concept', 'skos:prefLabel': l.name, 'skos:definition': l.description, 'skos:inScheme': ref(`${VOCAB}layers`) })),
    ...CAPABILITIES.map(c => ({ '@id': c.id, '@type': 'gl:Capability', name: c.name })),
    ...Object.entries(seoData).flatMap(([key, page]) => buildPageGraph(key, page)['@graph']),
  );
  return { '@context': { '@vocab': 'https://schema.org/', gl: VOCAB, rdf: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#', rdfs: 'http://www.w3.org/2000/01/rdf-schema#', owl: 'http://www.w3.org/2002/07/owl#', skos: 'http://www.w3.org/2004/02/skos/core#', prov: 'http://www.w3.org/ns/prov#' }, '@graph': graph };
}
