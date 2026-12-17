import test from 'node:test';
import { visualDraft, sendVisualDraft } from '../src/components/sitebuilder/visualDraft.js';
import assert from 'node:assert/strict';
import { newPage, issues, layouts, palettes, validPage, renderPage, moveSection } from '../src/components/sitebuilder/pageTemplate.js';

test('each starting design builds a self-contained page and a non-navigating preview',()=>{
  for (const name of Object.keys(layouts)) for (const theme of Object.keys(palettes)) {
    const page={...newPage(name),theme};
    assert.deepEqual(issues(page),[]);
    const live=renderPage(page), preview=renderPage(page,true);
    assert.ok(live.includes('href="https://glyphlock.io'+page.path+'"'));
    assert.ok(live.includes('<meta name="viewport"'));
    assert.doesNotMatch(preview,/href=|<script|<iframe|<form/);
    assert.equal((live.match(/<article>/g)||[]).length,page.blocks.length);
  }
});
test('reordering, editing, deleting and loading do not mutate a template',()=>{
  const p=newPage('venue'), q=moveSection(p,1,-1);
  assert.equal(q.blocks[0][0],p.blocks[1][0]);
  assert.equal(moveSection(q,0,-1),q);
  q.blocks=q.blocks.slice(0,1);
  assert.equal(newPage('venue').blocks.length,3);
  assert.ok(validPage(JSON.parse(JSON.stringify(q))));
  q.blocks[0]=['',' '];
  assert.equal(issues(q).length,1);
  assert.equal(validPage({...q,blocks:[]}),false);
});
test('user text cannot add markup and destination and theme must be from the supported list',()=>{
  const page=newPage('media');
  page.intro='A & B <em>quote</em> "test"';
  page.blocks[0][0]='</style><strong>title</strong>';
  const html=renderPage(page);
  assert.ok(html.includes('A &amp; B &lt;em&gt;quote&lt;/em&gt; &quot;test&quot;'));
  assert.ok(!html.includes('<strong>title'));
  for(const patch of [{path:'https://example.org'}, {path:['/About']},{theme:'unknown'},{theme:'constructor'},{brand:'x'.repeat(61)}])
    assert.throws(()=>renderPage({...page,...patch}));
});

test('a pending Visual Chat send clears only its own draft and never overwrites a replacement', async () => {
  for (const failed of [false,true]) {
    for (const replacement of [null, 'review the new page', 'prior draft']) {
      const original = visualDraft('prior draft');
      let current = original;
      let finish;
      const network = new Promise((resolve, reject) => {
        finish = () => failed ? reject(new Error('send failed')) : resolve();
      });
      const result = sendVisualDraft(original, () => network, update => { current = update(current); });
      if (replacement !== null) current = visualDraft(replacement);
      const before = current;
      finish();
      if (failed) await assert.rejects(result, /send failed/);
      else await result;
      if (failed || replacement !== null) assert.equal(current, before);
      else assert.equal(current.text, '');
    }
  }
});
