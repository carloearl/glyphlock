import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';

const read = path => readFileSync('src/' + path, 'utf8');
const config = Buffer.from(read('components/NavigationConfig.jsx')).toString('base64');
const nav = await import('data:text/javascript;base64,' + config);
const header = nav.NAV_SECTIONS.flatMap(section => section.items);
const footer = Object.values(nav.FOOTER_LINKS).flat();
const paths = new Set(['/']);
// The runtime uses import.meta.glob in lazyPagesConfig, including pages outside pages.config.
for (const file of readdirSync('src/pages')) {
  if (!/\.[jt]sx?$/.test(file)) continue;
  if (/export\s+(?:default|\{[^}]*as default)/.test(read('pages/' + file))) {
    paths.add('/' + file.replace(/\.[jt]sx?$/, '').toLowerCase());
  }
}
for (const [,path] of read('App.jsx').matchAll(/<Route\s+path="([^"]+)"/g)) paths.add(path.toLowerCase());

function check(route) {
  assert.ok(route.startsWith('/') && !route.startsWith('//'), route);
  assert.ok(paths.has(route.split(/[?#]/)[0].toLowerCase()), 'Missing destination ' + route);
}
for (const [name,items] of Object.entries({header, footer})) {
  test(name + ' links resolve to a page or declared route', () => {
    for (const {page} of items) check('/' + page);
    for (const page of ['DCE#shift', 'About', 'AboutCarlo', 'Services', 'Solutions']) {
      assert.ok(items.some(item => item.page === page && item.visibility === 'public'), page);
    }
  });
}
test('public examples stay separate from the administrator tools', () => {
  for (const {href} of nav.NAV) check(href);
  for (const page of ['AgentBrain', 'SiteBuilder?view=studio']) {
    assert.ok(header.some(item => item.page === page && item.visibility === 'admin'));
    assert.ok(![...header, ...footer].some(item => item.page === page && item.visibility !== 'admin'));
  }
  assert.ok(header.some(item => item.page === 'GlyphBotForge' && item.visibility === 'public'));
  assert.match(read('components/dce/ShiftWalkthrough.jsx'), /id="shift"/);
});
test('industry examples and help cards resolve without a staff login shortcut', () => {
  const industries = Array.from(read('components/about/IndustryExplorer.jsx').matchAll(/path:'([^']+)'/g));
  assert.equal(industries.length, 7);
  for (const [,path] of industries) check(path);
  for (const page of ['Services', 'Solutions', 'FAQ']) {
    const entries = Array.from(read('pages/' + page + '.jsx').matchAll(/page: "([^"]+)"/g));
    assert.ok(entries.some(([,path]) => path === 'DCE#shift'), page);
    for (const [,path] of entries) {
      assert.doesNotMatch(path, /^(NUPSLogin|NUPSKiosk|SiteBuilder|AgentBrain)/i);
      check('/' + path);
    }
  }
});
