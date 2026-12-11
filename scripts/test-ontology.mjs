import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CAPABILITIES, IDS, LAYERS, PRODUCTS, VOCAB, getProduct, searchProducts } from '../src/lib/ontology/catalog.js';
import { CONCEPTS, NUPS_ENTITY_MAPPINGS, READINESS_STATES, RELATIONSHIPS } from '../src/lib/ontology/domain.js';
import { buildIdentityGraph, buildOntologyGraph, buildPageGraph, buildPublicKnowledge } from '../src/lib/ontology/publicGraph.js';

const root = new URL('../', import.meta.url);
const read = path => fs.readFileSync(new URL(path, root), 'utf8');
const { SEO_DATA } = await import(`data:text/javascript;base64,${Buffer.from(read('src/components/seo/seoData.jsx')).toString('base64')}`);
const unique = values => assert.equal(new Set(values).size, values.length);

test('stable product identities and aliases remain unambiguous', () => {
  unique(PRODUCTS.map(p => p.id));
  unique(PRODUCTS.map(p => p.key));
  assert.equal(getProduct('dce').id, 'https://glyphlock.io/#dce');
  assert.equal(getProduct('nups').id, 'https://glyphlock.io/#nups');
  assert.notEqual(IDS.organization, IDS.platform);
  assert.notEqual(IDS.platform, IDS.website);
  const owners = new Map();
  for (const p of PRODUCTS) for (const name of [p.name, ...p.aliases]) {
    const key = name.toLowerCase();
    assert.ok(!owners.has(key) || owners.get(key) === p.id, `Ambiguous product name: ${name}`);
    owners.set(key, p.id);
  }
});

test('every capability, purpose, and related product resolves', () => {
  const caps = new Set(CAPABILITIES.map(c => c.key));
  const layers = new Set(LAYERS.map(l => l.id));
  for (const p of PRODUCTS) {
    assert.ok(layers.has(p.layer));
    assert.ok(p.sources.length > 0, `${p.key} lacks a source`);
    assert.ok(p.capabilityIds.every(key => caps.has(key)), p.key);
    assert.ok(p.capabilities.every(name => typeof name === 'string' && name.length > 0));
    assert.ok(p.related.every(key => getProduct(key)), p.key);
    assert.ok(Object.values(SEO_DATA).some(page => page.url === p.route), `${p.key} lacks a public route`);
  }
});

test('relationships use declared classes and do not imply operational foreign keys', () => {
  unique(CONCEPTS.map(c => c.id));
  unique(RELATIONSHIPS.map(r => r.id));
  const concepts = new Set(CONCEPTS.map(c => c.key));
  for (const r of RELATIONSHIPS) {
    assert.ok(concepts.has(r.from), r.key);
    assert.ok(concepts.has(r.to), r.key);
    assert.ok(r.description.length > 0);
  }
});

test('NUPS mappings point to existing schemas and declared meanings', () => {
  for (const mapping of NUPS_ENTITY_MAPPINGS) {
    assert.ok(CONCEPTS.some(c => c.key === mapping.concept), mapping.entity);
    assert.ok(fs.existsSync(new URL(mapping.source, root)), mapping.source);
  }
  assert.match(CONCEPTS.find(c => c.key === 'Agreement').description, /acceptance established separately/);
  assert.equal(NUPS_ENTITY_MAPPINGS.find(m => m.entity === 'VIPGuest').concept, 'GuestProjection');
  assert.equal(NUPS_ENTITY_MAPPINGS.find(m => m.entity === 'POSBatch').concept, 'SalesBatch');
  assert.equal(NUPS_ENTITY_MAPPINGS.find(m => m.entity === 'EntertainerShift').concept, 'Participation');
});

