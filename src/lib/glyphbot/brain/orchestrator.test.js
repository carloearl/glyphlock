import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import ts from 'typescript';
import { BRAIN_CONFIG, resolveModel } from './brainConfig.js';
import { buildSystemInstructions } from './personaRegistry.js';
import { resolveSources, retrieveForMessages, sourcePrompt } from './retrieval.js';

async function loadAskGlyphBot(base44) {
  const source = await readFile(new URL('./orchestrator.js', import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source.replace(/^import .*;$/gm, ''), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  }).outputText;
  const context = { exports: {}, base44, BRAIN_CONFIG, resolveModel, buildSystemInstructions, resolveSources, retrieveForMessages, sourcePrompt };
  vm.runInNewContext(compiled, context);
  return context.exports.askGlyphBot;
}
const outOfCredits = { Core: { InvokeLLM: async () => { throw new Error('You have reached the limit of integrations for this month.'); } } };
const ask = (text) => [{ role: 'user', content: text }];

test('GlyphBot answers from GlyphLock keys without touching Base44 credits', async () => {
  const sent = []; let credits = 0;
  const askGlyphBot = await loadAskGlyphBot({
    functions: { invoke: async (name, body) => { sent.push([name, body]); return { data: { text: 'Own key reply', model: 'glyphbot-main' } }; } },
    integrations: { Core: { InvokeLLM: async () => { credits += 1; return 'x'; } } },
  });
  const reply = await askGlyphBot({ messages: ask('How do I recover hidden text from a GlyphLock PNG?'), webContext: true });
  assert.equal(reply.text, 'Own key reply');
  assert.equal(credits, 0);
  assert.equal(sent[0][0], 'glyphbotBrain');
  assert.equal(sent[0][1].personaId, 'GENERAL');
  assert.equal(JSON.stringify(sent[0][1].sourceIds), '["png"]');
  assert.ok(!('system' in sent[0][1]) && !('prompt' in sent[0][1]));
});

test('a study session starts in the background and never holds up the reply', async () => {
  const sent = [];
  const brain = (grow) => loadAskGlyphBot({ functions: { invoke: (name, body) => { sent.push([name, body?.action]); return name === 'glyphbotBrain' ? Promise.resolve({ data: { text: 'Hi', ...(grow ? { grow } : {}) } }) : new Promise(() => {}); } }, integrations: outOfCredits });
  assert.equal((await (await brain(true))({ messages: ask('Hi') })).text, 'Hi');
  assert.equal(JSON.stringify(sent), '[["glyphbotBrain",null],["glyphbotLearn","session"]]');
  sent.length = 0;
  await (await brain(false))({ messages: ask('Hi') });
  assert.equal(sent.length, 1);
});

test('with every AI down, visitors get the GlyphLock guide instead of an error', async () => {
  const askGlyphBot = await loadAskGlyphBot({ functions: { invoke: async () => { throw new Error('down'); } }, integrations: outOfCredits });
  const guide = await askGlyphBot({ messages: ask('How do I recover hidden text from a GlyphLock PNG?') });
  assert.match(guide.text, /Select Decode to recover text/);
  const general = await askGlyphBot({ messages: ask('Write a song') });
  assert.match(general.text, /\[Contact\]\(\/Contact\)/);
});

test('a usage limit is shown as an answer and never spends Base44 credits', async () => {
  let credits = 0;
  const askGlyphBot = await loadAskGlyphBot({
    functions: { invoke: async () => { throw Object.assign(new Error('429'), { response: { status: 429, data: { error: 'Give me a minute.' } } }); } },
    integrations: { Core: { InvokeLLM: async () => { credits += 1; return 'x'; } } },
  });
  assert.equal((await askGlyphBot({ messages: ask('Hi') })).text, 'Give me a minute.');
  assert.equal(credits, 0);
});
