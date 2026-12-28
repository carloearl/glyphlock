import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import vm from 'node:vm';
const require = createRequire(resolve('package.json'));
const ts = require('typescript');
const source = readFileSync(process.env.TTS_SOURCE || 'base44/functions/tts/entry.ts', 'utf8').replace(/^import .*\n/, '');
const js = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None }}).outputText;

function wav(n = 48) {
  const b = Buffer.alloc(44 + n);
  b.write('RIFF', 0); b.writeUInt32LE(b.length - 8, 4); b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(24000, 24); b.writeUInt32LE(48000, 28);
  b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n, 40);
  return b;
}
const encode = b => b.toString('base64');
const part = data => ({ type:'audio', data });
async function invoke(parts, { voice='rowan', speed=1.25, key=true, providerOk=true }={}) {
  let handler, selectedVoice;
  const sandbox = {
    Date, Response, AbortSignal, atob, btoa,
    Deno: { serve: f=>{handler=f;}, env:{get:name=>name==='OPENAI_API_KEY'?'test-primary':key?'test-secondary':undefined} },
    createClientFromRequest: () => ({auth:{me:async()=>({id:'fixture'})}}),
    fetch: async (url, options) => {
      if (url.includes('api.openai.com')) return new Response(null,{status:410});
      selectedVoice=JSON.parse(options.body).generation_config.speech_config[0].voice;
      return providerOk ? Response.json({steps:[{type:'model_output',content:parts}]}) : new Response(null,{status:503});
    }
  };
  vm.runInNewContext(js,sandbox);
  const result=await handler(new Request('https://test.invalid/tts',{method:'POST',body:JSON.stringify({text:'Synthetic fixture. End.',voice,speed})}));
  return {status:result.status, body:await result.json(), selectedVoice};
}
test('single PCM block remains a playable-sized WAV and preserves Rowan mapping',async()=>{
  const data=encode(wav()); const result=await invoke([part(data)]);
  assert.equal(result.status,200); assert.equal(result.body.audio_base64,data);
  assert.equal(result.body.bytes,92); assert.equal(result.body.playback_rate,1.25); assert.equal(result.selectedVoice,'Charon');
});
test('last complete audio block is selected even when first has audio',async()=>{
  const data=encode(wav(160)); const result=await invoke([part(encode(wav())),part(data)],{voice:'pulse'});
  assert.equal(result.status,200); assert.equal(result.body.audio_base64,data); assert.equal(result.selectedVoice,'Puck');
});
test('empty first block does not suppress valid final audio',async()=>{
  const data=encode(wav()); const r=await invoke([part(''),part(data)]);
  assert.equal(r.status,200); assert.equal(r.body.audio_base64,data);
});
test('RIFF-only prefix is rejected',async()=>{
  const r=await invoke([part(encode(Buffer.from('RIFF')))]); assert.equal(r.status,503);
});
test('truncated data chunk is rejected',async()=>{
  const b=wav(); b.writeUInt32LE(1000,40);
  const r=await invoke([part(encode(b))]); assert.equal(r.status,503);
});
test('zero PCM frames are rejected',async()=>{
  const r=await invoke([part(encode(wav(0)))]); assert.equal(r.status,503);
});
test('invalid final audio is rejected rather than using earlier audio',async()=>{
  const r=await invoke([part(encode(wav())),part('')]); assert.equal(r.status,503);
});
test('missing key or provider failure gives readable failure',async()=>{
  for(const opt of [{key:false},{providerOk:false}]){
    const r=await invoke([part(encode(wav()))],opt);assert.equal(r.status,503);assert.match(r.body.error,/temporarily unavailable/);
  }
});
