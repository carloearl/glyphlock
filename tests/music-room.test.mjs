import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const nav = readFileSync('src/components/Navbar.jsx','utf8');
const html = readFileSync('public/music/index.html','utf8');
test('all three destinations live under More on desktop, with mobile actions intact',()=>{
 const [desktop,mobile] = nav.split('{/* Mobile/Tablet action cluster');
 const menu = desktop.split('aria-label="More destinations"')[1]?.split('</DropdownMenu>')[0] || '';
 for(const href of ['href="/usedaw-studio.html"','href="/music/index.html"','href={ECLIPSE_URL}']){
   assert.ok(menu.includes(href),href);
   assert.equal(desktop.split(href).length,2);
   assert.ok(mobile.includes(href));
 }
});
test('one native player, no login frame, keep listening gate',()=>{
 assert.match(html,/<audio\b[^>]*controls/);
 assert.equal(html.includes('<iframe'),false);
 assert.ok(html.includes('glyphlock-music-gate-js'));
});
test('repeat exports, artist, sequence, timestamp and cross-provider variants collapse, remixes stay',async()=>{
 const {groups}=await import('../public/music/library.mjs');
 const names=['Tired','Tired By. C Dash Lo','Tired (1).mp3','TIRED [0m00s-3m15s]','Tired (V2)','Tired - Remastered','Tired (Club Remix)','Tired (Club Remix) (2)','Tired (Trench Remix)','Never Tired'];
 const found=groups(names.map((title,i)=>({id:String(i),title,provider:'Remixes',mode:'music',listen:'https://example.org/'+i})));
 assert.equal(found.length,4);
 assert.equal(found[0].sources.length,6);
});
test('no lost music entries, skip stems and duplicate URLs',async()=>{
 const {groups}=await import('../public/music/library.mjs');
 const data=JSON.parse(html.split('id="catalogData">')[1].split('</script>')[0]);
 const songs=data.rows.filter(r=>r.mode==='music');
 const list=groups(data.rows);
 assert.ok(list.length<songs.length);
 assert.equal(new Set(list.flatMap(x=>x.sources.map(s=>s.id))).size,new Set(songs.map(s=>s.id)).size);
 assert.equal(groups([songs[0],{...songs[0],id:'alt',title:'Another'}]).length,1);
 console.log('Source rows',songs.length,'visible songs',list.length);
});
test('keep named remixes while grouping repeat tags and DJ length edits',async()=>{
 const {titleKey}=await import('../public/music/library.mjs');
 assert.equal(titleKey('Westbound Smooth DJ Extended'), titleKey('Westbound Smooth'));
 assert.equal(titleKey('Bite (Remix) (Remix)'),titleKey('Bite (Remix)'));
 assert.notEqual(titleKey('Bite (Club Remix)'),titleKey('Bite (Trench Remix)'));
});
