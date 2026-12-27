import test from "node:test";
import {readFileSync} from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";
const service=readFileSync("base44/functions/roomAccess/entry.ts","utf8");
const origin="https://test.invalid/";
function setup(){
 let handle;
 const settings={GLYPHLOCK_ROOMS_PIN:'4250',GLYPHLOCK_MEDIA_SIGNING:'test-only',GLYPHLOCK_MUSIC_SOURCE:'fixture'};
 const calls=[];
 vm.runInNewContext(service,{
   TextEncoder,Response,Headers,URL,AbortSignal,crypto:globalThis.crypto,
   Deno:{serve:fn=>{handle=fn},env:{get:key=>settings[key]}},
   fetch:async(url,init)=>{
    calls.push({url,init});
    return new Response(new Uint8Array([0,1]),{headers:{'content-type':'audio/mpeg','content-range':'bytes 0-1/42','set-cookie':'ignored'},status:206});
   }
 });
 const post=(room,pin)=>handle(new Request(origin,{method:'POST',body:JSON.stringify({room,pin})}));
 return {post,calls,get:(file,ticket)=>handle(new Request(origin+'?'+new URLSearchParams({file,ticket}),{headers:{range:'bytes=0-1'}}))};
}
test('DJ output never grants access to music, and repeated wrong entries are limited',async()=>{
 const {post}=setup();
 assert.deepEqual(await (await post('visualizer','4250')).json(),{unlocked:'visualizer'});
 for(let n=0;n<6;n++)assert.equal((await post('music','9999')).status,403);
 assert.equal((await post('music','9999')).status,429);
});
test('stream needs a valid music ticket, an audio key and preserves ranges without leaking credentials',async()=>{
 const {post,get,calls}=setup();
 const {ticket}=await (await post('music','4250')).json();
 const file='audio/suno_012345678.mp3';
 assert.equal((await get(file,'')).status,403);
 assert.equal((await get(file,ticket+'0')).status,403);
 assert.equal((await get('../api/health',ticket)).status,404);
 assert.equal(calls.length,0);
 const result=await get(file,ticket);
 assert.equal(result.status,206);
 assert.equal(result.headers.get('content-range'),'bytes 0-1/42');
 assert.equal(result.headers.has('set-cookie'),false);
 assert.equal(result.headers.has('OAI-Sites-Authorization'),false);
 assert.equal(calls[0].init.headers.get('range'),'bytes=0-1');
 assert.equal(calls[0].init.headers.get('OAI-Sites-Authorization'),'Bearer fixture');
 const bytes=await result.arrayBuffer();
 assert.equal(bytes.byteLength,2);
});
