import fs from 'node:fs';
import { buildIdentityGraph, buildOntologyGraph, buildPublicKnowledge } from '../src/lib/ontology/publicGraph.js';

const seoSource = fs.readFileSync(new URL('../src/components/seo/seoData.jsx', import.meta.url), 'utf8');
const { SEO_DATA } = await import(`data:text/javascript;base64,${Buffer.from(seoSource).toString('base64')}`);
const write = (path, content) => fs.writeFileSync(new URL(`../${path}`, import.meta.url), content);
write('public/ontology.jsonld', `${JSON.stringify(buildOntologyGraph(SEO_DATA), null, 2)}\n`);
write('public/knowledge.json', `${JSON.stringify(buildPublicKnowledge(SEO_DATA), null, 2)}\n`);
const htmlUrl = new URL('../index.html', import.meta.url);
const html = fs.readFileSync(htmlUrl, 'utf8');
const pattern = /(<script\b[^>]*\bid="identity-schema"[^>]*>)[\s\S]*?(<\/script>)/;
if (!pattern.test(html)) throw new Error('Missing canonical identity-schema script; refusing to change index.html');
fs.writeFileSync(htmlUrl, html.replace(pattern, `$1\n${JSON.stringify(buildIdentityGraph(), null, 2).replace(/</g, '\\u003c')}\n    $2`));
console.log(`Generated public ontology and knowledge files for ${Object.keys(SEO_DATA).length} canonical public pages.`);
