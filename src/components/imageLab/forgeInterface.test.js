import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { transformSync } from 'esbuild';
import React from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import * as icons from 'lucide-react';

// Evaluate the actual JSX entry point with only its external boundaries replaced.
// A denied gate must prevent React from ever evaluating the paid workspace.
function loadComponent(relativePath, dependencies = {}) {
  const source = readFileSync(new URL(relativePath, import.meta.url), 'utf8');
  const compiled = transformSync(source, { loader: 'jsx', format: 'cjs', jsx: 'automatic', target: 'es2022' }).code;
  const module = { exports: {} };
  const imports = { 'react/jsx-runtime': jsxRuntime, 'lucide-react': icons, ...dependencies };
  const context = vm.createContext({ module, exports: module.exports, require(name) {
    if (Object.hasOwn(imports, name)) return imports[name];
    throw new Error(`Unexpected interface dependency: ${name}`);
  } });
  vm.runInContext(compiled, context, { filename: relativePath });
  return module.exports.default;
}

const ForgeProgress = loadComponent('./ForgeProgress.jsx');
function progressMarkup({ busy = false, phase = 'complete', completed = 0, total = 4, succeeded = 0, failed = 0, stopRequested = false } = {}) {
  const html = renderToStaticMarkup(React.createElement(ForgeProgress, {
    busy, phase, progress: { completed, total, succeeded, failed }, stopRequested, onStop() {},
  }));
  return { html, text: html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim() };
}

function assertProgressValue(html, completed, total) {
  const tag = html.match(/<progress\b[^>]*>/)?.[0];
  assert.ok(tag, 'A progress meter is rendered');
  assert.equal(Number(tag.match(/\bvalue="([^"]*)"/)?.[1]), completed);
  assert.equal(Number(tag.match(/\bmax="([^"]*)"/)?.[1]), total);
}

test('an idle Forge does not claim a run completed', () => {
  assert.equal(progressMarkup({ phase: 'idle', total: 0 }).html, '');
});

test('reference preparation shows upload status with zero completed requests', () => {
  const { html, text } = progressMarkup({ busy: true, phase: 'uploading', total: 2 });
  assert.match(text, /Preparing your private reference/);
  assert.match(text, /0 ready/);
  assert.match(text, /Stop remaining/);
  assert.doesNotMatch(text, /Batch complete|Rendering image|not started/);
  assertProgressValue(html, 0, 2);
});

test('active generation reports the next request and actual completed progress', () => {
  const { html, text } = progressMarkup({ busy: true, phase: 'generating', completed: 1, succeeded: 1 });
  assert.match(text, /Rendering image 2 of 4/);
  assert.match(text, /1 ready/);
  assert.match(text, /Stop remaining/);
  assert.doesNotMatch(text, /Batch complete/);
  assertProgressValue(html, 1, 4);
});

test('a pending stop explains the in-flight result and disables repeated stop clicks', () => {
  const { html, text } = progressMarkup({ busy: true, phase: 'generating', completed: 1, succeeded: 1, stopRequested: true });
  assert.match(text, /Stopping after this image/);
  assert.match(text, /The active request will finish and its image will be kept/);
  assert.match(html, /<button\b[^>]*\bdisabled=""/);
  assert.doesNotMatch(text, /Batch complete|Batch stopped/);
});

test('reference or generation failure is not presented as successful completion', () => {
  const { html, text } = progressMarkup({ phase: 'error' });
  assert.match(text, /Render could not finish/);
  assert.match(text, /0 ready/);
  assert.match(text, /4 image requests were not started/);
  assert.doesNotMatch(text, /Batch complete|Stop remaining/);
  assertProgressValue(html, 0, 4);
});

test('an interrupted partial batch distinguishes ready, failed and unstarted requests', () => {
  const { html, text } = progressMarkup({ phase: 'interrupted', completed: 2, succeeded: 1, failed: 1 });
  assert.match(text, /Batch interrupted/);
  assert.match(text, /1 ready/);
  assert.match(text, /1 failed/);
  assert.match(text, /2 image requests were not started/);
  assert.doesNotMatch(text, /Batch complete/);
  assertProgressValue(html, 2, 4);
});

test('an incomplete request count cannot be labeled complete even with a complete phase', () => {
  const { text } = progressMarkup({ phase: 'complete', completed: 3, succeeded: 2, failed: 1 });
  assert.match(text, /Batch interrupted/);
  assert.match(text, /1 image request was not started/);
  assert.doesNotMatch(text, /Batch complete/);
});

test('a stopped batch keeps the result count and identifies unstarted work', () => {
  const { html, text } = progressMarkup({ phase: 'stopped', completed: 1, succeeded: 1 });
  assert.match(text, /Batch stopped/);
  assert.match(text, /1 ready/);
  assert.match(text, /3 image requests were not started/);
  assert.doesNotMatch(text, /Batch complete|Stop remaining/);
  assertProgressValue(html, 1, 4);
});

test('a fully attempted batch with failures retains its failure status', () => {
  const { html, text } = progressMarkup({ completed: 4, succeeded: 3, failed: 1 });
  assert.match(text, /Batch finished with errors/);
  assert.match(text, /3 ready/);
  assert.match(text, /1 failed/);
  assert.doesNotMatch(text, /Batch complete|not started/);
  assertProgressValue(html, 4, 4);
});

test('only a fully successful batch receives the complete label and exact ready count', () => {
  const { html, text } = progressMarkup({ completed: 4, succeeded: 4 });
  assert.match(text, /Batch complete/);
  assert.match(text, /4 ready/);
  assert.doesNotMatch(text, /failed|interrupted|not started|Stop remaining/);
  assertProgressValue(html, 4, 4);
});

for (const [label, sourcePath, expectedEmbedded] of [
  ['standalone ImageGenerator', '../../pages/ImageGenerator.jsx', false],
  ['embedded ForgeTab', './tabs/ForgeTab.jsx', true],
]) {
  for (const allowed of [false, true]) {
    test(`${label} ${allowed ? 'renders an authorized' : 'does not render a denied'} Professional Forge workspace`, () => {
      const guards = [];
      const workspaceRenders = [];
      const Page = loadComponent(sourcePath, {
        '@/components/PaywallGuard': function Gate({ children, requirePlan, serviceName }) {
          guards.push({ requirePlan, serviceName });
          return allowed ? children : React.createElement('p', null, 'Subscription required');
        },
        '@/components/imageLab/ForgeWorkspace': function Workspace({ embedded = false }) {
          workspaceRenders.push(embedded);
          return React.createElement('p', null, 'Authorized Forge workspace');
        },
        '@/components/SEOHead': () => null,
        '@/components/imageLab/ImageLabLayout': ({ children }) => React.createElement('main', null, children),
      });
      const output = renderToStaticMarkup(React.createElement(Page));
      assert.deepEqual(guards, [{ requirePlan: 'professional', serviceName: 'Quantum Image Forge' }]);
      assert.deepEqual(workspaceRenders, allowed ? [expectedEmbedded] : []);
      if (allowed) assert.match(output, /Authorized Forge workspace/);
      else {
        assert.match(output, /Subscription required/);
        assert.doesNotMatch(output, /Authorized Forge workspace/);
      }
    });
  }
}
