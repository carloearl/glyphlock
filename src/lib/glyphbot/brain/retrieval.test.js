import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { publicSources } from './publicSources.js';
import { retrieve, retrieveForMessages, sourcePrompt, resolveSources, makeAgentText, splitAgentText } from './retrieval.js';
// npm run test:agent-brain enters here, so the rest of the brain's tests run with it.
import './orchestrator.test.js';
import '../../../../base44/shared/ownKeyBrain.test.js';
import '../../../../base44/shared/glyphbotGrowth.test.js';

test('source IDs are unique and links resolve to application pages', () => {
  assert.equal(new Set(publicSources.map(d=>d.id)).size, publicSources.length);
  for(const d of publicSources) {
    assert.match(d.path,/^\/[a-zA-Z]*(\?[a-zA-Z]+=[a-zA-Z]+)?(?:#shift(?:-(?:drivers|vip|closeout|review))?)?$/);
    if (d.path!=='/') assert.ok(existsSync('src/pages'+d.path.split(/[?#]/)[0]+'.jsx'), d.path);
    assert.ok(d.body.length>20 && d.body.length<=550,d.id);
  }
});
test('relevant product and task passages rank first', () => {
  for (const [q,path] of [
    ['Where can I recover a hidden QR payload in a PNG?','/SecureQRStudio?tab=stego'],
    ['stegnography','/SecureQRStudio?tab=stego'],
    ['How do I create a Wi-Fi QR code?','/SecureQRStudio'],
    ['Why is my QR code not scanning?', '/SecureQRStudio?tab=customize'],
    ['Bulk QR codes', '/SecureQRStudio?tab=bulk'],
    ['QR analytics', '/SecureQRStudio?tab=analytics'],
    ['NUPS register drawer closeout','/NUPSLanding'],
    ['Trace my DCE receipt and agreement','/DCE'],
    ['Make clickable hotspots on a floor plan','/InteractiveImageStudio'],
    ['Founder story','/AboutCarlo'],
    ['Company','/About'],
    ['How does the DCE demo work?','/DCE#shift'],
    ['DCE walkthrough','/DCE#shift'],
    ['DCE owner report','/DCE#shift-review'],
    ['DCE drawer shortage','/DCE#shift-closeout'],
    ['DCE VIP receipt','/DCE#shift-vip'],
    ['DCE driver payout','/DCE#shift-drivers'],
    ['GlyphCard voices','/GlyphBot'],
    ['GlyphCard web search','/GlyphBot'],
    ['Agent Brain','/Roadmap?product=ai'],
    ['RAG','/Roadmap?product=ai'],
    ['Explain retrieval-augmented generation','/Roadmap?product=ai'],
    ['Image generation','/ImageLab'],
    ['Master Covenant','/GovernanceHub'],
    ['GlyphBot','/GlyphBot'],
    ['How can I contact support?','/Contact'],
    ['Where is your roadmap?','/Roadmap'],
    ['DJ mixer','/GlyphBotMixer']
  ]) assert.equal(resolveSources(retrieve(q))[0]?.path,path,q);
});
test('multi-product retrieval is bounded, with distinct paths', () => {
  const ids=retrieve('compare NUPS and DCE');
  assert.ok(ids.includes('venue') && ids.includes('contracts'));
  const many=retrieve('NUPS GlyphBot QR DCE hotspots contracts Agent Brain PNG roadmap '.repeat(2000));
  assert.ok(many.length<=3 && many.length>0);
  assert.equal(new Set(resolveSources(many).map(d=>d.path)).size,many.length);
  assert.ok(sourcePrompt(many).length<2350);
});
test('unrelated questions and malicious source IDs do not supply passages', () => {
  for(const q of ['', 'Write a song', 'What is the weather in Phoenix?', 'What is the price of gold?', 'How can I recover my password?', 'show me a world map', 'business plan', 'When is my meeting?']) assert.deepEqual(retrieve(q), [], q);
  assert.deepEqual(resolveSources(['constructor','javascript:alert(1)','https://example.com']),[]);
  assert.deepEqual(resolveSources({}),[]);
  assert.match(sourcePrompt([]),/No matching/);
  assert.doesNotMatch(sourcePrompt(retrieve('DCE <malicious-private-tag>')),/malicious-private-tag/);
});
test('follow-up uses the previous user topic without indexing assistant replies or errors', () => {
  const history=[{role:'user',content:'Explain DCE receipts'},{role:'assistant',content:'QR QR QR'},{role:'user',isError:true,content:'NUPS'}];
  assert.equal(retrieve('How does it work?',history)[0],'contracts');
  assert.equal(retrieveForMessages([...history,{role:'user',text:'Agent Brain'}])[0],'brain');
  assert.deepEqual(retrieve('Write a song',history),[]);
  assert.deepEqual(retrieveForMessages([{role:'assistant',content:'NUPS'}]),[]);
});
test('agent transport preserves mode, question and verifiable source IDs', () => {
  const q='Explain the DCE receipt.\nKeep the original request.';
  const text=makeAgentText('explain',q);
  assert.match(text,/\[DCE\]\(\/DCE\)/);
  const parsed=splitAgentText(text);
  assert.equal(parsed.question,'[EXPLAIN MODE] '+q);
  assert.equal(parsed.ids[0],'contracts');
  assert.equal(splitAgentText(text+' appended text').question,text+' appended text');
  assert.equal(makeAgentText('build','Write a song'),'[BUILD MODE] Write a song');
  assert.match(makeAgentText('debug','What about it?',[{role:'user',content:text}]),/\[DCE\]/);
});