test('pages describe canonical subjects rather than creating duplicate products', () => {
  const graph = buildPageGraph('DCE', SEO_DATA.DCE)['@graph'];
  assert.equal(graph[0]['@type'], 'WebPage');
  assert.equal(graph[0].about['@id'], getProduct('dce').id);
  assert.notEqual(graph[0]['@id'], graph[0].about['@id']);
  assert.equal(graph.filter(n => n['@type'] === 'SoftwareApplication').length, 0);
  assert.equal(buildPageGraph('AboutCarlo', SEO_DATA.AboutCarlo)['@graph'][0].about['@id'], IDS.founder);
  assert.throws(() => buildPageGraph('DCE', { url: '//example.com/private' }));
});

test('all public routes have distinct page identities and a stable subject', () => {
  const knowledge = buildPublicKnowledge(SEO_DATA);
  assert.equal(knowledge.pages.length, Object.keys(SEO_DATA).length);
  unique(knowledge.pages.map(p => p.id));
  const known = new Set([...Object.values(IDS), ...PRODUCTS.map(p => p.id)]);
  assert.ok(knowledge.pages.every(p => known.has(p.about)));
  assert.ok(knowledge.pages.some(p => p.url.endsWith('/SystemMap')));
});

test('public projection includes only approved fields, with no injected runtime data', () => {
  const marker = 'PRIVATE_INSTANCE_SENTINEL';
  const source = { DCE: { ...SEO_DATA.DCE, customer: marker, signature: marker, payment_reference: marker, private_file_uri: marker } };
  const serialized = JSON.stringify(buildPublicKnowledge(source));
  assert.ok(!serialized.includes(marker));
  assert.ok(!serialized.includes('base44/entities/'));
  for (const product of buildPublicKnowledge(SEO_DATA).products) {
    assert.ok(!Object.hasOwn(product, 'status'));
    assert.ok(!Object.hasOwn(product, 'records'));
    assert.ok(!Object.hasOwn(product, 'certification'));
  }
});

test('service, framework, and documentation nodes are not inferred to be products', () => {
  const graph = buildOntologyGraph(SEO_DATA)['@graph'];
  for (const key of ['services', 'governance', 'sdkdocs']) {
    const node = graph.find(n => n['@id'] === getProduct(key).id);
    assert.ok(!node['@type'].includes('gl:Product'));
    assert.ok(!Object.hasOwn(node, 'gl:supportsCapability'));
    assert.ok(!Object.hasOwn(node, 'gl:partOfPlatform'));
  }
  assert.deepEqual(graph.find(n => n['@id'] === `${VOCAB}Module`)['rdfs:subClassOf'], { '@id': `${VOCAB}Product` });
});

test('DCE includes verified DJ and entertainer workflows while visualizer belongs to main mixer', () => {
  const dce = getProduct('dce');
  for (const key of ['dj-rotation', 'playlist-submission', 'entertainer-check-in', 'closeout']) assert.ok(dce.capabilityIds.includes(key));
  assert.ok(!dce.capabilityIds.includes('visualizer'));
  assert.ok(getProduct('djmixer').capabilityIds.includes('visualizer'));
  assert.ok(!getProduct('djmixer').aliases.includes('Fable visualizer'));
  assert.ok(searchProducts('Nexus Unified').some(p => p.key === 'nups'));
  assert.ok(searchProducts('DJ rotations').some(p => p.key === 'dce'));
  assert.ok(searchProducts('zzzz-no-result').length === 0);
});

test('readiness definitions preserve Built, Complete, Live without assigning readiness from membership', () => {
  assert.deepEqual(READINESS_STATES.map(s => s.key), ['built', 'complete', 'live']);
  assert.ok(PRODUCTS.every(p => !Object.hasOwn(p, 'readiness')));
});

test('generated public files and static identity markup match the canonical source', () => {
  assert.deepEqual(JSON.parse(read('public/knowledge.json')), buildPublicKnowledge(SEO_DATA));
  assert.deepEqual(JSON.parse(read('public/ontology.jsonld')), buildOntologyGraph(SEO_DATA));
  const match = read('index.html').match(/<script\b[^>]*\bid="identity-schema"[^>]*>([\s\S]*?)<\/script>/);
  assert.ok(match);
  assert.deepEqual(JSON.parse(match[1]), buildIdentityGraph());
});
